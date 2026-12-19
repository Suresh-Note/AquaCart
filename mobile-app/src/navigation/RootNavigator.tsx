import { ThemeProvider } from "../features/auth/Theme";
import { useCallback, useEffect, useRef, useState } from "react";
import { PageTop } from "./PageTop";
import { ScrollView, StatusBar, Text, View, Pressable } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { auth } from "../lib/firebase";
import EmailForm, { type Role } from "../features/auth/EmailForm";
import Account from "../features/profile/Account";
import { Action, useTheme } from "../features/auth/controls";
import { detachOnSignOut, watchDevice } from "../features/notifications/device";
export default function RootNavigator() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}

function AppContent() {
  const { ui, dark, toggle } = useTheme();
  const scroll = useRef<ScrollView>(null);
  const top = useCallback(
    () => scroll.current?.scrollTo({ y: 0, animated: false }),
    [],
  );
  const [user, setUser] = useState<User | null | undefined>(undefined),
    [role, setRole] = useState<Role>("customer"),
    [error, setError] = useState("");
  useEffect(() => onAuthStateChanged(auth, setUser), []);
  useEffect(() => (user ? watchDevice(user.uid) : undefined), [user?.uid]);
  return (
    <SafeAreaProvider>
      <SafeAreaView style={ui.screen}>
        <StatusBar barStyle={dark ? "light-content" : "dark-content"} />
        <View
          style={[
            ui.row,
            {
              paddingHorizontal: 18,
              paddingVertical: 7,
              backgroundColor: ui.card.backgroundColor,
              borderBottomWidth: 1,
              borderColor: ui.card.borderColor,
            },
          ]}
        >
          <View
            style={{
              backgroundColor: "#07544d",
              width: 34,
              height: 34,
              borderRadius: 12,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <Ionicons name="water" size={22} color="#92f4dd" />
          </View>
          <Text style={[ui.brand, { flex: 1 }]}>AquaCart</Text>
          <Pressable
            accessibilityRole="switch"
            accessibilityLabel="Dark mode"
            accessibilityState={{ checked: dark }}
            onPress={toggle}
            style={[ui.iconButton, ui.secondary]}
          >
            <Ionicons
              name={dark ? "sunny-outline" : "moon-outline"}
              size={21}
              color={ui.brand.color}
            />
          </Pressable>
        </View>
        <ScrollView
          ref={scroll}
          key={user?.uid ?? "guest"}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={ui.page}
        >
          {user === undefined ? (
            <Text style={ui.body}>Opening your account…</Text>
          ) : user ? (
            <>
              <PageTop.Provider value={top}>
                <Account key={user.uid} user={user} entryRole={role} />
              </PageTop.Provider>
              <Action
                secondary
                title="Sign out"
                onPress={async () => {
                  setError("");
                  try {
                    await detachOnSignOut(user.uid);
                  } catch {
                    setError(
                      "Push could not be disconnected. Turn it off in Android settings on a shared phone.",
                    );
                  }
                  await signOut(auth).catch(() =>
                    setError("Sign-out failed. Try again."),
                  );
                }}
              />
            </>
          ) : (
            <EmailForm role={role} change={setRole} />
          )}
          {error ? <Text style={ui.error}>{error}</Text> : null}
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
