export const COUPONS = [
  {
    id: "transcash",
    name: "Transcash",
    short: "TC",
    length: 12,
    numeric: true,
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
    amounts: [10, 25, 50, 100],
    image: "/assets/coupons/paysafebillet.png",
    icon: "/assets/coupon-icons/paysafebillet.png",
    color: "orange",
  },
] as const;

export type CouponId = (typeof COUPONS)[number]["id"];
export type Coupon = (typeof COUPONS)[number];

export function validateAmount(coupon: Coupon, value: string): string | null {
  const normalized = value.trim().replace(",", ".");
  const amount = Number(normalized);
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized) || !Number.isFinite(amount)) {
    return "Choisissez un montant valide.";
  }
  if (coupon.id === "paysafecard") {
    return amount >= 10 && amount <= 150
      ? null
      : "Le montant doit être compris entre 10 € et 150 €.";
  }
  return (coupon.amounts as readonly number[]).includes(amount)
    ? null
    : "Choisissez l’un des montants proposés pour ce coupon.";
}
