import { defineConfig } from "vite";
import solid from "vite-plugin-solid";

export default defineConfig(({ mode }) => {
  const name = mode === "core" ? "index" : mode;
  const source = mode === "core" ? "index.ts" : mode === "solid" ? "solid.tsx" : "web.tsx";
  return {
    plugins: mode === "core" ? [] : [solid()],
    build: {
      lib: { entry: "src/" + source, formats: ["es"], fileName: () => name + ".js" },
      emptyOutDir: false,
      target: "es2022",
      minify: true,
      rollupOptions: {
        external: mode === "web" ? [] : (id) => id === "@ag-ui/client" || id === "marked" || id.startsWith("solid-js"),
      },
    },
  };
});
