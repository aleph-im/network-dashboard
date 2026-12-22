export type PaymentTypeMeta = {
  label: string;
  description: string;
  variant: "default" | "success" | "warning" | "error" | "info";
};

const KNOWN_PAYMENT_TYPES: Record<string, PaymentTypeMeta> = {
  credits: {
    label: "Credits",
    description: "Paid with Aleph credits",
    variant: "default",
  },
  credit: {
    label: "Credits",
    description: "Paid with Aleph credits",
    variant: "default",
  },
  holder_tier: {
    label: "Hold",
    description: "Holder tier — protocol-subsidized payment",
    variant: "info",
  },
  hold: {
    label: "Hold",
    description: "Holder tier — protocol-subsidized payment",
    variant: "info",
  },
  pay_as_you_go: {
    label: "PYG",
    description: "Pay as you go",
    variant: "success",
  },
  superfluid: {
    label: "PYG",
    description: "Pay as you go (Superfluid)",
    variant: "success",
  },
};

/**
 * Map the scheduler's raw `payment_type` values (`credits`, `holder_tier`,
 * `pay_as_you_go`, …) to readable list labels + tooltip copy. Unknown future
 * values fall back to a humanized verbatim label instead of being hidden.
 */
export function paymentTypeMeta(
  type: string | null | undefined,
): PaymentTypeMeta | null {
  if (!type || !type.trim()) return null;
  const key = type.trim().toLowerCase();
  const known = KNOWN_PAYMENT_TYPES[key];
  if (known) return known;
  const label = key
    .split(/[_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
  return {
    label,
    description: `Raw scheduler payment type: ${type}`,
    variant: "default",
  };
}
