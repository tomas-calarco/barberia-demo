// Lee la configuración de las variables de entorno.
// En tu compu salen del archivo .env (que nunca se sube a GitHub); en Vercel, de las variables
// cargadas en el panel del proyecto (ahí no hay archivo .env).
// Si falta algo importante, el servidor no arranca y avisa qué falta.

function obligatoria(nombre) {
  const valor = process.env[nombre];
  if (!valor) {
    console.error(`Falta la variable de entorno ${nombre}. En tu compu: copiá .env.example a .env y completala. En Vercel: cargala en Settings > Environment Variables.`);
    process.exit(1);
  }
  return valor;
}

const secreto = obligatoria("SESSION_SECRET");
if (secreto.length < 32) {
  console.error("SESSION_SECRET tiene que tener al menos 32 caracteres. Mirá el README para generar uno.");
  process.exit(1);
}

obligatoria("DATABASE_URL"); // la usa Prisma directamente

// Mails (Brevo). Son opcionales: si falta la clave o el remitente, los turnos andan igual y los mails no se mandan.
const claveBrevo = process.env.BREVO_API_KEY || "";
const remitente = process.env.MAIL_REMITENTE || "";
if (!claveBrevo || !remitente) {
  console.warn("Mails desactivados: faltan BREVO_API_KEY o MAIL_REMITENTE (ver README).");
}

// IA del bot de WhatsApp. Opcional: sin clave, el bot igual responde, con botones y palabras clave (modo respaldo).
const proveedorIA = process.env.IA_PROVEEDOR || "gemini"; // por ahora solo "gemini"; se puede sumar otra IA en src/bot/ia.js
const claveIA = process.env.GEMINI_API_KEY?.trim() || "";
if (!claveIA) console.warn("Bot sin IA: falta GEMINI_API_KEY. El bot responde solo con botones (ver README).");

// Un tope escrito en las variables de entorno; si falta o no es un número, usa el de siempre
function tope(nombre, porDefecto) {
  const valor = Number.parseInt(process.env[nombre] ?? "", 10);
  return Number.isInteger(valor) && valor >= 0 ? valor : porDefecto;
}

export const config = {
  puerto: Number(process.env.PORT) || 3000,
  urlFront: obligatoria("FRONT_URL"),
  secretoSesion: secreto,
  // En Vercel siempre es producción (Vercel define la variable VERCEL): cookie solo por HTTPS y trust proxy
  mails: { activos: Boolean(claveBrevo && remitente), claveBrevo, remitente }, // el remitente tiene que estar verificado en Brevo
  // Modo demo: muestra las cuentas de prueba en la página y permite el reinicio nocturno. En una barbería real va en false.
  modoDemo: process.env.MODO_DEMO === "true",
  demo: { admin: process.env.ADMIN_DEMO_PASSWORD || "", barbero: process.env.BARBERO_DEMO_PASSWORD || "" },
  // Clave del cron de Vercel que reinicia la demo cada noche (sin clave, esa ruta no hace nada)
  secretoCron: process.env.CRON_SECRET || "",
  ia: {
    activa: Boolean(claveIA),
    proveedor: proveedorIA,
    clave: claveIA,
    modelo: process.env.GEMINI_MODELO || "gemini-3.5-flash-lite", // modelo rápido y barato del nivel gratis de Google AI Studio
    modeloRespaldo: process.env.GEMINI_MODELO_RESPALDO || "gemini-3.1-flash-lite", // si el principal está saturado o sin cupo
  },
  // Topes por día del bot (ver src/bot/uso.js). En la demo, 20 mensajes por visitante y se muestra cuántos quedan.
  // En una barbería real el tope es alto y no se muestra: solo frena abusos.
  bot: { mostrarTope: process.env.MODO_DEMO === "true", topeVisitante: tope("BOT_TOPE_VISITANTE", process.env.MODO_DEMO === "true" ? 20 : 200), topeDiario: tope("BOT_TOPE_DIARIO", 500) },
  enProduccion: process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL),
};
