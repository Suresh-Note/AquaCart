import { useState } from "react";
import { Image, Text, View } from "react-native";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { auth } from "../../lib/firebase";
import { Action, Field, useTheme } from "./controls";
export type Role = "customer" | "dealer";
export function RolePicker({
  role,
  change,
}: {
  role: Role;
  change: (role: Role) => void;
}) {
  return (
    <View style={{ flexDirection: "row", gap: 10 }}>
      {(["customer", "dealer"] as const).map((item) => (
        <View key={item} style={{ flex: 1 }}>
          <Action
            title={item === "dealer" ? "Dealer" : "Customer"}
            secondary={role !== item}
            onPress={() => change(item)}
          />
        </View>
      ))}
    </View>
  );
}
export default function EmailForm({
  role,
  change,
}: {
  role: Role;
  change: (role: Role) => void;
}) {
  const { ui } = useTheme();
  const [register, setRegister] = useState(false),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit() {
    setError("");
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    setBusy(true);
    try {
      await (
        register ? createUserWithEmailAndPassword : signInWithEmailAndPassword
      )(auth, email.trim(), password);
    } catch (e) {
      const code = (e as { code?: string }).code;
      const messages: Record<string, string> = {
        "auth/email-already-in-use":
          "This email already has an account. Sign in to continue.",
        "auth/invalid-email": "Enter a valid email address.",
        "auth/weak-password": "Choose a password of at least six characters.",
        "auth/invalid-credential": "Check your email and password.",
        "auth/too-many-requests": "Please wait before trying again.",
        "auth/network-request-failed":
          "Check your internet connection and try again.",
      };
      setError(
        messages[code ?? ""] ?? "Sign-in could not finish. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          padding: 20,
          borderRadius: 22,
          backgroundColor: "#074f4b",
        }}
      >
        <View style={{ flex: 1, gap: 7 }}>
          <Text
            style={{
              color: "#97efda",
              letterSpacing: 1.5,
              fontSize: 11,
              fontWeight: "800",
            }}
          >
            {role === "dealer" ? "DEALER PORTAL" : "WATER CARE"}
          </Text>
          <Text
            style={{
              fontSize: 22,
              lineHeight: 27,
              color: "white",
              fontWeight: "700",
            }}
          >
            {role === "dealer"
              ? "Wholesale supplies"
              : "Purifiers, filters & service"}
          </Text>
        </View>
        <View
          style={{ padding: 10, borderRadius: 52, backgroundColor: "white" }}
        >
          <Image
            source={require("../../../assets/pearl-purifier.jpg")}
            resizeMode="contain"
            style={{ width: 75, height: 75, borderRadius: 38 }}
          />
        </View>
      </View>
      <View style={ui.card}>
        <RolePicker role={role} change={change} />
        <Text accessibilityRole="header" style={ui.title}>
          {role === "customer" ? "Customer" : "Dealer"}{" "}
          {register ? "registration" : "sign-in"}
        </Text>
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          keyboardType="email-address"
        />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
          autoComplete={register ? "new-password" : "current-password"}
        />
        {error ? (
          <Text accessibilityRole="alert" style={ui.error}>
            {error}
          </Text>
        ) : null}
        <Action
          title={
            busy ? "Please wait…" : register ? "Create account" : "Sign in"
          }
          disabled={busy}
          onPress={submit}
        />
        <Action
          secondary
          disabled={busy}
          title={
            register ? "Already registered? Sign in" : "Create a new account"
          }
          onPress={() => {
            setRegister(!register);
            setError("");
          }}
        />
      </View>
    </>
  );
}
