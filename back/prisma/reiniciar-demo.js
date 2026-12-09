// Deja la demo como recién instalada: borra lo que cargaron los visitantes y genera turnos inventados
// (2 meses hacia atrás para el dashboard y algunos reservados en los próximos días).
// Se corre con: npm run db:reiniciar-demo. Es lo mismo que hace el cron de Vercel cada noche.
// Solo funciona en la base de la demo (la que tiene las cuentas de prueba).
import { PrismaClient } from "@prisma/client";
import { reiniciarDemo } from "../src/demo/reiniciar.js";

const db = new PrismaClient();

try {
  const { turnos } = await reiniciarDemo(db);
  console.log(`Listo: demo reiniciada con ${turnos} turnos inventados.`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
