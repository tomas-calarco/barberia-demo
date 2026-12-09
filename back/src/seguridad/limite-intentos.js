// Limita los intentos (de login y de reservas) para que nadie pruebe contraseñas o llene la agenda sin parar.
// Se guarda en la base: en Vercel puede haber varios servidores a la vez y la memoria de cada uno es distinta.
import { db } from "../db.js";

const MAXIMO = 5;
const VENTANA_MS = 15 * 60 * 1000; // 15 minutos

export async function estaBloqueado(clave) {
  const registro = await db.intento.findUnique({ where: { clave } });
  return Boolean(registro && registro.hasta > new Date() && registro.cantidad >= MAXIMO);
}

// Suma un intento en una sola consulta (así dos pedidos al mismo tiempo no se pisan).
// Si la ventana anterior ya venció, vuelve a empezar desde 1.
export async function sumarIntento(clave) {
  const hasta = new Date(Date.now() + VENTANA_MS);
  await db.$executeRaw`
    INSERT INTO "Intento" ("clave", "cantidad", "hasta") VALUES (${clave}, 1, ${hasta})
    ON CONFLICT ("clave") DO UPDATE SET
      "cantidad" = CASE WHEN "Intento"."hasta" < NOW() THEN 1 ELSE "Intento"."cantidad" + 1 END,
      "hasta" = CASE WHEN "Intento"."hasta" < NOW() THEN EXCLUDED."hasta" ELSE "Intento"."hasta" END`;
  // De paso, limpia los registros vencidos hace más de un día para que la tabla no crezca
  await db.intento.deleteMany({ where: { hasta: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } } });
}

export async function limpiarIntentos(clave) {
  await db.intento.deleteMany({ where: { clave } });
}
