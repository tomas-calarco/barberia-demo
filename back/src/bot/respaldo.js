// Modo respaldo: el bot sin IA. Responde con palabras clave y botones cuando falta la clave de la IA,
// cuando se terminó el uso gratis del día o cuando la IA no contesta. Así la demo nunca queda rota.
import { aLocal } from "../turnos/tiempo.js";
import { datosDelNegocio, textoHorarios, textoServicios } from "./contexto.js";
import { filtroTurnosDelCliente } from "./herramientas.js";

export const BOTONES = ["Precios", "Sacar turno", "Mis turnos", "Hablar con una persona"];

// "¿Cuánto SALE?" → "cuanto sale"
const normalizar = (t) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9ñ ]/g, " ");

// En orden: la primera que coincide gana ("hablar con una persona" antes que "turno")
const TEMAS = [
  { tema: "persona", palabras: ["persona", "humano", "alguien", "hablar con", "atencion"] },
  { tema: "misTurnos", palabras: ["mis turnos", "mi turno", "cancelar", "cancelo", "tengo turno"] },
  { tema: "sacarTurno", palabras: ["sacar turno", "turno", "reservar", "reserva", "agendar", "lugar", "disponible"] },
  { tema: "precios", palabras: ["precio", "cuanto", "sale", "cuesta", "valor", "servicio", "corte", "barba", "color"] },
  { tema: "horarios", palabras: ["horario", "abren", "abre", "cierran", "atienden", "dias", "hora"] },
  { tema: "direccion", palabras: ["direccion", "donde", "llegar", "ubicacion", "queda", "subte", "estacionamiento"] },
  { tema: "pagos", palabras: ["pago", "pagar", "tarjeta", "efectivo", "transferencia", "mercado pago", "debito"] },
  { tema: "saludo", palabras: ["hola", "buenas", "buen dia", "buenos dias", "buenas tardes", "que tal"] },
];

export function detectarTema(texto) {
  const t = ` ${normalizar(texto)} `;
  return TEMAS.find(({ palabras }) => palabras.some((p) => t.includes(` ${p}`)))?.tema ?? null;
}

// Turnos por delante reservados desde esta charla (los mismos que puede ver el bot con IA)
async function textoMisTurnos(db, charla) {
  const turnos = charla
    ? await db.turno.findMany({ where: { ...filtroTurnosDelCliente(charla), estado: "reservado", inicio: { gt: new Date() } }, include: { barbero: true, servicio: true }, orderBy: { inicio: "asc" } })
    : [];
  if (!turnos.length) return "No tenés turnos reservados desde esta charla. Podés sacar uno en la página, en la sección Reservar 📅";
  const lista = turnos.map((t) => { const { fecha, hora } = aLocal(t.inicio); return `- ${fecha.split("-").reverse().join("/")} a las ${hora} con ${t.barbero.nombre} (${t.servicio.nombre})`; });
  return `Tus turnos:\n${lista.join("\n")}\nPara cancelar, tocá "Hablar con una persona" o usá el link del mail.`;
}

// Devuelve { texto, derivar } (derivar = true cuando el cliente pidió una persona)
export async function responderSinIA(db, texto, { charla = null } = {}) {
  const tema = detectarTema(texto);
  if (tema === "persona") return { texto: "Listo, le aviso a un barbero para que te responda por acá 🙌 Puede tardar un ratito.", derivar: true };

  const { info, servicios, horarios } = await datosDelNegocio(db);
  const respuestas = {
    precios: `Estos son los precios 💈\n${textoServicios(servicios)}`,
    sacarTurno: "Podés sacar tu turno en la página, en la sección Reservar: elegís barbero, día y horario en un minuto 📅",
    misTurnos: tema === "misTurnos" ? await textoMisTurnos(db, charla) : "",
    horarios: `Atendemos:\n${textoHorarios(horarios)}`,
    direccion: `Estamos en ${info.direccion}`,
    pagos: `Medios de pago: ${info.mediosPago}`,
    saludo: info.bienvenida,
  };
  return {
    texto: respuestas[tema] ?? "Uy, eso no lo entendí 🙈 Elegí una de las opciones de abajo o escribilo de otra forma.",
    derivar: false,
  };
}
