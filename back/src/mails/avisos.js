// Los mails que recibe el cliente: turno reservado, turno cancelado por él y turno cancelado por la barbería.
// Cada función recibe el turno con su barbero y servicio, y nunca tira error (ver enviar.js).
import { config } from "../config.js";
import { aLocal, diaDeLaSemana } from "../turnos/tiempo.js";
import { enviarMail, NOMBRE_NEGOCIO } from "./enviar.js";

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const WHATSAPP = "5491100000000"; // PLACEHOLDER: el mismo número que front/src/datos/negocio.js
const DIRECCION = "Av. Rivadavia 0000, Ciudad de Buenos Aires"; // PLACEHOLDER

// El nombre lo escribe el cliente: se escapa para que no pueda meter HTML en el mail
const escapar = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const pesos = (n) => `$${n.toLocaleString("es-AR")}`;

function cuando(turno) {
  const { fecha, hora } = aLocal(turno.inicio);
  const [, mes, dia] = fecha.split("-").map(Number);
  return `${DIAS[diaDeLaSemana(fecha)]} ${dia} de ${MESES[mes - 1]} a las ${hora}`;
}

const linkTurno = (turno) => `${config.urlFront}/turno/${turno.codigo}`;

// Diseño simple con estilos en línea (los programas de mail ignoran casi todo el CSS)
function plantilla({ titulo, parrafos, filas, boton, pie }) {
  const tabla = filas
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:16px 0;border-collapse:collapse">${filas
        .map(([a, b]) => `<tr><td style="padding:8px 0;border-bottom:1px solid #e5e3de;color:#6b6862;width:90px">${a}</td><td style="padding:8px 0;border-bottom:1px solid #e5e3de;font-weight:600">${b}</td></tr>`)
        .join("")}</table>`
    : "";
  const btn = boton
    ? `<p style="margin:24px 0"><a href="${boton.href}" style="display:inline-block;background:#ff7a3d;color:#0e0e0f;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:10px">${boton.texto}</a></p>`
    : "";
  return `<!doctype html><html lang="es"><body style="margin:0;background:#f4f3f0;font-family:Arial,Helvetica,sans-serif;color:#17171a">
<div style="max-width:520px;margin:0 auto;padding:24px">
<p style="font-weight:800;letter-spacing:2px;font-size:14px;margin:0 0 24px">BARBERÍA <span style="color:#d4561c">OESTE</span></p>
<div style="background:#ffffff;border:1px solid #e5e3de;border-radius:10px;padding:24px">
<h1 style="font-size:22px;margin:0 0 12px">${titulo}</h1>
${parrafos.map((p) => `<p style="margin:0 0 12px;line-height:1.5">${p}</p>`).join("")}
${tabla}${btn}
</div>
<p style="font-size:12px;color:#6b6862;line-height:1.5;margin:16px 0 0">${pie ?? `${NOMBRE_NEGOCIO} · ${DIRECCION}`}</p>
</div></body></html>`;
}

const para = (turno) => ({ email: turno.clienteMail, nombre: turno.clienteNombre });

export function mailTurnoReservado(turno) {
  if (!turno.clienteMail) return Promise.resolve("sin mail");
  const nombre = escapar(turno.clienteNombre);
  const filas = [
    ["Día", escapar(cuando(turno))],
    ["Barbero", escapar(turno.barbero.nombre)],
    ["Servicio", `${escapar(turno.servicio.nombre)} · ${pesos(turno.precio)}`],
    ["Dónde", escapar(DIRECCION)],
  ];
  return enviarMail({
    para: para(turno),
    asunto: `Turno reservado: ${cuando(turno)}`,
    html: plantilla({
      titulo: `¡Listo, ${nombre}!`,
      parrafos: ["Tu turno quedó reservado. Te esperamos."],
      filas,
      boton: { href: linkTurno(turno), texto: "Ver o cancelar el turno" },
      pie: `Si no podés venir, cancelalo desde el botón hasta 1 hora antes. Después, avisanos por WhatsApp: https://wa.me/${WHATSAPP}<br>${NOMBRE_NEGOCIO} · ${escapar(DIRECCION)}`,
    }),
    texto: `¡Listo, ${turno.clienteNombre}! Tu turno quedó reservado: ${cuando(turno)} con ${turno.barbero.nombre} (${turno.servicio.nombre}, ${pesos(turno.precio)}). ${DIRECCION}.\nPara ver o cancelar el turno (hasta 1 hora antes): ${linkTurno(turno)}`,
  });
}

export function mailTurnoCanceladoPorCliente(turno) {
  if (!turno.clienteMail) return Promise.resolve("sin mail");
  return enviarMail({
    para: para(turno),
    asunto: `Cancelaste tu turno del ${cuando(turno)}`,
    html: plantilla({
      titulo: "Turno cancelado",
      parrafos: [`Cancelaste tu turno del <strong>${escapar(cuando(turno))}</strong> con ${escapar(turno.barbero.nombre)}. Ese horario ya quedó libre.`],
      boton: { href: `${config.urlFront}/reservar`, texto: "Reservar otro turno" },
    }),
    texto: `Cancelaste tu turno del ${cuando(turno)} con ${turno.barbero.nombre}. Para reservar otro: ${config.urlFront}/reservar`,
  });
}

export function mailTurnoCanceladoPorBarberia(turno) {
  if (!turno.clienteMail) return Promise.resolve("sin mail");
  return enviarMail({
    para: para(turno),
    asunto: `Tuvimos que cancelar tu turno del ${cuando(turno)}`,
    html: plantilla({
      titulo: "Tuvimos que cancelar tu turno",
      parrafos: [
        `Hola, ${escapar(turno.clienteNombre)}. Perdón: tuvimos que cancelar tu turno del <strong>${escapar(cuando(turno))}</strong> con ${escapar(turno.barbero.nombre)}.`,
        "Podés elegir otro día y horario cuando quieras, o escribirnos por WhatsApp.",
      ],
      boton: { href: `${config.urlFront}/reservar`, texto: "Elegir otro turno" },
      pie: `WhatsApp: https://wa.me/${WHATSAPP}<br>${NOMBRE_NEGOCIO} · ${escapar(DIRECCION)}`,
    }),
    texto: `Hola, ${turno.clienteNombre}. Tuvimos que cancelar tu turno del ${cuando(turno)} con ${turno.barbero.nombre}. Podés elegir otro en ${config.urlFront}/reservar o escribirnos por WhatsApp: https://wa.me/${WHATSAPP}`,
  });
}
