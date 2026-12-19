export type Role = "customer" | "dealer";
export type DealerStatus = "pending" | "approved" | "rejected" | "none";

// An entry choice is a navigation hint. Only the saved profile can grant access.
export function portalFor(
  profile: { role: Role; dealerStatus: DealerStatus },
  entry: Role | null,
) {
  if (profile.role === "dealer") {
    return profile.dealerStatus === "approved" ? "wholesale" : "application";
  }
  if (profile.role !== "customer") return "invalid";
  return entry === "dealer" ? "customerMismatch" : "retail";
}
