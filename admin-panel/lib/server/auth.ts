import { backend } from "./firebase-admin";

export class CheckoutError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}
export async function signedInBuyer(request: Request) {
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer ([^ ]+)$/i)?.[1];
  if (!token) throw new CheckoutError(401, "Sign in to continue.");
  const { auth } = backend();
  try {
    return (await auth.verifyIdToken(token)).uid;
  } catch {
    throw new CheckoutError(
      401,
      "Your sign-in could not be verified. Sign in again.",
    );
  }
}
export async function jsonBody(
  request: Request,
): Promise<Record<string, unknown>> {
  try {
    const data = await request.json();
    if (data && typeof data === "object" && !Array.isArray(data)) return data;
  } catch {}
  throw new CheckoutError(400, "Invalid checkout request.");
}
export async function respond(action: () => Promise<unknown>) {
  const headers = { "Cache-Control": "no-store" };
  try {
    return Response.json(await action(), { headers });
  } catch (error) {
    if (error instanceof CheckoutError)
      return Response.json(
        { error: error.message, code: error.code },
        { status: error.status, headers },
      );
    console.error(
      "Checkout request failed",
      error instanceof Error ? error.name : "Unknown error",
    );
    return Response.json(
      { error: "Checkout is temporarily unavailable. Retry the same order." },
      { status: 503, headers },
    );
  }
}
