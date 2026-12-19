import { AppUpdates } from "../notifications/AppUpdates";
import { FormScroll } from "../../components/FormScroll";
import { ActivityIndicator } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import Referrals from "./Referrals";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { doc, onSnapshot, runTransaction, updateDoc } from "firebase/firestore";
import type { User } from "firebase/auth";
import { db } from "../../lib/firebase";
import { Action, Field, useTheme } from "../auth/controls";
import { RolePicker } from "../auth/EmailForm";
import { portalFor, type DealerStatus, type Role } from "../auth/portal";
import CustomerNavigator from "../../navigation/CustomerNavigator";
import DealerNavigator from "../../navigation/DealerNavigator";
import NotificationSettings from "../notifications/NotificationSettings";
interface Profile {
  displayName: string;
  businessName: string;
  role: Role;
  dealerStatus: DealerStatus;
}
export default function Account({
  user,
  entryRole,
  logout,
}: {
  user: User;
  entryRole: Role | null;
  logout: () => void;
}) {
  const { ui } = useTheme();

  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [role, setRole] = useState<Role>(entryRole ?? "customer"),
    [name, setName] = useState(""),
    [business, setBusiness] = useState(""),
    [edit, setEdit] = useState(false);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [attempt, retry] = useState(0);
  useEffect(() => {
    setError("");
    return onSnapshot(
      doc(db, "users", user.uid),
      { includeMetadataChanges: true },
      (snap) => {
        if (
          snap.metadata.hasPendingWrites ||
          (!snap.exists() && snap.metadata.fromCache)
        )
          return;
        setProfile(snap.exists() ? (snap.data() as Profile) : null);
      },
      () =>
        setError(
          "Your profile could not be loaded. Check your connection and try again.",
        ),
    );
  }, [user.uid, attempt]);
  async function save() {
    const displayName = name.trim(),
      businessName = business.trim();
    if (!displayName || (!profile && role === "dealer" && !businessName)) {
      setError("Enter your name and any required business name.");
      return;
    }
    setBusy(true);
    setError("");
    const ref = doc(db, "users", user.uid);
    try {
      if (profile) {
        await updateDoc(ref, { displayName });
      } else {
        await runTransaction(db, async (tx) => {
          if ((await tx.get(ref)).exists()) return;
          tx.set(ref, {
            displayName,
            email: user.email,
            role,
            businessName: role === "dealer" ? businessName : "",
            dealerStatus: role === "dealer" ? "pending" : "none",
          });
        });
      }
      setEdit(false);
    } catch {
      setError("Your profile could not be saved. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  const feedback = error ? (
    <Text accessibilityRole="alert" style={ui.error}>
      {error}
    </Text>
  ) : null;

  const form =
    profile === null || edit ? (
      <View style={ui.card}>
        <Text style={ui.title}>
          {edit ? "Edit profile" : "Finish your profile"}
        </Text>
        <Text style={ui.body}>{user.email}</Text>
        {!edit ? (
          <RolePicker role={role} change={setRole} disabled={busy} />
        ) : null}
        <Field
          label="Your name"
          value={name}
          maxLength={100}
          onChangeText={setName}
        />
        {!edit && role === "dealer" ? (
          <Field
            label="Business name"
            value={business}
            maxLength={100}
            onChangeText={setBusiness}
          />
        ) : null}
        {feedback}
        <Action
          title={
            busy
              ? "Saving…"
              : !edit && role === "dealer"
                ? "Submit dealer application"
                : "Save profile"
          }
          disabled={busy}
          onPress={save}
        />
        {edit ? (
          <Action
            secondary
            title="Cancel"
            disabled={busy}
            onPress={() => {
              setEdit(false);
              setError("");
            }}
          />
        ) : null}
      </View>
    ) : null;
  const signOut = <Action title="Sign out" secondary onPress={logout} />;
  if (profile === undefined && !error)
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          gap: 15,
        }}
      >
        <Ionicons name="water" color={ui.ocean.color} size={50} />
        <Text
          style={[ui.brand, { fontStyle: "italic", color: ui.ocean.color }]}
        >
          AquaCart
        </Text>
        <ActivityIndicator
          accessibilityLabel="Loading your profile"
          color={ui.brand.color}
        />
      </View>
    );
  const portal = profile && portalFor(profile, role);
  if (portal === "customerMismatch" || portal === "invalid")
    return (
      <FormScroll contentContainerStyle={ui.page}>
        <Text style={ui.brand}>AquaCart</Text>
        <View style={ui.card}>
          <Ionicons
            name="storefront-outline"
            size={32}
            color={ui.brand.color}
          />
          <Text style={ui.title}>
            {portal === "invalid"
              ? "Account unavailable"
              : "This is a customer account"}
          </Text>
          <Text style={ui.label}>{user.email}</Text>
          {portal === "customerMismatch" && (
            <>
              <Text style={ui.body}>
                Sign out to use your dealer email. To apply, select Dealer and
                create a new account with a different email.
              </Text>
              <Action
                title="Continue as customer"
                onPress={() => setRole("customer")}
              />
            </>
          )}
          {signOut}
        </View>
      </FormScroll>
    );
  if (!profile || portal === "application")
    return (
      <FormScroll
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={ui.page}
      >
        <Text style={ui.brand}>AquaCart</Text>
        {profile === undefined ? (
          <View style={ui.card}>
            <Text style={ui.body}>{error || "Loading your profile…"}</Text>
            {error ? (
              <Action title="Retry" onPress={() => retry((n) => n + 1)} />
            ) : null}
          </View>
        ) : (
          (form ?? (
            <View style={ui.card}>
              <Text style={ui.eyebrow}>Dealer application</Text>
              <Text style={ui.title}>
                {profile?.dealerStatus === "rejected"
                  ? "Application rejected"
                  : "Pending approval"}
              </Text>
              <Text style={ui.body}>{profile?.businessName}</Text>
              <Text style={ui.label}>{user.email}</Text>
            </View>
          ))
        )}
        {signOut}
      </FormScroll>
    );
  const details = form ?? (
    <View style={ui.card}>
      <View style={ui.row}>
        <View style={[ui.iconButton, ui.secondary]}>
          <Text style={[ui.brand, { fontSize: 20 }]}>
            {profile.displayName.trim()[0]?.toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={[ui.title, { fontSize: 20 }]}>
            {profile.displayName}
          </Text>
          <Text style={ui.label}>{user.email}</Text>
        </View>
      </View>
      <Text style={ui.eyebrow}>
        {profile.role === "dealer"
          ? "Approved dealer · " + profile.businessName
          : "Customer account"}
      </Text>
      <Action
        secondary
        title="Edit profile"
        onPress={() => {
          setName(profile.displayName);
          setEdit(true);
          setError("");
        }}
      />
      {feedback}
    </View>
  );
  const settings = (
    <>
      <Text style={[ui.title, { fontSize: 18 }]}>Account settings</Text>
      <Referrals />
      <AppUpdates />
      <NotificationSettings uid={user.uid} email={user.email} />
      {signOut}
    </>
  );
  const shop = { uid: user.uid, details, settings };
  return portal === "wholesale" ? (
    <DealerNavigator {...shop} businessName={profile.businessName} />
  ) : (
    <CustomerNavigator {...shop} />
  );
}
