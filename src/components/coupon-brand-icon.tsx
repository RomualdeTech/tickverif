"use client";

import Image from "next/image";
import { useState } from "react";
import type { Coupon } from "@/lib/coupons";

export function CouponBrandIcon({
  coupon,
  available,
}: {
  coupon: Coupon;
  available: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const hasImage = available && !failed;
  return (
    <span
      className={`coupon-symbol symbol-${coupon.color}${hasImage ? " has-image" : ""}`}
    >
      {hasImage ? (
        <Image
          src={coupon.icon}
          width={32}
          height={32}
          alt=""
          unoptimized
          onError={() => setFailed(true)}
        />
      ) : (
        coupon.short
      )}
    </span>
  );
}
