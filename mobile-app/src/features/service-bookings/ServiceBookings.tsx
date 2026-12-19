import { useEffect, useRef, useState } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Text, View, Pressable } from "react-native";
import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
  type Timestamp,
} from "firebase/firestore";
import { db } from "../../lib/firebase";
import { api } from "../../lib/api";
import { Action, Field, useTheme } from "../auth/controls";
interface Booking {
  id: string;
  product: string;
  issue: string;
  address: string;
  preferredDate: string;
  status: string;
  createdAt: Timestamp;
}
const empty = { product: "", issue: "", address: "", preferredDate: "" };
export default function ServiceBookings({ uid }: { uid: string }) {
  const { ui } = useTheme();
  const [history, showHistory] = useState(false);
  const [form, setForm] = useState(empty),
    [bookings, setBookings] = useState<Booking[] | null>(null),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [readError, setReadError] = useState("");
  const submission = useRef<{ body: string; id: string } | null>(null),
    sending = useRef(false);
  useEffect(
    () =>
      onSnapshot(
        query(
          collection(db, "serviceBookings"),
          where("customerId", "==", uid),
        ),
        (snap) => {
          setReadError("");
          setBookings(
            snap.docs
              .map((d) => ({ ...d.data(), id: d.id }) as Booking)
              .sort(
                (a, b) =>
                  (b.createdAt?.toMillis() ?? 0) -
                  (a.createdAt?.toMillis() ?? 0),
              ),
          );
        },
        () => setReadError("Service history could not be loaded."),
      ),
    [uid],
  );
  async function submit() {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setMessage("");
    try {
      const body = JSON.stringify(form);
      if (submission.current?.body !== body)
        submission.current = {
          body,
          id: doc(collection(db, "serviceBookings")).id,
        };
      const result = await api<{ bookingId: string }>("/api/service-bookings", {
        ...form,
        requestId: submission.current.id,
      });
      setMessage("Booking requested · " + result.bookingId);
      setForm(empty);
      showHistory(true);
      submission.current = null;
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not request service.");
    } finally {
      setBusy(false);
      sending.current = false;
    }
  }
  const valid =
    form.product.trim().length >= 2 &&
    form.issue.trim().length >= 5 &&
    form.address.trim().length >= 5 &&
    /^\d{4}-\d{2}-\d{2}$/.test(form.preferredDate);
  return (
    <>
      <View
        style={[ui.row, { gap: 0, backgroundColor: ui.card.backgroundColor }]}
      >
        {["Book a service", "My bookings"].map((name, i) => (
          <Pressable
            key={name}
            accessibilityRole="tab"
            accessibilityState={{ selected: history === !!i }}
            onPress={() => showHistory(!!i)}
            style={{
              flex: 1,
              paddingVertical: 13,
              alignItems: "center",
              borderBottomWidth: 3,
              borderColor:
                history === !!i ? ui.brand.color : ui.card.borderColor,
            }}
          >
            <Text
              style={[
                ui.label,
                {
                  fontWeight: "700",
                  color: history === !!i ? ui.brand.color : ui.label.color,
                },
              ]}
            >
              {name}
            </Text>
          </Pressable>
        ))}
      </View>
      {!history ? (
        <>
          <View style={[ui.card, ui.secondary, ui.row]}>
            <Ionicons
              name="construct-outline"
              size={30}
              color={ui.brand.color}
            />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={ui.title}>Purifier service</Text>
              <Text style={ui.label}>
                Choose a preferred date and track your request in My bookings.
              </Text>
            </View>
          </View>
          <View style={ui.card}>
            <Text style={ui.eyebrow}>Service details</Text>
            {(
              [
                ["product", "Product or model", 120],
                ["issue", "Describe the issue", 600],
                ["preferredDate", "Preferred date (YYYY-MM-DD)", 10],
                ["address", "Service address", 300],
              ] as const
            ).map(([key, label, max]) => (
              <Field
                key={key}
                label={label}
                editable={!busy}
                maxLength={max}
                value={form[key]}
                multiline={key === "issue" || key === "address"}
                onChangeText={(v) => setForm((s) => ({ ...s, [key]: v }))}
              />
            ))}
            <Action
              title={busy ? "Submitting…" : "Request service"}
              disabled={!valid || busy}
              onPress={submit}
            />
            {message && !message.startsWith("Booking requested") && (
              <Text accessibilityLiveRegion="polite" style={ui.body}>
                {message}
              </Text>
            )}
          </View>
        </>
      ) : (
        <>
          {" "}
          {message.startsWith("Booking requested") && (
            <Text accessibilityRole="alert" style={ui.body}>
              {message}
            </Text>
          )}
          {readError ? (
            <Text style={ui.error}>{readError}</Text>
          ) : !bookings?.length ? (
            <Text style={ui.body}>
              {bookings ? "No service bookings yet." : "Loading bookings…"}
            </Text>
          ) : null}
          {bookings?.map((b) => (
            <View key={b.id} style={ui.card}>
              <Text style={ui.label}>
                {b.status.toUpperCase()} · {b.preferredDate}
              </Text>
              <Text style={ui.title}>{b.product}</Text>
              <Text style={ui.body}>{b.issue}</Text>
              <Text style={ui.body}>{b.address}</Text>
              <Text style={ui.body} selectable>
                {b.id}
              </Text>
            </View>
          ))}
        </>
      )}
    </>
  );
}
