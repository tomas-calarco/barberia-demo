// Canal "simulador": el chat de prueba de la página (/chat). Cada visitante tiene un código al azar
// que guarda su navegador ("contacto"); con ese código ve solo su charla.
// El código lo crea el servidor (24 bytes al azar): nadie puede adivinar el de otro visitante.
// Para WhatsApp real se agrega otro canal (otro archivo acá) que recibe los mensajes de Meta y llama a recibirMensaje igual.
import { randomBytes } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { config } from "../../config.js";
import { ErrorConEstado } from "../../middlewares/errores.js";
import { MAX_LARGO_MENSAJE, recibirMensaje, verCharla } from "../conversar.js";
import { limpiarTexto } from "../texto.js";
import { gastarMensaje, mensajesQueQuedan } from "../uso.js";

export const rutasSimulador = Router();

// El contador se muestra solo en la demo; en una barbería real va null y la página no lo dibuja
const paraMostrar = (quedan) => (config.bot.mostrarTope ? quedan : null);

const esquemaContacto = z.string().regex(/^[A-Za-z0-9_-]{32}$/, "Código de charla inválido.");

// POST /api/chat → { contacto }: empezar una charla nueva
rutasSimulador.post("/", (_req, res) => {
  res.status(201).json({ contacto: randomBytes(24).toString("base64url") });
});
const esquemaMensaje = z.object({
  // Se aceptan hasta el doble y se recorta: así un mensaje apenas largo no da error
  texto: z.string({ error: "Escribí un mensaje." }).transform(limpiarTexto).pipe(z.string().trim().min(1, "Escribí un mensaje.").max(MAX_LARGO_MENSAJE * 2, "El mensaje es muy largo.")),
});

// GET /api/chat/:contacto → { estado, atiende, mensajes, botones, quedan }
rutasSimulador.get("/:contacto", async (req, res) => {
  const contacto = esquemaContacto.parse(req.params.contacto);
  const [charla, quedan] = await Promise.all([verCharla({ canal: "simulador", contacto }), mensajesQueQuedan(req.ip)]);
  res.json({ ...charla, quedan: paraMostrar(quedan) });
});

// POST /api/chat/:contacto/mensajes { texto } → { estado, modo, nuevos, botones, quedan }
// Cada mensaje gasta uno del tope diario del visitante (429 cuando no le quedan)
rutasSimulador.post("/:contacto/mensajes", async (req, res) => {
  const contacto = esquemaContacto.parse(req.params.contacto);
  const { texto } = esquemaMensaje.parse(req.body);
  const quedan = await gastarMensaje(req.ip);
  if (quedan === null) throw new ErrorConEstado(429, "Llegaste al tope de mensajes de hoy. Mañana podés seguir.");
  res.json({ ...(await recibirMensaje({ canal: "simulador", contacto, texto, ip: req.ip })), quedan: paraMostrar(quedan) });
});
