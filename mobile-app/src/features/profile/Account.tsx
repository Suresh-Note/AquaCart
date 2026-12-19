import Referrals from "./Referrals";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { doc, onSnapshot, runTransaction, updateDoc } from "firebase/firestore";
import type { User } from "firebase/auth";
import { db } from "../../lib/firebase";
import { Action, Field, useTheme } from "../auth/controls";
import { RolePicker, type Role } from "../auth/EmailForm";
import CustomerNavigator from "../../navigation/CustomerNavigator";
import DealerNavigator from "../../navigation/DealerNavigator";
import NotificationSettings from "../notifications/NotificationSettings";
interface Profile {
  displayName: string;
  businessName: string;
  role: Role;
  dealerStatus: "pending" | "approved" | "rejected" | "none";
}
export default function Account({
  user,
  entryRole,
}: {
  user: User;
  entryRole: Role;
}) {
  const { ui } = useTheme();
  const [expanded, expand] = useState(false);
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [role, setRole] = useState(entryRole),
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
  if (profile === undefined)
    return (
      <View style={ui.card}>
        <Text style={ui.body}>{error || "Loading your profile…"}</Text>
        {error ? (
          <Action title="Retry" onPress={() => retry((n) => n + 1)} />
        ) : null}
      </View>
    );
  if (profile === null || edit)
    return (
      <View style={ui.card}>
        <Text style={ui.title}>
          {edit ? "Edit profile" : "Finish your profile"}
        </Text>
        <Text style={ui.body}>{user.email}</Text>
        {!edit ? <RolePicker role={role} change={setRole} /> : null}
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
    );
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => expand(!expanded)}
        style={[
          ui.card,
          { flexDirection: "row", alignItems: "center", padding: 12 },
        ]}
      >
        <View
          style={[
            ui.secondary,
            {
              width: 42,
              height: 42,
              borderRadius: 21,
              alignItems: "center",
              justifyContent: "center",
            },
          ]}
        >
          <Text style={[ui.brand, { fontSize: 19 }]}>
            {profile.displayName.trim()[0]?.toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text
            numberOfLines={1}
            style={[ui.body, { color: ui.title.color, fontWeight: "700" }]}
          >
            {profile.displayName}
          </Text>
          <Text style={ui.label}>
            {profile.role === "dealer" ? "Dealer" : "Customer"}
          </Text>
        </View>
        <Text style={[ui.label, { color: ui.brand.color, fontWeight: "700" }]}>
          {expanded ? "Close  −" : "My account  +"}
        </Text>
      </Pressable>
      {expanded && (
        <>
          <Text style={ui.body}>{user.email}</Text>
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
          <Referrals />
          <NotificationSettings uid={user.uid} email={user.email} />
        </>
      )}
      {profile.role === "customer" ? (
        <CustomerNavigator uid={user.uid} />
      ) : profile.dealerStatus === "approved" ? (
        <DealerNavigator uid={user.uid} />
      ) : (
        <View style={ui.card}>
          <Text style={ui.title}>
            {profile.dealerStatus === "rejected"
              ? "Application rejected"
              : "Pending approval"}
          </Text>
          <Text style={ui.body}>{profile.businessName}</Text>
        </View>
      )}
    </>
  );
}
