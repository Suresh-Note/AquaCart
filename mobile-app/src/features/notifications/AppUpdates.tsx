import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect } from "react";
import { AppState, NativeModules, PermissionsAndroid, Platform } from "react-native";
import { Action } from "../auth/controls";

type Updater = { schedule(): void; check(): void };
const updates: Updater | undefined =
  Platform.OS === "android" && !__DEV__ ? NativeModules.AquaCartUpdates : undefined;

async function askOnce() {
  const key = "aquacart:asked-update-permission";
  const permission = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
  if (Number(Platform.Version) < 33 || await AsyncStorage.getItem(key)) return;
  if (!(await PermissionsAndroid.check(permission))) {
    await PermissionsAndroid.request(permission);
  }
  await AsyncStorage.setItem(key, "yes");
}

export function useAppUpdates() {
  useEffect(() => {
    if (!updates) return;
    const schedule = () => updates.schedule();
    askOnce().then(schedule, schedule);
    const listener = AppState.addEventListener("change", state => {
      if (state === "active") schedule();
    });
    return () => listener.remove();
  }, []);
}

export function AppUpdates() {
  if (!updates) return null;
  return <Action secondary title="Check for updates" onPress={() => updates.check()} />;
}
