"use client";
import { useEffect, useState } from "react";
import { collection, onSnapshot, query, orderBy } from "firebase/firestore";
import { clients } from "../lib/firebase-client";
import {
  channels,
  labels,
  isStage,
  nextStage,
  type Stage,
  type Channel,
  type Delivery,
} from "../lib/fulfillment";
type EventRow = { stage: Stage } & Record<Channel, Delivery>;
const names = { push: "Push", email: "Email", sms: "SMS" };
const stateNames = {
  preview: "Local preview only",
  pending: "Pending",
  sending: "Sending",
  accepted: "Provider accepted",
  failed: "Failed",
  needs_setup: "Needs setup",
  missing_contact: "Missing contact",
  unconfirmed: "Unconfirmed",
};
const action = {
  processing: "",
  packed: "Mark packed",
  shipped: "Mark shipped",
  delivered: "Mark delivered",
};
export default function OrderActions({
  id,
  status,
  amountDue,
}: {
  id: string;
  status: string;
  amountDue: number;
}) {
  const [open, setOpen] = useState(false),
    [rows, setRows] = useState<EventRow[] | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [readError, setReadError] = useState(""),
    [now, setNow] = useState(Date.now);
  const next = nextStage(status);
  const collect = next === "delivered" && amountDue > 0;
  useEffect(() => {
    if (!open) return;
    setNow(Date.now());
    setReadError("");
    return onSnapshot(
      query(
        collection(clients().db, "orders", id, "notifications"),
        orderBy("createdAt", "desc"),
      ),
      (s) => {
        setReadError("");
        setRows(s.docs.map((d) => d.data() as EventRow));
      },
      () => setReadError("Could not read notification attempts."),
    );
  }, [id, open]);
  useEffect(() => {
    if (
      !open ||
      !rows?.some((row) => channels.some((ch) => row[ch].state === "sending"))
    )
      return;
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, [open, rows]);
  async function submit(path: string, method: string, body: object) {
    setError("");
    setBusy(true);
    try {
      const user = clients().auth.currentUser;
      if (!user) throw new Error("Sign in to update this order.");
      const r = await fetch("/api/orders/" + id + path, {
        method,
        headers: {
          Authorization: "Bearer " + (await user.getIdToken()),
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      if (!r.ok)
        throw new Error(
          (await r.json()).error ?? "Could not update the order.",
        );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update the order.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="order-actions">
      <strong>{isStage(status) ? labels[status] : status}</strong>
      {next && (
        <button
          disabled={busy}
          onClick={() => {
            if (
              collect &&
              !window.confirm(
                `Confirm ₹${(amountDue / 100).toLocaleString("en-IN")} collected for ${id} and mark delivered?`,
              )
            )
              return;
            void submit("", "PATCH", {
              orderStatus: next,
              cashCollected: collect,
            });
          }}
        >
          {collect ? "Confirm cash and delivery" : action[next]}
        </button>
      )}
      <button aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "Hide notifications" : "Notifications"}
      </button>
      {error && <p role="alert">{error}</p>}
      {open && (
        <section aria-label="Notification history">
          {readError ? (
            <p role="alert">{readError}</p>
          ) : !rows?.length ? (
            <p>
              {rows
                ? "No notification events for this order."
                : "Loading notifications…"}
            </p>
          ) : (
            rows.map((row) => {
              const unknown = channels.some(
                (c) =>
                  row[c].state === "unconfirmed" ||
                  (row[c].state === "sending" &&
                    now - (row[c].startedAt ?? 0) > 120000),
              );
              const retry = channels.some((c) =>
                [
                  "pending",
                  "failed",
                  "needs_setup",
                  "missing_contact",
                ].includes(row[c].state),
              );
              const path = "/notifications/" + row.stage + "/retry";
              return (
                <div key={row.stage}>
                  <strong>
                    {row.stage === "processing"
                      ? "Order confirmation"
                      : labels[row.stage]}
                  </strong>
                  <ul>
                    {channels.map((c) => (
                      <li key={c}>
                        {names[c]} · {stateNames[row[c].state]}
                        {row[c].note && <small>{row[c].note}</small>}
                      </li>
                    ))}
                  </ul>
                  {retry && (
                    <button
                      disabled={busy}
                      onClick={() => submit(path, "POST", {})}
                    >
                      Retry pending channels
                    </button>
                  )}
                  {unknown && (
                    <>
                      <small>
                        Check provider activity first. Resending an unconfirmed
                        message may deliver it twice.
                      </small>
                      <button
                        disabled={busy}
                        onClick={() =>
                          submit(path, "POST", { includeUnconfirmed: true })
                        }
                      >
                        Resend unconfirmed
                      </button>
                    </>
                  )}
                </div>
              );
            })
          )}
        </section>
      )}
    </div>
  );
}
