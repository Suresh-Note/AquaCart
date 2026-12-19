import { CheckoutError } from "./auth";
import { catalogProducts } from "./pricing";

export interface Address {
  text: string;
  latitude: number;
  longitude: number;
}
export interface CartInput {
  productId: string;
  quantity: number;
  quotedUnitPricePaise?: number;
}
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new CheckoutError(400, "Invalid checkout details.");
  return value as Record<string, unknown>;
}
export function readAddress(value: unknown): Address {
  const { text, latitude, longitude } = record(value);
  if (
    typeof text !== "string" ||
    text.trim().length < 5 ||
    text.trim().length > 300 ||
    typeof latitude !== "number" ||
    !Number.isFinite(latitude) ||
    Math.abs(latitude) > 90 ||
    typeof longitude !== "number" ||
    !Number.isFinite(longitude) ||
    Math.abs(longitude) > 180
  )
    throw new CheckoutError(
      400,
      "Enter the delivery address and choose a valid map pin.",
    );
  return { text: text.trim(), latitude, longitude };
}
export function readCart(input: Record<string, unknown>) {
  const modern = input.items !== undefined;
  const rows = modern ? input.items : [input];
  if (!Array.isArray(rows) || !rows.length || rows.length > 100)
    throw new CheckoutError(400, "Choose between 1 and 100 distinct products.");
  const seen = new Set<string>();
  const items: CartInput[] = rows.map((raw) => {
    const { productId, quantity, quotedUnitPricePaise } = record(raw);
    if (
      typeof productId !== "string" ||
      !/^[a-z0-9-]{1,100}$/.test(productId) ||
      seen.has(productId) ||
      typeof quantity !== "number" ||
      !Number.isSafeInteger(quantity) ||
      quantity < 1
    )
      throw new CheckoutError(
        400,
        "Choose a valid product and quantity for each line.",
      );
    if (!modern && productId !== "kent-pearl")
      throw new CheckoutError(
        400,
        "Use the cart with a delivery address for this product.",
      );
    if (
      quotedUnitPricePaise !== undefined &&
      (typeof quotedUnitPricePaise !== "number" ||
        !Number.isSafeInteger(quotedUnitPricePaise))
    )
      throw new CheckoutError(400, "Invalid quoted price.");
    seen.add(productId);
    return {
      productId,
      quantity,
      quotedUnitPricePaise: quotedUnitPricePaise as number | undefined,
    };
  });
  return {
    items: items.sort((a, b) => a.productId.localeCompare(b.productId)),
    deliveryAddress:
      modern || input.deliveryAddress !== undefined
        ? readAddress(input.deliveryAddress)
        : null,
  };
}
export function sameCart(
  order: FirebaseFirestore.DocumentData,
  items: CartInput[],
  address: Address | null,
) {
  const original: CartInput[] = order.items ?? [order];
  const oldAddress: Address | null = order.deliveryAddress ?? null;
  return (
    original.length === items.length &&
    original.every(
      (v, i) =>
        v.productId === items[i].productId && v.quantity === items[i].quantity,
    ) &&
    oldAddress?.text === address?.text &&
    oldAddress?.latitude === address?.latitude &&
    oldAddress?.longitude === address?.longitude
  );
}
export function totalCart(
  products: Awaited<ReturnType<typeof catalogProducts>>,
  cart: CartInput[],
) {
  const items = products.map((p, i) => {
    const { quantity, quotedUnitPricePaise } = cart[i];
    if (quantity > p.maxQuantity)
      throw new CheckoutError(
        400,
        "Quantity exceeds the limit for " + p.name + ".",
      );
    if (
      quotedUnitPricePaise !== undefined &&
      quotedUnitPricePaise !== p.unitPricePaise
    )
      throw new CheckoutError(
        409,
        "A price changed. Review the updated cart.",
        "price_changed",
      );
    return {
      productId: p.id,
      productName: p.name,
      quantity,
      unitPricePaise: p.unitPricePaise,
      amountPaise: p.unitPricePaise * quantity,
    };
  });
  const first = items[0];
  return {
    items,
    productId: first.productId,
    productName:
      items.length === 1
        ? first.productName
        : first.productName + " + " + (items.length - 1) + " more",
    quantity: items.reduce((s, x) => s + x.quantity, 0),
    unitPricePaise: first.unitPricePaise,
    amountPaise: items.reduce((s, x) => s + x.amountPaise, 0),
    priceTier: products[0].priceTier,
    currency: "INR",
  };
}
