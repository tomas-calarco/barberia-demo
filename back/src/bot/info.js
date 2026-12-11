// Lo que sabe el bot además de servicios, precios y horarios: una sola fila en la tabla InfoBot.
import { INFO_BOT } from "../demo/datos-iniciales.js";

// Máximo de caracteres de cada campo (lo mismo que muestra el panel). Con límites, el texto que se le manda a la IA no crece sin control.
export const LIMITES_INFO = { bienvenida: 300, direccion: 300, mediosPago: 300, politicas: 1000, faq: 3000 };

const CAMPOS = Object.keys(LIMITES_INFO);
const soloCampos = (fila) => Object.fromEntries(CAMPOS.map((c) => [c, fila[c]]));

// Si todavía no hay fila (base recién migrada), se crea con los textos iniciales (PLACEHOLDER)
export async function leerInfoBot(db) {
  const fila = (await db.infoBot.findUnique({ where: { id: 1 } })) ?? (await db.infoBot.upsert({ where: { id: 1 }, update: {}, create: { id: 1, ...INFO_BOT } }));
  return { ...soloCampos(fila), actualizado: fila.actualizado };
}

export async function guardarInfoBot(db, datos) {
  const fila = await db.infoBot.upsert({ where: { id: 1 }, update: datos, create: { id: 1, ...datos } });
  return { ...soloCampos(fila), actualizado: fila.actualizado };
}
