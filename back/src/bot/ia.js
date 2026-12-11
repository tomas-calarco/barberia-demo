// Conexión con la IA que redacta las respuestas del bot. Se llama SOLO desde el servidor: la clave nunca llega al navegador.
// El resto del bot no sabe qué IA se usa: si mañana se cambia de proveedor, se agrega otra función acá y se elige con IA_PROVEEDOR.
import { config } from "../config.js";

const ESPERA_MAXIMA_MS = 20_000; // si la IA tarda más, el bot contesta con el modo respaldo

export class ErrorIA extends Error {
  // motivo: "sin_clave" | "cuota" (se terminó el uso gratis) | "rechazo" (clave o modelo inválido) | "red" | "vacia"
  constructor(motivo, detalle) {
    super(`IA: ${motivo}${detalle ? ` (${detalle})` : ""}`);
    this.motivo = motivo;
  }
}

// historial: [{ rol: "cliente" | "bot", texto }] del más viejo al más nuevo. Devuelve { texto }.
export async function pedirRespuesta({ instrucciones, historial }) {
  if (!config.ia.activa) throw new ErrorIA("sin_clave");
  if (config.ia.proveedor === "gemini") return pedirAGemini({ instrucciones, historial });
  throw new ErrorIA("rechazo", `proveedor desconocido: ${config.ia.proveedor}`);
}

// ---------- Gemini (Google AI Studio), por su API REST: no hace falta instalar ninguna librería ----------

function aContenidosGemini(historial) {
  const contenidos = [];
  for (const { rol, texto } of historial) {
    const role = rol === "cliente" ? "user" : "model";
    const anterior = contenidos.at(-1);
    if (anterior?.role === role) anterior.parts[0].text += `\n${texto}`; // dos mensajes seguidos del mismo lado van juntos
    else contenidos.push({ role, parts: [{ text: texto }] });
  }
  while (contenidos[0]?.role === "model") contenidos.shift(); // Gemini quiere que la charla empiece con el cliente
  return contenidos;
}

async function pedirAGemini({ instrucciones, historial }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.ia.modelo)}:generateContent`;
  let respuesta;
  try {
    respuesta = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": config.ia.clave },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: instrucciones }] },
        contents: aContenidosGemini(historial),
        generationConfig: { temperature: 0.4, maxOutputTokens: 1024 },
      }),
      signal: AbortSignal.timeout(ESPERA_MAXIMA_MS),
    });
  } catch (error) {
    throw new ErrorIA("red", error.name);
  }
  const datos = await respuesta.json().catch(() => null);
  if (!respuesta.ok) {
    // Nunca se muestra el detalle al cliente; queda en el registro del servidor (sin la clave)
    throw new ErrorIA(respuesta.status === 429 ? "cuota" : "rechazo", `${respuesta.status} ${datos?.error?.status ?? ""}`.trim());
  }
  const texto = datos?.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("").trim();
  if (!texto) throw new ErrorIA("vacia", datos?.candidates?.[0]?.finishReason);
  return { texto };
}
