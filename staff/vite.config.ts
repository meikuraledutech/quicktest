import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig } from "vite";

// The staff page: built and hosted apart from the app, so none of it reaches students.
export default defineConfig({
  root: import.meta.dirname,
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "../src") } },
  server: { port: 1430, strictPort: true },
  build: { outDir: "../dist-staff", emptyOutDir: true },
});
