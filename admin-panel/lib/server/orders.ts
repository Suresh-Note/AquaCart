import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { backend } from "./firebase-admin";
import { CheckoutError } from "./auth";
import { buyerTier, catalogProducts } from "./pricing";
import { readCart, sameCart, totalCart } from "./cart";
import { recordNotice, dispatchAfterCommit } from "./notifications";
export function orderRef(id: unknown) {
  if (typeof id !== "string" || !/^AC-[a-f0-9]{32}$/.test(id))
    throw new CheckoutError(400, "Invalid AquaCart order ID.");
  return backend().db.collection("orders").doc(id);
}
export async function createOrder(uid: string, input: Record<string, unknown>) {
  const attempt = input.attemptId;
  if (typeof attempt !== "string" || !/^\w{20}$/.test(attempt))
    throw new CheckoutError(400, "Invalid checkout attempt.");
  const { items, deliveryAddress } = readCart(input);
  const id =
    "AC-" +
    createHash("sha256")
      .update(uid + "|" + attempt)
      .digest("hex")
      .slice(0, 32);
  const { db } = backend(),
    ref = orderRef(id);
  const amountPaise = await db.runTransaction(async (tx) => {
    const [account, current] = await tx.getAll(
      db.collection("users").doc(uid),
      ref,
    );
    const tier = buyerTier(account.data());
    if (current.exists) {
      const order = current.data()!;
      if (
        order.buyerId !== uid ||
        !sameCart(order, items, deliveryAddress) ||
        (order.priceTier ?? "retail") !== tier
      )
        throw new CheckoutError(
          409,
          "This checkout already belongs to a different cart.",
        );
      if (order.paymentMethod !== "cod")
        throw new CheckoutError(
          409,
          "This checkout has expired. Start a new cart.",
        );
      return order.amountPaise as number;
    }
    if (!deliveryAddress)
      throw new CheckoutError(
        400,
        "Choose a delivery address and map pin before starting a new order.",
      );
    const products = await catalogProducts(
      tier,
      items.map((item) => item.productId),
      tx,
    );
    const cart = totalCart(products, items);
    tx.create(ref, {
      ...cart,
      deliveryAddress,
      buyerId: uid,
      attemptId: attempt,
      createdAt: FieldValue.serverTimestamp(),
      paymentMethod: "cod",
      paymentStatus: "due",
      orderStatus: "processing",
    });
    recordNotice(tx, ref, uid, "processing");
    return cart.amountPaise;
  });
  // Retries share one ID and the notification dispatcher claims each channel only once.
  await dispatchAfterCommit(ref, "processing");
  return { orderId: id, paymentMethod: "cod", amountPaise };
}
