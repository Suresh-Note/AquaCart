import { auth } from "./firebase";

export function apiOrigin() {
  const configured =
    process.env.EXPO_PUBLIC_API_URL ?? (__DEV__ ? "http://10.0.2.2:3000" : "");
  if (!configured)
    throw new Error("Set EXPO_PUBLIC_API_URL to the AquaCart backend.");
  const url = new URL(configured);
  if (url.protocol !== "https:" && !(__DEV__ && url.protocol === "http:"))
    throw new Error("Configure an HTTPS AquaCart backend.");
  return url.origin;
}
export class ApiError extends Error {
  constructor(
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, body?: object): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sign in to shop.");
  const headers: Record<string, string> = {
    Authorization: "Bearer " + (await user.getIdToken()),
  };
  if (body) headers["Content-Type"] = "application/json";
  const response = await fetch(apiOrigin() + path, {
    method: body ? "POST" : "GET",
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new ApiError(
      data.error ?? "The AquaCart server could not complete your request.",
      data.code,
    );
  }
  return response.json() as Promise<T>;
}
