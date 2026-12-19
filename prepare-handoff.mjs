import { copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

// Include application source and reproducible install files only. Never copy .env or emulator state.
const root = import.meta.dirname;
const base = join(root, ".aquacart");
const output = join(base, "AquaCart");
const destination = existsSync(output)
  ? join(base, new Date().toISOString().replace(/[:.]/g, "-"), "AquaCart")
  : output;
mkdirSync(dirname(destination), { recursive: true });
mkdirSync(destination);
const files = [
  "README.md", "requirements.txt", ".gitignore", ".firebaserc", "firebase.json", "firebase.test.json",
  "project-env.ps1", "Start-AquaCart.bat", "Open-AquaCart-on-Phone.bat", "emailjs-order.html",
  "check-setup.mjs", "prepare-handoff.mjs", "Build-AquaCart-APK.bat", "build-apk.ps1",
  "mobile-app/sync-catalog.mjs", "mobile-app/App.tsx", "mobile-app/index.ts", "mobile-app/app.json",
  "mobile-app/app.config.js", "mobile-app/tsconfig.json",
  "admin-panel/next.config.ts", "admin-panel/tsconfig.json", "admin-panel/public/aquacart-drop.gif",
  "firebase/firestore.indexes.json", "firebase/firestore.rules",
  "firebase/seed/products.json", "firebase/seed/seed-products.mjs",
];
for (const part of ["mobile-app", "admin-panel", "firebase"])
  files.push(part + "/package.json", part + "/package-lock.json");

addSource("mobile-app/plugins", /\.(js|kt)$/);
function addSource(folder, allowed) {
  for (const item of readdirSync(resolve(root, folder), { withFileTypes: true })) {
    if (item.name.startsWith(".") || item.name === "node_modules" || item.isSymbolicLink()) continue;
    const path = join(folder, item.name);
    if (item.isDirectory()) addSource(path, allowed);
    else if (item.isFile() && allowed.test(item.name)) files.push(path);
  }
}
for (const folder of ["admin-panel/app", "admin-panel/components", "admin-panel/lib",
  "admin-panel/test", "mobile-app/src", "firebase/test"])
  addSource(folder, /\.(tsx?|css|mjs)$/);
for (const folder of ["mobile-app/assets", "admin-panel/public/catalog-images"])
  addSource(folder, /\.(jpe?g|png|webp)$/i);
for (const file of files) {
  const target = join(destination, file);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(join(root, file), target);
}
const settings = [
  "EXPO_PUBLIC_API_URL",
  "EMAILJS_SERVICE_ID", "EMAILJS_TEMPLATE_ID", "EMAILJS_PUBLIC_KEY", "EMAILJS_PRIVATE_KEY",
  "TEXTBEE_API_KEY", "TEXTBEE_DEVICE_ID", "GOOGLE_APPLICATION_CREDENTIALS", "FIREBASE_SERVICE_ACCOUNT_JSON",
];
writeFileSync(join(destination, ".env"), settings.map(key => key + "=\n").join(""));
console.log("Source folder with blank provider settings created at", destination);
