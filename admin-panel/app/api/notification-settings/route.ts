import { jsonBody, respond, signedInBuyer } from "../../../lib/server/auth";
import {
  changeContact,
  contactSummary,
} from "../../../lib/server/notification-contacts";
export function GET(request: Request) {
  return respond(async () => contactSummary(await signedInBuyer(request)));
}
export function POST(request: Request) {
  return respond(async () =>
    changeContact(await signedInBuyer(request), await jsonBody(request)),
  );
}
