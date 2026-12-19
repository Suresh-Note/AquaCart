"use client";
import { useEffect, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { clients } from "../lib/firebase-client";
type Dealer = {
  id: string;
  displayName: string;
  businessName: string;
  email: string;
  dealerStatus: "pending" | "approved" | "rejected";
};
export default function DealerApplications() {
  const [rows, setRows] = useState<Dealer[] | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState("");
  useEffect(
    () =>
      onSnapshot(
        query(collection(clients().db, "users"), where("role", "==", "dealer")),
        (snap) => {
          setRows(
            snap.docs
              .map((d) => ({ id: d.id, ...d.data() }) as Dealer)
              .sort((a, b) => a.businessName.localeCompare(b.businessName)),
          );
        },
        () => {
          setRows([]);
          setError("Could not read dealer applications.");
        },
      ),
    [],
  );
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
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {!rows?.length ? (
        <p className="empty">
          {rows ? "No dealer applications yet." : "Loading applications…"}
        </p>
      ) : (
        <div className="tableScroll">
          <table>
            <thead>
              <tr>
                {["Business", "Applicant", "Email", "Status", "Decision"].map(
                  (h) => (
                    <th key={h}>{h}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.id}>
                  <td>{d.businessName}</td>
                  <td>{d.displayName}</td>
                  <td>{d.email}</td>
                  <td>{d.dealerStatus}</td>
                  <td>
                    {d.dealerStatus === "pending" && (
                      <>
                        <button
                          disabled={!!busy}
                          onClick={() => decide(d.id, "approved")}
                        >
                          Approve
                        </button>{" "}
                        <button
                          disabled={!!busy}
                          onClick={() => decide(d.id, "rejected")}
                        >
                          Reject
                        </button>
                      </>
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
