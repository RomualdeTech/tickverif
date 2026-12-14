export const COUPONS = [
  {
    id: "transcash",
    name: "Transcash",
    short: "TC",
    length: 12,
    numeric: true,
    exampleCode: "4829 1047 3625",
    amounts: [20, 50, 100, 150, 200, 250, 500],
    image: "/assets/coupons/transbillet.png",
    icon: "/assets/coupon-icons/transbillet.png",
    color: "red",
  },
  {
    id: "pcs",
    name: "PCS",
    short: "PCS",
    length: 10,
    numeric: false,
    exampleCode: "PC48 2917 3X",
    amounts: [20, 50, 100, 150, 250],
    image: "/assets/coupons/pco.png",
    icon: "/assets/coupon-icons/pco.png",
    color: "gold",
  },
  {
    id: "neosurf",
    name: "Neosurf",
    short: "NS",
    length: 10,
    numeric: false,
    exampleCode: "8429 1736 9X",
    amounts: [10, 15, 30, 50, 100],
    image: "/assets/coupons/neocard.png",
    icon: "/assets/coupon-icons/neocard.png",
    color: "silver",
  },
  {
    id: "paysafecard",
    name: "PaysafeCard",
    short: "PSC",
    length: 16,
    numeric: true,
    exampleCode: "0482 9173 6451 8290",
    amounts: [10, 25, 50, 100],
    image: "/assets/coupons/paysafebillet.png",
    icon: "/assets/coupon-icons/paysafebillet.png",
    color: "orange",
  },
] as const;

export type CouponId = (typeof COUPONS)[number]["id"];
export type Coupon = (typeof COUPONS)[number];

export type AmountValidationMessages = {
  invalidAmount?: string;
  paysafeRange?: string;
  amountNotListed?: string;
};

export function validateAmount(
  coupon: Coupon,
  value: string,
  messages?: AmountValidationMessages,
): string | null {
  const normalized = value.trim().replace(",", ".");
  const amount = Number(normalized);
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized) || !Number.isFinite(amount)) {
    return messages?.invalidAmount ?? "Choisissez un montant valide.";
  }
  if (coupon.id === "paysafecard") {
    return amount >= 10 && amount <= 150
      ? null
      : (messages?.paysafeRange ??
          "Le montant doit être compris entre 10 € et 150 €.");
  }
  return (coupon.amounts as readonly number[]).includes(amount)
    ? null
    : (messages?.amountNotListed ??
        "Choisissez l’un des montants proposés pour ce coupon.");
}

export const COUPON_VALIDITY_WINDOW_MS = 2 * 24 * 60 * 60 * 1000;
const MAX_CLOCK_SKEW_MS = 60 * 1000;

/** Finds a supported coupon definition by its id or display name. */
export function findCoupon(identifier: string): Coupon | undefined {
  const key = identifier.trim().toLowerCase();
  return COUPONS.find(
    (item) => item.id === key || item.name.toLowerCase() === key,
  );
}

/** Validates coupon code length and character set after removing whitespace. */
export function isValidCouponCode(coupon: Coupon, value: string): boolean {
  const normalized = value.trim().replace(/\s+/g, "");
  const pattern = coupon.numeric
    ? new RegExp(`^\\d{${coupon.length}}$`)
    : new RegExp(`^[A-Za-z0-9]{${coupon.length}}$`);
  return pattern.test(normalized);
}

/** Parses YYYY-MM-DD and HH:MM (with optional client TZ offset) into a UTC timestamp. */
export function parsePurchaseTimestamp(
  purchaseDate: string,
  purchaseTime: string,
  timezoneOffsetMinutes = 0,
): number | null {
  if (
    typeof purchaseDate !== "string" ||
    typeof purchaseTime !== "string" ||
    !Number.isInteger(timezoneOffsetMinutes) ||
    timezoneOffsetMinutes < -840 ||
    timezoneOffsetMinutes > 840
  ) {
    return null;
  }

  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(purchaseDate.trim());
  const timeMatch = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(purchaseTime.trim());
  if (!dateMatch || !timeMatch) return null;

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  const second = timeMatch[3] ? Number(timeMatch[3]) : 0;

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return null;
  }

  const utcCandidate = new Date(
    Date.UTC(year, month - 1, day, hour, minute, second),
  );
  if (
    utcCandidate.getUTCFullYear() !== year ||
    utcCandidate.getUTCMonth() !== month - 1 ||
    utcCandidate.getUTCDate() !== day
  ) {
    return null;
  }

  return utcCandidate.getTime() + timezoneOffsetMinutes * 60_000;
}

/** Recomputes coupon verification eligibility strictly from the purchase timestamp. */
export function evaluateCouponVerification(
  purchaseTimestampMs: number,
  nowMs = Date.now(),
): {
  valid: boolean;
  future: boolean;
} {
  if (purchaseTimestampMs > nowMs + MAX_CLOCK_SKEW_MS) {
    return { valid: false, future: true };
  }
  return {
    valid: nowMs - purchaseTimestampMs <= COUPON_VALIDITY_WINDOW_MS,
    future: false,
  };
}
