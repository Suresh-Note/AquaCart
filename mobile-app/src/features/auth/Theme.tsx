import { useFonts } from "expo-font";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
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
  const ink = dark ? "#edf6ff" : "#102744";
  const accent = dark ? "#61e6d2" : "#007568";
  const line = dark ? "#28415a" : "#dfe9f3";
  const secondary = dark ? "#163650" : "#e1f5f5";
  const surface = dark ? "#11273c" : "#ffffff";
  return StyleSheet.create({
    masthead: { backgroundColor: dark ? "#102d4c" : "#d9efff" },
    ocean: { color: dark ? "#83ccff" : "#0759b6" },
    saved: { color: dark ? "#ff91ac" : "#db2855" },
    screen: { flex: 1, backgroundColor: dark ? "#08192a" : "#f3f7fc" },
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
      padding: 12,
      paddingBottom: 36,
      gap: 12,
    },
    brand: {
      fontSize: 25,
      fontWeight: "800",
      letterSpacing: -0.8,
      color: accent,
    },
    title: { fontSize: 21, fontWeight: "700", letterSpacing: -0.6, color: ink },
    body: { fontSize: 16, lineHeight: 23, color: dark ? "#c3d9de" : "#324762" },
    card: {
      gap: 13,
      padding: 15,
      borderColor: line,
      borderWidth: 1,
      borderRadius: 12,
      backgroundColor: surface,
    },
    input: {
      minHeight: 54,
      borderWidth: 1.5,
      borderColor: dark ? "#63888e" : "#a4b8ca",
      backgroundColor: surface,
      paddingHorizontal: 13,
      borderRadius: 8,
      color: dark ? "#ffffff" : "#071a33",
      fontSize: 18,
      paddingVertical: 11,
    },
    label: {
      fontSize: 14,
      fontWeight: "500",
      color: dark ? "#adcacb" : "#496079",
    },
    action: {
      minHeight: 48,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 12,
      paddingVertical: 9,
      backgroundColor: accent,
      borderRadius: 9,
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
  fontsReady: false,
  toggle: () => {},
});
export const useTheme = () => useContext(Appearance);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [fontsReady] = useFonts({ Inter_500Medium });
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
      value={{
        ui: dark ? themes.dark : themes.light,
        dark,
        motion,
        toggle,
        fontsReady,
      }}
    >
      {children}
    </Appearance.Provider>
  );
}
