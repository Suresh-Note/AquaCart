import assert from "node:assert/strict";
import test from "node:test";
import { portalFor } from "../src/features/auth/portal.ts";

const customer = { role: "customer", dealerStatus: "none" };
const dealer = { role: "dealer", dealerStatus: "approved" };

test("choosing Dealer with a customer account requires an explicit choice", () => {
  assert.equal(portalFor(customer, "dealer"), "customerMismatch");
  assert.equal(portalFor(customer, "customer"), "retail");
  assert.equal(portalFor(customer, null), "retail");
});

test("approved dealers always open wholesale, including a restored session", () => {
  for (const entry of ["customer", "dealer", null]) {
    assert.equal(portalFor(dealer, entry), "wholesale");
  }
});

test("unapproved accounts never fall back to a shopping screen", () => {
  for (const dealerStatus of ["pending", "rejected", "none", undefined]) {
    for (const entry of ["customer", "dealer", null]) {
      assert.equal(portalFor({ ...dealer, dealerStatus }, entry), "application");
    }
  }
  assert.equal(portalFor({ role: "unknown" }, "dealer"), "invalid");
});
