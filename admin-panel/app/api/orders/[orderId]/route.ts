import { jsonBody, respond, signedInBuyer } from "../../../../lib/server/auth";
import { updateFulfillment } from "../../../../lib/server/fulfillment";
export function PATCH(
  request: Request,
  { params }: { params: Promise<{ orderId: string }> },
) {
  return respond(async () => {
    const uid = await signedInBuyer(request);
    const body = await jsonBody(request);
    return updateFulfillment(
      uid,
      (await params).orderId,
      body.orderStatus,
      body.cashCollected === true,
    );
  });
}
