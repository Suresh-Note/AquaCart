import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { deleteApp } from "firebase-admin/app";
import { backend } from "../lib/server/firebase-admin";
import { POST } from "../app/api/referrals/route";

test(
  "referral codes stay private, stable and single use per account",
  { timeout: 60000 },
  async (t) => {
    const host = process.env.FIREBASE_AUTH_EMULATOR_HOST;
    assert.match(host || "", /^127\.0\.0\.1:\d+$/);
    assert.match(
      process.env.FIRESTORE_EMULATOR_HOST || "",
      /^127\.0\.0\.1:\d+$/,
    );
    const { db, auth } = backend();
    t.after(async () => {
      await deleteApp(auth.app);
    });
    async function account() {
      const email = randomUUID() + "@example.com";
      const res = await fetch(
        "http://" +
          host +
          "/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            password: randomUUID(),
            returnSecureToken: true,
          }),
        },
      );
      assert.equal(res.status, 200);
      const { localId, idToken } = await res.json();
      await db
        .collection("users")
        .doc(localId)
        .set({ email, role: "customer" });
      return idToken as string;
    }
    async function call(token: string, code?: string) {
      return POST(
        new Request("http://localhost/api/referrals", {
          method: "POST",
          headers: {
            Authorization: "Bearer " + token,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(
            code === undefined
              ? { action: "account" }
              : { action: "redeem", code },
          ),
        }),
      );
    }
    const a = await account(),
      b = await account(),
      c = await account();
    assert.equal((await call("")).status, 401);
    const first = await (await call(a)).json();
    assert.match(first.code, /^[0-9A-F]{10}$/);
    assert.equal(first.invites, 0);
    assert.deepEqual(Object.keys(first).sort(), ["code", "invites", "used"]);
    assert.equal((await call(a, first.code)).status, 400);
    assert.equal((await call(b, "invalid")).status, 400);
    const [r1, r2] = await Promise.all([
      call(b, first.code),
      call(b, first.code.toLowerCase()),
    ]);
    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);
    const second = await r1.json();
    assert.equal(second.used, true);
    assert.equal((await call(a, second.code)).status, 409);
    const third = await (await call(c)).json();
    assert.equal((await call(b, third.code)).status, 409);
    const result = await (await call(a)).json();
    assert.equal(result.invites, 1);
    assert.equal(result.code, first.code);
    assert.equal((await call(c, first.code)).status, 200);
    assert.equal((await (await call(a)).json()).invites, 2);
  },
);
