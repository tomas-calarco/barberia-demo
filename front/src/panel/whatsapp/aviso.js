// Aviso entre partes del panel: cuando se abre o se responde una charla, el contador del menú se actualiza enseguida
const EVENTO = "whatsapp-cambio";
export const avisarCambioWhatsapp = () => window.dispatchEvent(new Event(EVENTO));
export function escucharCambioWhatsapp(funcion) {
  window.addEventListener(EVENTO, funcion);
  return () => window.removeEventListener(EVENTO, funcion);
}
