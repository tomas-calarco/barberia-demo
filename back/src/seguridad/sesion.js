import { createHmac, timingSafeEqual } from "node:crypto";
import { config } from "../config.js";

// Sesión del panel: un token firmado con SESSION_SECRET que va en una cookie httpOnly
// (el JavaScript de la página no la puede leer). Si alguien cambia el token, la firma no coincide.

export const NOMBRE_COOKIE = "oeste_sesion";
const DURACION_MS = 12 * 60 * 60 * 1000; // 12 horas: alcanza para una jornada

const firmar = (texto) => createHmac("sha256", config.secretoSesion).update(texto).digest("base64url");

export function crearToken(barberoId) {
  const datos = Buffer.from(JSON.stringify({ barberoId, vence: Date.now() + DURACION_MS })).toString("base64url");
  return `${datos}.${firmar(datos)}`;
}

// Devuelve el id del barbero si el token es válido y no venció; si no, null
export function leerToken(token) {
  if (typeof token !== "string") return null;
  const [datos, firma] = token.split(".");
  if (!datos || !firma) return null;
  const esperada = Buffer.from(firmar(datos));
  const recibida = Buffer.from(firma);
  if (esperada.length !== recibida.length || !timingSafeEqual(esperada, recibida)) return null;
  try {
    const { barberoId, vence } = JSON.parse(Buffer.from(datos, "base64url").toString());
    return Number.isInteger(barberoId) && Date.now() < vence ? barberoId : null;
  } catch {
    return null;
  }
}

export const opcionesCookie = () => ({
  httpOnly: true,
  sameSite: "strict",
  secure: config.enProduccion, // en producción solo viaja por HTTPS
  maxAge: DURACION_MS,
  path: "/api",
});

// Lee una cookie del encabezado (sin librerías extra)
export function leerCookie(req, nombre) {
  const encabezado = req.headers.cookie || "";
  for (const parte of encabezado.split(";")) {
    const [clave, ...resto] = parte.trim().split("=");
    if (clave === nombre) return decodeURIComponent(resto.join("="));
  }
  return null;
}
