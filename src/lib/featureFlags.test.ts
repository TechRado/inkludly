import { afterEach, describe, expect, it } from "vitest";
import { FEATURE_FLAGS, isFeatureEnabled } from "./featureFlags";

describe("featureFlags", () => {
  afterEach(() => {
    window.history.replaceState({}, "", "/");
  });

  it("keeps calculator rules for 2027 off by default", () => {
    expect(FEATURE_FLAGS.calculatorRules2027Approved).toBe(false);
    expect(FEATURE_FLAGS.premiumWaitlist).toBe(false);
    expect(FEATURE_FLAGS.premiumVisible).toBe(false);
    expect(isFeatureEnabled("calculatorRules2027Approved")).toBe(false);
  });

  it("allows a dev query override only for flag=1", () => {
    window.history.replaceState({}, "", "/?flag_calculatorRules2027Approved=1");
    expect(isFeatureEnabled("calculatorRules2027Approved")).toBe(true);

    window.history.replaceState({}, "", "/?flag_premiumVisible=0");
    expect(isFeatureEnabled("premiumVisible")).toBe(false);
  });
});
