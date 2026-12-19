"use client";
import { useEffect, useState, type FormEvent } from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { clients } from "../lib/firebase-client";
import Dashboard from "./Dashboard";
import DemoNotice from "./DemoNotice";

function Access({ user }: { user: User }) {
  const [allowed, setAllowed] = useState<boolean | null>(null),
    [failure, setFailure] = useState("");
  useEffect(
    () =>
      onSnapshot(
        doc(clients().db, "admins", user.uid),
        { includeMetadataChanges: true },
        (snap) => {
          if (!snap.metadata.fromCache) {
            setAllowed(snap.exists() && snap.data()?.enabled === true);
            setFailure("");
          }
        },
        () => {
          setAllowed(false);
          setFailure(
            "Could not verify admin access. Check the database configuration.",
          );
        },
      ),
    [user.uid],
  );
  const logout = () => {
    void signOut(clients().auth).catch(() => setFailure("Could not sign out."));
  };
  if (allowed)
    return (
      <>
        {failure && <p role="alert">{failure}</p>}
        <Dashboard email={user.email || "Admin"} logout={logout} />
      </>
    );
  return (
    <main>
      <h1>{allowed === null ? "Checking access…" : "Admin access required"}</h1>
      <p>{failure || user.email}</p>
      <button onClick={logout}>Sign out</button>
    </main>
  );
}
export default function AdminGate() {
  const [user, setUser] = useState<User | null | undefined>(undefined),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => onAuthStateChanged(clients().auth, setUser), []);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      await signInWithEmailAndPassword(
        clients().auth,
        String(form.get("email")).trim(),
        String(form.get("password")),
      );
    } catch {
      setError("Sign-in failed. Check your email, password and connection.");
    } finally {
      setBusy(false);
    }
  }
  if (user === undefined) return <main>Opening AquaCart…</main>;
  if (user) return <Access key={user.uid} user={user} />;
  return (
    <main className="login">
      <span className="brand">AquaCart</span>
      <h1>Admin sign-in</h1>
      <DemoNotice />
      <form onSubmit={submit}>
        <label>
          Email
          <input name="email" type="email" autoComplete="username" required />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
    </main>
  );
}
