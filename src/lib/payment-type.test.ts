import { describe, expect, it } from "vitest";
import { paymentTypeMeta } from "@/lib/payment-type";

describe("paymentTypeMeta", () => {
  it("maps the scheduler payment types to readable labels", () => {
    expect(paymentTypeMeta("credits")).toMatchObject({
      label: "Credits",
      variant: "default",
    });
    expect(paymentTypeMeta("holder_tier")).toMatchObject({
      label: "Hold",
      variant: "info",
    });
    expect(paymentTypeMeta("pay_as_you_go")).toMatchObject({
      label: "PYG",
      variant: "success",
    });
  });

  it("accepts common aliases", () => {
    expect(paymentTypeMeta("credit")?.label).toBe("Credits");
    expect(paymentTypeMeta("hold")?.label).toBe("Hold");
    expect(paymentTypeMeta("superfluid")?.label).toBe("PYG");
  });

  it("returns null for missing values", () => {
    expect(paymentTypeMeta(null)).toBeNull();
    expect(paymentTypeMeta(undefined)).toBeNull();
    expect(paymentTypeMeta("")).toBeNull();
    expect(paymentTypeMeta("   ")).toBeNull();
  });

  it("humanizes unknown future values instead of hiding them", () => {
    expect(paymentTypeMeta("prepaid_balance")).toMatchObject({
      label: "Prepaid Balance",
      variant: "default",
    });
  });
});
