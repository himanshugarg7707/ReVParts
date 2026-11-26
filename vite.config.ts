import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig({
  plugins: [tailwindcss()],
  build: {
    rollupOptions: {
      onwarn(warning, warn) {
        if (
          warning.code === "MODULE_LEVEL_DIRECTIVE" &&
          warning.id?.includes("/node_modules/")
        )
          return;
        if (
          warning.code === "INVALID_ANNOTATION" &&
          warning.id?.includes("/node_modules/zod/")
        )
          return;
        warn(warning);
      },
      output: {
        manualChunks(id) {
          if (!id.includes("/node_modules/")) return;
          if (id.includes("/@supabase/")) return "supabase";
          if (
            [
              "recharts",
              "victory-vendor",
              "d3-array",
              "d3-scale",
              "d3-shape",
              "d3-path",
              "d3-time",
              "d3-format",
              "d3-color",
              "d3-interpolate",
            ].some((name) => id.includes("/" + name + "/"))
          )
            return "charts";
          if (id.includes("/zod/")) return "validation";
          if (
            ["react", "react-dom", "scheduler"].some((name) =>
              id.includes("/" + name + "/"),
            )
          )
            return "react";
        },
      },
    },
  },
});
