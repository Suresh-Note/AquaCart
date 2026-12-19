import AsyncStorage from "@react-native-async-storage/async-storage";
import { getApps, initializeApp, FirebaseError } from "firebase/app";
import { connectAuthEmulator, getAuth, initializeAuth } from "firebase/auth";
// The native entry point exports this helper. The shared web declarations omit it.
// @ts-expect-error -- Firebase JS SDK React Native conditional export
import { getReactNativePersistence } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";

const emulatorHost = process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST;
const config = {
  apiKey: "AIzaSyAoT3qkrQXxBnt5S6U3Q47GGVeFKmVqg5Y",
  authDomain: "mobile-app-9ca16.firebaseapp.com",
  projectId: "mobile-app-9ca16",
  appId: "1:340500159970:web:59bbfa0796741181e8edbb",
};
const existing = getApps().find((app) => app.name === "[DEFAULT]");
const app =
  existing ??
  initializeApp(
    emulatorHost
      ? { ...config, apiKey: "demo-key", projectId: "demo-aquacart" }
      : config,
  );
function nativeAuth() {
  try {
    return initializeAuth(app, {
      persistence: getReactNativePersistence(AsyncStorage),
    });
  } catch (error) {
    if (
      error instanceof FirebaseError &&
      error.code === "auth/already-initialized"
    )
      return getAuth(app);
    throw error;
  }
}
export const auth = nativeAuth();
export const db = getFirestore(app);
if (!existing && emulatorHost) {
  connectAuthEmulator(auth, "http://" + emulatorHost + ":9099", {
    disableWarnings: true,
  });
  connectFirestoreEmulator(db, emulatorHost, 8080);
}
