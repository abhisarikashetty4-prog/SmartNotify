import { defineConfig } from "vite";

// Vite configuration for SmartNotify.
// Outputs production static assets to ./dist for Firebase Hosting.
export default defineConfig({
    root: ".",
    publicDir: "public",
    build: {
        outDir: "dist",
        emptyOutDir: true,
        rollupOptions: {
            output: {
                manualChunks: {
                    firebase: [
                        "firebase/app",
                        "firebase/auth",
                        "firebase/firestore",
                        "firebase/functions",
                        "firebase/messaging"
                    ],
                    charts: ["chart.js"]
                }
            }
        }
    },
    server: {
        port: 5173,
        open: false
    }
});
