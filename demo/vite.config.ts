import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "react-supabase-presence": fileURLToPath(
        new URL("../src/index.ts", import.meta.url)
      ),
      "@devhabeeblateef/react-supabase-presence": fileURLToPath(
        new URL("../src/index.ts", import.meta.url)
      ),
      react: fileURLToPath(new URL("./node_modules/react", import.meta.url)),
      "react-dom": fileURLToPath(
        new URL("./node_modules/react-dom", import.meta.url)
      ),
      "@supabase/supabase-js": fileURLToPath(
        new URL("./node_modules/@supabase/supabase-js", import.meta.url)
      ),
    },
    dedupe: ["react", "react-dom"],
  },
  server: {
    fs: {
      allow: [fileURLToPath(new URL("..", import.meta.url))],
    },
  },
});
