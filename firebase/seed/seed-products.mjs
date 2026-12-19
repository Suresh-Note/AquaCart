import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
const require = createRequire(
  new URL("../../admin-panel/package.json", import.meta.url),
);
const { initializeApp, applicationDefault } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const projectId = process.argv[2];
if (
  !projectId ||
  (!process.env.FIRESTORE_EMULATOR_HOST && projectId.startsWith("demo-"))
)
  throw new Error(
    "Specify the project ID. Demo projects require FIRESTORE_EMULATOR_HOST.",
  );
const db = getFirestore(
  initializeApp({ projectId, credential: applicationDefault() }),
);
const products = JSON.parse(
  await readFile(new URL("products.json", import.meta.url), "utf8"),
);
for (const product of products) {
  const { wholesalePaise, ...retail } = product;
  const productRef = db.doc("products/" + product.id),
    priceRef = db.doc("dealerPrices/" + product.id);
  await db.runTransaction(async (tx) => {
    const [item, price] = await tx.getAll(productRef, priceRef);
    if (!item.exists) tx.create(productRef, retail);
    if (!price.exists) tx.create(priceRef, { unitPricePaise: wholesalePaise });
  });
}
console.log(
  "Catalog ready in",
  projectId,
  "with",
  products.length,
  "products.",
);
