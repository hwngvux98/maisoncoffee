import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // ERP backup restore / browser-to-database migration sends the whole
      // dataset in one Server Action (≈0.5 MB per 6 months of activity).
      bodySizeLimit: "20mb",
    },
  },
};

export default nextConfig;
