import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // Fix: tell Next.js exactly where the project root is so it doesn't
  // get confused by other lockfiles higher up in the filesystem.
  outputFileTracingRoot: path.join(__dirname),

  // Native / heavy node-only packages must stay outside the server bundle.
  serverExternalPackages: [
    "better-sqlite3",
    "@huggingface/transformers",
    "pdf-parse",
    "mammoth",
    "nodemailer",
  ],
};

export default nextConfig;
