import { respond, signedInBuyer } from "../../../lib/server/auth";
import { backend } from "../../../lib/server/firebase-admin";
import {
  buyerTier,
  catalogProducts,
  publicCatalog,
} from "../../../lib/server/pricing";
export function GET(request: Request) {
  return respond(async () => {
    const all = new URL(request.url).searchParams.get("all") === "1";
    let products;
    if (request.headers.has("Authorization")) {
      const uid = await signedInBuyer(request);
      const profile = await backend().db.collection("users").doc(uid).get();
      products = await catalogProducts(
        buyerTier(profile.data()),
        all ? undefined : ["kent-pearl"],
      );
    } else products = publicCatalog();
    return all ? products : products[0];
  });
}
