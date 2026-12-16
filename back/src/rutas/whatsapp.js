// Panel > WhatsApp: las charlas del bot (todos los barberos) y la info del bot (solo el admin).
// Todo pasa por requiereSesion; la info del bot además por requiereAdmin.
// La cuenta pública de la demo (admin-demo) puede ver todo, pero el servidor no guarda la info del bot.
import { Router } from "express";
import { z } from "zod";
import { AVISO_DERIVADA } from "../bot/conversar.js";
import { guardarInfoBot, leerInfoBot, LIMITES_INFO } from "../bot/info.js";
import { puedeResponderEnDemo, usoDeIAHoy } from "../bot/uso.js";
import { db } from "../db.js";
import { ErrorConEstado } from "../middlewares/errores.js";
import { esquemaId } from "../validaciones.js";
import { exigeContrasenaPropia, requiereAdmin, requiereSesion } from "../middlewares/requiere-sesion.js";

export const rutasWhatsapp = Router();
rutasWhatsapp.use(requiereSesion, exigeContrasenaPropia);

// ---------- Charlas ----------

// GET /api/panel/whatsapp/charlas: la lista, con las que necesitan atención primero
rutasWhatsapp.get("/charlas", async (_req, res) => {
  const charlas = await db.charla.findMany({
    orderBy: { ultimoMensaje: "desc" },
    take: 100,
    include: {
      atiende: { select: { id: true, nombre: true } },
      mensajes: { orderBy: { creado: "desc" }, take: 1, select: { texto: true, autor: true, creado: true } },
    },
  });
  const lista = charlas.map(({ mensajes, atiendeId: _a, contacto: _c, pendiente: _p, ...c }) => ({ ...c, ultimo: mensajes[0] ?? null }));
  res.json({ charlas: lista, necesitanAtencion: lista.filter((c) => c.estado === "derivada").length });
});

// GET /api/panel/whatsapp/resumen: para el contador del menú
rutasWhatsapp.get("/resumen", async (_req, res) => {
  res.json({ necesitanAtencion: await db.charla.count({ where: { estado: "derivada" } }) });
});

const DATOS_MENSAJE = { id: true, autor: true, texto: true, tarjeta: true, creado: true, barbero: { select: { nombre: true } } };
const mensajeParaPanel = (m) => ({ id: m.id, autor: m.autor, texto: m.texto, tarjeta: m.tarjeta ?? null, creado: m.creado, barbero: m.barbero?.nombre ?? null });

async function buscarCharla(idCrudo) {
  const id = esquemaId.parse(idCrudo);
  const charla = await db.charla.findUnique({ where: { id } });
  if (!charla) throw new ErrorConEstado(404, "Esa charla ya no existe (la demo se reinicia cada noche).");
  return charla;
}

async function charlaParaPanel(id) {
  const c = await db.charla.findUnique({
    where: { id },
    include: { atiende: { select: { id: true, nombre: true } }, mensajes: { orderBy: [{ creado: "desc" }, { id: "desc" }], take: 300, select: DATOS_MENSAJE } },
  });
  return { id: c.id, canal: c.canal, nombre: c.nombre, celular: c.celular, estado: c.estado, atiende: c.atiende, creado: c.creado, mensajes: c.mensajes.reverse().map(mensajeParaPanel) };
}

// Avisos que ve el cliente en la charla ("Martín se sumó a la charla")
const avisar = (charlaId, texto) => db.mensaje.create({ data: { charlaId, autor: "sistema", texto } });

// Un barbero toma la charla: el bot queda en pausa en esta charla
async function tomar(charla, barbero) {
  if (charla.estado === "humano" && charla.atiendeId === barbero.id) return;
  await avisar(charla.id, `${barbero.nombre} se sumó a la charla`);
  await db.charla.update({ where: { id: charla.id }, data: { estado: "humano", atiendeId: barbero.id, pendiente: null, ultimoMensaje: new Date() } });
}

// GET /api/panel/whatsapp/charlas/:id: la charla completa. Abrirla marca sus mensajes como leídos.
rutasWhatsapp.get("/charlas/:id", async (req, res) => {
  const charla = await buscarCharla(req.params.id);
  if (charla.noLeidos) await db.charla.update({ where: { id: charla.id }, data: { noLeidos: 0 } });
  res.json(await charlaParaPanel(charla.id));
});

const esquemaRespuesta = z.object({
  texto: z.string({ error: "Escribí un mensaje." }).trim().min(1, "Escribí un mensaje.").max(1000, "Máximo 1000 caracteres."),
});

// POST /api/panel/whatsapp/charlas/:id/mensajes { texto }: el barbero responde (y toma la charla si no la tenía)
rutasWhatsapp.post("/charlas/:id/mensajes", async (req, res) => {
  const { texto } = esquemaRespuesta.parse(req.body);
  const charla = await buscarCharla(req.params.id);
  if (req.barbero.cuentaDemo && !(await puedeResponderEnDemo(req.ip))) throw new ErrorConEstado(429, "Llegaste al tope de respuestas de hoy en la demo.");
  await tomar(charla, req.barbero);
  await db.mensaje.create({ data: { charlaId: charla.id, autor: "barbero", barberoId: req.barbero.id, texto } });
  await db.charla.update({ where: { id: charla.id }, data: { ultimoMensaje: new Date(), noLeidos: 0 } });
  res.json(await charlaParaPanel(charla.id));
});

// POST /api/panel/whatsapp/charlas/:id/tomar: "Responder yo"
rutasWhatsapp.post("/charlas/:id/tomar", async (req, res) => {
  const charla = await buscarCharla(req.params.id);
  await tomar(charla, req.barbero);
  res.json(await charlaParaPanel(charla.id));
});

// POST /api/panel/whatsapp/charlas/:id/devolver: "Devolver al bot"
rutasWhatsapp.post("/charlas/:id/devolver", async (req, res) => {
  const charla = await buscarCharla(req.params.id);
  if (charla.estado !== "bot") {
    await avisar(charla.id, "La charla volvió al asistente");
    await db.charla.update({ where: { id: charla.id }, data: { estado: "bot", atiendeId: null, pendiente: null, ultimoMensaje: new Date() } });
  }
  res.json(await charlaParaPanel(charla.id));
});

// ---------- Números del bot (solo admin) ----------

// GET /api/panel/whatsapp/numeros (en la demo, cuentan desde el último reinicio de la noche)
rutasWhatsapp.get("/numeros", requiereAdmin, async (_req, res) => {
  const [charlas, mensajes, turnos, cancelados, derivadas, ia] = await Promise.all([
    db.charla.count(),
    db.mensaje.count({ where: { autor: "cliente" } }),
    db.turno.count({ where: { origen: "bot" } }),
    db.turno.count({ where: { origen: "bot", estado: "cancelado" } }),
    db.charla.count({ where: { mensajes: { some: { autor: "sistema", texto: AVISO_DERIVADA } } } }),
    usoDeIAHoy(),
  ]);
  res.json({ charlas, mensajes, turnos, cancelados, derivadas, ia });
});

// ---------- Info del bot (solo admin) ----------

const campo = (max, obligatorio = true) => {
  const base = z.string({ error: "Tiene que ser texto." }).trim().max(max, `Máximo ${max} caracteres.`);
  return obligatorio ? base.min(1, "Es obligatorio.") : base;
};

const esquemaInfoBot = z.object({
  bienvenida: campo(LIMITES_INFO.bienvenida),
  direccion: campo(LIMITES_INFO.direccion),
  mediosPago: campo(LIMITES_INFO.mediosPago),
  politicas: campo(LIMITES_INFO.politicas, false),
  faq: campo(LIMITES_INFO.faq, false),
});

rutasWhatsapp.get("/info", requiereAdmin, async (_req, res) => {
  res.json(await leerInfoBot(db));
});

rutasWhatsapp.put("/info", requiereAdmin, async (req, res) => {
  const datos = esquemaInfoBot.parse(req.body);
  // Se valida primero, así en la demo igual se ven los errores del formulario
  if (req.barbero.cuentaDemo) {
    throw new ErrorConEstado(403, "Disponible en la versión oficial. En la demo podés probar todo, pero los cambios no se guardan.");
  }
  res.json(await guardarInfoBot(db, datos));
});
