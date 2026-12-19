import {
  CheckoutError,
  jsonBody,
  respond,
  signedInBuyer,
} from "../../../../lib/server/auth";
import { backend } from "../../../../lib/server/firebase-admin";

export function PATCH(
  request: Request,
  context: { params: Promise<{ dealerId: string }> },
) {
  return respond(async () => {
    const uid = await signedInBuyer(request);
    const { dealerId } = await context.params;
    const { dealerStatus } = await jsonBody(request);
    if (
      !dealerId ||
      dealerId.includes("/") ||
      dealerId === "." ||
      dealerId === ".."
    )
      throw new CheckoutError(400, "Invalid dealer account.");
    if (dealerStatus !== "approved" && dealerStatus !== "rejected")
      throw new CheckoutError(400, "Choose an approval or rejection.");
    const { db } = backend();
    const ref = db.collection("users").doc(dealerId);
    return db.runTransaction(async (tx) => {
      const [admin, dealer] = await tx.getAll(
        db.collection("admins").doc(uid),
        ref,
      );
      if (admin.get("enabled") !== true)
        throw new CheckoutError(403, "Admin access required.");
      if (dealer.get("role") !== "dealer")
        throw new CheckoutError(404, "Dealer application not found.");
      const previous = dealer.get("dealerStatus");
      if (previous === dealerStatus) return { dealerStatus };
      if (previous !== "pending")
        throw new CheckoutError(
          409,
          "This application has already been reviewed.",
        );
      tx.update(ref, { dealerStatus });
      return { dealerStatus };
    });
  });
}
