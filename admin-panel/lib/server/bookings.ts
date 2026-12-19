import { createHash } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { backend } from "./firebase-admin";
import { CheckoutError } from "./auth";

function field(input: unknown, label: string, min: number, max: number) {
  if (
    typeof input !== "string" ||
    input.trim().length < min ||
    input.trim().length > max
  )
    throw new CheckoutError(400, "Enter a valid " + label + ".");
  return input.trim();
}
export async function requestService(
  uid: string,
  data: Record<string, unknown>,
) {
  if (typeof data.requestId !== "string" || !/^\w{20}$/.test(data.requestId))
    throw new CheckoutError(400, "Invalid booking request ID.");
  const product = field(data.product, "product or model", 2, 120);
  const issue = field(data.issue, "description of the issue", 5, 600);
  const address = field(data.address, "service address", 5, 300);
  const preferredDate = field(data.preferredDate, "preferred date", 10, 10);
  const parsed = new Date(preferredDate + "T00:00:00Z");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(preferredDate) ||
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== preferredDate
  )
    throw new CheckoutError(400, "Choose a valid calendar date.");
  const details = { product, issue, address, preferredDate };
  const id =
    "SB-" +
    createHash("sha256")
      .update(uid + "|" + data.requestId)
      .digest("hex")
      .slice(0, 24);
  const { db } = backend(),
    ref = db.collection("serviceBookings").doc(id);
  return db.runTransaction(async (tx) => {
    const [profile, saved] = await tx.getAll(db.doc("users/" + uid), ref);
    if (profile.get("role") !== "customer")
      throw new CheckoutError(
        403,
        "A customer profile is required to book a service.",
      );
    if (saved.exists) {
      if (
        Object.entries(details).some(([key, value]) => saved.get(key) !== value)
      )
        throw new CheckoutError(
          409,
          "This booking request has already been submitted.",
        );
      return { bookingId: id, status: saved.get("status") };
    }
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    if (preferredDate < today)
      throw new CheckoutError(400, "Choose today or a future date.");
    tx.create(ref, {
      ...details,
      customerId: uid,
      customerName: profile.get("displayName"),
      email: profile.get("email"),
      status: "requested",
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return { bookingId: id, status: "requested" };
  });
}

export async function updateService(uid: string, id: string, status: unknown) {
  if (!/^SB-[0-9a-f]{24}$/.test(id))
    throw new CheckoutError(400, "Invalid booking ID.");
  if (status !== "scheduled" && status !== "completed")
    throw new CheckoutError(400, "Choose a valid service status.");
  const { db } = backend(),
    ref = db.collection("serviceBookings").doc(id);
  return db.runTransaction(async (tx) => {
    const [grant, booking] = await tx.getAll(db.doc("admins/" + uid), ref);
    if (grant.get("enabled") !== true)
      throw new CheckoutError(403, "Admin access required.");
    if (!booking.exists)
      throw new CheckoutError(404, "Service booking not found.");
    const current = booking.get("status");
    if (current === status) return { bookingId: id, status };
    if (
      !(
        (current === "requested" && status === "scheduled") ||
        (current === "scheduled" && status === "completed")
      )
    )
      throw new CheckoutError(
        409,
        "This booking has a different status. Review the updated request.",
      );
    tx.update(ref, { status, updatedAt: FieldValue.serverTimestamp() });
    return { bookingId: id, status };
  });
}
