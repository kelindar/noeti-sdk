import { defineConfig } from "vite";
import solid from "vite-plugin-solid";

export default defineConfig(({ mode }) => {
  const name = mode === "core" ? "index" : mode;
  const source = mode === "core" ? "index.ts" : mode === "solid" ? "solid.tsx" : "web.tsx";
  return {
    plugins: mode === "core" ? [] : [solid()],
    build: {
      emptyOutDir: false,
      target: "es2022",
      minify: true,
      rollupOptions: {
        input: "src/" + source, preserveEntrySignatures: "strict", output: { entryFileNames: name + ".js" },
        external: mode === "web" ? [] : (id) => (mode === "solid" && id === "./index.js") || id === "@ag-ui/client" || id === "marked" || id.startsWith("solid-js"),
      },
    },
  };
});
