import type { NextConfig } from "next";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";

// Load only server settings. Shell and Next's per-app settings take precedence.
const settings = path.resolve(__dirname, "../.env");
if (existsSync(settings)) {
  for (const [name, value] of Object.entries(
    parseEnv(readFileSync(settings, "utf8")),
  )) {
    if (
      /^(EMAILJS_|TEXTBEE_)/.test(name) ||
      name === "FIREBASE_SERVICE_ACCOUNT_JSON" ||
      name === "GOOGLE_APPLICATION_CREDENTIALS"
    ) {
      if (value) process.env[name] ??= value;
    }
  }
}
if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  process.env.GOOGLE_APPLICATION_CREDENTIALS = path.resolve(
    __dirname,
    "..",
    process.env.GOOGLE_APPLICATION_CREDENTIALS,
  );
}

const config: NextConfig = {
  ...(process.env.AQUACART_HTTP_TEST === "1" ? { distDir: ".next-test" } : {}),
  turbopack: { root: path.resolve(__dirname, "..") },
};
export default config;
