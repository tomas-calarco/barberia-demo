// Carga los datos iniciales: horario, servicios, barberos y las cuentas de prueba de la demo.
// Se corre con: npm run db:semilla. Se puede correr de nuevo: no duplica nada.
// Los datos están en src/demo/datos-iniciales.js (todos PLACEHOLDER hasta que haya una barbería real).
import { PrismaClient } from "@prisma/client";
import { cargarDatosIniciales } from "../src/demo/datos-iniciales.js";

const db = new PrismaClient();

try {
  await cargarDatosIniciales(db);
  console.log("Listo: horario, servicios y barberos cargados.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
