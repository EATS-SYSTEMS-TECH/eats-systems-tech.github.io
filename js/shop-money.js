// Public prices and coupon amounts always start in USD. Never turn a
// rounded display price back into an order amount.
import { LOCAL_CURRENCY } from "./shop-defaults.js";
import { SHOP_RATES } from "./shop-rates.js";
import { formatPrice } from "./shop-prices.js?v=20270101usd1";

export const supportedCurrency = code => typeof code === "string" &&
  Object.hasOwn(SHOP_RATES, code) && Number.isFinite(SHOP_RATES[code]) && SHOP_RATES[code] > 0;

export function defaultCurrency(language) {
  const code = LOCAL_CURRENCY[language];
  return supportedCurrency(code) ? code : "USD";
}

const formatters = new Map();
// Pin display precision to the site's build so browser ICU updates cannot
// change a price after first paint (notably RSD on older Chromium versions).
const wholeUnits = new Set("AFN ALL BIF CLP COP DJF GNF HUF IDR IQD IRR ISK JPY KMF KPW KRW LAK LBP MGA MMK PKR PYG RWF SOS SYP UGX VND VUV XAF XOF XPF YER".split(" "));
const threePlaces = new Set(["BHD", "JOD", "KWD", "LYD", "OMR", "TND"]);

export function displayPrice(dollars, currency) {
  if (currency === "USD" || !supportedCurrency(currency)) return formatPrice(dollars);
  if (!formatters.has(currency)) {
    const digits = wholeUnits.has(currency) ? 0 : threePlaces.has(currency) ? 3 : 2;
    formatters.set(currency, new Intl.NumberFormat("en-US", {
      style: "currency", currency, minimumFractionDigits: digits, maximumFractionDigits: digits,
    }));
  }
  // Format only once at the destination currency's precision, including
  // zero-decimal currencies like JPY. Totals convert the whole USD amount.
  return formatters.get(currency).format(dollars * SHOP_RATES[currency]);
}
