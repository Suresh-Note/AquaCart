import {
  respond,
  signedInBuyer,
  jsonBody,
} from "../../../../../../../lib/server/auth";
import { retryNotifications } from "../../../../../../../lib/server/fulfillment";
export function POST(
  request: Request,
  { params }: { params: Promise<{ orderId: string; event: string }> },
) {
  return respond(async () => {
    const uid = await signedInBuyer(request);
    const { orderId, event } = await params;
    return retryNotifications(
      uid,
      orderId,
      event,
      (await jsonBody(request)).includeUnconfirmed === true,
    );
  });
}
