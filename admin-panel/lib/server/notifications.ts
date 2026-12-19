import { randomUUID } from "node:crypto";
import {
  FieldValue,
  type DocumentReference,
  type Transaction,
} from "firebase-admin/firestore";
import {
  channels,
  type Channel,
  type Delivery,
  type Stage,
} from "../fulfillment";
import { backend } from "./firebase-admin";
import { sendNotice, type SendNotice } from "./notification-providers";
export function recordNotice(
  tx: Transaction,
  order: DocumentReference,
  buyerId: string,
  stage: Stage,
) {
  tx.create(order.collection("notifications").doc(stage), {
    stage,
    buyerId,
    createdAt: FieldValue.serverTimestamp(),
    push: { state: "pending" },
    email: { state: "pending" },
    sms: { state: "pending" },
  });
}
export async function dispatchNotice(
  order: DocumentReference,
  stage: Stage,
  options: { retry?: boolean; includeUnconfirmed?: boolean } = {},
  send: SendNotice = sendNotice,
) {
  const event = order.collection("notifications").doc(stage),
    { db, auth } = backend(),
    lease = randomUUID();
  const claim = await db.runTransaction(async (tx) => {
    const snapshot = await tx.get(event);
    if (!snapshot.exists) return null;
    const selected: Channel[] = [];
    const updates: Record<string, Delivery> = {};
    const now = Date.now();
    for (const ch of channels) {
      const delivery = snapshot.get(ch) as Delivery;
      const expired =
        delivery.state === "sending" &&
        now - (delivery.startedAt ?? 0) > 120000;
      const ambiguous = delivery.state === "unconfirmed" || expired;
      const retryable =
        delivery.state === "failed" ||
        delivery.state === "needs_setup" ||
        delivery.state === "missing_contact";
      if (
        delivery.state === "pending" ||
        (options.retry &&
          (retryable || (ambiguous && options.includeUnconfirmed)))
      ) {
        selected.push(ch);
        updates[ch] = { state: "sending", startedAt: now, lease };
      } else if (expired) {
        updates[ch] = {
          state: "unconfirmed",
          note: "Dispatch was interrupted. Check the provider before resending.",
        };
      }
    }
    const uid = snapshot.get("buyerId") as string;
    const contact = selected.length
      ? (await tx.get(db.collection("notificationContacts").doc(uid))).data()
      : undefined;
    if (Object.keys(updates).length) tx.update(event, updates);
    return {
      uid,
      selected,
      phone: contact?.phone as string | undefined,
      pushToken: contact?.pushToken as string | undefined,
    };
  });
  if (!claim) return;
  // Deliver in parallel, but serialize acknowledgments that update the same document.
  let lastWrite: Promise<unknown> = Promise.resolve();
  const completed = await Promise.allSettled(
    claim.selected.map(async (channel) => {
      let outcome: Delivery;
      try {
        const email =
          channel === "email"
            ? (await auth.getUser(claim.uid)).email
            : undefined;
        outcome = await send(channel, {
          orderId: order.id,
          stage,
          email,
          phone: claim.phone,
          pushToken: claim.pushToken,
        });
      } catch {
        outcome = {
          state: "failed",
          note: "Could not prepare the notification.",
        };
      }
      const write = lastWrite.then(() =>
        db.runTransaction(async (tx) => {
          if ((await tx.get(event)).get(channel + ".lease") === lease)
            tx.update(event, { [channel]: outcome });
        }),
      );
      lastWrite = write.catch(() => {});
      await write;
    }),
  );
  for (const result of completed)
    if (result.status === "rejected") throw result.reason;
}
// A committed order or fulfillment change succeeds even if dispatch is interrupted.
// Pending notifications remain actionable from the admin order row.
export async function dispatchAfterCommit(
  order: DocumentReference,
  stage: Stage,
) {
  try {
    await dispatchNotice(order, stage);
  } catch {
    console.error("Notification dispatch interrupted", order.id, stage);
  }
}
