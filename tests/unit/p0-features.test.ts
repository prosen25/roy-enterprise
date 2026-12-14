import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { features } from "@/lib/features";

describe("feature flags", () => {
  // CI and .env may set the flag; each case starts without it.
  beforeEach(() => {
    delete process.env.FEATURE_CART;
  });
  afterEach(() => {
    delete process.env.FEATURE_CART;
  });
  it("default to off", () => expect(features.cart).toBe(false));
  it("turn on with true or 1", () => {
    process.env.FEATURE_CART = "true";
    expect(features.cart).toBe(true);
    process.env.FEATURE_CART = "1";
    expect(features.cart).toBe(true);
  });
  it("ignore other values", () => {
    process.env.FEATURE_CART = "yes";
    expect(features.cart).toBe(false);
  });
});
