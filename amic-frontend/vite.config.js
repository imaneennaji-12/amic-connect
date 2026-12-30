import { configDefaults, defineConfig } from "vitest/config";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";

export default defineConfig({
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],

  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: "./src/test/setup.js",
    clearMocks: true,
    exclude: [...configDefaults.exclude, "e2e/**"],
  },

  server: {
    host: true,
    port: 5173,
    watch: {
      usePolling: true,
    },
  },
});
