import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Action, Field, useTheme } from "../auth/controls";
import { api } from "../../lib/api";
import { disablePush, enablePush, supportsNativePush } from "./device";
interface Preferences {
  phone: string;
  hasPush: boolean;
}
export default function NotificationSettings({
  uid,
  email,
}: {
  uid: string;
  email: string | null;
}) {
  const { ui } = useTheme();
  const [open, toggle] = useState(false),
    [data, setData] = useState<Preferences | null>(null),
    [phone, setPhone] = useState(""),
    [message, say] = useState(""),
    [busy, working] = useState(false),
    [load, reload] = useState(0);
  useEffect(() => {
    if (!open) return;
    let active = true;
    setData(null);
    say("");
    api<Preferences>("/api/notification-settings")
      .then((p) => {
        if (active) {
          setData(p);
          setPhone(p.phone);
        }
      })
      .catch(() => {
        if (active) say("Could not load notification settings.");
      });
    return () => {
      active = false;
    };
  }, [uid, open, load]);
  async function save(action: () => Promise<void>, success: string) {
    working(true);
    say("");
    try {
      await action();
      say(success);
    } catch (e) {
      say(
        e instanceof Error
          ? e.message
          : "Could not save notification settings.",
      );
    } finally {
      working(false);
    }
  }
  return (
    <>
      <Action
        secondary
        title={open ? "Close order alerts" : "Order alerts"}
        disabled={busy}
        onPress={() => toggle(!open)}
      />
      {open && (
        <View style={ui.card}>
          <Text style={ui.title}>Order alerts</Text>
          <Text style={ui.body}>Email · {email}</Text>
          {data ? (
            <>
              <Field
                label="SMS number with country code"
                autoComplete="tel"
                keyboardType="phone-pad"
                placeholder="+91…"
                value={phone}
                editable={!busy}
                onChangeText={setPhone}
              />
              <Text style={ui.body}>
                Save your number to receive order and shipping texts. Clear
                the field to turn SMS off.
              </Text>
              <Action
                title="Save SMS number"
                disabled={busy || phone.trim() === data.phone}
                onPress={() =>
                  save(async () => {
                    const value = phone.trim();
                    await api("/api/notification-settings", {
                      action: "sms",
                      phone: value,
                    });
                    setData({ ...data, phone: value });
                  }, "SMS settings saved.")
                }
              />
              <Text style={ui.body}>
                {data.hasPush
                  ? "Push is enabled for a registered Android device."
                  : "Push is off."}
              </Text>
              {supportsNativePush ? (
                <Action
                  title="Enable push on this phone"
                  disabled={busy}
                  onPress={() =>
                    save(async () => {
                      await enablePush(uid);
                      setData({ ...data, hasPush: true });
                    }, "This phone will receive order alerts.")
                  }
                />
              ) : (
                <Text style={ui.body}>
                  Use the AquaCart Android build to enable push.
                </Text>
              )}
              {data.hasPush && (
                <Action
                  title="Turn off push"
                  secondary
                  disabled={busy}
                  onPress={() =>
                    save(async () => {
                      await disablePush(uid);
                      setData({ ...data, hasPush: false });
                    }, "Push turned off.")
                  }
                />
              )}
            </>
          ) : message ? (
            <Action
              secondary
              title="Reload settings"
              onPress={() => reload((n) => n + 1)}
            />
          ) : (
            <Text style={ui.body}>Loading settings…</Text>
          )}
          {message && (
            <Text accessibilityLiveRegion="polite" style={ui.body}>
              {message}
            </Text>
          )}
        </View>
      )}
    </>
  );
}
