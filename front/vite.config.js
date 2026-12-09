import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Dirección pública del sitio, para la vista previa al compartir el link (WhatsApp, redes).
// En Vercel la da sola la variable VERCEL_PROJECT_PRODUCTION_URL; en tu compu, localhost.
const urlSitio = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:5173";

export default defineConfig({
  plugins: [
    react(),
    { name: "url-del-sitio", transformIndexHtml: (html) => html.replaceAll("__URL_SITIO__", urlSitio) },
  ],
  server: {
    // Mientras programamos, todo lo que empieza con /api se lo pasamos al backend (back/, puerto 3000).
    // Así el navegador ve una sola dirección (localhost:5173) y la cookie de sesión del panel funciona.
    proxy: {
      "/api": "http://localhost:3000",
    },
  },
});
