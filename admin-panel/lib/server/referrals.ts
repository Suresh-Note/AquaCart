import { randomBytes } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { backend } from "./firebase-admin";
import { CheckoutError } from "./auth";

export async function referralAccount(uid: string, input?: unknown) {
  const code = typeof input === "string" ? input.trim().toUpperCase() : "";
  if (input !== undefined && !/^[0-9A-F]{10}$/.test(code))
    throw new CheckoutError(400, "Enter a valid 10-character invite code.");
  const { db } = backend();
  const accounts = db.collection("referralAccounts");
  const codes = db.collection("referralCodes");
  const own = accounts.doc(uid);
  // The mobile client cannot write either collection directly.
  return db.runTransaction(async (tx) => {
    const [user, record] = await tx.getAll(
      db.collection("users").doc(uid),
      own,
    );
    if (!user.exists)
      throw new CheckoutError(403, "Complete your profile first.");
    let ownCode = record.get("code") as string | undefined;
    const previous = record.get("acceptedCode") as string | undefined;
    if (previous && code && previous !== code)
      throw new CheckoutError(409, "You already used an invite code.");
    let inviter: string | undefined;
    if (code && !previous) {
      const lookup = await tx.get(codes.doc(code));
      inviter = lookup.get("uid");
      if (!inviter)
        throw new CheckoutError(404, "Check the code with your friend.");
      if (inviter === uid)
        throw new CheckoutError(
          400,
          "Use a friend's code instead of your own.",
        );
      const [owner, inviterProfile] = await tx.getAll(
        accounts.doc(inviter),
        db.collection("users").doc(inviter),
      );
      if (!inviterProfile.exists || owner.get("code") !== code)
        throw new CheckoutError(404, "This invitation is no longer available.");
      if (owner.get("referredBy") === uid)
        throw new CheckoutError(409, "You already invited this person.");
    }
    if (!ownCode) {
      do {
        ownCode = randomBytes(5).toString("hex").toUpperCase();
      } while ((await tx.get(codes.doc(ownCode))).exists);
      tx.create(codes.doc(ownCode), { uid });
      tx.create(own, {
        code: ownCode,
        invites: 0,
        createdAt: FieldValue.serverTimestamp(),
      });
    }
    if (inviter) {
      tx.update(own, {
        acceptedCode: code,
        referredBy: inviter,
        joinedAt: FieldValue.serverTimestamp(),
      });
      tx.update(accounts.doc(inviter), { invites: FieldValue.increment(1) });
    }
    return {
      code: ownCode,
      invites: Number(record.get("invites") ?? 0),
      used: Boolean(previous || inviter),
    };
  });
}
