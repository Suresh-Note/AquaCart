export interface Product {
  id: string;
  name: string;
  category: string;
  description: string;
  imagePath: string;
  unitPricePaise: number;
  priceTier: "retail" | "wholesale";
  maxQuantity: number;
}
export interface Point {
  latitude: number;
  longitude: number;
}
export interface DeliveryAddress extends Point {
  text: string;
}
export interface CartLine {
  productId: string;
  quantity: number;
  quotedUnitPricePaise?: number;
}
export interface OrderLine extends CartLine {
  productName: string;
  unitPricePaise: number;
  amountPaise: number;
}
export const money = (paise: number) =>
  "₹" + (paise / 100).toLocaleString("en-IN");
