// Panel del admin (el dueño): barberos, servicios, horarios, todos los turnos y el dashboard.
// Todo pasa por requiereAdmin: un barbero común recibe 403 aunque conozca estas direcciones.
// La cuenta pública de la demo (admin-demo) puede ver y probar todo, pero el servidor no guarda sus cambios.
import bcrypt from "bcrypt";
import { Router } from "express";
import { z } from "zod";
import { db } from "../db.js";
import { ErrorConEstado } from "../middlewares/errores.js";
import { exigeContrasenaPropia, requiereAdmin, requiereSesion } from "../middlewares/requiere-sesion.js";
import { turnoParaPanel } from "../turnos/formato.js";
import { aInstante, aLocal, DURACION_TURNO_MIN, diaDeLaSemana, minutosDeHora, sumarDias, textoHora } from "../turnos/tiempo.js";
import { esquemaHora, esquemaId, esquemaRango } from "../validaciones.js";

export const rutasAdmin = Router();
rutasAdmin.use(requiereSesion, exigeContrasenaPropia, requiereAdmin);

const MAX_DIAS_DASHBOARD = 366;
const MAX_DIAS_TURNOS = 62;

// Se llama después de validar los datos, así en la demo igual se ven los errores del formulario
function noEnLaDemo(req) {
  if (req.barbero.cuentaDemo) {
    throw new ErrorConEstado(403, "Disponible en la versión oficial. En la demo podés probar todo, pero los cambios no se guardan.");
  }
}

function leerRango(query, maxDias) {
  const { desde, hasta } = esquemaRango.parse(query);
  const inicio = aInstante(desde, 0);
  const fin = aInstante(sumarDias(hasta, 1), 0);
  const dias = (fin - inicio) / 86_400_000;
  if (dias < 1 || dias > maxDias) throw new ErrorConEstado(400, `El rango tiene que ser de 1 a ${maxDias} días.`);
  return { inicio, fin };
}

const texto = (max) => z.string().trim().min(1, "Es obligatorio.").max(max, `Máximo ${max} caracteres.`);
const esquemaPassword = z.string().min(12, "La contraseña tiene que tener al menos 12 caracteres.").max(200);
const esquemaUsuario = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{3,30}$/, "De 3 a 30 letras sin tildes, números, punto, guion o guion bajo.");

// ---------- Barberos ----------

const DATOS_BARBERO = { id: true, nombre: true, usuario: true, foto: true, orden: true, activo: true, esAdmin: true, cuentaDemo: true, debeCambiarContrasena: true };

rutasAdmin.get("/barberos", async (_req, res) => {
  res.json(await db.barbero.findMany({ select: DATOS_BARBERO, orderBy: [{ activo: "desc" }, { orden: "asc" }, { id: "asc" }] }));
});

// Alta: el admin elige el usuario y una contraseña inicial; el barbero la cambia la primera vez que entra
rutasAdmin.post("/barberos", async (req, res) => {
  const datos = z.object({ nombre: texto(40), usuario: esquemaUsuario, password: esquemaPassword }).parse(req.body);
  if (await db.barbero.findUnique({ where: { usuario: datos.usuario } })) {
    throw new ErrorConEstado(409, "Ya existe un barbero con ese usuario.", [{ campo: "usuario", mensaje: "Ese usuario ya existe." }]);
  }
  noEnLaDemo(req);
  const { _max } = await db.barbero.aggregate({ _max: { orden: true } });
  const barbero = await db.barbero.create({
    data: { nombre: datos.nombre, usuario: datos.usuario, passwordHash: await bcrypt.hash(datos.password, 12), orden: (_max.orden ?? 0) + 1 },
    select: DATOS_BARBERO,
  });
  res.status(201).json(barbero);
});

// Cambios: nombre, dar de baja / reactivar, hacer admin, o ponerle una contraseña nueva (si se la olvidó)
rutasAdmin.patch("/barberos/:id", async (req, res) => {
  const id = esquemaId.parse(req.params.id);
  const datos = z
    .object({ nombre: texto(40).optional(), activo: z.boolean().optional(), esAdmin: z.boolean().optional(), password: esquemaPassword.optional() })
    .parse(req.body);
  const barbero = await db.barbero.findUnique({ where: { id } });
  if (!barbero) throw new ErrorConEstado(404, "No existe ese barbero.");
  if (id === req.barbero.id && (datos.activo === false || datos.esAdmin === false)) {
    throw new ErrorConEstado(400, "No podés darte de baja ni sacarte el permiso de admin a vos mismo.");
  }
  // Antes de dar de baja, sus próximos turnos tienen que estar cancelados (así cada cliente recibe el aviso)
  if (datos.activo === false && barbero.activo) {
    const pendientes = await db.turno.count({ where: { barberoId: id, estado: "reservado", inicio: { gt: new Date() } } });
    if (pendientes) {
      throw new ErrorConEstado(409, `${barbero.nombre} tiene ${pendientes === 1 ? "un turno reservado" : `${pendientes} turnos reservados`} por delante. Cancelalos antes de darlo de baja.`);
    }
  }
  noEnLaDemo(req);
  const { password, ...resto } = datos;
  const actualizado = await db.barbero.update({
    where: { id },
    data: { ...resto, ...(password ? { passwordHash: await bcrypt.hash(password, 12), debeCambiarContrasena: true } : {}) },
    select: DATOS_BARBERO,
  });
  res.json(actualizado);
});

// ---------- Servicios ----------

const esquemaPrecio = z.coerce.number({ error: "Precio inválido." }).int("Sin centavos.").min(0, "Precio inválido.").max(10_000_000, "Precio demasiado alto.");

rutasAdmin.get("/servicios", async (_req, res) => {
  res.json(await db.servicio.findMany({ orderBy: [{ activo: "desc" }, { orden: "asc" }, { id: "asc" }] }));
});

rutasAdmin.post("/servicios", async (req, res) => {
  const datos = z.object({ nombre: texto(40), precio: esquemaPrecio }).parse(req.body);
  noEnLaDemo(req);
  const { _max } = await db.servicio.aggregate({ _max: { orden: true } });
  res.status(201).json(await db.servicio.create({ data: { ...datos, orden: (_max.orden ?? 0) + 1 } }));
});

// Cambiar el precio no toca los turnos ya reservados: cada turno guarda el precio del momento en que se sacó
rutasAdmin.patch("/servicios/:id", async (req, res) => {
  const id = esquemaId.parse(req.params.id);
  const datos = z.object({ nombre: texto(40).optional(), precio: esquemaPrecio.optional(), activo: z.boolean().optional() }).parse(req.body);
  const servicio = await db.servicio.findUnique({ where: { id } });
  if (!servicio) throw new ErrorConEstado(404, "No existe ese servicio.");
  if (datos.activo === false && servicio.activo && (await db.servicio.count({ where: { activo: true } })) === 1) {
    throw new ErrorConEstado(400, "Tiene que quedar al menos un servicio activo.");
  }
  noEnLaDemo(req);
  res.json(await db.servicio.update({ where: { id }, data: datos }));
});

// ---------- Horarios ----------

const aTextoHorario = (filas) =>
  Array.from({ length: 7 }, (_, dia) => {
    const h = filas.find((f) => f.dia === dia);
    return { dia, abierto: Boolean(h), abre: h ? textoHora(h.abre) : "10:00", cierra: h ? textoHora(h.cierra) : "20:00" };
  });

rutasAdmin.get("/horarios", async (_req, res) => {
  res.json(aTextoHorario(await db.horario.findMany()));
});

// Se mandan los 7 días. Los turnos ya reservados fuera del horario nuevo no se tocan.
rutasAdmin.put("/horarios", async (req, res) => {
  const dias = z
    .array(z.object({ dia: z.number().int().min(0).max(6), abierto: z.boolean(), abre: esquemaHora, cierra: esquemaHora }))
    .length(7)
    .parse(req.body);
  if (new Set(dias.map((d) => d.dia)).size !== 7) throw new ErrorConEstado(400, "Faltan días.");
  if (!dias.some((d) => d.abierto)) throw new ErrorConEstado(400, "Tiene que haber al menos un día abierto.");
  const filas = [];
  for (const d of dias.filter((x) => x.abierto)) {
    const abre = minutosDeHora(d.abre);
    const cierra = minutosDeHora(d.cierra);
    if (abre % DURACION_TURNO_MIN || cierra % DURACION_TURNO_MIN) throw new ErrorConEstado(400, "Los horarios van en punto o y media (por ejemplo 10:00 o 10:30).");
    if (cierra - abre < DURACION_TURNO_MIN) throw new ErrorConEstado(400, "La hora de cierre tiene que ser después de la de apertura.");
    filas.push({ dia: d.dia, abre, cierra });
  }
  noEnLaDemo(req);
  await db.$transaction([db.horario.deleteMany(), db.horario.createMany({ data: filas })]);
  res.json(aTextoHorario(filas));
});

// ---------- Turnos de todos ----------

// GET /api/admin/turnos?desde&hasta&barbero=<id> (sin barbero = todos)
rutasAdmin.get("/turnos", async (req, res) => {
  const { inicio, fin } = leerRango(req.query, MAX_DIAS_TURNOS);
  const barberoId = req.query.barbero ? esquemaId.parse(req.query.barbero) : undefined;
  const turnos = await db.turno.findMany({
    where: { inicio: { gte: inicio, lt: fin }, ...(barberoId ? { barberoId } : {}) },
    include: { servicio: { select: { nombre: true } }, barbero: { select: { nombre: true } } },
    orderBy: [{ inicio: "asc" }, { barberoId: "asc" }],
  });
  res.json(turnos.map(turnoParaPanel));
});

// ---------- Dashboard ----------

// GET /api/admin/dashboard?desde&hasta: cortes, facturación, por barbero, por servicio, días y horarios
// "Cortes" y "facturado" cuentan solo los turnos marcados como atendidos.
rutasAdmin.get("/dashboard", async (req, res) => {
  const { inicio, fin } = leerRango(req.query, MAX_DIAS_DASHBOARD);
  const [turnos, barberos, servicios] = await Promise.all([
    db.turno.findMany({ where: { inicio: { gte: inicio, lt: fin } }, select: { barberoId: true, servicioId: true, inicio: true, precio: true, estado: true } }),
    db.barbero.findMany({ select: { id: true, nombre: true, activo: true }, orderBy: [{ orden: "asc" }, { id: "asc" }] }),
    db.servicio.findMany({ select: { id: true, nombre: true }, orderBy: [{ orden: "asc" }, { id: "asc" }] }),
  ]);

  const atendidos = turnos.filter((t) => t.estado === "atendido");
  const noVino = turnos.filter((t) => t.estado === "no_vino").length;
  const facturado = atendidos.reduce((s, t) => s + t.precio, 0);

  const agrupar = (lista, clave) => {
    const m = new Map();
    for (const t of atendidos) {
      const k = clave(t);
      const g = m.get(k) ?? { cortes: 0, facturado: 0 };
      g.cortes += 1;
      g.facturado += t.precio;
      m.set(k, g);
    }
    return lista.map((x) => ({ ...x, ...(m.get(x.id) ?? { cortes: 0, facturado: 0 }) }));
  };

  // Los barberos dados de baja aparecen solo si tuvieron cortes en el rango
  const porBarbero = agrupar(barberos, (t) => t.barberoId)
    .filter((b) => b.activo || b.cortes)
    .map(({ id, nombre, cortes, facturado: f }) => ({ id, nombre, cortes, facturado: f }));
  const porServicio = agrupar(servicios, (t) => t.servicioId).filter((s) => s.cortes);

  // Cuántos de cada servicio hizo cada barbero (ej.: Martín 3 colores, Lucas 5)
  for (const b of porBarbero) {
    b.porServicio = Object.fromEntries(porServicio.map((s) => [s.id, 0]));
  }
  for (const t of atendidos) {
    const b = porBarbero.find((x) => x.id === t.barberoId);
    if (b) b.porServicio[t.servicioId] += 1;
  }

  const porDia = Array.from({ length: 7 }, (_, dia) => ({ dia, cortes: 0 }));
  const horas = new Map();
  for (const t of atendidos) {
    const { fecha, hora } = aLocal(t.inicio);
    porDia[diaDeLaSemana(fecha)].cortes += 1;
    const h = `${hora.slice(0, 2)}:00`;
    horas.set(h, (horas.get(h) ?? 0) + 1);
  }
  const porHora = [...horas].sort(([a], [b]) => a.localeCompare(b)).map(([hora, cortes]) => ({ hora, cortes }));

  res.json({
    totales: {
      cortes: atendidos.length,
      facturado,
      noVino,
      // % de los turnos que ya pasaron (atendidos + no vino) en los que el cliente faltó
      porcentajeNoVino: atendidos.length + noVino ? Math.round((noVino * 100) / (atendidos.length + noVino)) : 0,
      reservados: turnos.filter((t) => t.estado === "reservado").length,
      cancelados: turnos.filter((t) => t.estado === "cancelado").length,
    },
    porBarbero,
    porServicio,
    porDia,
    porHora,
  });
});
