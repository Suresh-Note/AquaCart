import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { once } from "node:events";
import { initializeApp, deleteApp } from "firebase/app";
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
} from "firebase/auth";
import {
  connectFirestoreEmulator,
  doc,
  getDoc,
  getFirestore,
  onSnapshot,
  updateDoc,
  terminate,
} from "firebase/firestore";
import { deleteApp as deleteServer } from "firebase-admin/app";
import { backend } from "../lib/server/firebase-admin";
import { PATCH } from "../app/api/orders/[orderId]/route";
import { POST as retry } from "../app/api/orders/[orderId]/notifications/[event]/retry/route";
import {
  POST as settings,
  GET as readSettings,
} from "../app/api/notification-settings/route";
import { dispatchNotice } from "../lib/server/notifications";
import { notificationSender } from "../lib/server/notification-providers";
import { channels, stages } from "../lib/fulfillment";

test("email progress follows fulfillment and only production uses hosted artwork", async () => {
  const outgoing: Record<string, unknown>[] = [];
  const send = (environment: string) => notificationSender({
    EMAILJS_PUBLIC_KEY: "test",
    EMAILJS_SERVICE_ID: "service",
    EMAILJS_TEMPLATE_ID: "template",
    VERCEL_ENV: environment,
    VERCEL_PROJECT_PRODUCTION_URL: "shop.example.test",
  }, {
    post: async (_, init) => {
      outgoing.push(JSON.parse(String(init?.body)).template_params);
      return new Response("OK");
    },
    push: async () => { throw new Error("Unexpected push"); },
  });
  const order = { email: "customer@example.test", orderId: "AC-123" };
  for (const stage of stages) await send("production")("email", { ...order, stage });
  assert.deepEqual(outgoing.map(x => x.order_step), [1, 2, 3, 4]);
  assert.deepEqual(outgoing.map(x => x.order_progress), [25, 50, 75, 100]);
  for (const mail of outgoing) {
    assert.equal(mail.has_art, true);
    assert.equal(mail.drop_url, "https://shop.example.test/aquacart-drop.gif");
  }
  await send("preview")("email", { ...order, stage: "processing" });
  assert.equal(outgoing[4].has_art, false);
  assert.equal(outgoing[4].drop_url, "");
});

test(
  "cash order fulfillment, account contacts, live history and isolated provider delivery",
  { timeout: 60000 },
  async (t) => {
    const ah = process.env.FIREBASE_AUTH_EMULATOR_HOST,
      fh = process.env.FIRESTORE_EMULATOR_HOST;
    assert.ok(ah?.startsWith("127.0.0.1:") && fh?.startsWith("127.0.0.1:"));
    const { db, auth } = backend();
    t.after(() => deleteServer(auth.app));
    async function account() {
      const app = initializeApp(
        { projectId: "demo-aquacart", apiKey: "demo" },
        randomUUID(),
      );
      const client = getFirestore(app),
        a = getAuth(app);
      connectAuthEmulator(a, "http://" + ah, { disableWarnings: true });
      connectFirestoreEmulator(client, "127.0.0.1", Number(fh!.split(":")[1]));
      t.after(async () => {
        await terminate(client);
        await deleteApp(app);
      });
      const email = randomUUID() + "@example.test";
      const { user } = await createUserWithEmailAndPassword(
        a,
        email,
        randomUUID(),
      );
      return { uid: user.uid, email, token: await user.getIdToken(), client };
    }
    const buyer = await account(),
      admin = await account(),
      other = await account();
    const make = (body: object, token?: string) =>
      new Request("http://localhost/test", {
        method: "POST",
        headers: token ? { Authorization: "Bearer " + token } : {},
        body: JSON.stringify(body),
      });
    await db.doc("admins/" + admin.uid).set({ enabled: true });
    const id = "AC-" + randomUUID().replaceAll("-", ""),
      order = db.doc("orders/" + id),
      event = order.collection("notifications").doc("packed");
    const patch = (
      orderStatus: string,
      token?: string,
      cashCollected = false,
    ) =>
      PATCH(make({ orderStatus, cashCollected }, token), {
        params: Promise.resolve({ orderId: id }),
      });
    const replay = (token: string) =>
      retry(make({}, token), {
        params: Promise.resolve({ orderId: id, event: "packed" }),
      });
    await order.set({
      buyerId: buyer.uid,
      orderStatus: "awaiting_payment",
      paymentStatus: "pending",
    });
    assert.equal((await patch("packed")).status, 401);
    assert.equal((await patch("packed", buyer.token)).status, 403);
    assert.equal((await patch("packed", admin.token)).status, 409);
    await order.update({
      orderStatus: "processing",
      paymentStatus: "due",
      paymentMethod: "cod",
    });
    assert.equal((await patch("shipped", admin.token)).status, 409);
    assert.equal((await patch("invalid", admin.token)).status, 400);
    const clientRef = doc(buyer.client, order.path);
    await assert.rejects(updateDoc(clientRef, { orderStatus: "delivered" }), {
      code: "permission-denied",
    });
    const seen: string[] = [];
    let packed!: () => void;
    const reached = new Promise<void>((r) => (packed = r));
    const stop = onSnapshot(clientRef, (s) => {
      seen.push(s.get("orderStatus"));
      if (seen.includes("packed")) packed();
    });
    t.after(stop);
    const concurrent = await Promise.all([
      patch("packed", admin.token),
      patch("packed", admin.token),
    ]);
    assert.ok(concurrent.every((r) => r.ok));
    await reached;
    assert.equal((await order.collection("notifications").get()).size, 1);
    assert.equal((await event.get()).get("email.state"), "needs_setup"); // The emulator isolates all outbound traffic.
    await assert.rejects(getDoc(doc(buyer.client, event.path)), {
      code: "permission-denied",
    });
    assert.equal(
      (await getDoc(doc(admin.client, event.path))).get("stage"),
      "packed",
    );
    assert.equal((await replay(buyer.token)).status, 403);
    const configure = (action: object, token = buyer.token) =>
      settings(make(action, token));
    const prefs = async (token: string) =>
      (await readSettings(make({}, token))).json();
    const deviceA = "simulated-primary-token-" + randomUUID(),
      deviceB = "rotated-simulated-token-" + randomUUID();
    assert.equal(
      (await configure({ action: "sms", phone: "999" })).status,
      400,
    );
    assert.equal(
      (
        await configure({
          action: "sms",
          phone: "+12025550123",
          uid: other.uid,
        })
      ).status,
      200,
    );
    assert.equal((await prefs(other.token)).phone, "");
    await configure({ action: "enablePush", token: deviceA }, other.token);
    await configure({ action: "enablePush", token: deviceA });
    assert.equal((await prefs(other.token)).hasPush, false);
    assert.equal(
      (
        await configure({
          action: "refreshPush",
          previousToken: deviceA,
          token: deviceB,
        })
      ).status,
      200,
    );
    await configure({ action: "disablePush", previousToken: deviceA });
    assert.equal((await prefs(buyer.token)).hasPush, true);
    await assert.rejects(
      getDoc(doc(other.client, "notificationContacts", buyer.uid)),
      { code: "permission-denied" },
    );

    const received: { url: string; body: any; key?: string | string[] }[] = [];
    let rejectSms = true;
    const receiver = createServer(async (req, res) => {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = JSON.parse(Buffer.concat(chunks).toString());
      received.push({
        url: req.url!,
        body,
        key: req.headers["idempotency-key"],
      });
      if (req.url === "/sms" && rejectSms) {
        res.writeHead(429).end();
        return;
      }
      res.end(
        req.url === "/sms"
          ? JSON.stringify({
              data: { success: true, smsBatchId: "local-sms-batch" },
            })
          : "OK",
      );
    });
    receiver.listen(0, "127.0.0.1");
    await once(receiver, "listening");
    t.after(
      () => new Promise<void>((resolve) => receiver.close(() => resolve())),
    );
    const addr = receiver.address();
    assert.ok(addr && typeof addr !== "string");
    const origin = "http://127.0.0.1:" + addr.port;
    const localPost: typeof fetch = async (input, init) => {
      if (String(input) === "https://api.emailjs.com/api/v1.0/email/send")
        return fetch(origin + "/email", init);
      assert.equal(
        String(input),
        "https://api.textbee.dev/api/v1/gateway/send-sms",
      );
      assert.equal(new Headers(init?.headers).get("x-api-key"), "test-api-key");
      return fetch(origin + "/sms", init);
    };
    const sender = notificationSender(
      {
        EMAILJS_PUBLIC_KEY: "local",
        EMAILJS_SERVICE_ID: "service",
        EMAILJS_TEMPLATE_ID: "template",
        TEXTBEE_API_KEY: "test-api-key",
        TEXTBEE_DEVICE_ID: "device",
      },
      {
        post: localPost,
        push: async (m) => {
          const r = await fetch(origin + "/push", {
            method: "POST",
            body: JSON.stringify(m),
          });
          assert.ok(r.ok);
          return "local-fcm-id";
        },
      },
    );
    const run = () => dispatchNotice(order, "packed", { retry: true }, sender);
    await run();
    let log = await event.get();
    assert.equal(log.get("email.state"), "accepted");
    assert.equal(log.get("push.providerId"), "local-fcm-id");
    assert.equal(log.get("sms.state"), "failed");
    assert.equal(
      received.find((r) => r.url === "/email")!.body.template_params.to_email,
      buyer.email,
    );
    const push = received.find((r) => r.url === "/push")!.body;
    const email = received.find((r) => r.url === "/email")!.body.template_params;
    assert.equal(email.order_id, id);
    assert.equal(email.order_status, "packed");
    assert.equal(email.subject, "Your order is packed");
    assert.match(email.message, /ready for dispatch/);
    assert.ok(!email.message.includes(id));
    assert.equal(push.token, deviceB);
    assert.deepEqual(push.data, { orderId: id, status: "packed" });
    assert.match(push.notification.body, /packed/);
    rejectSms = false;
    await Promise.all([run(), run()]);
    log = await event.get();
    for (const channel of channels)
      assert.equal(log.get(channel + ".state"), "accepted");
    assert.equal(log.get("sms.providerId"), "local-sms-batch");
    const sms = received.filter((r) => r.url === "/sms");
    assert.equal(sms.length, 2);
    assert.deepEqual(sms[1].body.recipients, ["+12025550123"]);
    assert.ok(sms[0].key);
    assert.equal(sms[0].key, sms[1].key);
    assert.equal(received.filter((r) => r.url === "/email").length, 1);
    assert.equal(received.filter((r) => r.url === "/push").length, 1);
    assert.equal((await replay(admin.token)).status, 200);
    assert.equal((await event.get()).get("push.state"), "accepted");
    assert.ok((await patch("shipped", admin.token)).ok);
    assert.equal((await patch("delivered", admin.token)).status, 409);
    assert.equal((await patch("delivered", buyer.token, true)).status, 403);
    assert.equal((await order.get()).get("paymentStatus"), "due");
    assert.ok((await patch("delivered", admin.token, true)).ok);
    assert.ok((await patch("delivered", admin.token, true)).ok);
    assert.equal((await order.get()).get("paymentStatus"), "paid");
    assert.equal((await order.get()).get("collectedBy"), admin.uid);
    assert.equal((await patch("packed", admin.token)).status, 409);
    assert.equal((await order.get()).get("orderStatus"), "delivered");
    assert.equal((await order.collection("notifications").get()).size, 3);
    await configure({ action: "sms", phone: "" });
    await configure({ action: "disablePush" });
    const delivery = order.collection("notifications").doc("delivered");
    await dispatchNotice(order, "delivered", { retry: true }, sender);
    assert.equal((await delivery.get()).get("sms.state"), "missing_contact");
    assert.equal((await delivery.get()).get("push.state"), "missing_contact");
    await delivery.update({
      email: { state: "sending", startedAt: 0, lease: "abandoned" },
    });
    const before = received.length;
    await dispatchNotice(order, "delivered", { retry: true }, sender);
    assert.equal((await delivery.get()).get("email.state"), "unconfirmed");
    assert.equal(received.length, before);
    await dispatchNotice(
      order,
      "delivered",
      { retry: true, includeUnconfirmed: true },
      sender,
    );
    assert.equal(received.length, before + 1);
    stop();
  },
);
