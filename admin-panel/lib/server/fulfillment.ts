import { FieldValue } from "firebase-admin/firestore";
import { isStage, nextStage } from "../fulfillment";
import { backend } from "./firebase-admin";
import { CheckoutError } from "./auth";
import { orderRef } from "./orders";
import {
  dispatchAfterCommit,
  dispatchNotice,
  recordNotice,
} from "./notifications";
export async function updateFulfillment(
  uid: string,
  id: string,
  target: unknown,
  cashCollected = false,
) {
  if (!isStage(target) || target === "processing")
    throw new CheckoutError(400, "Select a fulfillment step.");
  const { db } = backend(),
    order = orderRef(id);
  await db.runTransaction(async (tx) => {
    const [grant, snap] = await tx.getAll(db.doc("admins/" + uid), order);
    if (grant.get("enabled") !== true)
      throw new CheckoutError(403, "Admin access required.");
    if (!snap.exists) throw new CheckoutError(404, "Order not found.");
    const cashDue =
      snap.get("paymentMethod") === "cod" &&
      snap.get("paymentStatus") === "due";
    if (!cashDue && snap.get("paymentStatus") !== "paid")
      throw new CheckoutError(409, "This order is not ready for fulfillment.");
    const previous = snap.get("orderStatus");
    if (previous === target) return;
    if (nextStage(previous) !== target)
      throw new CheckoutError(
        409,
        "The order has a different status. Review the current step.",
      );
    const collect = cashDue && target === "delivered";
    if (collect && !cashCollected)
      throw new CheckoutError(
        409,
        "Confirm cash collection before marking delivered.",
      );
    tx.update(order, {
      ...(collect
        ? {
            paymentStatus: "paid",
            paidAt: FieldValue.serverTimestamp(),
            collectedBy: uid,
          }
        : {}),
      orderStatus: target,
      statusUpdatedAt: FieldValue.serverTimestamp(),
    });
    recordNotice(tx, order, snap.get("buyerId"), target);
  });
  await dispatchAfterCommit(order, target);
  return { orderId: id, orderStatus: target };
}
export async function retryNotifications(
  uid: string,
  id: string,
  event: string,
  includeUnconfirmed: boolean,
) {
  const { db } = backend();
  if ((await db.doc("admins/" + uid).get()).get("enabled") !== true)
    throw new CheckoutError(403, "Admin access required.");
  if (!isStage(event))
    throw new CheckoutError(400, "Invalid notification event.");
  const order = orderRef(id);
  if (!(await order.collection("notifications").doc(event).get()).exists)
    throw new CheckoutError(404, "Notification event not found.");
  await dispatchNotice(order, event, { retry: true, includeUnconfirmed });
  return { ok: true };
}
