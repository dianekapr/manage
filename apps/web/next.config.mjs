import { fileURLToPath } from "node:url";

const api = process.env.API_INTERNAL_URL ?? "http://127.0.0.1:4200";

export default {
  output: "standalone",
  outputFileTracingRoot: fileURLToPath(new URL("../../", import.meta.url)),
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  poweredByHeader: false,
  // Stop `next dev` writing AGENTS.md into the project.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // In production Caddy routes /api itself; this serves development and tests.
  rewrites: async () => [{ source: "/api/:path*", destination: `${api}/api/:path*` }],
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "same-origin" },
      ],
    },
  ],
};
