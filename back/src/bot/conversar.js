// El corazón del bot: recibe el mensaje de un cliente por cualquier canal (el simulador hoy, WhatsApp real mañana),
// lo guarda, decide quién responde (la IA, el modo respaldo o nadie si la charla la tiene un barbero) y guarda la respuesta.
import { config } from "../config.js";
import { db } from "../db.js";
import { armarInstrucciones } from "./contexto.js";
import { crearEjecutor, DECLARACIONES } from "./herramientas.js";
import { ErrorIA, pedirRespuesta } from "./ia.js";
import { leerInfoBot } from "./info.js";
import { BOTONES, detectarTema, responderSinIA } from "./respaldo.js";
import { hayCupoDeIA } from "./uso.js";

export const MAX_LARGO_MENSAJE = 500; // los mensajes más largos se recortan
export const AVISO_DERIVADA = "Te pasamos con una persona";
const MENSAJES_PARA_LA_IA = 12; // solo los últimos: menos uso de la IA y menos lugar para trucos largos

const DATOS_MENSAJE = { id: true, autor: true, texto: true, tarjeta: true, creado: true, barbero: { select: { nombre: true } } };

export const mensajeParaCliente = (m) => ({ id: m.id, autor: m.autor, texto: m.texto, tarjeta: m.tarjeta ?? null, creado: m.creado, barbero: m.barbero?.nombre ?? null });

// La charla tal como la ve el cliente. Si todavía no escribió nada, solo la bienvenida (no se guarda nada hasta el primer mensaje).
export async function verCharla({ canal, contacto }) {
  const charla = await db.charla.findUnique({
    where: { canal_contacto: { canal, contacto } },
    // Los últimos 200: se piden del más nuevo al más viejo y después se dan vuelta
    include: { mensajes: { orderBy: [{ creado: "desc" }, { id: "desc" }], take: 200, select: DATOS_MENSAJE }, atiende: { select: { nombre: true } } },
  });
  if (!charla) {
    const { bienvenida } = await leerInfoBot(db);
    return { estado: "bot", atiende: null, mensajes: [{ id: 0, autor: "bot", texto: bienvenida, creado: new Date(), barbero: null }], botones: BOTONES };
  }
  return { estado: charla.estado, atiende: charla.atiende?.nombre ?? null, mensajes: charla.mensajes.reverse().map(mensajeParaCliente), botones: charla.estado === "bot" ? BOTONES : [] };
}

async function guardar(charlaId, autor, texto, tarjeta) {
  return db.mensaje.create({ data: { charlaId, autor, texto, ...(tarjeta ? { tarjeta } : {}) }, select: DATOS_MENSAJE });
}

// Devuelve { estado, modo: "ia" | "respaldo" | "pausa", nuevos: [mensajes], botones }
// ip: para el límite de reservas por conexión (el mismo que la página)
export async function recibirMensaje({ canal, contacto, texto, ip }) {
  const limpio = texto.trim().slice(0, MAX_LARGO_MENSAJE);

  // La primera vez se crea la charla con la bienvenida, así el panel ve la charla completa
  let charla = await db.charla.findUnique({ where: { canal_contacto: { canal, contacto } } });
  if (!charla) {
    const { bienvenida } = await leerInfoBot(db);
    charla = await db.charla.upsert({ where: { canal_contacto: { canal, contacto } }, update: {}, create: { canal, contacto } });
    if (!(await db.mensaje.count({ where: { charlaId: charla.id } }))) await guardar(charla.id, "bot", bienvenida);
  }

  const delCliente = await guardar(charla.id, "cliente", limpio);
  await db.charla.update({ where: { id: charla.id }, data: { ultimoMensaje: delCliente.creado, noLeidos: { increment: 1 } } });

  // Si la charla la tiene un barbero (o espera a uno), el bot no contesta
  if (charla.estado !== "bot") return { estado: charla.estado, modo: "pausa", nuevos: [mensajeParaCliente(delCliente)], botones: [] };

  let respuesta;
  let hecho = null; // si en este mensaje se reservó o canceló algo
  let modo = "ia";
  // "Hablar con una persona" se resuelve siempre sin IA: es un botón y tiene que andar aunque la IA no
  if (detectarTema(limpio) === "persona" && limpio.length < 60) {
    respuesta = await responderSinIA(db, limpio, { charla });
    modo = "respaldo";
  } else {
    const ejecutor = crearEjecutor({ charla, ip, mensajeId: delCliente.id });
    try {
      if (config.ia.activa && !(await hayCupoDeIA())) throw new ErrorIA("tope", "se llegó al tope diario de la demo");
      const anteriores = await db.mensaje.findMany({
        where: { charlaId: charla.id, autor: { in: ["cliente", "bot", "barbero"] } },
        orderBy: { creado: "desc" },
        take: MENSAJES_PARA_LA_IA,
        select: { autor: true, texto: true },
      });
      const historial = anteriores.reverse().map((m) => ({ rol: m.autor === "cliente" ? "cliente" : "bot", texto: m.texto }));
      const { texto: delBot } = await pedirRespuesta({ instrucciones: await armarInstrucciones(db), historial, herramientas: DECLARACIONES, ejecutar: ejecutor.ejecutar });
      respuesta = { texto: delBot.slice(0, 2000), derivar: ejecutor.resultado.derivar, botones: ejecutor.resultado.botones, tarjeta: ejecutor.resultado.tarjeta };
    } catch (error) {
      if (!(error instanceof ErrorIA)) throw error;
      if (error.motivo !== "sin_clave") console.warn(`Bot en modo respaldo: ${error.message}`);
      // Si la IA alcanzó a reservar o cancelar antes de fallar, eso quedó hecho: se avisa sin repetirlo
      hecho = ejecutor.resultado.reservas ? "Tu turno quedó reservado ✅" : ejecutor.resultado.cancelaciones ? "Tu turno quedó cancelado ✅" : null;
      respuesta = hecho ? { texto: hecho, derivar: ejecutor.resultado.derivar, tarjeta: ejecutor.resultado.tarjeta } : await responderSinIA(db, limpio, { charla });
      modo = "respaldo";
      // Si la IA se cortó antes de mostrar el resumen, el cliente no vio la pregunta: un "sí" ahora no confirma nada
      if (!hecho) await db.charla.update({ where: { id: charla.id }, data: { pendiente: null } });
    }
    hecho ??= ejecutor.resultado.reservas || ejecutor.resultado.cancelaciones ? "si" : null;
  }

  // Mientras la IA pensaba, un barbero pudo tomar la charla: en ese caso no se la sacamos y el bot se calla
  // (salvo que ya haya reservado o cancelado algo: eso el cliente lo tiene que saber).
  const { count: sigueElBot } = await db.charla.updateMany({
    where: { id: charla.id, estado: "bot" },
    data: { estado: respuesta.derivar ? "derivada" : "bot", ultimoMensaje: new Date() },
  });
  if (!sigueElBot) {
    const actual = await db.charla.findUnique({ where: { id: charla.id }, select: { estado: true } });
    const nuevos = [mensajeParaCliente(delCliente)];
    if (hecho) nuevos.push(mensajeParaCliente(await guardar(charla.id, "bot", respuesta.texto, respuesta.tarjeta)));
    return { estado: actual?.estado ?? "bot", modo: "pausa", nuevos, botones: [] };
  }

  const nuevos = [mensajeParaCliente(delCliente), mensajeParaCliente(await guardar(charla.id, "bot", respuesta.texto, respuesta.tarjeta))];
  let estado = "bot";
  if (respuesta.derivar) {
    estado = "derivada";
    nuevos.push(mensajeParaCliente(await guardar(charla.id, "sistema", AVISO_DERIVADA)));
  }
  return { estado, modo, nuevos, botones: estado === "bot" ? (respuesta.botones?.length ? respuesta.botones : BOTONES) : [] };
}
