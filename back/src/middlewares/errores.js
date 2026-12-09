import { ZodError } from "zod";

export class ErrorConEstado extends Error {
  // campos (opcional): [{ campo, mensaje }] para marcar en el formulario qué dato está mal
  constructor(estado, mensaje, campos) {
    super(mensaje);
    this.estado = estado;
    this.campos = campos;
  }
}

export function noEncontrado(_req, res) {
  res.status(404).json({ error: "No existe esa ruta." });
}

// Último paso: convierte cualquier error en una respuesta clara, sin mostrar detalles internos
export function manejarErrores(error, _req, res, _next) {
  if (error instanceof ZodError) {
    return res.status(400).json({
      error: "Hay datos con errores.",
      campos: error.issues.map((i) => ({ campo: i.path.join("."), mensaje: i.message })),
    });
  }
  if (error instanceof ErrorConEstado) {
    return res.status(error.estado).json({ error: error.message, ...(error.campos ? { campos: error.campos } : {}) });
  }
  if (error?.type === "entity.too.large") {
    return res.status(413).json({ error: "Los datos enviados son demasiado grandes." });
  }
  if (error?.type === "entity.parse.failed") {
    return res.status(400).json({ error: "El JSON enviado no es válido." });
  }
  console.error(error);
  res.status(500).json({ error: "Ocurrió un error en el servidor." });
}
