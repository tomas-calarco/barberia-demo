// Topes de uso del bot: cuántos mensajes puede mandar cada visitante por día y cuántos responde la IA en total.
// Se cuentan en la base (tabla Intento) y en el servidor: borrar los datos del navegador o tocar
// "Empezar de nuevo" no reinicia la cuenta.
import { isIPv6 } from "node:net";
import { config } from "../config.js";
import { db } from "../db.js";
import { hoyLocal } from "../turnos/tiempo.js";

const UN_DIA_MS = 24 * 60 * 60 * 1000;

// El visitante se reconoce por su conexión. En IPv6 cada casa tiene millones de direcciones que
// empiezan igual: se usan solo los primeros 4 grupos, así cambiar de dirección no da más mensajes.
export function redDe(ip = "") {
  const v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (v4) return v4[1];
  if (!isIPv6(ip)) return ip;
  const [inicio, fin] = ip.split("%")[0].split("::");
  const grupos = inicio ? inicio.split(":") : [];
  if (fin !== undefined) {
    const finales = fin ? fin.split(":") : [];
    while (grupos.length + finales.length < 8) grupos.push("0");
    grupos.push(...finales);
  }
  return grupos.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(":");
}

const claveVisitante = (ip) => `chat|${hoyLocal(new Date())}|${redDe(ip)}`;
const claveIA = () => `ia|${hoyLocal(new Date())}`;

// Suma 1 si todavía no llegó al tope, en una sola consulta (dos mensajes a la vez no pueden pasarse).
// Devuelve la cuenta nueva, o null si ya estaba en el tope.
export async function sumarHasta(clave, tope) {
  if (tope <= 0) return null;
  const hasta = new Date(Date.now() + UN_DIA_MS);
  const filas = await db.$queryRaw`
    INSERT INTO "Intento" ("clave", "cantidad", "hasta") VALUES (${clave}, 1, ${hasta})
    ON CONFLICT ("clave") DO UPDATE SET "cantidad" = "Intento"."cantidad" + 1
    WHERE "Intento"."cantidad" < ${tope}
    RETURNING "cantidad"`;
  return filas[0]?.cantidad ?? null;
}

const leer = async (clave) => (await db.intento.findUnique({ where: { clave } }))?.cantidad ?? 0;

// Cuántos mensajes le quedan hoy al visitante
export async function mensajesQueQuedan(ip) {
  return Math.max(0, config.bot.topeVisitante - (await leer(claveVisitante(ip))));
}

// Gasta un mensaje del visitante. Devuelve cuántos le quedan, o null si ya no tenía.
export async function gastarMensaje(ip) {
  const usados = await sumarHasta(claveVisitante(ip), config.bot.topeVisitante);
  return usados === null ? null : config.bot.topeVisitante - usados;
}

// Las cuentas de prueba del panel son públicas: se limita cuántas respuestas por día manda cada conexión,
// para que nadie llene de mensajes las charlas de otros visitantes.
const RESPUESTAS_DEMO = 60;
export const puedeResponderEnDemo = async (ip) =>
  (await sumarHasta(`panel-chat|${hoyLocal(new Date())}|${redDe(ip)}`, RESPUESTAS_DEMO)) !== null;

// Reserva un mensaje del cupo general de la IA. false = se terminó por hoy (el bot sigue en modo respaldo).
export const hayCupoDeIA = async () => (await sumarHasta(claveIA(), config.bot.topeDiario)) !== null;

export const usoDeIAHoy = async () => ({ usados: await leer(claveIA()), tope: config.bot.topeDiario });
