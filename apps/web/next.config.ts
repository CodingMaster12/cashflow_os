import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: { root: path.resolve(__dirname) },
  // Addresses from the first version of this site.
  redirects: async () => [
    { source: "/demo/:path*", destination: "/chart", permanent: false },
    { source: "/app/audit-log", destination: "/app/history", permanent: false },
    ...["overview", "forecast", "transactions", "cash-items", "scenarios", "insights", "imports"].map(s => ({ source: `/app/${s}`, destination: "/app", permanent: false })),
  ],
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
      ],
    }];
  },
};

export default nextConfig;
