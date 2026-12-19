import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { AccessibilityInfo, StyleSheet, useColorScheme } from "react-native";

const key = "aquacart.appearance";
function styles(dark: boolean) {
  const ink = dark ? "#ebfaf7" : "#103438";
  const accent = dark ? "#68e0c9" : "#086455";
  const line = dark ? "#2b4a51" : "#d8e7e5";
  const secondary = dark ? "#204340" : "#ddf1eb";
  const surface = dark ? "#132b33" : "#ffffff";
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: dark ? "#081b23" : "#f4f9f8" },
    row: { flexDirection: "row", alignItems: "center", gap: 10 },
    eyebrow: {
      fontWeight: "800",
      fontSize: 11,
      letterSpacing: 1.2,
      color: accent,
      textTransform: "uppercase",
    },
    iconButton: {
      minWidth: 44,
      minHeight: 44,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 22,
    },
    page: {
      alignSelf: "center",
      width: "100%",
      maxWidth: 680,
      padding: 16,
      paddingBottom: 36,
      gap: 14,
    },
    brand: {
      fontSize: 25,
      fontWeight: "800",
      letterSpacing: -0.8,
      color: accent,
    },
    title: { fontSize: 25, fontWeight: "700", letterSpacing: -0.6, color: ink },
    body: { fontSize: 16, lineHeight: 23, color: dark ? "#c3d9de" : "#355b5a" },
    card: {
      gap: 13,
      padding: 17,
      borderColor: line,
      borderWidth: 1,
      borderRadius: 20,
      backgroundColor: surface,
    },
    input: {
      minHeight: 48,
      borderWidth: 1,
      borderColor: dark ? "#63888e" : "#8aa7a5",
      backgroundColor: surface,
      paddingHorizontal: 13,
      borderRadius: 12,
      color: ink,
      fontSize: 16,
    },
    label: {
      fontSize: 14,
      fontWeight: "500",
      color: dark ? "#adcacb" : "#3d635e",
    },
    action: {
      minHeight: 48,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 12,
      paddingVertical: 9,
      backgroundColor: accent,
      borderRadius: 13,
    },
    secondary: { backgroundColor: secondary },
    actionText: {
      fontSize: 16,
      color: dark ? "#032e2c" : "white",
      fontWeight: "600",
      textAlign: "center",
    },
    secondaryText: { color: accent },
    error: { color: dark ? "#ffaba2" : "#9b291e", fontSize: 15 },
  });
}
const themes = { dark: styles(true), light: styles(false) };
const Appearance = createContext({
  ui: themes.light,
  dark: false,
  motion: false,
  toggle: () => {},
});
export const useTheme = () => useContext(Appearance);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [choice, setChoice] = useState<boolean>();
  const [motion, setMotion] = useState(false);
  const dark = choice ?? system === "dark";
  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(key)
      .then((value) => {
        if (mounted && (value === "dark" || value === "light"))
          setChoice((previous) => previous ?? value === "dark");
      })
      .catch(() => {});
    const update = (reduce: boolean) => {
      if (mounted) setMotion(!reduce);
    };
    AccessibilityInfo.isReduceMotionEnabled()
      .then(update)
      .catch(() => {});
    const listener = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      update,
    );
    return () => {
      mounted = false;
      listener.remove();
    };
  }, []);
  function toggle() {
    setChoice(!dark);
    AsyncStorage.setItem(key, dark ? "light" : "dark").catch(() => {});
  }
  return (
    <Appearance.Provider
      value={{ ui: dark ? themes.dark : themes.light, dark, motion, toggle }}
    >
      {children}
    </Appearance.Provider>
  );
}
