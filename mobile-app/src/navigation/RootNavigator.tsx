import { AppUpdates, useAppUpdates } from "../features/notifications/AppUpdates";
import { FormScroll } from "../components/FormScroll";
import { ThemeProvider, useTheme } from "../features/auth/Theme";
import { useEffect, useState } from "react";
import { StatusBar, Text, View, Pressable } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { auth } from "../lib/firebase";
import EmailForm from "../features/auth/EmailForm";
import type { Role } from "../features/auth/portal";
import Account from "../features/profile/Account";
import { detachOnSignOut, watchDevice } from "../features/notifications/device";

export default function RootNavigator() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AppContent />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
function AppContent() {
  useAppUpdates();
  const { ui, dark, toggle } = useTheme();
  const [user, setUser] = useState<User | null | undefined>(undefined),
    [role, setRole] = useState<Role | null>(null),
    [error, setError] = useState("");
  useEffect(() => onAuthStateChanged(auth, setUser), []);
  useEffect(() => (user ? watchDevice(user.uid) : undefined), [user?.uid]);
  async function logout() {
    if (!user) return;
    setError("");
    try {
      await detachOnSignOut(user.uid);
    } catch {
      setError(
        "Push could not be disconnected. Turn it off in Android settings on a shared phone.",
      );
    }
    await signOut(auth).catch(() => setError("Sign-out failed. Try again."));
  }
  return (
    <SafeAreaView style={ui.screen}>
      <StatusBar barStyle={dark ? "light-content" : "dark-content"} />
      {error ? (
        <Text accessibilityRole="alert" style={[ui.error, { padding: 12 }]}>
          {error}
        </Text>
      ) : null}
      {user ? (
        <Account key={user.uid} user={user} entryRole={role} logout={logout} />
      ) : (
        <FormScroll
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[ui.page, { paddingTop: 18 }]}
        >
          <View style={ui.row}>
            <Ionicons name="water" size={28} color={ui.brand.color} />
            <Text style={[ui.brand, { flex: 1, fontStyle: "italic" }]}>
              AquaCart
            </Text>
            <Pressable
              accessibilityRole="switch"
              accessibilityLabel="Dark mode"
              accessibilityState={{ checked: dark }}
              style={ui.iconButton}
              onPress={toggle}
            >
              <Ionicons
                name={dark ? "sunny-outline" : "moon-outline"}
                size={22}
                color={ui.brand.color}
              />
            </Pressable>
          </View>
          {user === undefined ? (
            <Text style={ui.body}>Opening your account…</Text>
          ) : (
            <EmailForm role={role ?? "customer"} change={setRole} />
          )}
          <AppUpdates />
        </FormScroll>
      )}
    </SafeAreaView>
  );
}
