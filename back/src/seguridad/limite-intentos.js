// Limita los intentos de login para que nadie pruebe contraseñas sin parar.
// Se guarda en memoria: si el servidor se reinicia, se borra (alcanza para una barbería).

const MAXIMO = 5;
const VENTANA_MS = 15 * 60 * 1000; // 15 minutos
const intentos = new Map();

export function estaBloqueado(clave) {
  const registro = intentos.get(clave);
  if (!registro) return false;
  if (Date.now() > registro.hasta) {
    intentos.delete(clave);
    return false;
  }
  return registro.cantidad >= MAXIMO;
}

export function sumarIntento(clave) {
  const registro = intentos.get(clave);
  if (!registro || Date.now() > registro.hasta) {
    intentos.set(clave, { cantidad: 1, hasta: Date.now() + VENTANA_MS });
  } else {
    registro.cantidad += 1;
  }
}

export function limpiarIntentos(clave) {
  intentos.delete(clave);
}
