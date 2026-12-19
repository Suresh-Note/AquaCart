import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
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
      <View style={ui.card}>
        <Text style={ui.title}>Book a service</Text>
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
        {message && (
          <Text accessibilityLiveRegion="polite" style={ui.body}>
            {message}
          </Text>
        )}
      </View>
      <Text style={ui.title}>My service bookings</Text>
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
          <Text style={ui.body}>{b.product}</Text>
          <Text style={ui.body}>{b.issue}</Text>
          <Text style={ui.body}>{b.address}</Text>
          <Text style={ui.body} selectable>{b.id}</Text>
        </View>
      ))}
    </>
  );
}
