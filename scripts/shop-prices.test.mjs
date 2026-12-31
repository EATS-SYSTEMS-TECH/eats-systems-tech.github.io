import assert from "node:assert/strict";
import { test } from "node:test";
import { SHOP_PRICES_USD, formatPrice, totalPrice, unitPrice } from "../js/shop-prices.js";
import { defaultCurrency, displayPrice } from "../js/shop-money.js";
import { SHOP_RATES } from "../js/shop-rates.js";
import { LOCAL_CURRENCY } from "../js/shop-defaults.js";
import { SITE_LANGUAGES } from "./site-languages.mjs";
import { prices, products } from "./shop-catalog-fixture.mjs";

test("the entire catalog uses the published USD prices, including remote support", () => {
  assert.deepEqual(Object.keys(SHOP_PRICES_USD).sort(), [...products].sort());
  for (const product of products) {
    const price = unitPrice(product);
    assert.ok(Number.isInteger(price) && price > 0);
    assert.equal(formatPrice(price), prices[product], product);
    assert.equal(unitPrice(`${product}-rf`), price);
  }
  assert.equal(unitPrice("wifigate-manager"), null);
  assert.equal(unitPrice("unknown"), null);
});

test("cart totals use whole dollars and coupon amounts keep their cents", () => {
  const plan = { productId: "wifigate-manager", quantity: 1 };
  const items = [{ productId: "wifigate-private-home-rf", quantity: 3 }, { productId: "wifigate-999", quantity: 2 }, plan];
  assert.equal(totalPrice([]), null);
  assert.equal(totalPrice([plan]), null);
  assert.equal(totalPrice(items), 1225);
  assert.equal(formatPrice(totalPrice(items)), "$1,225");
  assert.equal(formatPrice(0), "$0");
  assert.equal(formatPrice(2050 / 100), "$20.50");
  assert.equal(formatPrice(2025 / 100), "$20.25");
  assert.equal(formatPrice(1 / 100), "$0.01");
});

test("shop defaults follow the page language and preserve the USD price list", () => {
  for (const [locale, currency] of [["en", "USD"], ["he", "ILS"], ["de", "EUR"], ["ja", "JPY"]]) {
    assert.equal(defaultCurrency(locale), currency, locale);
  }
  for (const { code } of SITE_LANGUAGES) {
    const currency = defaultCurrency(code);
    assert.equal(currency, LOCAL_CURRENCY[code], code);
    assert.match(currency, /^[A-Z]{3}$/, code);
    assert.ok(Number.isFinite(SHOP_RATES[currency]) && SHOP_RATES[currency] > 0, code);
    const amount = displayPrice(149, currency);
    assert.match(amount, /[0-9]/, code);
    assert.doesNotMatch(amount, /NaN|undefined|Infinity/, code);
    if (currency !== "USD") assert.notEqual(amount, "$149", code);
  }
  for (const id of products) assert.equal(displayPrice(unitPrice(id), "USD"), prices[id]);
  assert.equal(displayPrice(350.1, "USD"), "$350.10");
});

test("conversion uses the USD reference rate and the target currency's precision", () => {
  assert.equal(SHOP_RATES.USD, 1);
  for (const [currency, digits] of [["EUR", 2], ["ILS", 2], ["JPY", 0], ["RSD", 2], ["KWD", 3]]) {
    const price = displayPrice(350.1, currency);
    const numeric = price.replace(/[^0-9.]/g, "");
    assert.equal(numeric, (350.1 * SHOP_RATES[currency]).toFixed(digits), currency);
  }
  assert.equal(defaultCurrency("unknown"), "USD");
  assert.equal(displayPrice(149, "unknown"), "$149");
});
