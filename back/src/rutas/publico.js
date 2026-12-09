// Rutas de la página pública: datos de la barbería, horarios libres, reservar y cancelar.
import { Router } from "express";
import { config } from "../config.js";
import { db } from "../db.js";
import { mailTurnoCanceladoPorCliente, mailTurnoReservado } from "../mails/avisos.js";
import { ErrorConEstado } from "../middlewares/errores.js";
import { estaBloqueado, sumarIntento } from "../seguridad/limite-intentos.js";
import { cargarDia, cargarDias, libresDelDia } from "../turnos/disponibilidad.js";
import { turnoParaCliente } from "../turnos/formato.js";
import { reservar } from "../turnos/reservar.js";
import { ANTICIPACION_MIN, DURACION_TURNO_MIN, diasReservables, llegaConAnticipacion, textoHora } from "../turnos/tiempo.js";
import { esquemaBarberoElegido, esquemaCodigo, esquemaDisponibilidad, esquemaReserva } from "../validaciones.js";

export const rutasPublicas = Router();

// GET /api/publico/datos: barberos, servicios, días y reglas para armar la reserva
rutasPublicas.get("/datos", async (_req, res) => {
  const [barberos, servicios, horarios] = await Promise.all([
    db.barbero.findMany({ where: { activo: true }, select: { id: true, nombre: true, foto: true }, orderBy: [{ orden: "asc" }, { id: "asc" }] }),
    db.servicio.findMany({ where: { activo: true }, select: { id: true, nombre: true, precio: true }, orderBy: [{ orden: "asc" }, { id: "asc" }] }),
    db.horario.findMany({ orderBy: { dia: "asc" } }),
  ]);
  res.json({
    barberos,
    servicios,
    horarios: horarios.map((h) => ({ dia: h.dia, abre: textoHora(h.abre), cierra: textoHora(h.cierra) })),
    dias: diasReservables(),
    reglas: { duracionMinutos: DURACION_TURNO_MIN, anticipacionMinutos: ANTICIPACION_MIN },
  });
});

// GET /api/publico/demo: las cuentas de prueba, para mostrarlas en la página de ingreso al panel.
// Sus contraseñas son públicas a propósito (salen de variables de entorno, no del código) y solo se muestran con MODO_DEMO=true.
rutasPublicas.get("/demo", (_req, res) => {
  if (!config.modoDemo) return res.json({ activa: false });
  res.json({
    activa: true,
    cuentas: [
      { usuario: "admin-demo", password: config.demo.admin, rol: "Dueño", detalle: "Agenda propia, turnos de todos, dashboard y ajustes" },
      { usuario: "barbero-demo", password: config.demo.barbero, rol: "Barbero", detalle: "Su agenda, bloqueos y sus números" },
    ],
  });
});

// GET /api/publico/disponibilidad?barbero=cualquiera|<id>&fecha=AAAA-MM-DD → { horarios: ["10:00", …] }
rutasPublicas.get("/disponibilidad", async (req, res) => {
  const { barbero, fecha } = esquemaDisponibilidad.parse(req.query);
  if (!diasReservables().includes(fecha)) return res.json({ fecha, horarios: [] });
  const libres = libresDelDia(await cargarDia(fecha));
  const horarios = [...libres]
    .filter(([, ids]) => barbero === "cualquiera" || ids.includes(barbero))
    .map(([minutos]) => textoHora(minutos));
  res.json({ fecha, horarios });
});

// GET /api/publico/dias?barbero=cualquiera|<id> → [{ fecha, estado: "libre" | "completo" | "cerrado" }]
// Para marcar en la tira de días los que no tienen ningún horario libre
rutasPublicas.get("/dias", async (req, res) => {
  const barbero = esquemaBarberoElegido.parse(req.query.barbero);
  const dias = await cargarDias(diasReservables());
  res.json(
    dias.map((dia) => {
      if (!dia.horario) return { fecha: dia.fecha, estado: "cerrado" };
      const libres = [...libresDelDia(dia).values()].some((ids) => barbero === "cualquiera" || ids.includes(barbero));
      return { fecha: dia.fecha, estado: libres ? "libre" : "completo" };
    }),
  );
});

// POST /api/publico/turnos: reservar
rutasPublicas.post("/turnos", async (req, res) => {
  // Hasta 5 reservas cada 15 minutos desde la misma conexión, para que nadie llene la agenda con turnos falsos
  const clave = `reserva|${req.ip}`;
  if (await estaBloqueado(clave)) throw new ErrorConEstado(429, "Hiciste muchas reservas seguidas. Probá de nuevo en unos minutos.");
  const datos = esquemaReserva.parse(req.body);
  const turno = await reservar(datos, { origen: "web" });
  await sumarIntento(clave);
  const mail = await mailTurnoReservado(turno); // "enviado", "error" o "desactivado": la página lo usa para el mensaje
  res.status(201).json({ ...turnoParaCliente(turno), mail });
});

async function buscarPorCodigo(codigoCrudo) {
  const codigo = esquemaCodigo.parse(codigoCrudo);
  const turno = await db.turno.findUnique({
    where: { codigo },
    include: { barbero: { select: { nombre: true } }, servicio: { select: { nombre: true } } },
  });
  if (!turno) throw new ErrorConEstado(404, "No encontramos ese turno. Revisá el link del mail.");
  return turno;
}

// GET /api/publico/turnos/:codigo: ver un turno desde el link del mail
rutasPublicas.get("/turnos/:codigo", async (req, res) => {
  const turno = await buscarPorCodigo(req.params.codigo);
  res.json({ ...turnoParaCliente(turno), sePuedeCancelar: turno.estado === "reservado" && llegaConAnticipacion(turno.inicio) });
});

// POST /api/publico/turnos/:codigo/cancelar: el cliente cancela (hasta 1 hora antes)
rutasPublicas.post("/turnos/:codigo/cancelar", async (req, res) => {
  const turno = await buscarPorCodigo(req.params.codigo);
  if (turno.estado !== "reservado") throw new ErrorConEstado(409, "Este turno ya no está reservado.");
  if (!llegaConAnticipacion(turno.inicio)) {
    throw new ErrorConEstado(409, "Ya no se puede cancelar online: falta menos de 1 hora. Avisale a la barbería por WhatsApp.");
  }
  const cancelado = await db.turno.update({
    where: { id: turno.id },
    data: { estado: "cancelado", ocupa: null }, // ocupa = null libera el horario
    include: { barbero: { select: { nombre: true } }, servicio: { select: { nombre: true } } },
  });
  await mailTurnoCanceladoPorCliente(cancelado);
  res.json(turnoParaCliente(cancelado));
});
