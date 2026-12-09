// Se corre en cada publicación de Vercel (después de armar el front).
// Solo en la versión de producción aplica las migraciones pendientes a la base (prisma migrate deploy).
// En las versiones de prueba (preview, por ejemplo una rama que todavía no se mergeó) no toca la base,
// así un cambio sin revisar no modifica las tablas de la barbería real.
import { execSync } from "node:child_process";

if (process.env.VERCEL_ENV === "production") {
  console.log("Aplicando migraciones pendientes a la base…");
  execSync("npx prisma migrate deploy", { stdio: "inherit" });
} else {
  console.log(`Versión "${process.env.VERCEL_ENV ?? "local"}": no se aplican migraciones.`);
}
