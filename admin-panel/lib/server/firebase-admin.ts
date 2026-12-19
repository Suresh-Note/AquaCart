import {
  applicationDefault,
  cert,
  getApps,
  initializeApp,
} from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

export function localDemo() {
  return (
    process.env.AQUACART_LOCAL_DEMO === "1" &&
    /^127\.0\.0\.1:(9099|19099)$/.test(
      process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "",
    ) &&
    /^127\.0\.0\.1:(8080|18080)$/.test(
      process.env.FIRESTORE_EMULATOR_HOST ?? "",
    )
  );
}

export function backend() {
  const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
  const storeHost = process.env.FIRESTORE_EMULATOR_HOST;
  if (
    Boolean(authHost) !== Boolean(storeHost) ||
    (process.env.NEXT_PUBLIC_FIREBASE_EMULATOR_HOST && !authHost)
  )
    throw new Error("Configure the Auth and Firestore emulators together.");
  const projectId = authHost ? "demo-aquacart" : "mobile-app-9ca16";
  const name = "aquacart-checkout";
  const existing = getApps().find((app) => app.name === name);
  const app =
    existing ??
    initializeApp(
      {
        projectId,
        credential:
          process.env.FIREBASE_SERVICE_ACCOUNT_JSON && !authHost
            ? cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON))
            : applicationDefault(),
      },
      name,
    );
  return { auth: getAuth(app), db: getFirestore(app) };
}
