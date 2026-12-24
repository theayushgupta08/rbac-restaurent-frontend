import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Keeps bookmarks from earlier versions working.
  async redirects() {
    return [
      { source: "/staff", destination: "/app", permanent: false },
      { source: "/dashboard", destination: "/app", permanent: false },
      { source: "/setup", destination: "/signup", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
