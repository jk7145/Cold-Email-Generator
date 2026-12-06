import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // native / heavy node-only packages must stay outside the server bundle
  serverExternalPackages: [
    "better-sqlite3",
    "@huggingface/transformers",
    "pdf-parse",
    "mammoth",
    "nodemailer",
  ],
};

export default nextConfig;
