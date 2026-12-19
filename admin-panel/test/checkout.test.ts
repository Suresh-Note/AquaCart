import assert from "node:assert/strict";
import { test } from "node:test";
import { randomBytes } from "node:crypto";
import { initializeApp, deleteApp } from "firebase/app";
import {
  getAuth,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
} from "firebase/auth";
import {
  getFirestore,
  connectFirestoreEmulator,
  doc,
  collection,
  setDoc,
  getDoc,
  getDocs,
  query,
  where,
  onSnapshot,
  updateDoc,
  terminate,
} from "firebase/firestore";
import { deleteApp as deleteAdminApp } from "firebase-admin/app";
import { backend } from "../lib/server/firebase-admin";
import { POST as create } from "../app/api/checkout/create-order/route";
import { GET as catalog } from "../app/api/catalog/route";
import { PATCH as reviewDealer } from "../app/api/dealers/[dealerId]/route";
import { POST as bookService } from "../app/api/service-bookings/route";
import { PATCH as changeService } from "../app/api/service-bookings/[bookingId]/route";
import { readFile } from "node:fs/promises";

test(
  "one cash order reaches buyer and admin even when the request is repeated",
  { timeout: 60000 },
  async (t) => {
    const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST,
      fsHost = process.env.FIRESTORE_EMULATOR_HOST;
    assert.ok(
      authHost?.startsWith("127.0.0.1:") && fsHost?.startsWith("127.0.0.1:"),
      "Use the local Auth and Firestore emulators.",
    );
    process.env.AQUACART_LOCAL_DEMO = "1";
    t.after(() => {
      delete process.env.AQUACART_LOCAL_DEMO;
    });
    async function account(
      name: string,
      role: "customer" | "dealer" = "customer",
    ) {
      const app = initializeApp(
        { apiKey: "demo-key", projectId: "demo-aquacart" },
        name,
      );
      const auth = getAuth(app);
      connectAuthEmulator(auth, "http://" + authHost, {
        disableWarnings: true,
      });
      const db = getFirestore(app);
      const [host, port] = fsHost!.split(":");
      connectFirestoreEmulator(db, host, Number(port));
      t.after(async () => {
        await terminate(db);
        await deleteApp(app);
      });
      const email = randomBytes(8).toString("hex") + "@example.test";
      const { user } = await createUserWithEmailAndPassword(
        auth,
        email,
        randomBytes(24).toString("hex"),
      );
      await setDoc(doc(db, "users", user.uid), {
        email,
        displayName: name,
        role,
        businessName: role === "dealer" ? name : "",
        dealerStatus: role === "dealer" ? "pending" : "none",
      });
      return { db, uid: user.uid, token: await user.getIdToken() };
    }
    function request(
      body: object,
      token?: string,
      headers: Record<string, string> = {},
    ) {
      return new Request("http://localhost/test", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: "Bearer " + token } : {}),
          ...headers,
        },
        body: JSON.stringify(body),
      });
    }
    const { db: server, auth: serverAuth } = backend();
    t.after(() => deleteAdminApp(serverAuth.app));
    const buyer = await account("Buyer"),
      admin = await account("Reviewer"),
      other = await account("Other");
    await server.doc("admins/" + admin.uid).set({ enabled: true });
    const cart = {
      deliveryAddress: {
        text: "12 Lake Road, Chennai",
        latitude: 13.02,
        longitude: 80.22,
      },
      attemptId: doc(collection(buyer.db, "orders")).id,
      productId: "kent-pearl",
      quantity: 2,
      amountPaise: 1,
    };
    assert.equal((await create(request(cart))).status, 401);
    assert.equal(
      (await create(request({ ...cart, quantity: 0 }, buyer.token))).status,
      400,
    );

    const listeners: (() => void)[] = [];
    const watch = (source: ReturnType<typeof query>) =>
      new Promise<string>((resolve, reject) => {
        listeners.push(
          onSnapshot(
            source,
            (s) => {
              const record = s.docs.find(
                (d) =>
                  d.get("attemptId") === cart.attemptId &&
                  d.get("buyerId") === buyer.uid,
              );
              if (record) resolve(record.id);
            },
            reject,
          ),
        );
      });
    t.after(() => listeners.forEach((stop) => stop()));
    const buyerView = watch(
      query(collection(buyer.db, "orders"), where("buyerId", "==", buyer.uid)),
    );
    const adminView = watch(
      query(
        collection(admin.db, "orders"),
        where("paymentStatus", "in", ["due", "paid"]),
      ),
    );
    const orders = await Promise.all([
      create(request(cart, buyer.token)),
      create(request(cart, buyer.token)),
    ]);
    assert.ok(orders.every((r) => r.ok));
    const [first, second] = await Promise.all(orders.map((r) => r.json()));
    assert.equal(first.orderId, second.orderId);
    const id = first.orderId;
    assert.match(id, /^AC-[0-9a-f]{32}$/);
    assert.equal(first.amountPaise, 1299800);
    assert.equal(first.paymentMethod, "cod");
    assert.deepEqual(await Promise.all([buyerView, adminView]), [id, id]);
    const buyerRef = doc(buyer.db, "orders", id);
    const stored = await getDoc(buyerRef);
    assert.equal(stored.get("paymentStatus"), "due");
    assert.equal(stored.get("orderStatus"), "processing");
    assert.equal(stored.get("paidAt"), undefined);
    assert.equal(
      (await create(request({ ...cart, quantity: 1 }, buyer.token))).status,
      409,
    );
    await assert.rejects(getDoc(doc(other.db, buyerRef.path)), {
      code: "permission-denied",
    });
    await assert.rejects(updateDoc(buyerRef, { paymentStatus: "paid" }), {
      code: "permission-denied",
    });
    await t.test(
      "a retry preserves one order and one set of local notification previews",
      async () => {
        const retry = await (await create(request(cart, buyer.token))).json();
        assert.equal(retry.orderId, id);
        const events = await server
          .doc(buyerRef.path)
          .collection("notifications")
          .get();
        assert.equal(events.size, 1);
        for (const channel of ["email", "sms", "push"]) {
          assert.equal(events.docs[0].get(channel + ".state"), "preview");
          assert.ok(events.docs[0].get(channel + ".note").includes(id));
        }
      },
    );
    await t.test(
      "dealer approval gates wholesale quotes, bulk checkout and private order history",
      async () => {
        const dealer = await account("Dealer store", "dealer");
        const rejected = await account("Second store", "dealer");
        const quote = (token?: string) =>
          catalog(
            new Request("http://localhost/api/catalog", {
              headers: token ? { Authorization: "Bearer " + token } : {},
            }),
          );
        const review = (uid: string, decision: string, token: string) =>
          reviewDealer(request({ dealerStatus: decision }, token), {
            params: Promise.resolve({ dealerId: uid }),
          });
        const bulk = {
          ...cart,
          quantity: 5,
          amountPaise: 1,
          priceTier: "wholesale",
        };
        const publicQuote = await (await quote()).json();
        const retail = await (await quote(buyer.token)).json();
        assert.deepEqual(publicQuote, retail);
        assert.equal(retail.unitPricePaise, 649900);
        assert.equal(retail.priceTier, "retail");
        assert.equal((await quote("invalid")).status, 401);
        assert.equal((await quote(dealer.token)).status, 403);
        assert.equal((await create(request(bulk, dealer.token))).status, 403);
        assert.equal(
          (await review(dealer.uid, "approved", dealer.token)).status,
          403,
        );
        assert.equal(
          (await review(dealer.uid, "approved", buyer.token)).status,
          403,
        );
        assert.equal(
          (await review(rejected.uid, "rejected", admin.token)).status,
          200,
        );
        assert.equal(
          (await review(rejected.uid, "approved", admin.token)).status,
          409,
        );
        assert.equal((await quote(rejected.token)).status, 403);
        assert.equal((await create(request(bulk, rejected.token))).status, 403);
        assert.equal(
          (await review(dealer.uid, "approved", admin.token)).status,
          200,
        );
        assert.equal(
          (await review(dealer.uid, "approved", admin.token)).status,
          200,
        );
        const wholesale = await (await quote(dealer.token)).json();
        assert.equal(wholesale.id, retail.id);
        assert.equal(wholesale.priceTier, "wholesale");
        assert.equal(wholesale.unitPricePaise, 549900);
        assert.equal(wholesale.maxQuantity, 50);
        for (const quantity of [0, 2.5, 51]) {
          assert.equal(
            (await create(request({ ...bulk, quantity }, dealer.token))).status,
            400,
          );
        }
        const fresh = {
          ...bulk,
          attemptId: doc(collection(buyer.db, "orders")).id,
        };
        assert.equal(
          (await create(request({ ...fresh, quantity: 11 }, buyer.token)))
            .status,
          400,
        );
        const retailOrder = await (
          await create(request(fresh, buyer.token))
        ).json();
        assert.equal(retailOrder.amountPaise, 5 * retail.unitPricePaise);

        const pending = await (
          await create(request(bulk, dealer.token))
        ).json();
        assert.equal(pending.amountPaise, 2749500);
        const ownerOrder = doc(dealer.db, "orders", pending.orderId);
        assert.equal((await getDoc(ownerOrder)).get("priceTier"), "wholesale");
        const priceRef = server.doc("dealerPrices/kent-pearl");
        await priceRef.set({ unitPricePaise: 539900 });
        assert.equal(
          (await (await quote(dealer.token)).json()).unitPricePaise,
          539900,
        );
        assert.equal(
          (await (await quote(buyer.token)).json()).unitPricePaise,
          649900,
        );
        for (const user of [dealer, admin]) {
          assert.equal(
            (await getDoc(doc(user.db, priceRef.path))).get("unitPricePaise"),
            539900,
          );
        }
        for (const user of [buyer, rejected]) {
          await assert.rejects(getDoc(doc(user.db, priceRef.path)), {
            code: "permission-denied",
          });
        }
        await assert.rejects(
          updateDoc(doc(dealer.db, priceRef.path), { unitPricePaise: 1 }),
          { code: "permission-denied" },
        );
        const staleQuote = await create(
          request({ ...fresh, quotedUnitPricePaise: 549900 }, dealer.token),
        );
        assert.equal(staleQuote.status, 409);
        assert.equal((await staleQuote.json()).code, "price_changed");
        const retry = await (
          await create(
            request({ ...bulk, quotedUnitPricePaise: 549900 }, dealer.token),
          )
        ).json();
        assert.equal(retry.orderId, pending.orderId);
        const history = await getDocs(
          query(
            collection(dealer.db, "orders"),
            where("buyerId", "==", dealer.uid),
          ),
        );
        assert.deepEqual(
          history.docs.map((d) => d.id),
          [pending.orderId],
        );
        assert.equal(history.docs[0].get("unitPricePaise"), 549900);
        assert.equal(history.docs[0].get("amountPaise"), 2749500);
        assert.equal(
          (await getDoc(doc(admin.db, ownerOrder.path))).get("paymentStatus"),
          "due",
        );
        await assert.rejects(getDoc(doc(buyer.db, ownerOrder.path)), {
          code: "permission-denied",
        });
        await assert.rejects(getDoc(doc(dealer.db, buyerRef.path)), {
          code: "permission-denied",
        });

        const maxOrder = await (
          await create(request({ ...fresh, quantity: 50 }, dealer.token))
        ).json();
        assert.equal(maxOrder.amountPaise, 50 * 539900);
        assert.equal(
          (
            await create(
              request(
                {
                  ...cart,
                  attemptId: doc(collection(buyer.db, "orders")).id,
                  deliveryAddress: undefined,
                },
                buyer.token,
              ),
            )
          ).status,
          400,
        );
      },
    );
    await t.test(
      "full catalog, mixed cart, address snapshot and repeat checkout",
      async () => {
        const list = (await (
          await catalog(
            new Request("http://localhost/api/catalog?all=1", {
              headers: { Authorization: "Bearer " + buyer.token },
            }),
          )
        ).json()) as {
          id: string;
          category: string;
          imagePath: string;
          unitPricePaise: number;
        }[];
        assert.ok(list.length > 50);
        assert.equal(new Set(list.map((p) => p.id)).size, list.length);
        assert.deepEqual([...new Set(list.map((p) => p.category))].sort(), [
          "Dispensers",
          "Filters",
          "Pumps",
          "Purifiers",
          "Spares",
        ]);
        for (const p of list) {
          assert.equal("wholesalePaise" in p, false);
          const image = await readFile(
            new URL("../public" + p.imagePath, import.meta.url),
          );
          assert.equal(image.readUInt16BE(0), 0xffd8);
        }
        const address = {
          text: "12 Lake Road, Chennai 600015",
          latitude: 13.02,
          longitude: 80.22,
        };
        const mixed = {
          attemptId: doc(collection(buyer.db, "orders")).id,
          items: [
            {
              productId: "pentek-p5",
              quantity: 2,
              quotedUnitPricePaise: 24000,
            },
            {
              productId: "kent-pearl",
              quantity: 1,
              quotedUnitPricePaise: 649900,
            },
          ],
          deliveryAddress: address,
          amountPaise: 1,
        };
        for (const bad of [
          { deliveryAddress: null },
          { deliveryAddress: { ...address, latitude: 92 } },
          { items: [] },
          { items: [mixed.items[0], mixed.items[0]] },
          { items: [{ productId: "missing", quantity: 1 }] },
        ]) {
          assert.equal(
            (await create(request({ ...mixed, ...bad }, buyer.token))).status,
            400,
          );
        }
        const made = await (await create(request(mixed, buyer.token))).json();
        const snapshot = await getDoc(doc(buyer.db, "orders", made.orderId));
        assert.equal(snapshot.get("amountPaise"), 697900);
        assert.equal(snapshot.get("items").length, 2);
        assert.deepEqual(snapshot.get("deliveryAddress"), address);
        assert.equal(made.amountPaise, 697900);
        const retry = await (
          await create(
            request(
              { ...mixed, items: [...mixed.items].reverse() },
              buyer.token,
            ),
          )
        ).json();
        assert.equal(retry.orderId, made.orderId);
        assert.equal(
          (
            await create(
              request(
                {
                  ...mixed,
                  deliveryAddress: {
                    ...address,
                    text: "Another street in Chennai",
                  },
                },
                buyer.token,
              ),
            )
          ).status,
          409,
        );
        assert.deepEqual(
          (await getDoc(doc(admin.db, "orders", made.orderId))).get(
            "deliveryAddress",
          ),
          address,
        );
      },
    );
    await t.test(
      "customer booking, private history and live admin status updates",
      async () => {
        const data = {
          requestId: doc(collection(buyer.db, "serviceBookings")).id,
          product: "KENT Pearl",
          issue: "Water flow has slowed",
          address: "12 Lake Road, Chennai",
          preferredDate: "2099-05-15",
        };
        assert.equal((await bookService(request(data))).status, 401);
        assert.equal(
          (
            await bookService(
              request({ ...data, preferredDate: "2099-02-30" }, buyer.token),
            )
          ).status,
          400,
        );
        const dealer = await account("Service dealer", "dealer");
        assert.equal(
          (await bookService(request(data, dealer.token))).status,
          403,
        );
        const [a, b] = await Promise.all([
          bookService(request(data, buyer.token)),
          bookService(request(data, buyer.token)),
        ]);
        const { bookingId } = await a.json();
        assert.equal((await b.json()).bookingId, bookingId);
        assert.match(bookingId, /^SB-/);
        assert.equal(
          (
            await bookService(
              request({ ...data, issue: "Changed description" }, buyer.token),
            )
          ).status,
          409,
        );
        const path = "serviceBookings/" + bookingId;
        const owner = doc(buyer.db, path);
        assert.equal(
          (await getDoc(doc(admin.db, path))).get("status"),
          "requested",
        );
        await assert.rejects(getDoc(doc(other.db, path)), {
          code: "permission-denied",
        });
        await assert.rejects(updateDoc(owner, { status: "completed" }), {
          code: "permission-denied",
        });
        const update = (status: string, token: string) =>
          changeService(request({ status }, token), {
            params: Promise.resolve({ bookingId }),
          });
        assert.equal((await update("scheduled", buyer.token)).status, 403);
        assert.equal((await update("completed", admin.token)).status, 409);
        let scheduled!: () => void;
        const observed = new Promise<void>((r) => {
          scheduled = r;
        });
        const stop = onSnapshot(owner, (s) => {
          if (s.get("status") === "scheduled") scheduled();
        });
        try {
          assert.equal((await update("scheduled", admin.token)).status, 200);
          await observed;
        } finally {
          stop();
        }
        assert.equal((await update("completed", admin.token)).status, 200);
        assert.equal((await update("scheduled", admin.token)).status, 409);
        assert.equal((await getDoc(owner)).get("status"), "completed");
        const history = await getDocs(
          query(
            collection(buyer.db, "serviceBookings"),
            where("customerId", "==", buyer.uid),
          ),
        );
        assert.deepEqual(
          history.docs.map((d) => d.id),
          [bookingId],
        );
      },
    );
  },
);
