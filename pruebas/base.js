// Acceso a la base desde las pruebas, para dejar todo como estaba.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

export const ANOTACIONES = fileURLToPath(new URL("./test-results/datos.json", import.meta.url));
export const CONTACTOS = fileURLToPath(new URL("./test-results/contactos.txt", import.meta.url));

export async function abrirBase() {
  for (const [k, v] of Object.entries(parseEnv(readFileSync(new URL("../back/.env", import.meta.url), "utf8")))) process.env[k] ??= v;
  return (await import("../back/src/db.js")).db;
}

// Los contadores diarios de esta compu: las pruebas no tienen que gastar los mensajes de quien programa
export const DE_ESTA_COMPU = { OR: ["127.0.0.1", "0:0:0:0"].flatMap((ip) => ["chat|", "panel-chat|"].map((p) => ({ clave: { startsWith: p, endsWith: `|${ip}` } }))) };
