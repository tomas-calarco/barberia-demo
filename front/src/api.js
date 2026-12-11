// Habla con la API (back/). Si algo falla, tira un Error con el mensaje en español que manda el servidor.
// En desarrollo la API se reinicia sola cuando cambia el código: si en ese segundo no responde
// (el proxy de Vite devuelve un error sin JSON), se reintenta una vez en vez de mostrar "Algo salió mal".
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

export async function api(ruta, { metodo = "GET", cuerpo, reintento = import.meta.env.DEV } = {}) {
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
  if (!respuesta.ok && datos === null && respuesta.status >= 500 && reintento) {
    await esperar(1500);
    return api(ruta, { metodo, cuerpo, reintento: false });
  }
  if (!respuesta.ok) {
    const error = new Error(datos?.error ?? "Algo salió mal. Probá de nuevo.");
    error.estado = respuesta.status;
    error.campos = datos?.campos ?? [];
    throw error;
  }
  return datos;
}
