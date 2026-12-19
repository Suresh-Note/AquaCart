import { isRunningInExpoGo } from "expo";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { api } from "../../lib/api";
import { auth } from "../../lib/firebase";

export const supportsNativePush =
  Platform.OS === "android" && !isRunningInExpoGo();
const registrationKey = (uid: string) => "aquacart:push:" + uid;
const settings = "/api/notification-settings";

export async function enablePush(uid: string) {
  if (!supportsNativePush)
    throw new Error("Open the AquaCart Android build to enable push.");
  const n = await import("expo-notifications");
  await n.setNotificationChannelAsync("orders", {
    name: "Order updates",
    importance: n.AndroidImportance.DEFAULT,
  });
  if (!(await n.requestPermissionsAsync()).granted)
    throw new Error(
      "Allow order notifications in Android settings to enable push.",
    );
  const device = await n.getDevicePushTokenAsync();
  if (device.type !== "android" || typeof device.data !== "string")
    throw new Error("Could not register this Android device.");
  if (auth.currentUser?.uid !== uid)
    throw new Error("Sign in again to register this device.");
  await api(settings, { action: "enablePush", token: device.data });
  await AsyncStorage.setItem(registrationKey(uid), device.data);
}
export async function disablePush(uid: string) {
  await api(settings, { action: "disablePush" });
  await AsyncStorage.removeItem(registrationKey(uid));
}
// Token changes on another device must not reclaim the account's current registration.
export function watchDevice(uid: string) {
  let active = true,
    subscription: { remove(): void } | undefined;
  if (!supportsNativePush) return () => {};
  let chain = Promise.resolve();
  function refresh(token: string) {
    chain = chain
      .then(async () => {
        const previous = await AsyncStorage.getItem(registrationKey(uid));
        if (
          !active ||
          auth.currentUser?.uid !== uid ||
          !previous ||
          previous === token
        )
          return;
        const r = await api<{ ok: boolean }>(settings, {
          action: "refreshPush",
          token,
          previousToken: previous,
        });
        if (r.ok) await AsyncStorage.setItem(registrationKey(uid), token);
        else await AsyncStorage.removeItem(registrationKey(uid));
      })
      .catch(() => {});
  }
  void (async () => {
    const n = await import("expo-notifications");
    if (!active) return;
    n.setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: false,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
    subscription = n.addPushTokenListener((device) => {
      if (typeof device.data === "string") refresh(device.data);
    });
    if (
      (await AsyncStorage.getItem(registrationKey(uid))) &&
      active &&
      (await n.getPermissionsAsync()).granted
    ) {
      const device = await n.getDevicePushTokenAsync();
      if (typeof device.data === "string") refresh(device.data);
    }
  })().catch(() => {});
  return () => {
    active = false;
    subscription?.remove();
  };
}
export async function detachOnSignOut(uid: string) {
  const key = registrationKey(uid),
    previousToken = await AsyncStorage.getItem(key);
  if (!previousToken) return;
  try {
    await api(settings, { action: "disablePush", previousToken });
  } catch (e) {
    if (!supportsNativePush) throw e;
    const n = await import("expo-notifications");
    await n.unregisterForNotificationsAsync();
  }
  await AsyncStorage.removeItem(key);
}
