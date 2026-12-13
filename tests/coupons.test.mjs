import test from "node:test";
import assert from "node:assert/strict";
import { COUPONS, validateAmount } from "../src/lib/coupons.ts";

test("fixed denomination coupons reject amounts outside their respective lists", () => {
  for (const coupon of COUPONS.filter((item) => item.id !== "paysafebillet")) {
    for (const amount of coupon.amounts)
      assert.equal(validateAmount(coupon, String(amount)), null);
    assert.ok(validateAmount(coupon, "21"));
    assert.ok(validateAmount(coupon, "10.50"));
  }
});
test("Paysafebillet accepts both boundaries and cents with a comma or point", () => {
  const coupon = COUPONS.find((item) => item.id === "paysafebillet");
  for (const amount of ["10", "150", "10.01", "149,99", "27,50"])
    assert.equal(validateAmount(coupon, amount), null);
  for (const amount of ["9.99", "150.01", "0", "-10", "12.345"])
    assert.ok(validateAmount(coupon, amount));
});
test("empty amounts, scientific notation and non-numeric strings are rejected", () => {
  for (const coupon of COUPONS) {
    for (const amount of ["", " ", "1e2", "Infinity", "abc", "50 euros"])
      assert.ok(validateAmount(coupon, amount));
  }
});
