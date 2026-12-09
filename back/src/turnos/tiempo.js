// Fechas y horarios de la barbería.
// La base guarda todo en UTC; la barbería trabaja en hora de Argentina (UTC−3, sin horario de verano).
// Estas funciones no tocan la base: se pueden probar solas (ver test/tiempo.test.js).

export const DURACION_TURNO_MIN = 30;
export const ANTICIPACION_MIN = 60; // se reserva y se cancela hasta 1 hora antes
export const DIAS_PARA_RESERVAR = 14; // hoy y los 13 días siguientes (2 semanas)

const DESFASE_MS = -3 * 60 * 60 * 1000; // Argentina = UTC−3
const MIN_MS = 60 * 1000;
const DIA_MS = 24 * 60 * MIN_MS;

// "2026-12-16" → { anio, mes, dia } (o null si no es una fecha real)
export function partesFecha(fecha) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha ?? "");
  if (!m) return null;
  const [anio, mes, dia] = m.slice(1).map(Number);
  const prueba = new Date(Date.UTC(anio, mes - 1, dia));
  if (prueba.getUTCFullYear() !== anio || prueba.getUTCMonth() !== mes - 1 || prueba.getUTCDate() !== dia) return null;
  return { anio, mes, dia };
}

// Día de la semana de una fecha local (0 = domingo … 6 = sábado)
export function diaDeLaSemana(fecha) {
  const p = partesFecha(fecha);
  return new Date(Date.UTC(p.anio, p.mes - 1, p.dia)).getUTCDay();
}

// Fecha local + minutos desde las 00:00 → instante en UTC
export function aInstante(fecha, minutos) {
  const p = partesFecha(fecha);
  return new Date(Date.UTC(p.anio, p.mes - 1, p.dia) + minutos * MIN_MS - DESFASE_MS);
}

// Instante → { fecha: "2026-12-16", minutos: 930, hora: "15:30" } en hora de Argentina
export function aLocal(instante) {
  const local = new Date(instante.getTime() + DESFASE_MS);
  const fecha = local.toISOString().slice(0, 10);
  const minutos = local.getUTCHours() * 60 + local.getUTCMinutes();
  return { fecha, minutos, hora: textoHora(minutos) };
}

// 930 → "15:30"
export function textoHora(minutos) {
  return `${String(Math.floor(minutos / 60)).padStart(2, "0")}:${String(minutos % 60).padStart(2, "0")}`;
}

// "15:30" → 930 (o null si no es una hora válida)
export function minutosDeHora(hora) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hora ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

// Suma días a una fecha local: ("2026-12-30", 3) → "2027-01-02"
export function sumarDias(fecha, dias) {
  const p = partesFecha(fecha);
  return new Date(Date.UTC(p.anio, p.mes - 1, p.dia) + dias * DIA_MS).toISOString().slice(0, 10);
}

export const hoyLocal = (ahora = new Date()) => aLocal(ahora).fecha;

// Los días que el cliente puede elegir: hoy y los siguientes
export function diasReservables(ahora = new Date()) {
  const hoy = hoyLocal(ahora);
  return Array.from({ length: DIAS_PARA_RESERVAR }, (_, i) => sumarDias(hoy, i));
}

// Horarios de comienzo de un día según el horario de atención: [600, 630, … , 1170]
export function horariosDelDia(horario) {
  if (!horario) return [];
  const lista = [];
  for (let m = horario.abre; m + DURACION_TURNO_MIN <= horario.cierra; m += DURACION_TURNO_MIN) lista.push(m);
  return lista;
}

// ¿Un turno que empieza en `inicio` se cruza con el bloqueo [desde, hasta)?
export function chocaConBloqueo(inicio, bloqueo) {
  const fin = inicio.getTime() + DURACION_TURNO_MIN * MIN_MS;
  return inicio.getTime() < bloqueo.hasta.getTime() && fin > bloqueo.desde.getTime();
}

// ¿El cliente todavía puede reservar o cancelar algo que empieza en `inicio`?
export const llegaConAnticipacion = (inicio, ahora = new Date()) =>
  inicio.getTime() - ahora.getTime() >= ANTICIPACION_MIN * MIN_MS;
