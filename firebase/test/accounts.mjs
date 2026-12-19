import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import {
  initializeTestEnvironment,
  assertFails,
} from "@firebase/rules-unit-testing";
import { initializeApp, deleteApp } from "firebase/app";
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  getAuth,
} from "firebase/auth";
import {
  collection,
  connectFirestoreEmulator,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";

test("Email accounts, profile ownership, and dealer decisions", async () => {
  const projectId = "demo-aquacart",
    authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST,
    dbHost = process.env.FIRESTORE_EMULATOR_HOST;
  assert.ok(
    authHost && dbHost,
    "Run through npm test to start isolated emulators",
  );
  const env = await initializeTestEnvironment({
    projectId,
    firestore: {
      rules: await readFile(
        new URL("../firestore.rules", import.meta.url),
        "utf8",
      ),
    },
  });
  const apps = [];
  async function account(role) {
    const app = initializeApp({ projectId, apiKey: "demo-key" }, randomUUID());
    apps.push(app);
    const auth = getAuth(app);
    connectAuthEmulator(auth, "http://" + authHost, { disableWarnings: true });
    const db = getFirestore(app);
    const [host, port] = dbHost.split(":");
    connectFirestoreEmulator(db, host, Number(port));
    const email = randomUUID() + "@example.test",
      pw = randomUUID();
    const { user } = await createUserWithEmailAndPassword(auth, email, pw);
    await signOut(auth);
    await signInWithEmailAndPassword(auth, email, pw);
    const ref = doc(db, "users", user.uid);
    const profile = {
      email,
      role,
      displayName: "Aqua tester",
      businessName: role === "dealer" ? "Demo shop" : "",
      dealerStatus: role === "dealer" ? "pending" : "none",
    };
    return { db, uid: user.uid, ref, profile };
  }
  try {
    const customer = await account("customer"),
      dealer = await account("dealer"),
      other = await account("dealer");
    await assertFails(
      setDoc(customer.ref, { ...customer.profile, role: "admin" }),
    );
    await assertFails(
      setDoc(dealer.ref, { ...dealer.profile, dealerStatus: "approved" }),
    );
    for (const a of [customer, dealer, other]) await setDoc(a.ref, a.profile);
    await updateDoc(customer.ref, { displayName: "Updated" });
    assert.equal((await getDoc(customer.ref)).data().displayName, "Updated");
    await assertFails(getDoc(doc(customer.db, "users", dealer.uid)));
    await assertFails(updateDoc(dealer.ref, { dealerStatus: "approved" }));
    await assertFails(
      setDoc(doc(customer.db, "admins", customer.uid), { enabled: true }),
    );
    await assertFails(
      getDocs(
        query(collection(customer.db, "users"), where("role", "==", "dealer")),
      ),
    );
    const admin = await account("customer");
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "admins", admin.uid), { enabled: true }),
    );
    const list = await getDocs(
      query(collection(admin.db, "users"), where("role", "==", "dealer")),
    );
    assert.ok(list.docs.some((d) => d.id === dealer.uid));
    await updateDoc(doc(admin.db, "users", dealer.uid), {
      dealerStatus: "approved",
    });
    await updateDoc(doc(admin.db, "users", other.uid), {
      dealerStatus: "rejected",
    });
    assert.equal((await getDoc(dealer.ref)).data().dealerStatus, "approved");
    assert.equal((await getDoc(other.ref)).data().dealerStatus, "rejected");
    await assertFails(
      updateDoc(doc(admin.db, "users", other.uid), {
        dealerStatus: "approved",
      }),
    );
  } finally {
    await Promise.all(apps.map(deleteApp));
    await env.cleanup();
  }
});
