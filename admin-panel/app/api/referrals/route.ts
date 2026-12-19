import {
  CheckoutError,
  jsonBody,
  respond,
  signedInBuyer,
} from "../../../lib/server/auth";
import { referralAccount } from "../../../lib/server/referrals";

export function POST(request: Request) {
  return respond(async () => {
    const uid = await signedInBuyer(request);
    const body = await jsonBody(request);
    if (body.action === "account") return referralAccount(uid);
    if (body.action === "redeem" && typeof body.code === "string")
      return referralAccount(uid, body.code);
    throw new CheckoutError(
      400,
      "Choose an invite action and enter a valid code.",
    );
  });
}
