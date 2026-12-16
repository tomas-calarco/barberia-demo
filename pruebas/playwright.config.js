// Pruebas en el navegador. Levantan su propia API (puerto 3010) y su propia página (5190), sin tocar las de desarrollo.
// La IA va apagada: el bot contesta en modo respaldo, así las pruebas dan siempre lo mismo y no gastan el cupo de Gemini.
// (Las charlas con la IA de verdad se prueban aparte, con `npm run test:bot` en back/.)
import { defineConfig, devices } from "@playwright/test";

const PAGINA = "http://localhost:5190";

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./preparar.js",
  globalTeardown: "./limpiar.js",
  workers: 1, // usan la base del .env: de a una para no pisarse
  timeout: 45_000,
  expect: { timeout: 12_000 },
  reporter: [["list"]],
  use: { baseURL: PAGINA, locale: "es-AR", timezoneId: "America/Argentina/Buenos_Aires", trace: "off", screenshot: "only-on-failure" },
  projects: [
    { name: "compu", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } } },
    { name: "celular", use: { ...devices["Desktop Chrome"], viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true } },
  ],
  webServer: [
    {
      command: "node --env-file=.env src/servidor.js",
      cwd: "../back",
      url: "http://localhost:3010/api/salud",
      env: { PORT: "3010", FRONT_URL: PAGINA, GEMINI_API_KEY: " ", BREVO_API_KEY: " ", MODO_DEMO: "true", BOT_TOPE_VISITANTE: "1000" },
    },
    // La página compilada, igual que la que se publica (y sin chocar con el servidor de desarrollo si está abierto)
    { command: "npm run build && npm run preview -- --port 5190 --strictPort", cwd: "../front", url: PAGINA, env: { API_LOCAL: "http://localhost:3010" } },
  ],
});
