import { defineConfig } from "vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
  server: {
    host: true, // ← OBLIGATOIRE : écoute sur toutes les interfaces
    port: 5173, // ← Port explicite
    watch: {
      usePolling: true, // ← OBLIGATOIRE pour Docker (détection des changements de fichiers)
    },
  },
});
