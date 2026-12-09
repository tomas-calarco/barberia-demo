import { config } from "../config.js";

// Manda un mail con la API de Brevo (https://developers.brevo.com/reference/sendtransacemail).
// Nunca tira error: si algo falla lo anota en el registro y devuelve "error",
// así un problema con los mails no frena una reserva ni una cancelación.
// Devuelve "enviado", "error" o "desactivado" (si faltan BREVO_API_KEY o MAIL_REMITENTE).

const URL_BREVO = "https://api.brevo.com/v3/smtp/email";
export const NOMBRE_NEGOCIO = "Barbería Oeste"; // PLACEHOLDER

export async function enviarMail({ para, asunto, html, texto }) {
  if (!config.mails.activos) return "desactivado";
  try {
    const respuesta = await fetch(URL_BREVO, {
      method: "POST",
      headers: { "api-key": config.mails.claveBrevo, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { name: NOMBRE_NEGOCIO, email: config.mails.remitente },
        to: [{ email: para.email, name: para.nombre }],
        subject: asunto,
        htmlContent: html,
        textContent: texto,
      }),
      signal: AbortSignal.timeout(8000), // si Brevo tarda más de 8 segundos, no esperamos más
    });
    if (!respuesta.ok) {
      // Solo anotamos el código y el motivo, no los datos del cliente
      const detalle = await respuesta.json().catch(() => ({}));
      console.error(`Brevo no mandó el mail «${asunto}»: ${respuesta.status} ${detalle.code ?? ""} ${detalle.message ?? ""}`);
      return "error";
    }
    return "enviado";
  } catch (error) {
    console.error(`No se pudo mandar el mail «${asunto}»: ${error.message}`);
    return "error";
  }
}
