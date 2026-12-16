// Conexión con la IA que redacta las respuestas del bot. Se llama SOLO desde el servidor: la clave nunca llega al navegador.
// El resto del bot no sabe qué IA se usa: si mañana se cambia de proveedor, se agrega otra función acá y se elige con IA_PROVEEDOR.
import { config } from "../config.js";

const ESPERA_MAXIMA_MS = 15_000; // lo máximo que se espera cada pedido a la IA
const ESPERA_TOTAL_MS = 30_000; // y todo el mensaje, con reintentos y herramientas. Después, modo respaldo
const ESPERA_CARRERA_MS = 1_500; // si el modelo principal no contestó en este tiempo, se le pide también al de respaldo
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
// textoListo(): si una herramienta ya dejó escrita la respuesta para el cliente, se usa esa y no se le pide otra a la IA.
// Devuelve { texto }.
export async function pedirRespuesta({ instrucciones, historial, herramientas = [], ejecutar, textoListo = () => null }) {
  if (!config.ia.activa) throw new ErrorIA("sin_clave");
  if (config.ia.proveedor === "gemini") return pedirAGemini({ instrucciones, historial, herramientas, ejecutar, textoListo });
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

async function llamarAGemini(cuerpo, modelo, limite, corte) {
  const queda = limite - Date.now();
  if (queda < 500) throw new ErrorIA("demora", "se terminó el tiempo para este mensaje");
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent`;
  let respuesta;
  try {
    respuesta = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": config.ia.clave },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.any([corte, AbortSignal.timeout(Math.min(ESPERA_MAXIMA_MS, queda))]),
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

// Google a veces responde "saturado" (503) o tarda 10 segundos en algo que suele tardar 1. Los dos modelos no se
// traban a la vez, así que se usan en carrera: si el principal falla, o no contestó en ESPERA_CARRERA_MS, se le pide
// lo mismo al de respaldo y gana el primero que responde. Si fallan los dos, hay un último intento con el principal.
// (Cada modelo tiene su propio cupo gratis.)
function llamarEnCarrera(cuerpo, limite) {
  const modelos = [config.ia.modelo, config.ia.modeloRespaldo || config.ia.modelo, config.ia.modelo];
  return new Promise((resolve, reject) => {
    const cortes = [];
    const sinCupo = new Set();
    let siguiente = 0;
    let activos = 0;
    let terminado = false;
    let reloj;
    const terminar = (avisar, valor) => {
      terminado = true;
      clearTimeout(reloj);
      cortes.forEach((c) => c.abort()); // el que perdió la carrera ya no hace falta
      avisar(valor);
    };
    const lanzar = () => {
      clearTimeout(reloj);
      if (terminado) return;
      const modelo = modelos[siguiente++];
      const corte = new AbortController();
      cortes.push(corte);
      activos++;
      if (siguiente === 1) reloj = setTimeout(lanzar, ESPERA_CARRERA_MS);
      llamarAGemini(cuerpo, modelo, limite, corte.signal).then(
        (datos) => !terminado && terminar(resolve, datos),
        (error) => {
          activos--;
          if (terminado) return;
          if (error.motivo === "cuota") sinCupo.add(modelo);
          const sirveReintentar = ["ocupada", "cuota", "red"].includes(error.motivo) && siguiente < modelos.length && !sinCupo.has(modelos[siguiente]);
          if (sirveReintentar && siguiente === 1) {
            console.warn(`Reintentando la IA: ${error.message}`);
            lanzar();
          } else if (!activos) {
            if (!sirveReintentar) return terminar(reject, error);
            console.warn(`Reintentando la IA: ${error.message}`);
            reloj = setTimeout(lanzar, 800);
          }
        },
      );
    };
    lanzar();
  });
}

async function pedirAGemini({ instrucciones, historial, herramientas, ejecutar, textoListo }) {
  const contenidos = aContenidosGemini(historial);
  const limite = Date.now() + ESPERA_TOTAL_MS;
  for (let vuelta = 0; vuelta < MAX_VUELTAS; vuelta++) {
    const datos = await llamarEnCarrera({
      systemInstruction: { parts: [{ text: instrucciones }] },
      contents: contenidos,
      ...(herramientas.length ? { tools: [{ functionDeclarations: herramientas }] } : {}),
      generationConfig: { temperature: 0.3, maxOutputTokens: 1024 },
    }, limite);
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
    if (textoListo()) return { texto: textoListo() };
    contenidos.push({ role: "user", parts: respuestas });
  }
  throw new ErrorIA("vacia", "demasiadas herramientas seguidas");
}
