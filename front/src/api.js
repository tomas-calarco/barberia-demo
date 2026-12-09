// Habla con la API (back/). Si algo falla, tira un Error con el mensaje en español que manda el servidor.
export async function api(ruta, { metodo = "GET", cuerpo } = {}) {
  let respuesta;
  try {
    respuesta = await fetch(`/api${ruta}`, {
      method: metodo,
      headers: cuerpo ? { "Content-Type": "application/json" } : undefined,
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
      credentials: "same-origin",
    });
  } catch {
    throw new Error("No pudimos conectarnos. Revisá tu conexión y probá de nuevo.");
  }
  const datos = respuesta.status === 204 ? null : await respuesta.json().catch(() => null);
  if (!respuesta.ok) {
    const error = new Error(datos?.error ?? "Algo salió mal. Probá de nuevo.");
    error.estado = respuesta.status;
    error.campos = datos?.campos ?? [];
    throw error;
  }
  return datos;
}
