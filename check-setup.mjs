// Read-only check for the native Android rehearsal. Never print configuration values.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";

const root = import.meta.dirname;
const file = resolve(root, ".env");
const env = {
  ...(existsSync(file) && parseEnv(readFileSync(file, "utf8"))),
  ...process.env,
};
const project = "mobile-app-9ca16";
const problems = [];
function requireSettings(...names) {
  for (const name of names)
    if (!env[name]?.trim()) problems.push("Set " + name);
}

const androidOnly = process.argv.includes("--android-only");
if (!androidOnly) {
  requireSettings(
    "EMAILJS_SERVICE_ID",
    "EMAILJS_TEMPLATE_ID",
    "EMAILJS_PUBLIC_KEY",
    "TEXTBEE_API_KEY",
    "TEXTBEE_DEVICE_ID",
  );
  try {
    const account = JSON.parse(
      env.FIREBASE_SERVICE_ACCOUNT_JSON ||
        readFileSync(resolve(root, env.GOOGLE_APPLICATION_CREDENTIALS), "utf8"),
    );
    if (
      account.project_id !== project ||
      !account.private_key ||
      !account.client_email
    )
      throw new Error();
  } catch {
    problems.push(
      "Provide a " +
        project +
        " service account using GOOGLE_APPLICATION_CREDENTIALS or FIREBASE_SERVICE_ACCOUNT_JSON",
    );
  }
}
try {
  const path = resolve(
    root,
    "mobile-app",
    process.env.GOOGLE_SERVICES_JSON || "google-services.json",
  );
  const config = JSON.parse(readFileSync(path, "utf8"));
  const packageName = JSON.parse(
    readFileSync(resolve(root, "mobile-app/app.json"), "utf8"),
  ).expo.android.package;
  if (
    config.project_info.project_id !== project ||
    !config.client.some(
      (c) => c.client_info.android_client_info?.package_name === packageName,
    )
  )
    throw new Error();
} catch {
  problems.push(
    "Provide mobile-app/google-services.json for in.aquacart.shopping in " +
      project,
  );
}
if (problems.length) {
  console.log(
    "Native phone test setup is incomplete. The local demo can run without these settings.",
  );
  for (const problem of problems) console.log(" - " + problem);
  process.exitCode = 1;
} else if (androidOnly) {
  console.log("Firebase Android configuration matches this app.");
} else {
  console.log(
    "Required phone test settings are present. Provider access and receipt still need a device test.",
  );
}
