import { useEffect, useState } from "react";
import {
  collection,
  onSnapshot,
  query,
  where,
  type Timestamp,
} from "firebase/firestore";
import { db } from "../../lib/firebase";
import type { OrderLine, DeliveryAddress } from "../catalog/types";
export interface Purchase {
  items?: OrderLine[];
  deliveryAddress?: DeliveryAddress | null;
  id: string;
  attemptId: string;
  productId: string;
  productName: string;
  quantity: number;
  amountPaise: number;
  unitPricePaise: number;
  paymentStatus: "due" | "pending" | "paid";
  paymentMethod?: "cod";
  orderStatus: string;
  createdAt: Timestamp;
}
export function orderStatusLabel(order: Purchase) {
  if (order.paymentStatus === "pending")
    return "Previous checkout · Incomplete";
  const stage = order.orderStatus || "processing";
  const payment =
    order.paymentMethod === "cod"
      ? order.paymentStatus === "due"
        ? "Cash on delivery"
        : "Cash collected"
      : "Previous order";
  return payment + " · " + stage.charAt(0).toUpperCase() + stage.slice(1);
}
export function useOrders(uid: string) {
  const [orders, setOrders] = useState<Purchase[]>([]),
    [error, setError] = useState("");
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, "orders"), where("buyerId", "==", uid)),
        (snapshot) => {
          setError("");
          setOrders(
            snapshot.docs
              .map((d) => ({ ...d.data(), id: d.id }) as Purchase)
              .sort(
                (a, b) =>
                  (b.createdAt?.toMillis() ?? 0) -
                  (a.createdAt?.toMillis() ?? 0),
              ),
          );
        },
        () =>
          setError(
            "Order history is unavailable. Check your connection and Firestore rules.",
          ),
      ),
    [uid],
  );
  return { orders, error };
}
