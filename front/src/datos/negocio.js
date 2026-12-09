// Datos fijos de la barbería. Todos PLACEHOLDER hasta que haya una barbería real.
// (Barberos, servicios, precios y horarios vienen de la base y se editan desde el panel del admin.)
export const NEGOCIO = {
  nombre: "Barbería Oeste",
  whatsapp: "5491100000000", // PLACEHOLDER: código de país + área + número, sin + ni espacios
  direccion: "Av. Rivadavia 0000, Ciudad de Buenos Aires", // PLACEHOLDER
  instagram: "barberiaoeste", // PLACEHOLDER
};

export const DIAS_SEMANA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
export const DIAS_CORTOS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
export const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

// "2026-12-16" → Date al mediodía (para no tener problemas de zona horaria al sacar el día)
export const fechaADate = (fecha) => new Date(`${fecha}T12:00:00`);

// "2026-12-16" → "miércoles 16 de diciembre"
export function fechaLarga(fecha) {
  const d = fechaADate(fecha);
  return `${DIAS_SEMANA[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`;
}

// "2026-12-16" → "16/12"
export function fechaCorta(fecha) {
  const d = fechaADate(fecha);
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

export const pesos = (n) => `$${n.toLocaleString("es-AR")}`;
