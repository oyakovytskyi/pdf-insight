import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  root: "apps/web",
  base: "/pdf-insight/",
  plugins: [react()],
  build: { outDir: "../../dist", emptyOutDir: true },
  server: { fs: { allow: ["../.."] } },
});
