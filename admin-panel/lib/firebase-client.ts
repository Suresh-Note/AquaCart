import { getApps, initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";

const config = {
  apiKey: "AIzaSyAoT3qkrQXxBnt5S6U3Q47GGVeFKmVqg5Y",
  authDomain: "mobile-app-9ca16.firebaseapp.com",
  projectId: "mobile-app-9ca16",
  appId: "1:340500159970:web:59bbfa0796741181e8edbb",
};
export function clients() {
  const host = process.env.NEXT_PUBLIC_FIREBASE_EMULATOR_HOST;
  const existing = getApps().find((app) => app.name === "[DEFAULT]");
  const app =
    existing ??
    initializeApp(
      host
        ? { ...config, apiKey: "demo-key", projectId: "demo-aquacart" }
        : config,
    );
  const auth = getAuth(app);
  const db = getFirestore(app);
  if (!existing && host) {
    connectAuthEmulator(auth, "http://" + host + ":9099", {
      disableWarnings: true,
    });
    connectFirestoreEmulator(db, host, 8080);
  }
  return { auth, db };
}
