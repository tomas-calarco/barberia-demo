import { db } from "../db.js";
import { leerCookie, leerToken, NOMBRE_COOKIE } from "../seguridad/sesion.js";

const DATOS_SESION = { id: true, nombre: true, usuario: true, esAdmin: true, activo: true, debeCambiarContrasena: true, cuentaDemo: true };

// Protege las rutas del panel: si no hay una sesión válida de un barbero activo, responde 401
export async function requiereSesion(req, res, next) {
  const barberoId = leerToken(leerCookie(req, NOMBRE_COOKIE));
  if (!barberoId) return res.status(401).json({ error: "Tenés que iniciar sesión." });
  const barbero = await db.barbero.findUnique({ where: { id: barberoId }, select: DATOS_SESION });
  if (!barbero || !barbero.activo) return res.status(401).json({ error: "Tenés que iniciar sesión." });
  req.barbero = barbero;
  next();
}

// Mientras no cambie la contraseña inicial, el barbero solo puede cambiarla (y ver quién es o salir)
export function exigeContrasenaPropia(req, res, next) {
  if (req.barbero.debeCambiarContrasena && !req.barbero.cuentaDemo) {
    return res.status(403).json({ error: "Primero tenés que cambiar la contraseña inicial.", codigo: "cambiar_contrasena" });
  }
  next();
}

// Para las rutas del dueño: se usa después de requiereSesion
export function requiereAdmin(req, res, next) {
  if (!req.barbero?.esAdmin) return res.status(403).json({ error: "Solo el admin puede hacer esto." });
  next();
}
