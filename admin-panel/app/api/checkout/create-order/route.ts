import { jsonBody, respond, signedInBuyer } from "../../../../lib/server/auth";
import { createOrder } from "../../../../lib/server/orders";
export function POST(request: Request) {
  return respond(async () =>
    createOrder(await signedInBuyer(request), await jsonBody(request)),
  );
}
