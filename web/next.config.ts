import { PHASE_DEVELOPMENT_SERVER } from "next/constants";
import type { NextConfig } from "next";

// Flask swaps this placeholder for the real URL prefix (e.g. /group98) when it serves the exported files.
const BASE_PATH_PLACEHOLDER = "/__recsys_base__";
const FLASK_DEV_URL = process.env.FLASK_DEV_URL ?? "http://127.0.0.1:5000";

const sharedConfig: NextConfig = {
  experimental: {
    // Upgrade reminders stop `next dev` and `next build` when an agent runs them;
    // this demo pins its versions instead.
    agentUpgrade: false,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

const developmentConfig: NextConfig = {
  ...sharedConfig,
  env: { NEXT_PUBLIC_BASE_PATH: "" },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${FLASK_DEV_URL}/api/:path*` }];
  },
};

const exportConfig: NextConfig = {
  ...sharedConfig,
  output: "export",
  basePath: BASE_PATH_PLACEHOLDER,
  env: { NEXT_PUBLIC_BASE_PATH: BASE_PATH_PLACEHOLDER },
};

export default function nextConfig(phase: string): NextConfig {
  return phase === PHASE_DEVELOPMENT_SERVER ? developmentConfig : exportConfig;
}
