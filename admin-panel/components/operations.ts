import { useEffect, useState } from "react";
import {
  collection,
  onSnapshot,
  query,
  where,
  type Timestamp,
} from "firebase/firestore";
import { clients } from "../lib/firebase-client";

export type Order = {
  id: string;
  buyerId: string;
  createdAt?: Timestamp;
  statusUpdatedAt?: Timestamp;
  orderStatus: string;
  paymentStatus: "paid" | "due";
  paymentMethod?: string;
  paidAt?: Timestamp;
  collectedBy?: string;
  priceTier?: "retail" | "wholesale";
  productName: string;
  productId?: string;
  amountPaise: number;
  quantity: number;
  unitPricePaise?: number;
  items?: {
    productName: string;
    productId: string;
    quantity: number;
    unitPricePaise: number;
    amountPaise: number;
  }[];
  deliveryAddress?: { text: string; latitude: number; longitude: number };
};
export type Dealer = {
  id: string;
  displayName: string;
  businessName: string;
  email: string;
  dealerStatus: "pending" | "approved" | "rejected";
};
export type Booking = {
  id: string;
  customerId: string;
  customerName: string;
  email: string;
  product: string;
  issue: string;
  address: string;
  preferredDate: string;
  status: "requested" | "scheduled" | "completed";
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
};
type Sources = { orders: Order; users: Dealer; serviceBookings: Booking };
type Result<T> = { rows: T[] | null; error: boolean; cached: boolean };

export function useRecords<K extends keyof Sources>(name: K) {
  type RecordRow = Sources[K];
  const [data, setData] = useState<Result<RecordRow>>({
    rows: null,
    error: false,
    cached: false,
  });
  useEffect(() => {
    const ref = collection(clients().db, name);
    const source =
      name === "orders"
        ? query(ref, where("paymentStatus", "in", ["due", "paid"]))
        : name === "users"
          ? query(ref, where("role", "==", "dealer"))
          : ref;
    return onSnapshot(
      source,
      { includeMetadataChanges: true },
      (snap) => {
        const rows = snap.docs.map(
          (d) => ({ ...d.data(), id: d.id }) as RecordRow,
        );
        rows.sort((a, b) => {
          if ("businessName" in a && "businessName" in b)
            return (
              Number(b.dealerStatus === "pending") -
                Number(a.dealerStatus === "pending") ||
              a.businessName.localeCompare(b.businessName)
            );
          return (
            ("createdAt" in b ? (b.createdAt?.toMillis() ?? 0) : 0) -
            ("createdAt" in a ? (a.createdAt?.toMillis() ?? 0) : 0)
          );
        });
        setData({
          rows: snap.metadata.fromCache && !rows.length ? null : rows,
          cached: snap.metadata.fromCache,
          error: false,
        });
      },
      () => setData({ rows: null, cached: false, error: true }),
    );
  }, [name]);
  return data;
}
const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
export const money = (paise?: number) =>
  paise == null ? "—" : currency.format(paise / 100);
const local = { timeZone: "Asia/Kolkata" };
export const dateTime = (stamp?: Timestamp) =>
  stamp
    ?.toDate()
    .toLocaleString("en-IN", {
      ...local,
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }) ?? "—";
export const dayKey = (date: Date) => date.toLocaleDateString("en-CA", local);
export const displayDate = (date: Date) =>
  date.toLocaleDateString("en-GB", {
    ...local,
    day: "numeric",
    month: "short",
  });
export const sum = (rows: Order[]) =>
  rows.reduce((total, row) => total + row.amountPaise, 0);
export const tier = (row: Order) =>
  row.priceTier === "wholesale" ? "Wholesale" : "Retail";
export const shortId = (id: string) =>
  id.length > 14 ? id.slice(0, 3) + id.slice(-8).toUpperCase() : id;
export const matches = (terms: string, ...values: (string | undefined)[]) =>
  values.join(" ").toLowerCase().includes(terms.trim().toLowerCase());
