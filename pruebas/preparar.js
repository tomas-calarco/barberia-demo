import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { abrirBase, ANOTACIONES, CONTACTOS, DE_ESTA_COMPU } from "./base.js";

export default async function preparar() {
  const db = await abrirBase();
  mkdirSync(dirname(ANOTACIONES), { recursive: true });
  writeFileSync(CONTACTOS, "");
  writeFileSync(ANOTACIONES, JSON.stringify(await db.intento.findMany({ where: DE_ESTA_COMPU })));
  await db.$disconnect();
}
