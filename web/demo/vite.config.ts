import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
const path = (name: string) => fileURLToPath(new URL(name, import.meta.url));
export default defineConfig({
  root: path("."),
  resolve: {
    alias: {
      "node:crypto": path("hash.ts"),
      "./mcp/gateway": path("offline.ts"),
    },
  },
  build: { outDir: path("dist"), emptyOutDir: true },
});
