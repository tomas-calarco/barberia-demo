// Panel > WhatsApp: las charlas del bot (todos los barberos) y la info del bot (solo el admin).
// Todo pasa por requiereSesion; la info del bot además por requiereAdmin.
// La cuenta pública de la demo (admin-demo) puede ver todo, pero el servidor no guarda la info del bot.
import { Router } from "express";
import { z } from "zod";
import { guardarInfoBot, leerInfoBot, LIMITES_INFO } from "../bot/info.js";
import { db } from "../db.js";
import { ErrorConEstado } from "../middlewares/errores.js";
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
  const lista = charlas.map(({ mensajes, atiendeId: _a, contacto: _c, ...c }) => ({ ...c, ultimo: mensajes[0] ?? null }));
  res.json({ charlas: lista, necesitanAtencion: lista.filter((c) => c.estado === "derivada").length });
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
