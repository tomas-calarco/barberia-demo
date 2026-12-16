import { readFileSync } from "node:fs";
import { abrirBase, ANOTACIONES, CONTACTOS, DE_ESTA_COMPU } from "./base.js";

// Borra solo las charlas que crearon las pruebas y devuelve los contadores a como estaban
export default async function limpiar() {
  const db = await abrirBase();
  const contactos = readFileSync(CONTACTOS, "utf8").split("\n").filter(Boolean);
  const { count } = await db.charla.deleteMany({ where: { contacto: { in: contactos } } });
  await db.intento.deleteMany({ where: DE_ESTA_COMPU });
  const antes = JSON.parse(readFileSync(ANOTACIONES, "utf8"));
  if (antes.length) await db.intento.createMany({ data: antes, skipDuplicates: true });
  console.log(`Limpieza: ${count} charlas de prueba borradas.`);
  await db.$disconnect();
}
