export const stages = ["processing", "packed", "shipped", "delivered"] as const;
export type Stage = (typeof stages)[number];
export const labels: Record<Stage, string> = {
  processing: "Processing",
  packed: "Packed",
  shipped: "Shipped",
  delivered: "Delivered",
};
export function isStage(value: unknown): value is Stage {
  return stages.some((s) => s === value);
}
export function nextStage(value: unknown): Stage | undefined {
  return isStage(value) ? stages[stages.indexOf(value) + 1] : undefined;
}
export const channels = ["push", "email", "sms"] as const;
export type Channel = (typeof channels)[number];
export type DeliveryState =
  | "preview"
  | "pending"
  | "sending"
  | "accepted"
  | "missing_contact"
  | "needs_setup"
  | "failed"
  | "unconfirmed";
export interface Delivery {
  state: DeliveryState;
  note?: string;
  providerId?: string;
  lease?: string;
  startedAt?: number;
}
