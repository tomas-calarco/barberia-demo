import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: {
    // Mientras programamos, todo lo que empieza con /api se lo pasamos al backend (back/, puerto 3000).
    // Así el navegador ve una sola dirección (localhost:5173) y la cookie de sesión del panel funciona.
    proxy: {
      "/api": "http://localhost:3000",
    },
  },
});
