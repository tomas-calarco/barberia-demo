// Qué horarios están libres y a qué barbero se le asigna un turno de "Cualquiera".
// La parte de cálculo no toca la base (se prueba en test/disponibilidad.test.js);
// cargarDia() trae de la base lo que el cálculo necesita.
import { db } from "../db.js";
import { aInstante, aLocal, chocaConBloqueo, diaDeLaSemana, horariosDelDia, llegaConAnticipacion, sumarDias } from "./tiempo.js";

// Trae todo lo de varios días seguidos con 4 consultas: horarios de atención, barberos activos, turnos activos y bloqueos.
// Devuelve un objeto por día, listo para libresDelDia().
export async function cargarDias(fechas, cliente = db) {
  const desde = aInstante(fechas[0], 0);
  const hasta = aInstante(sumarDias(fechas.at(-1), 1), 0);
  const [horarios, barberos, turnos, bloqueos] = await Promise.all([
    cliente.horario.findMany(),
    cliente.barbero.findMany({ where: { activo: true }, select: { id: true, orden: true }, orderBy: [{ orden: "asc" }, { id: "asc" }] }),
    cliente.turno.findMany({ where: { ocupa: true, inicio: { gte: desde, lt: hasta } }, select: { barberoId: true, inicio: true } }),
    cliente.bloqueo.findMany({ where: { desde: { lt: hasta }, hasta: { gt: desde } }, select: { barberoId: true, desde: true, hasta: true } }),
  ]);
  return fechas.map((fecha) => {
    const inicioDia = aInstante(fecha, 0);
    const finDia = aInstante(sumarDias(fecha, 1), 0);
    return {
      fecha,
      horario: horarios.find((h) => h.dia === diaDeLaSemana(fecha)) ?? null,
      barberos,
      turnos: turnos.filter((t) => t.inicio >= inicioDia && t.inicio < finDia),
      bloqueos: bloqueos.filter((b) => b.desde < finDia && b.hasta > inicioDia),
    };
  });
}

// Todo lo de un solo día
export async function cargarDia(fecha, cliente = db) {
  const [dia] = await cargarDias([fecha], cliente);
  return dia;
}

// Devuelve, para cada horario del día, qué barberos están libres: Map(minutos → [ids])
// - conAnticipacion: true para la página pública (desde 1 hora después de ahora);
//   false para el panel (alcanza con que el turno no haya terminado).
export function libresDelDia({ fecha, horario, barberos, turnos, bloqueos }, { ahora = new Date(), conAnticipacion = true } = {}) {
  const ocupados = new Set(turnos.map((t) => `${t.barberoId}|${t.inicio.getTime()}`));
  const libres = new Map();
  for (const minutos of horariosDelDia(horario)) {
    const inicio = aInstante(fecha, minutos);
    const aTiempo = conAnticipacion
      ? llegaConAnticipacion(inicio, ahora)
      : inicio.getTime() + 30 * 60 * 1000 > ahora.getTime();
    if (!aTiempo) continue;
    const ids = barberos
      .map((b) => b.id)
      .filter((id) => !ocupados.has(`${id}|${inicio.getTime()}`))
      .filter((id) => !bloqueos.some((bl) => bl.barberoId === id && chocaConBloqueo(inicio, bl)));
    if (ids.length) libres.set(minutos, ids);
  }
  return libres;
}

// "Cualquiera": entre los libres, primero el que tiene menos turnos ese día; si empatan, el primero en el orden.
// Devuelve la lista ordenada (si el primero se ocupa justo en ese momento, se prueba con el siguiente).
export function ordenParaCualquiera(idsLibres, { barberos, turnos }) {
  const cantidad = new Map(idsLibres.map((id) => [id, 0]));
  for (const t of turnos) if (cantidad.has(t.barberoId)) cantidad.set(t.barberoId, cantidad.get(t.barberoId) + 1);
  const posicion = new Map(barberos.map((b, i) => [b.id, i]));
  return [...idsLibres].sort((a, b) => cantidad.get(a) - cantidad.get(b) || posicion.get(a) - posicion.get(b));
}

// Los turnos activos de un barbero que caen dentro de [desde, hasta) (para no bloquear encima de un turno)
export async function turnosEnRango(barberoId, desde, hasta, cliente = db) {
  const turnos = await cliente.turno.findMany({
    where: { barberoId, ocupa: true, inicio: { gt: new Date(desde.getTime() - 30 * 60 * 1000), lt: hasta } },
    select: { inicio: true },
    orderBy: { inicio: "asc" },
  });
  return turnos.map((t) => aLocal(t.inicio));
}
