import { VitePWA } from "vite-plugin-pwa";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  base: "/firewater-taipei/",
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      workbox: {
        globPatterns: ["**/*.{html,css,js,png}", "data/bounds.json"],
        maximumFileSizeToCacheInBytes: 4000000,
      },
      manifest: {
        name: "FireWater 雙北消防水源通",
        short_name: "FireWater",
        lang: "zh-Hant",
        theme_color: "#b91c1c",
        display: "standalone",
        icons: [192, 512].map((n) => ({
          src: n + ".png",
          sizes: n + "x" + n,
          type: "image/png",
        })),
      },
    }),
  ],
  define: { __BUILD__: JSON.stringify(new Date().toISOString()) },
});
