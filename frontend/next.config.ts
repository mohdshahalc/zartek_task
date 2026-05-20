import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* ── API Rewrites: forwards /api/* to the Express backend ── */
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'http://localhost:5000/api/:path*',
      },
    ];
  },
};

export default nextConfig;
