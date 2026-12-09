import { config } from "../config.js";

// Encabezados básicos de seguridad (sin librerías extra)
export function cabecerasSeguras(_req, res, next) {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    "Cross-Origin-Resource-Policy": "same-site",
  });
  next();
}

// CORS: solo la página de la barbería (FRONT_URL) puede usar la API desde el navegador
export function cors(req, res, next) {
  const origen = req.headers.origin;
  if (origen && origen === config.urlFront) {
    res.set({
      "Access-Control-Allow-Origin": origen,
      "Access-Control-Allow-Credentials": "true",
      "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE",
      "Access-Control-Allow-Headers": "Content-Type",
      Vary: "Origin",
    });
  }
  if (req.method === "OPTIONS") return res.sendStatus(origen === config.urlFront ? 204 : 403);
  next();
}

// Los pedidos que cambian datos tienen que venir en JSON.
// Eso, junto con la cookie SameSite=Strict, frena que otra página mande formularios haciéndose pasar por un barbero.
export function exigirJson(req, res, next) {
  // DELETE no lleva datos: un formulario de otra página no puede mandar DELETE, y fetch desde otra página lo frena CORS
  const cambia = ["POST", "PUT", "PATCH"].includes(req.method);
  if (cambia && !req.is("application/json")) {
    return res.status(415).json({ error: "Los datos tienen que enviarse en formato JSON." });
  }
  next();
}
