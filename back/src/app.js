import express from "express";
import { rutasSimulador } from "./bot/canales/simulador.js";
import { config } from "./config.js";
import { manejarErrores, noEncontrado } from "./middlewares/errores.js";
import { cabecerasSeguras, cors, exigirJson } from "./middlewares/seguridad.js";
import { rutasAdmin } from "./rutas/admin.js";
import { rutasCron } from "./rutas/cron.js";
import { rutasPanel } from "./rutas/panel.js";
import { rutasPublicas } from "./rutas/publico.js";
import { rutasWhatsapp } from "./rutas/whatsapp.js";

// La API armada, sin arrancar. La usan dos lugares:
// - src/servidor.js, que la levanta en tu compu (npm run dev)
// - api/index.js (en la raíz del repo), que la publica como función de Vercel
export const app = express();

app.disable("x-powered-by"); // no contar qué tecnología usamos
if (config.enProduccion) app.set("trust proxy", 1); // detrás del hosting, para ver la IP real (límite de intentos)

app.use(cabecerasSeguras);
app.use(cors);
app.use(exigirJson);
app.use(express.json({ limit: "20kb" }));

// Si alguien abre http://localhost:3000 en el navegador: esto es solo la API, la página es el front
app.get("/", (_req, res) => res.json({ ok: true, mensaje: "API de Barbería Oeste. La página se abre desde el front." }));
app.get("/api/salud", (_req, res) => res.json({ ok: true }));
app.use("/api/publico", rutasPublicas);
app.use("/api/chat", rutasSimulador); // el bot de WhatsApp, canal simulador
app.use("/api/panel/whatsapp", rutasWhatsapp); // antes que /api/panel, que es más general
app.use("/api/panel", rutasPanel);
app.use("/api/admin", rutasAdmin);
app.use("/api/cron", rutasCron);

app.use(noEncontrado);
app.use(manejarErrores);
