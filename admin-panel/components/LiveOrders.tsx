"use client";
import { useEffect, useState } from "react";
import {
  collection,
  onSnapshot,
  query,
  where,
  type Timestamp,
} from "firebase/firestore";
import { clients } from "../lib/firebase-client";
import OrderActions from "./OrderActions";
interface Row {
  items?: { productId: string; productName: string; quantity: number }[];
  deliveryAddress?: { text: string; latitude: number; longitude: number };
  id: string;
  productName: string;
  quantity: number;
  priceTier?: "retail" | "wholesale";
  paymentStatus: "due" | "paid";
  paymentMethod?: "cod";
  amountPaise: number;
  createdAt: Timestamp;
  orderStatus: string;
}
export default function LiveOrders() {
  const [rows, setRows] = useState<Row[] | null>(null),
    [error, showError] = useState("");
  useEffect(
    () =>
      onSnapshot(
        query(
          collection(clients().db, "orders"),
          where("paymentStatus", "in", ["due", "paid"]),
        ),
        (snap) => {
          showError("");
          setRows(
            snap.docs
              .map((d) => ({ ...d.data(), id: d.id }) as Row)
              .sort(
                (a, b) =>
                  (b.createdAt?.toMillis() ?? 0) -
                  (a.createdAt?.toMillis() ?? 0),
              ),
          );
        },
        () => {
          setRows(null);
          showError(
            "Orders could not be loaded. Check your permissions and connection.",
          );
        },
      ),
    [],
  );
  if (error) return <p role="alert">{error}</p>;
  if (!rows?.length)
    return (
      <p className="empty">{rows ? "No orders yet." : "Loading orders…"}</p>
    );
  return (
    <div className="tableScroll">
      <table>
        <thead>
          <tr>
            {[
              "AquaCart order ID",
              "Pricing",
              "Product",
              "Qty",
              "Total",
              "Delivery",
              "Status",
            ].map((col) => (
              <th key={col}>{col}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>
                {r.id}
                <div>
                  <small>
                    {r.paymentMethod === "cod"
                      ? r.paymentStatus === "due"
                        ? "Cash on delivery"
                        : "Cash collected"
                      : "Previous order"}
                  </small>
                </div>
                <div>
                  <small>{r.createdAt?.toDate().toLocaleString("en-IN")}</small>
                </div>
              </td>
              <td>{r.priceTier === "wholesale" ? "Wholesale" : "Retail"}</td>
              <td>
                {r.items?.length
                  ? r.items.map((l) => (
                      <div key={l.productId}>
                        {l.productName} × {l.quantity}
                      </div>
                    ))
                  : r.productName}
              </td>
              <td>{r.quantity}</td>
              <td>₹{(r.amountPaise / 100).toLocaleString("en-IN")}</td>
              <td>
                {r.deliveryAddress ? (
                  <>
                    {r.deliveryAddress.text}
                    <br />
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${r.deliveryAddress.latitude}&mlon=${r.deliveryAddress.longitude}#map=17/${r.deliveryAddress.latitude}/${r.deliveryAddress.longitude}`}
                    >
                      View pin
                    </a>
                  </>
                ) : (
                  "—"
                )}
              </td>
              <td>
                <OrderActions
                  id={r.id}
                  status={r.orderStatus}
                  amountDue={r.paymentStatus === "due" ? r.amountPaise : 0}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
