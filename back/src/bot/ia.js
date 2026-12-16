// Conexión con la IA que redacta las respuestas del bot. Se llama SOLO desde el servidor: la clave nunca llega al navegador.
// El resto del bot no sabe qué IA se usa: si mañana se cambia de proveedor, se agrega otra función acá y se elige con IA_PROVEEDOR.
import { config } from "../config.js";

const ESPERA_MAXIMA_MS = 15_000; // lo máximo que se espera cada pedido a la IA
const ESPERA_TOTAL_MS = 30_000; // y todo el mensaje, con reintentos y herramientas. Después, modo respaldo
const MAX_VUELTAS = 5; // cuántas veces seguidas puede pedir herramientas en un mismo mensaje

export class ErrorIA extends Error {
  // motivo: "sin_clave" | "cuota" (se terminó el uso gratis) | "ocupada" (Google saturado, error 500/503) |
  //         "rechazo" (clave o modelo inválido) | "red" | "demora" | "vacia" | "tope" (límite diario nuestro)
  constructor(motivo, detalle) {
    super(`IA: ${motivo}${detalle ? ` (${detalle})` : ""}`);
    this.motivo = motivo;
  }
}

// historial: [{ rol: "cliente" | "bot", texto }] del más viejo al más nuevo.
// herramientas: las declaraciones que puede pedir; ejecutar(nombre, args) las corre en el servidor.
// Devuelve { texto }.
export async function pedirRespuesta({ instrucciones, historial, herramientas = [], ejecutar }) {
  if (!config.ia.activa) throw new ErrorIA("sin_clave");
  if (config.ia.proveedor === "gemini") return pedirAGemini({ instrucciones, historial, herramientas, ejecutar });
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

async function llamarAGemini(cuerpo, modelo, limite) {
  const queda = limite - Date.now();
  if (queda < 500) throw new ErrorIA("demora", "se terminó el tiempo para este mensaje");
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent`;
  let respuesta;
  try {
    respuesta = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": config.ia.clave },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(Math.min(ESPERA_MAXIMA_MS, queda)),
    });
  } catch (error) {
    throw new ErrorIA("red", error.name);
  }
  const datos = await respuesta.json().catch(() => null);
  if (!respuesta.ok) {
    // Nunca se muestra el detalle al cliente; queda en el registro del servidor (sin la clave)
    const motivo = respuesta.status === 429 ? "cuota" : respuesta.status >= 500 ? "ocupada" : "rechazo";
    throw new ErrorIA(motivo, `${modelo}: ${respuesta.status} ${datos?.error?.status ?? ""}`.trim());
  }
  return datos;
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

// Google a veces responde "saturado" (503) por unos segundos, o se termina el cupo gratis de un modelo.
// Antes de pasar al modo respaldo: se reintenta una vez el mismo modelo y después se prueba el modelo de respaldo
// (cada modelo tiene su propio cupo gratis). El de respaldo solo al empezar, antes de que haya pedido herramientas.
async function llamarConReintentos(cuerpo, { primeraVuelta, limite }) {
  const intentos = [config.ia.modelo, config.ia.modelo, ...(primeraVuelta && config.ia.modeloRespaldo ? [config.ia.modeloRespaldo] : [])];
  let ultimo;
  for (let i = 0; i < intentos.length; i++) {
    try {
      return await llamarAGemini(cuerpo, intentos[i], limite);
    } catch (error) {
      ultimo = error;
      if (!["ocupada", "cuota", "red"].includes(error.motivo)) throw error;
      if (error.motivo === "cuota" && intentos[i + 1] === intentos[i]) i++; // con el cupo terminado no sirve reintentar el mismo
      console.warn(`Reintentando la IA: ${error.message}`);
      await esperar(800);
    }
  }
  throw ultimo;
}

async function pedirAGemini({ instrucciones, historial, herramientas, ejecutar }) {
  const contenidos = aContenidosGemini(historial);
  const limite = Date.now() + ESPERA_TOTAL_MS;
  for (let vuelta = 0; vuelta < MAX_VUELTAS; vuelta++) {
    const datos = await llamarConReintentos({
      systemInstruction: { parts: [{ text: instrucciones }] },
      contents: contenidos,
      ...(herramientas.length ? { tools: [{ functionDeclarations: herramientas }] } : {}),
      generationConfig: { temperature: 0.3, maxOutputTokens: 1024 },
    }, { primeraVuelta: vuelta === 0, limite });
    const partes = datos?.candidates?.[0]?.content?.parts ?? [];
    const pedidos = partes.filter((p) => p.functionCall);

    if (!pedidos.length) {
      const texto = partes.map((p) => p.text ?? "").join("").trim();
      if (!texto) throw new ErrorIA("vacia", datos?.candidates?.[0]?.finishReason);
      return { texto };
    }

    // La IA pidió herramientas: se ejecutan en el servidor y se le devuelve el resultado.
    // Las partes van tal cual (Gemini necesita sus "firmas" para seguir el razonamiento).
    contenidos.push({ role: "model", parts: partes });
    const respuestas = [];
    for (const { functionCall } of pedidos) {
      const resultado = await ejecutar(functionCall.name, functionCall.args);
      respuestas.push({ functionResponse: { name: functionCall.name, response: resultado } });
    }
    contenidos.push({ role: "user", parts: respuestas });
  }
  throw new ErrorIA("vacia", "demasiadas herramientas seguidas");
}
