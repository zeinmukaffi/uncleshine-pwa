import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "Uncle Shine",
        short_name: "Uncle Shine",
        description: "Aplikasi operasional internal workshop Uncle Shine",
        lang: "id",
        display: "standalone",
        start_url: "/",
        scope: "/",
        theme_color: "#065f46",
        background_color: "#ffffff",
        icons: [
          {
            src: "/pwa-192x192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "/pwa-512x512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,png,svg,webp}"],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/__/],
        runtimeCaching: [
          {
            // Explicitly bypass service worker caching for external upload/API POST requests
            urlPattern: /^https:\/\/(api\.cloudinary\.com|.*\.googleapis\.com|firestore\.googleapis\.com|identitytoolkit\.googleapis\.com)\//i,
            method: "POST",
            handler: "NetworkOnly",
          },
          {
            // Cache Cloudinary shoe photos (GET only) for fast repeat viewing in Gallery/OrderDetail
            urlPattern: /^https:\/\/res\.cloudinary\.com\/.*\.(?:png|jpg|jpeg|webp|gif)(?:\?.*)?$/i,
            method: "GET",
            handler: "CacheFirst",
            options: {
              cacheName: "cloudinary-images",
              expiration: {
                maxEntries: 150,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
    }),
  ],
});
