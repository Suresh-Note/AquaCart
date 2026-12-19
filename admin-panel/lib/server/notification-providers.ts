import { createHash } from "node:crypto";
import { getMessaging, type Message } from "firebase-admin/messaging";
import { stages, type Channel, type Delivery, type Stage } from "../fulfillment";
import { backend, localDemo } from "./firebase-admin";

export interface Notice {
  orderId: string;
  stage: Stage;
  email?: string;
  phone?: string;
  pushToken?: string;
}
export type SendNotice = (
  channel: Channel,
  notice: Notice,
) => Promise<Delivery>;
const copy: Record<Stage, string> = {
  processing: "Order confirmed. Your order is being processed.",
  packed: "Your order has been packed.",
  shipped: "Your order has shipped.",
  delivered: "Your order has been delivered.",
};
// The email shows the order ID in its own row. SMS and push include it inline.
const emailCopy: Record<Stage, [string, string]> = {
  processing: ["Your order is confirmed", "We’ve received your order and are preparing your items. We’ll let you know when they’re packed."],
  packed: ["Your order is packed", "Your items are packed and ready for dispatch. We’ll let you know when they’re on the way."],
  shipped: ["Your order is on its way", "Your order has shipped. Please have the order total ready in cash when it arrives."],
  delivered: ["Your order was delivered", "Your delivery is complete and cash payment has been recorded. Thank you for choosing AquaCart."],
};
function message(n: Notice) {
  const title = n.stage === "processing"
    ? "AquaCart order confirmed"
    : "AquaCart order update";
  const body = copy[n.stage] + " Order " + n.orderId + ".";
  return { title, body, sms: "AquaCart: " + body };
}

type Transport = { post: typeof fetch; push: (m: Message) => Promise<string> };
export function notificationSender(
  env: Readonly<Record<string, string | undefined>>,
  transport: Transport,
): SendNotice {
  return async (channel, n) => {
    const recipient =
      channel === "push"
        ? n.pushToken
        : channel === "email"
          ? n.email
          : n.phone;
    if (!recipient)
      return {
        state: "missing_contact",
        note:
          channel === "sms"
            ? "No SMS number saved."
            : channel === "push"
              ? "No Android device registered."
              : "No account email available.",
      };
    const { title, body, sms } = message(n);
    if (channel === "push") {
      try {
        const providerId = await transport.push({
          token: recipient,
          notification: { title, body },
          data: { orderId: n.orderId, status: n.stage },
          android: {
            notification: {
              channelId: "orders",
              tag: n.orderId + "-" + n.stage,
            },
          },
        });
        return { state: "accepted", providerId };
      } catch (e) {
        const code = (e as { code?: string })?.code;
        if (
          code === "messaging/registration-token-not-registered" ||
          code === "messaging/invalid-registration-token"
        )
          return {
            state: "failed",
            note: "Register the Android device again.",
          };
        if (
          code === "messaging/mismatched-credential" ||
          code === "messaging/authentication-error" ||
          code === "app/invalid-credential"
        )
          return {
            state: "needs_setup",
            note: "Check Firebase messaging credentials.",
          };
        return {
          state: "unconfirmed",
          note: "FCM did not confirm acceptance.",
        };
      }
    }
    let url: string, payload: object;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (channel === "email") {
      const {
        EMAILJS_SERVICE_ID: service_id,
        EMAILJS_TEMPLATE_ID: template_id,
        EMAILJS_PUBLIC_KEY: user_id,
        EMAILJS_PRIVATE_KEY: accessToken,
      } = env;
      if (!service_id || !template_id || !user_id)
        return {
          state: "needs_setup",
          note: "Configure EmailJS on the server.",
        };
      url = "https://api.emailjs.com/api/v1.0/email/send";
      const step = stages.indexOf(n.stage) + 1;
      // Never include local addresses, private preview URLs or buyer IDs in image requests.
      const host = env.VERCEL_PROJECT_PRODUCTION_URL;
      const art = env.VERCEL_ENV === "production" && host &&
        /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(host)
        ? `https://${host}/aquacart-drop.gif`
        : "";
      payload = {
        service_id,
        template_id,
        user_id,
        accessToken: accessToken || undefined,
        template_params: {
          to_email: recipient,
          subject: emailCopy[n.stage][0],
          message: emailCopy[n.stage][1],
          order_id: n.orderId,
          order_status: n.stage,
          order_step: step,
          order_progress: (step * 100) / stages.length,
          has_art: Boolean(art),
          drop_url: art,
        },
      };
    } else {
      if (!env.TEXTBEE_API_KEY || !env.TEXTBEE_DEVICE_ID)
        return { state: "needs_setup", note: "Configure the textbee gateway." };
      url = "https://api.textbee.dev/api/v1/gateway/send-sms";
      headers["x-api-key"] = env.TEXTBEE_API_KEY;
      headers["Idempotency-Key"] = createHash("sha256")
        .update([n.orderId, n.stage, recipient].join("|"))
        .digest("hex");
      payload = {
        deviceId: env.TEXTBEE_DEVICE_ID,
        recipients: [recipient],
        message: sms,
      };
    }
    try {
      const r = await transport.post(url, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000),
      });
      if (!r.ok)
        return {
          state: r.status >= 500 ? "unconfirmed" : "failed",
          note: "Provider returned HTTP " + r.status + ".",
        };
      if (channel === "email") return { state: "accepted" };
      const data = (await r.json()).data;
      return data?.success === true && typeof data.smsBatchId === "string"
        ? { state: "accepted", providerId: data.smsBatchId }
        : {
            state: "unconfirmed",
            note: "SMS gateway did not return a batch reference.",
          };
    } catch {
      return {
        state: "unconfirmed",
        note: "No confirmation from the provider.",
      };
    }
  };
}
export const sendNotice: SendNotice = async (channel, notice) => {
  // Emulator data must never trigger a message to an external recipient.
  if (localDemo()) {
    const { title, body, sms } = message(notice);
    return { state: "preview", note: channel === "sms" ? sms : title + " · " + body };
  }
  if (
    process.env.FIRESTORE_EMULATOR_HOST ||
    process.env.FIREBASE_AUTH_EMULATOR_HOST
  )
    return {
      state: "needs_setup",
      note: "External delivery is disabled for Firebase emulators.",
    };
  return notificationSender(process.env, {
    post: fetch,
    push: (m) => getMessaging(backend().auth.app).send(m),
  })(channel, notice);
};
