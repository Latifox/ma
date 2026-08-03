import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Minimal, self-contained runtime dir for the Docker image (see Dockerfile) —
  // only the traced production dependencies land in .next/standalone.
  output: "standalone",
};

export default nextConfig;
