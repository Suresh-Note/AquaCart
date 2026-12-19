import { ThemeProvider } from "../features/auth/Theme";
import { useEffect, useState } from "react";
import { ScrollView, StatusBar, Text, View, Switch } from "react-native";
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
  const [user, setUser] = useState<User | null | undefined>(undefined),
    [role, setRole] = useState<Role>("customer"),
    [error, setError] = useState("");
  useEffect(() => onAuthStateChanged(auth, setUser), []);
  useEffect(() => (user ? watchDevice(user.uid) : undefined), [user?.uid]);
  return (
    <SafeAreaProvider>
      <SafeAreaView style={ui.screen}>
        <StatusBar barStyle={dark ? "light-content" : "dark-content"} />
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={ui.page}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text style={[ui.brand, { flex: 1 }]}>AquaCart</Text>
            <Text style={ui.label}>Dark mode</Text>
            <Switch
              accessibilityLabel="Dark mode"
              value={dark}
              onValueChange={toggle}
              trackColor={{ false: "#9bb8b3", true: "#198674" }}
              thumbColor="#fff"
            />
          </View>
          {user === undefined ? (
            <Text style={ui.body}>Opening your account…</Text>
          ) : user ? (
            <>
              <Account key={user.uid} user={user} entryRole={role} />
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
