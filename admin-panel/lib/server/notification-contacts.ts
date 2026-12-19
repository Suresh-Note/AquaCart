import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { backend } from "./firebase-admin";
import { CheckoutError } from "./auth";
function validToken(value: unknown): string {
  if (
    typeof value !== "string" ||
    value.length < 20 ||
    value.length > 4096 ||
    /\s/.test(value)
  )
    throw new CheckoutError(400, "Invalid Android device token.");
  return value;
}
export async function contactSummary(uid: string) {
  const data = (
    await backend().db.collection("notificationContacts").doc(uid).get()
  ).data();
  return { phone: data?.phone ?? "", hasPush: !!data?.pushToken };
}
export async function changeContact(
  uid: string,
  input: Record<string, unknown>,
) {
  const { db } = backend(),
    ref = db.collection("notificationContacts").doc(uid);
  if (input.action === "sms") {
    const phone = typeof input.phone === "string" ? input.phone.trim() : null;
    if (phone === null || (phone !== "" && !/^\+[1-9]\d{7,14}$/.test(phone)))
      throw new CheckoutError(
        400,
        "Enter a phone number with country code, for example +919876543210.",
      );
    await ref.set({ phone: phone || FieldValue.delete() }, { merge: true });
    return { ok: true };
  }
  if (
    !["enablePush", "refreshPush", "disablePush"].includes(String(input.action))
  )
    throw new CheckoutError(400, "Unknown notification setting.");
  const disabling = input.action === "disablePush";
  const token = disabling ? null : validToken(input.token);
  const previous =
    input.previousToken === undefined
      ? undefined
      : validToken(input.previousToken);
  if (input.action === "refreshPush" && !previous)
    throw new CheckoutError(400, "Current device registration required.");
  const device = (t: string) =>
    db
      .collection("notificationDevices")
      .doc(createHash("sha256").update(t).digest("hex"));
  return db.runTransaction(async (tx) => {
    const current = (await tx.get(ref)).get("pushToken") as string | undefined;
    if (previous && previous !== current) return { ok: false };
    if (token === current || (!current && !token)) return { ok: true };
    const owner = token ? (await tx.get(device(token))).get("uid") : undefined;
    if (owner && owner !== uid) {
      const other = db.collection("notificationContacts").doc(owner);
      if ((await tx.get(other)).get("pushToken") === token)
        tx.update(other, { pushToken: FieldValue.delete() });
    }
    if (current) tx.delete(device(current));
    if (token) tx.set(device(token), { uid });
    tx.set(ref, { pushToken: token ?? FieldValue.delete() }, { merge: true });
    return { ok: true };
  });
}
