// Panel del barbero: login, sus turnos, cargar a mano, cambiar estado, bloquear horarios y sus números.
// Cada barbero ve y toca solo lo suyo (el admin tiene además sus propias rutas).
import bcrypt from "bcrypt";
import { Router } from "express";
import { db } from "../db.js";
import { mailTurnoCanceladoPorBarberia, mailTurnoReservado } from "../mails/avisos.js";
import { ErrorConEstado } from "../middlewares/errores.js";
import { exigeContrasenaPropia, requiereSesion } from "../middlewares/requiere-sesion.js";
import { estaBloqueado, limpiarIntentos, sumarIntento } from "../seguridad/limite-intentos.js";
import { crearToken, NOMBRE_COOKIE, opcionesCookie } from "../seguridad/sesion.js";
import { cargarDia, libresDelDia, turnosEnRango } from "../turnos/disponibilidad.js";
import { bloqueoParaPanel, turnoParaPanel } from "../turnos/formato.js";
import { reservar } from "../turnos/reservar.js";
import { aInstante, minutosDeHora, sumarDias, textoHora } from "../turnos/tiempo.js";
import {
  esquemaBloqueo, esquemaCambioEstado, esquemaFecha, esquemaId, esquemaLogin, esquemaNuevaContrasena, esquemaRango, esquemaTurnoManual,
} from "../validaciones.js";

export const rutasPanel = Router();

// Hash de una contraseña cualquiera: si el usuario no existe igual comparamos,
// así la respuesta tarda lo mismo y no se puede adivinar qué usuarios existen.
const HASH_FALSO = bcrypt.hashSync("contraseña-que-no-existe", 12);
const MAX_DIAS_RANGO = 62;

const datosDeSesion = (b) => ({
  id: b.id,
  nombre: b.nombre,
  usuario: b.usuario,
  esAdmin: b.esAdmin,
  debeCambiarContrasena: b.debeCambiarContrasena && !b.cuentaDemo,
  cuentaDemo: b.cuentaDemo,
});

// ---------- Sesión ----------

// POST /api/panel/login
rutasPanel.post("/login", async (req, res) => {
  const { usuario, password } = esquemaLogin.parse(req.body);
  const clave = `login|${req.ip}|${usuario}`;
  if ((await estaBloqueado(clave)) || (await estaBloqueado(`login|${req.ip}`))) {
    throw new ErrorConEstado(429, "Demasiados intentos. Probá de nuevo en 15 minutos.");
  }
  const barbero = await db.barbero.findUnique({ where: { usuario } });
  const valida = await bcrypt.compare(password, barbero?.passwordHash ?? HASH_FALSO);
  if (!barbero || !valida || !barbero.activo) {
    await sumarIntento(clave);
    await sumarIntento(`login|${req.ip}`);
    throw new ErrorConEstado(401, "Usuario o contraseña incorrectos.");
  }
  await limpiarIntentos(clave);
  res.cookie(NOMBRE_COOKIE, crearToken(barbero.id), opcionesCookie());
  res.json(datosDeSesion(barbero));
});

// POST /api/panel/salir
rutasPanel.post("/salir", (_req, res) => {
  const { maxAge: _maxAge, ...opciones } = opcionesCookie();
  res.clearCookie(NOMBRE_COOKIE, opciones);
  res.status(204).end();
});

// Todo lo que sigue necesita una sesión válida
rutasPanel.use(requiereSesion);

// GET /api/panel/yo: quién está conectado
rutasPanel.get("/yo", (req, res) => res.json(datosDeSesion(req.barbero)));

// POST /api/panel/contrasena: cambiar la contraseña (obligatorio la primera vez)
rutasPanel.post("/contrasena", async (req, res) => {
  if (req.barbero.cuentaDemo) throw new ErrorConEstado(403, "Las cuentas de prueba de la demo no pueden cambiar la contraseña.");
  const { actual, nueva } = esquemaNuevaContrasena.parse(req.body);
  const { passwordHash } = await db.barbero.findUnique({ where: { id: req.barbero.id }, select: { passwordHash: true } });
  if (!(await bcrypt.compare(actual, passwordHash))) throw new ErrorConEstado(400, "La contraseña actual no es correcta.");
  if (actual === nueva) throw new ErrorConEstado(400, "La contraseña nueva tiene que ser distinta de la actual.");
  await db.barbero.update({
    where: { id: req.barbero.id },
    data: { passwordHash: await bcrypt.hash(nueva, 12), debeCambiarContrasena: false },
  });
  res.status(204).end();
});

rutasPanel.use(exigeContrasenaPropia);

// ---------- Turnos ----------

function leerRango(query) {
  const { desde, hasta } = esquemaRango.parse(query);
  const inicio = aInstante(desde, 0);
  const fin = aInstante(sumarDias(hasta, 1), 0); // "hasta" incluye ese día entero
  const dias = (fin - inicio) / 86_400_000;
  if (dias < 1 || dias > MAX_DIAS_RANGO) throw new ErrorConEstado(400, `El rango tiene que ser de 1 a ${MAX_DIAS_RANGO} días.`);
  return { inicio, fin };
}

// GET /api/panel/agenda?desde=AAAA-MM-DD&hasta=AAAA-MM-DD: mis turnos y bloqueos
rutasPanel.get("/agenda", async (req, res) => {
  const { inicio, fin } = leerRango(req.query);
  const [turnos, bloqueos] = await Promise.all([
    db.turno.findMany({
      where: { barberoId: req.barbero.id, inicio: { gte: inicio, lt: fin } },
      include: { servicio: { select: { nombre: true } } },
      orderBy: { inicio: "asc" },
    }),
    db.bloqueo.findMany({
      where: { barberoId: req.barbero.id, desde: { lt: fin }, hasta: { gt: inicio } },
      orderBy: { desde: "asc" },
    }),
  ]);
  res.json({ turnos: turnos.map(turnoParaPanel), bloqueos: bloqueos.map(bloqueoParaPanel) });
});

// GET /api/panel/libres?fecha=AAAA-MM-DD: mis horarios libres para cargar un turno a mano
// (a diferencia de la página pública, incluye el turno que está por empezar o en curso)
rutasPanel.get("/libres", async (req, res) => {
  const fecha = esquemaFecha.parse(req.query.fecha);
  const libres = libresDelDia(await cargarDia(fecha), { conAnticipacion: false });
  const horarios = [...libres].filter(([, ids]) => ids.includes(req.barbero.id)).map(([minutos]) => textoHora(minutos));
  res.json({ fecha, horarios });
});

// POST /api/panel/turnos: cargar a mano un turno para un cliente que llegó o llamó
rutasPanel.post("/turnos", async (req, res) => {
  const datos = esquemaTurnoManual.parse(req.body);
  const turno = await reservar({ ...datos, barbero: req.barbero.id }, { origen: "panel" });
  await mailTurnoReservado(turno); // si el barbero cargó el mail del cliente, le llega la confirmación con el link
  res.status(201).json(turnoParaPanel(turno));
});

// PATCH /api/panel/turnos/:id: marcar atendido / no vino, o cancelar
rutasPanel.patch("/turnos/:id", async (req, res) => {
  const id = esquemaId.parse(req.params.id);
  const { estado } = esquemaCambioEstado.parse(req.body);
  const turno = await db.turno.findFirst({ where: { id, barberoId: req.barbero.id } });
  if (!turno) throw new ErrorConEstado(404, "No existe ese turno.");
  if (turno.estado === "cancelado") throw new ErrorConEstado(409, "Ese turno ya está cancelado.");

  if (estado === "cancelado") {
    if (turno.estado !== "reservado") throw new ErrorConEstado(409, "Solo se puede cancelar un turno reservado.");
  } else if (turno.inicio > new Date()) {
    throw new ErrorConEstado(409, "Todavía no llegó la hora de ese turno.");
  }

  const actualizado = await db.turno.update({
    where: { id },
    data: { estado, ...(estado === "cancelado" ? { ocupa: null } : {}) }, // cancelar libera el horario
    include: { servicio: { select: { nombre: true } }, barbero: { select: { nombre: true } } },
  });
  if (estado === "cancelado") await mailTurnoCanceladoPorBarberia(actualizado); // si dejó mail, le avisamos
  res.json(turnoParaPanel(actualizado));
});

// ---------- Bloqueos ----------

// POST /api/panel/bloqueos: bloquear una franja (almuerzo) o varios días (vacaciones)
rutasPanel.post("/bloqueos", async (req, res) => {
  const datos = esquemaBloqueo.parse(req.body);
  const desde = aInstante(datos.desdeFecha, minutosDeHora(datos.desdeHora));
  const hasta = aInstante(datos.hastaFecha, minutosDeHora(datos.hastaHora));
  if (hasta <= desde) throw new ErrorConEstado(400, "El final del bloqueo tiene que ser después del comienzo.");
  if (hasta - desde > 31 * 86_400_000) throw new ErrorConEstado(400, "Un bloqueo puede durar como máximo 31 días.");
  if (hasta <= new Date()) throw new ErrorConEstado(400, "No se puede bloquear un horario que ya pasó.");

  // No se bloquea encima de turnos reservados: primero hay que cancelarlos (así el cliente recibe el aviso)
  const pisados = await turnosEnRango(req.barbero.id, desde, hasta);
  if (pisados.length) {
    const lista = pisados.slice(0, 5).map((t) => `${t.fecha.slice(8)}/${t.fecha.slice(5, 7)} ${t.hora}`).join(", ");
    const cuantos = pisados.length === 1 ? "un turno" : `${pisados.length} turnos`;
    throw new ErrorConEstado(409, `Tenés ${cuantos} en ese rango (${lista}). Cancelalo${pisados.length === 1 ? "" : "s"} primero desde la agenda.`);
  }

  const bloqueo = await db.bloqueo.create({ data: { barberoId: req.barbero.id, desde, hasta, motivo: datos.motivo || null } });
  res.status(201).json(bloqueoParaPanel(bloqueo));
});

// GET /api/panel/bloqueos: mis bloqueos que todavía no terminaron
rutasPanel.get("/bloqueos", async (req, res) => {
  const bloqueos = await db.bloqueo.findMany({
    where: { barberoId: req.barbero.id, hasta: { gt: new Date() } },
    orderBy: { desde: "asc" },
  });
  res.json(bloqueos.map(bloqueoParaPanel));
});

// DELETE /api/panel/bloqueos/:id
rutasPanel.delete("/bloqueos/:id", async (req, res) => {
  const id = esquemaId.parse(req.params.id);
  const { count } = await db.bloqueo.deleteMany({ where: { id, barberoId: req.barbero.id } });
  if (!count) throw new ErrorConEstado(404, "No existe ese bloqueo.");
  res.status(204).end();
});

// ---------- Mis números ----------

// GET /api/panel/numeros?desde=…&hasta=…: cuántos cortes hice (el barbero común ve solo esto)
rutasPanel.get("/numeros", async (req, res) => {
  const { inicio, fin } = leerRango(req.query);
  const atendidos = await db.turno.count({
    where: { barberoId: req.barbero.id, estado: "atendido", inicio: { gte: inicio, lt: fin } },
  });
  res.json({ atendidos });
});
