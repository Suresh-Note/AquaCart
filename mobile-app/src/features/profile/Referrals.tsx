import { useState } from "react";
import { Share, Text, View } from "react-native";
import { Reveal } from "../../components/Reveal";
import { api, ApiError } from "../../lib/api";
import { Action, Field, useTheme } from "../auth/controls";

interface Summary {
  code: string;
  invites: number;
  used: boolean;
}

export default function Referrals() {
  const { ui } = useTheme();
  const [open, setOpen] = useState(false);
  const [account, setAccount] = useState<Summary>();
  const [invite, setInvite] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function load(redeem = false) {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const result = await api<Summary>(
        "/api/referrals",
        redeem
          ? { action: "redeem", code: invite.trim() }
          : { action: "account" },
      );
      setAccount(result);
      if (redeem) {
        setInvite("");
        setMessage("Invite accepted. Your friend’s count has been updated.");
      }
    } catch (e) {
      setError(
        e instanceof ApiError
          ? e.message
          : "Could not reach AquaCart. Check your connection.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (!open)
    return (
      <Action
        secondary
        title="Invite friends"
        onPress={() => {
          setOpen(true);
          void load();
        }}
      />
    );
  return (
    <View style={ui.card}>
      <Text style={ui.title}>Invite friends</Text>
      {account && (
        <>
          <Reveal key={account.invites}>
            <View
              style={[ui.secondary, { padding: 15, gap: 5, borderRadius: 14 }]}
            >
              <Text style={ui.label}>Your invite code</Text>
              <Text selectable style={[ui.brand, { letterSpacing: 2 }]}>
                {account.code}
              </Text>
              <Text style={ui.body}>
                {account.invites === 1
                  ? "1 friend joined"
                  : account.invites + " friends joined"}
              </Text>
            </View>
          </Reveal>
          <Action
            title="Share my code"
            onPress={() => {
              void Share.share({
                message:
                  "Join me on AquaCart! Open Invite friends and enter my code " +
                  account.code +
                  ".",
              }).catch(() =>
                setError("Select your code above to copy it instead."),
              );
            }}
          />
          {!account.used ? (
            <>
              <Field
                label="Have a friend's code?"
                autoCapitalize="characters"
                autoCorrect={false}
                value={invite}
                maxLength={10}
                onChangeText={(v) =>
                  setInvite(v.replace(/\s/g, "").toUpperCase())
                }
                placeholder="10 characters"
              />
              <Action
                title="Use invite code"
                disabled={busy || invite.trim().length !== 10}
                onPress={() => void load(true)}
              />
            </>
          ) : (
            <Text style={ui.body}>{message || "✓ Invite code redeemed"}</Text>
          )}
        </>
      )}
      {busy && <Text style={ui.body}>Updating invitations…</Text>}
      {error ? (
        <Text accessibilityRole="alert" style={ui.error}>
          {error}
        </Text>
      ) : null}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Action
            title="Refresh"
            disabled={busy}
            secondary
            onPress={() => void load()}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Action
            title="Close"
            secondary
            onPress={() => setOpen(false)}
            disabled={busy}
          />
        </View>
      </View>
    </View>
  );
}
