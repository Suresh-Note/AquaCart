"use client";
import { useState } from "react";
import { clients } from "../lib/firebase-client";
import { Badge, Field, Filters, Records } from "./Records";
import { matches, dateTime, type Booking } from "./operations";
export default function ServiceDesk({
  rows,
  initial = "",
}: {
  rows: Booking[];
  initial?: string;
}) {
  const [search, setSearch] = useState(""),
    [filter, setFilter] = useState(initial),
    [error, setError] = useState(""),
    [busy, setBusy] = useState("");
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
  const list = rows.filter(
    (r) =>
      (!filter || filter === r.status) &&
      matches(
        search,
        r.id,
        r.customerName,
        r.email,
        r.product,
        r.address,
        r.issue,
        r.preferredDate,
      ),
  );
  return (
    <>
      <Filters
        {...{ search, setSearch, filter, setFilter }}
        options={["requested", "scheduled", "completed"]}
        placeholder="Search booking, customer, issue or product"
      />
      {error && <p role="alert">{error}</p>}
      <Records
        data={list}
        headings={[
          "Booking",
          "Customer",
          "Product",
          "Preferred date",
          "Status",
        ]}
        empty="No service requests yet"
        filtered={!!(search || filter)}
        cells={(r) => [
          <b>{r.id}</b>,
          <div>
            {r.customerName}
            <small>{r.email}</small>
          </div>,
          r.product,
          r.preferredDate,
          <Badge value={r.status} />,
        ]}
        details={(r) => (
          <div className="detail">
            <dl>
              <Field label="Customer ID">{r.customerId}</Field>
              <Field label="Service address">{r.address}</Field>
              <Field label="Requested">{dateTime(r.createdAt)}</Field>
              <Field label="Last update">{dateTime(r.updatedAt)}</Field>
            </dl>
            <p>
              <b>Issue</b> ? {r.issue}
            </p>
            {r.status !== "completed" && (
              <button disabled={!!busy} onClick={() => advance(r)}>
                {r.status === "requested" ? "Schedule visit" : "Mark completed"}
              </button>
            )}
          </div>
        )}
      />
    </>
  );
}
