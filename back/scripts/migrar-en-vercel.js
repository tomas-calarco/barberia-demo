// Se corre en cada publicación de Vercel (después de armar el front).
// Solo en la versión de producción aplica las migraciones pendientes a la base (prisma migrate deploy).
// En las versiones de prueba (preview, por ejemplo una rama que todavía no se mergeó) no toca la base,
// así un cambio sin revisar no modifica las tablas de la barbería real.
import { execSync } from "node:child_process";

if (process.env.VERCEL_ENV === "production") {
  console.log("Aplicando migraciones pendientes a la base…");
  // Neon apaga la base cuando nadie la usa y puede tardar en prenderse: si falla, se espera y se prueba de nuevo.
  // Repetirlo es seguro: solo aplica lo que falta. Si falla siempre, la publicación se corta como antes.
  const INTENTOS = 4;
  for (let intento = 1; ; intento++) {
    try {
      execSync("npx prisma migrate deploy", { stdio: "inherit" });
      break;
    } catch (error) {
      if (intento === INTENTOS) throw error;
      console.warn(`Falló el intento ${intento} de ${INTENTOS}. Pruebo de nuevo en 5 segundos…`);
      await new Promise((listo) => setTimeout(listo, 5000));
    }
  }
} else {
  console.log(`Versión "${process.env.VERCEL_ENV ?? "local"}": no se aplican migraciones.`);
}
