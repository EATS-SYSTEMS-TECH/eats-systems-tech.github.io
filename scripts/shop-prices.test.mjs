import assert from "node:assert/strict";
import { test } from "node:test";
import { SHOP_PRICES_ILS, SHOP_PRICES_USD, discountAmount, formatPrice, pageCurrency, totalPrice, unitPrice } from "../js/shop-prices.js";

test("both price lists cover the same products in whole amounts", () => {
  assert.deepEqual(Object.keys(SHOP_PRICES_ILS), Object.keys(SHOP_PRICES_USD));
  for (const price of [...Object.values(SHOP_PRICES_ILS), ...Object.values(SHOP_PRICES_USD)]) assert.ok(Number.isInteger(price) && price > 0);
  assert.equal(unitPrice("wifigate-stay-rf", "ILS"), 490);
  assert.equal(formatPrice(3450, "ILS"), "₪3,450");
  assert.equal(formatPrice(1049), "$1,049", "Dashboards keep dollars unless they ask otherwise");
  assert.deepEqual([pageCurrency("he"), pageCurrency("en"), pageCurrency("ar")], ["ILS", "USD", "USD"]);
});

test("a coupon takes the same share off in shekels and never exceeds the price", () => {
  const items = [{ productId: "wifigate-private-home", quantity: 3 }, { productId: "wifigate-999", quantity: 2 }, { productId: "wifigate-manager", quantity: 1 }];
  const subtotalCents = totalPrice(items) * 100, total = totalPrice(items, "ILS");
  assert.equal(total, 4030);
  for (let percent = 1; percent <= 100; percent++) {
    const discountCents = subtotalCents / 100 * percent;
    assert.equal(discountAmount(items, { subtotalCents, discountCents }, "ILS"), Math.ceil(total * percent / 100));
    assert.equal(discountAmount(items, { subtotalCents, discountCents }, "USD"), discountCents / 100);
  }
});
