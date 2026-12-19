"use client";
import { useState } from "react";
import { clients } from "../lib/firebase-client";
import { Badge, Field, Filters, Records } from "./Records";
import { matches, dateTime, type Dealer } from "./operations";
export default function DealerApplications({
  rows,
  initial = "",
}: {
  rows: Dealer[];
  initial?: string;
}) {
  const [search, setSearch] = useState(""),
    [filter, setFilter] = useState(initial),
    [error, setError] = useState(""),
    [busy, setBusy] = useState("");
  async function decide(id: string, dealerStatus: "approved" | "rejected") {
    setBusy(id);
    setError("");
    try {
      const user = clients().auth.currentUser;
      if (!user) throw new Error("Sign in to review this application.");
      const response = await fetch("/api/dealers/" + encodeURIComponent(id), {
        method: "PATCH",
        headers: {
          Authorization: "Bearer " + (await user.getIdToken()),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ dealerStatus }),
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || "Could not save the decision.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the decision.");
    } finally {
      setBusy("");
    }
  }
  const list = rows.filter(
    (r) =>
      (!filter || filter === r.dealerStatus) &&
      matches(search, r.id, r.displayName, r.businessName, r.email),
  );
  return (
    <>
      <Filters
        {...{ search, setSearch, filter, setFilter }}
        options={["pending", "approved", "rejected"]}
        placeholder="Search business, name, email or ID"
      />
      {error && <p role="alert">{error}</p>}
      <Records
        headings={["Business", "Applicant", "Email", "Status"]}
        data={list}
        empty="No dealer applications yet"
        filtered={!!(search || filter)}
        cells={(r) => [
          <b>{r.businessName}</b>,
          r.displayName,
          r.email,
          <Badge value={r.dealerStatus} />,
        ]}
        details={(r) => (
          <div className="detail">
            <dl>
              <Field label="Dealer ID">{r.id}</Field>
              <Field label="Business">{r.businessName}</Field>
              <Field label="Contact">{r.email}</Field>
              <Field label="Wholesale access">
                {r.dealerStatus === "approved" ? "Enabled" : "Disabled"}
              </Field>
            </dl>
            {r.dealerStatus === "pending" && (
              <div className="actions">
                <button
                  disabled={!!busy}
                  onClick={() => decide(r.id, "approved")}
                >
                  Approve
                </button>
                <button
                  className="reject"
                  disabled={!!busy}
                  onClick={() => decide(r.id, "rejected")}
                >
                  Reject
                </button>
              </div>
            )}
          </div>
        )}
      />
    </>
  );
}
