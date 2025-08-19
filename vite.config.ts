import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    allowedHosts: [
      // Tillat Replit URLer
      "4f332969-0554-44d8-9c82-e44445dc0ff2-00-3o7ykbgle0sfs.spock.replit.dev",
    ],
  },
});
