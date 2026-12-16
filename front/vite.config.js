import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Dirección pública del sitio, para la vista previa al compartir el link (WhatsApp, redes).
// En Vercel la da sola la variable VERCEL_PROJECT_PRODUCTION_URL; en tu compu, localhost.
const urlSitio = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:5180";

export default defineConfig({
  plugins: [
    react(),
    { name: "url-del-sitio", transformIndexHtml: (html) => html.replaceAll("__URL_SITIO__", urlSitio) },
  ],
  server: {
    // Puerto propio de este proyecto, para no chocar con otros. Si está ocupado, avisa en vez de pasar a otro
    // (tiene que ser el mismo que FRONT_URL en back/.env).
    port: 5180,
    strictPort: true,
    // Mientras programamos, todo lo que empieza con /api se lo pasamos al backend (back/, puerto 3000).
    // Así el navegador ve una sola dirección (localhost:5180) y la cookie de sesión del panel funciona.
    proxy: {
      "/api": process.env.API_LOCAL || "http://localhost:3000", // API_LOCAL: la usan las pruebas automáticas
    },
  },
});
