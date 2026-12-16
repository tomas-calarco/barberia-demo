// Saca los caracteres de control invisibles (la base no acepta el carácter nulo) y los emojis cortados a la mitad.
// Se usa con lo que escribe el cliente y también con lo que devuelve la IA. Deja los saltos de línea y las tabulaciones.
export const limpiarTexto = (texto) =>
  // eslint-disable-next-line no-control-regex
  texto.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").toWellFormed().replaceAll("\uFFFD", "");

// Sin mayúsculas, tildes ni signos: "¡Sí, dale!" → "si dale"
const simple = (texto) =>
  texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

// ¿Pide cancelar su turno y nada más? ("cancelar", "quiero cancelar mi turno"). Si nombra un día u otra cosa, lo lee la IA.
export const pideCancelar = (texto) =>
  /^(hola )?(quiero |quisiera |necesito |podes |puedo |me podes )?(cancelar|cancelarlo|cancelalo|cancela|cancelame)( (el|mi) turno)?( por favor)?$/.test(simple(texto));

// ¿El mensaje es solo un "sí"? Si dice algo más ("sí, pero a las 18") no cuenta: eso lo tiene que leer la IA.
const SI = /^(si+|dale|ok|oka|okey|bueno|listo|perfecto|genial|de una|claro|confirmo|confirmado|confirmalo|por favor|gracias|va|joya|\s)+$/;
export function esUnSi(texto) {
  const t = simple(texto);
  return /\b(si+|dale|ok|oka|okey|bueno|listo|perfecto|genial|de una|claro|confirmo|confirmado|confirmalo|va|joya)\b/.test(t) && SI.test(t);
}
