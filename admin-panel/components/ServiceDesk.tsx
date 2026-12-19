"use client";
import { useEffect, useState } from "react";
import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import { clients } from "../lib/firebase-client";
interface Booking {
  id: string;
  customerName: string;
  email: string;
  product: string;
  issue: string;
  address: string;
  preferredDate: string;
  status: "requested" | "scheduled" | "completed";
}
export default function ServiceDesk() {
  const [rows, setRows] = useState<Booking[] | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState("");
  useEffect(
    () =>
      onSnapshot(
        query(
          collection(clients().db, "serviceBookings"),
          orderBy("createdAt", "desc"),
        ),
        (s) =>
          setRows(s.docs.map((d) => ({ ...d.data(), id: d.id }) as Booking)),
        () => setError("Could not read the service desk."),
      ),
    [],
  );
  async function advance(row: Booking) {
    setBusy(row.id);
    setError("");
    try {
      const user = clients().auth.currentUser;
      if (!user) throw new Error("Sign in to update this booking.");
      const response = await fetch("/api/service-bookings/" + row.id, {
        method: "PATCH",
        headers: {
          Authorization: "Bearer " + (await user.getIdToken()),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status: row.status === "requested" ? "scheduled" : "completed",
        }),
      });
      if (!response.ok)
        throw new Error(
          (await response.json()).error ?? "Could not update booking.",
        );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update booking.");
    } finally {
      setBusy("");
    }
  }
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {!rows?.length ? (
        <p>{rows ? "No service requests yet." : "Loading service requests…"}</p>
      ) : (
        <div className="tableScroll">
          <table>
            <thead>
              <tr>
                {[
                  "Booking",
                  "Customer",
                  "Service request",
                  "Preferred date",
                  "Service address",
                  "Status",
                ].map((label) => (
                  <th key={label} scope="col">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.id}</td>
                  <td>
                    {row.customerName}
                    <br />
                    {row.email}
                  </td>
                  <td>
                    <strong>{row.product}</strong>
                    <br />
                    {row.issue}
                  </td>
                  <td>{row.preferredDate}</td>
                  <td>{row.address}</td>
                  <td>
                    {row.status}
                    {row.status !== "completed" && (
                      <div>
                        <button disabled={!!busy} onClick={() => advance(row)}>
                          {row.status === "requested"
                            ? "Schedule visit"
                            : "Mark completed"}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
