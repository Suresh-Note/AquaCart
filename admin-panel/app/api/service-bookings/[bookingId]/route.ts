import { jsonBody, respond, signedInBuyer } from "../../../../lib/server/auth";
import { updateService } from "../../../../lib/server/bookings";
export function PATCH(
  request: Request,
  { params }: { params: Promise<{ bookingId: string }> },
) {
  return respond(async () =>
    updateService(
      await signedInBuyer(request),
      (await params).bookingId,
      (await jsonBody(request)).status,
    ),
  );
}
