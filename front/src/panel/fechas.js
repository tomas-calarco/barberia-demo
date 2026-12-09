// Fechas del panel en formato "AAAA-MM-DD" (hora local del navegador = Argentina)
const dosCifras = (n) => String(n).padStart(2, "0");

export const aTexto = (d) => `${d.getFullYear()}-${dosCifras(d.getMonth() + 1)}-${dosCifras(d.getDate())}`;
export const hoy = () => aTexto(new Date());

export function sumarDias(fecha, dias) {
  const d = new Date(`${fecha}T12:00:00`);
  d.setDate(d.getDate() + dias);
  return aTexto(d);
}

// Lunes de la semana de esa fecha
export function lunesDe(fecha) {
  const d = new Date(`${fecha}T12:00:00`);
  const desdeLunes = (d.getDay() + 6) % 7;
  return sumarDias(fecha, -desdeLunes);
}

export const primeroDelMes = (fecha) => `${fecha.slice(0, 8)}01`;

// "15:30" del día de hoy ya empezó?
export function yaEmpezo(fecha, hora) {
  return new Date(`${fecha}T${hora}:00`) <= new Date();
}
