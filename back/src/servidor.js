import { app } from "./app.js";
import { config } from "./config.js";
import { db } from "./db.js";

// Levanta la API en tu compu (npm run dev / npm start). En Vercel no se usa: allá arranca api/index.js.
const servidor = app.listen(config.puerto, () => {
  console.log(`API de Barbería Oeste andando en http://localhost:${config.puerto}`);
});

// Al cerrar (Ctrl + C), cerramos también la conexión a la base
for (const senal of ["SIGINT", "SIGTERM"]) {
  process.on(senal, () => {
    servidor.close(() => db.$disconnect().finally(() => process.exit(0)));
  });
}
