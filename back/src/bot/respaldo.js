// Modo respaldo: el bot sin IA. Responde con palabras clave y botones cuando falta la clave de la IA,
// cuando se terminó el uso gratis del día o cuando la IA no contesta. Así la demo nunca queda rota.
import { cargarDia, libresDelDia } from "../turnos/disponibilidad.js";
import { aLocal, diaDeLaSemana, diasReservables, textoHora } from "../turnos/tiempo.js";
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

// Pide que lo atienda alguien. No alcanza con la palabra "persona": "un turno para otra persona" o
// "horario de atención" no son un pedido de hablar con un barbero.
const PIDE_PERSONA = /\b(hablar|hablo|comunicar\w*|comunicame|contactar\w*|pasame|atienda)\b.*\b(persona|humano|alguien|barbero|encargado|dueno)\b|\b(quiero|necesito|prefiero) (a |con )?(una|un|alguna) (persona|humano)\b|^\s*(una )?(persona|humano)\s*$/;

// En orden: la primera que coincide gana
const TEMAS = [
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
  if (PIDE_PERSONA.test(t)) return "persona";
  return TEMAS.find(({ palabras }) => palabras.some((p) => t.includes(` ${p}`)))?.tema ?? null;
}

const DIAS = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
const DIAS_CORTOS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const DIAS_LINDOS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const corta = (fecha) => `${DIAS_CORTOS[diaDeLaSemana(fecha)]} ${Number(fecha.slice(8))}/${Number(fecha.slice(5, 7))}`;

// ¿De qué día habla? "hoy", "mañana", "el martes", "15/12" o el botón "Mar 15/12" → "2026-12-15" (o null).
// Solo días que se pueden reservar (hoy y los 13 siguientes).
export function detectarDia(texto, ahora = new Date()) {
  const t = ` ${normalizar(texto)} `;
  const dias = diasReservables(ahora);
  const fecha = /(\d{1,2})\s*\/\s*(\d{1,2})/.exec(texto);
  if (fecha) {
    const [, d, m] = fecha.map(Number);
    return dias.find((f) => Number(f.slice(8)) === d && Number(f.slice(5, 7)) === m) ?? null;
  }
  if (t.includes(" pasado manana ")) return dias[2];
  if (t.includes(" hoy ")) return dias[0];
  if (/ manana /.test(t) && !/ (la|esta|de|a la) manana /.test(t)) return dias[1]; // "a la mañana" es la franja, no el día
  const n = DIAS.findIndex((d) => t.includes(` ${d} `));
  return n === -1 ? null : (dias.find((f) => diaDeLaSemana(f) === n) ?? null);
}

// Sin IA el bot no puede reservar (le faltan nombre, celular y confirmación), pero sí mostrar los horarios libres de verdad
async function respuestaTurnos(db, fecha, ahora = new Date()) {
  const abiertos = [];
  for (const f of diasReservables(ahora)) {
    if (abiertos.length === 6) break;
    if ((await db.horario.findUnique({ where: { dia: diaDeLaSemana(f) } })) && f !== fecha) abiertos.push(corta(f));
  }
  if (!fecha) return { texto: "¿Para qué día querés el turno? Elegí uno y te muestro los horarios libres 📅", botones: abiertos };

  const nombre = `el ${DIAS_LINDOS[diaDeLaSemana(fecha)]} ${corta(fecha).split(" ")[1]}`;
  const dia = await cargarDia(fecha);
  if (!dia.horario) return { texto: `Uh, ${nombre} está cerrado. ¿Te sirve otro día?`, botones: abiertos };
  const libres = [...libresDelDia(dia, { ahora })].filter(([, ids]) => ids.length).map(([m]) => textoHora(m));
  if (!libres.length) return { texto: `${nombre[0].toUpperCase()}${nombre.slice(1)} ya no quedan horarios libres 😕 ¿Probamos otro día?`, botones: abiertos };
  return {
    texto: `${nombre[0].toUpperCase()}${nombre.slice(1)} hay lugar a las ${libres.join(", ")}.\n\nAhora no puedo reservarlo por acá: elegilo en la página, en la sección Reservar, o escribime de nuevo en un ratito y te lo saco yo 🙌`,
    botones: abiertos,
  };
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

// Devuelve { texto, derivar, botones? } (derivar = true cuando el cliente pidió una persona)
export async function responderSinIA(db, texto, { charla = null } = {}) {
  const tema = detectarTema(texto);
  if (tema === "persona") return { texto: "Listo, le aviso a un barbero para que te responda por acá 🙌 Puede tardar un ratito.", derivar: true };
  const fecha = detectarDia(texto);
  if (tema === "sacarTurno" || (fecha && (tema === null || tema === "saludo"))) return { ...(await respuestaTurnos(db, fecha)), derivar: false };

  const { info, servicios, horarios } = await datosDelNegocio(db);
  const respuestas = {
    precios: `Estos son los precios 💈\n${textoServicios(servicios)}`,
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
