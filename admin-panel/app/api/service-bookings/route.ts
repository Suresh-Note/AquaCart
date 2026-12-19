import { jsonBody, respond, signedInBuyer } from "../../../lib/server/auth";
import { requestService } from "../../../lib/server/bookings";
export function POST(request: Request) {
  return respond(async () =>
    requestService(await signedInBuyer(request), await jsonBody(request)),
  );
}
