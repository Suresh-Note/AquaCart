import type { Transaction } from "firebase-admin/firestore";
import seed from "../../../firebase/seed/products.json";
import { backend } from "./firebase-admin";
import { CheckoutError } from "./auth";

type Tier = "retail" | "wholesale";
const entries = new Map(seed.map((product) => [product.id, product]));
export function buyerTier(profile: Record<string, unknown> | undefined): Tier {
  if (profile?.role === "customer") return "retail";
  if (profile?.role === "dealer" && profile.dealerStatus === "approved")
    return "wholesale";
  throw new CheckoutError(
    403,
    "Complete your profile or wait for dealer approval to shop.",
  );
}

function quote(
  row: (typeof seed)[number],
  tier: Tier,
  retail: number,
  wholesale: number,
) {
  if (
    !Number.isSafeInteger(retail) ||
    retail <= 0 ||
    (tier === "wholesale" &&
      (!Number.isSafeInteger(wholesale) ||
        wholesale <= 0 ||
        wholesale >= retail))
  )
    throw new CheckoutError(
      503,
      "Pricing is unavailable for " + row.name + ".",
    );
  const { id, name, category, description, imagePath } = row;
  return {
    id,
    name,
    category,
    description,
    imagePath,
    currency: "INR",
    priceTier: tier,
    unitPricePaise: tier === "retail" ? retail : wholesale,
    maxQuantity: tier === "retail" ? 10 : 50,
  };
}

export function publicCatalog() {
  return seed.map((row) =>
    quote(row, "retail", row.retailPaise, row.wholesalePaise),
  );
}

export async function catalogProducts(
  tier: Tier,
  ids?: string[],
  tx?: Transaction,
) {
  const selection = ids
    ? ids.map((id) => {
        const product = entries.get(id);
        if (!product)
          throw new CheckoutError(400, "This product is unavailable.");
        return product;
      })
    : seed;
  const { db } = backend();
  async function prices(collection: string, field: string) {
    const coll = db.collection(collection);
    const refs = selection.map((p) => coll.doc(p.id));
    const docs = tx
      ? await tx.getAll(...refs)
      : ids
        ? await db.getAll(...refs)
        : (await coll.get()).docs;
    return new Map(
      docs.filter((d) => d.exists).map((d) => [d.id, d.get(field)]),
    );
  }
  const [retail, wholesale] = await Promise.all([
    prices("products", "retailPaise"),
    tier === "wholesale" ? prices("dealerPrices", "unitPricePaise") : new Map(),
  ]);
  return selection.map((row) =>
    quote(
      row,
      tier,
      retail.has(row.id) ? retail.get(row.id) : row.retailPaise,
      wholesale.has(row.id) ? wholesale.get(row.id) : row.wholesalePaise,
    ),
  );
}
