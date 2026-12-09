// Tareas automáticas que corre Vercel (ver "crons" en vercel.json).
import { timingSafeEqual } from "node:crypto";
import { Router } from "express";
import { config } from "../config.js";
import { db } from "../db.js";
import { reiniciarDemo } from "../demo/reiniciar.js";

export const rutasCron = Router();

// Vercel manda la clave CRON_SECRET en el encabezado Authorization; sin esa clave, no hace nada
function autorizado(req) {
  const secreto = config.secretoCron;
  const recibido = Buffer.from(String(req.get("authorization") ?? ""));
  const esperado = Buffer.from(`Bearer ${secreto}`);
  return Boolean(secreto) && recibido.length === esperado.length && timingSafeEqual(recibido, esperado);
}

// GET /api/cron/reiniciar-demo: cada noche deja la demo como recién instalada (solo con MODO_DEMO=true)
rutasCron.get("/reiniciar-demo", async (req, res) => {
  if (!autorizado(req)) return res.status(401).json({ error: "No autorizado." });
  if (!config.modoDemo) return res.json({ ok: true, mensaje: "No es una demo: no se reinicia nada." });
  res.json({ ok: true, ...(await reiniciarDemo(db)) });
});
