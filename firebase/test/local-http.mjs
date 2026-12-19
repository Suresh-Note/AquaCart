import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { createServer } from "node:net";
import { setTimeout as pause } from "node:timers/promises";

// Exercise Next routing and the actual HTTP endpoints without using provider keys.
assert.equal(process.env.GCLOUD_PROJECT, "demo-aquacart");
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, "127.0.0.1:19099");
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:18080");
const probe = createServer().listen(0, "127.0.0.1");
await once(probe, "listening");
const port = probe.address().port;
await new Promise((resolve) => probe.close(resolve));
const origin = "http://127.0.0.1:" + port;
const documents =
  "http://127.0.0.1:18080/v1/projects/demo-aquacart/databases/(default)/documents/";
const server = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "dev",
    "--hostname",
    "127.0.0.1",
    "--port",
    String(port),
  ],
  {
    cwd: fileURLToPath(new URL("../../admin-panel/", import.meta.url)),
    windowsHide: true,
    detached: process.platform !== "win32",
    stdio: "inherit",
    env: {
      ...process.env,
      NEXT_TELEMETRY_DISABLED: "1",
      NEXT_PUBLIC_FIREBASE_EMULATOR_HOST: "127.0.0.1",
      AQUACART_LOCAL_DEMO: "1",
      AQUACART_HTTP_TEST: "1",
    },
  },
);

async function request(url, token, body, method = body ? "POST" : "GET") {
  const response = await fetch(url, {
    method,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: "Bearer " + token }),
    },
  });
  assert.equal(
    response.status,
    200,
    method + " " + url + " returned " + response.status,
  );
  return response.json();
}
async function register(name) {
  return request(
    "http://127.0.0.1:19099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key",
    null,
    {
      email: name + "@demo.test",
      password: crypto.randomUUID(),
      returnSecureToken: true,
    },
  );
}
try {
  for (let i = 0; i < 90; i++) {
    assert.equal(server.exitCode, null, "Next.js failed to start");
    if (
      await fetch(origin + "/login", {
        signal: AbortSignal.timeout(5000),
      }).then(
        (r) => r.ok,
        () => false,
      )
    )
      break;
    await pause(500);
  }
  const buyer = await register("customer");
  const admin = await register("admin");
  const dealer = await register("dealer");
  for (const [user, role] of [
    [buyer, "customer"],
    [dealer, "dealer"],
  ]) {
    await request(
      documents + "users/" + user.localId,
      user.idToken,
      {
        fields: {
          role: { stringValue: role },
          displayName: { stringValue: role },
          email: { stringValue: user.email },
          businessName: { stringValue: role === "dealer" ? "Demo Store" : "" },
          dealerStatus: { stringValue: role === "dealer" ? "pending" : "none" },
        },
      },
      "PATCH",
    );
  }
  await request(
    documents + "admins/" + admin.localId,
    "owner",
    { fields: { enabled: { booleanValue: true } } },
    "PATCH",
  );
  const map = await fetch(origin + "/delivery-map?lat=13.08&lng=80.27");
  assert.ok(map.ok && (await map.text()).includes("map-status"));
  const invite = origin + "/api/referrals";
  const { code } = await request(invite, buyer.idToken, { action: "account" });
  await request(invite, dealer.idToken, { action: "redeem", code });
  assert.equal(
    (await request(invite, buyer.idToken, { action: "account" })).invites,
    1,
  );
  const service = origin + "/api/service-bookings";
  const { bookingId } = await request(service, buyer.idToken, {
    requestId: "abcdefghijklmnopqrst",
    product: "KENT Pearl",
    issue: "Replace filter",
    address: "12 Demo Road, Chennai",
    preferredDate: "2099-05-12",
  });
  for (const status of ["scheduled", "completed"]) {
    await request(
      service + "/" + bookingId,
      admin.idToken,
      { status },
      "PATCH",
    );
    assert.equal(
      (await request(documents + "serviceBookings/" + bookingId, buyer.idToken))
        .fields.status.stringValue,
      status,
    );
  }
  await request(
    origin + "/api/dealers/" + dealer.localId,
    admin.idToken,
    { dealerStatus: "approved" },
    "PATCH",
  );
  const wholesale = await request(
    origin + "/api/catalog?all=1",
    dealer.idToken,
  );
  const bulk = await request(
    origin + "/api/checkout/create-order",
    dealer.idToken,
    {
      attemptId: "abcdefghijklmnopqrst",
      items: [
        { productId: "kent-pearl", quantity: 5, quotedUnitPricePaise: 549900 },
      ],
      deliveryAddress: {
        text: "12 Demo Road, Chennai",
        latitude: 13.08,
        longitude: 80.27,
      },
    },
  );
  assert.equal(bulk.amountPaise, 2749500);
  assert.equal(
    (await request(documents + "orders/" + bulk.orderId, dealer.idToken)).fields
      .priceTier.stringValue,
    "wholesale",
  );
  console.log(
    "Passed profiles, referrals, map page, service scheduling and wholesale order",
    bulk.orderId,
  );
  const catalog = await request(origin + "/api/catalog?all=1", buyer.idToken);
  assert.ok(catalog.length >= 50);
  assert.equal(catalog.length, wholesale.length);
  for (const product of catalog)
    assert.ok(
      wholesale.find((p) => p.id === product.id)?.unitPricePaise <
        product.unitPricePaise,
    );
  assert.equal(new Set(catalog.map((p) => p.category)).size, 5);
  for (const product of catalog) {
    assert.ok(product.imagePath.startsWith("/catalog-images/"));
    const image = await fetch(origin + product.imagePath, { method: "HEAD" });
    assert.ok(
      image.ok && image.headers.get("content-type")?.startsWith("image/"),
      product.imagePath,
    );
  }
  const order = await request(
    origin + "/api/checkout/create-order",
    buyer.idToken,
    {
      attemptId: "abcdefghijklmnopqrst",
      items: [
        { productId: "kent-pearl", quantity: 2, quotedUnitPricePaise: 649900 },
      ],
      deliveryAddress: {
        text: "12 Demo Road, Chennai",
        latitude: 13.08,
        longitude: 80.27,
      },
    },
  );
  assert.equal(order.paymentMethod, "cod");
  assert.equal(order.amountPaise, 1299800);
  const { orderId } = order;
  const path = documents + "orders/" + orderId;
  const visible = await request(path, admin.idToken);
  assert.equal(visible.fields.paymentStatus.stringValue, "due");
  for (const stage of ["packed", "shipped", "delivered"]) {
    await request(
      origin + "/api/orders/" + orderId,
      admin.idToken,
      { orderStatus: stage, cashCollected: stage === "delivered" },
      "PATCH",
    );
    const updated = await request(path, buyer.idToken);
    assert.equal(updated.fields.orderStatus.stringValue, stage);
    assert.equal(
      updated.fields.paymentStatus.stringValue,
      stage === "delivered" ? "paid" : "due",
    );
  }
  for (const stage of ["processing", "packed", "shipped", "delivered"]) {
    const notice = await request(
      path + "/notifications/" + stage,
      admin.idToken,
    );
    for (const key of ["push", "sms", "email"])
      assert.equal(
        notice.fields[key].mapValue.fields.state.stringValue,
        "preview",
      );
  }
  console.log(
    "Passed HTTP order through delivery",
    orderId,
    catalog.length,
    "catalog images and 12 previews.",
  );
} finally {
  if (server.exitCode === null && server.pid) {
    if (process.platform === "win32")
      spawnSync("taskkill.exe", ["/pid", String(server.pid), "/t", "/f"], {
        windowsHide: true,
      });
    else process.kill(-server.pid, "SIGTERM");
  }
}
