// The WIFIGATE shop cart, kept in one first-party cookie so the shop pages and
// the cart drawer share it. It holds product ids and quantities only:
// no prices, names or account data. Strictly necessary for the cart, so it does
// not wait for analytics consent; see the Cookie Policy.
export const CART_COOKIE = "wifigate_cart";
const MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

// The cart is ordered through the shop's WhatsApp checkout (js/site-cart.js);
// subscriptions are passed to the team with the order.
// A controller ordered with 433.92MHz remote support is the same product with
// an "-rf" id: the cart marks it with an asterisk and a note on the item.
// Neither the offline line nor a sold-out product has a remote variant.
const ENCLOSURE = "/assets/img/shop/wifigate-enclosure.webp";
const controller = (id, name) => ({ id, name, kind: "controller", max: 50, image: ENCLOSURE });
const futureController = (id, name) => ({
  ...controller(id, name), soldOut: true, futureHardware: "16.1",
});
const withRf = (id, name) => [controller(id, name), { ...controller(`${id}${RF_SUFFIX}`, name), base: id, rf: true }];
export const RF_SUFFIX = "-rf";

// Names follow the S, M and L product lines (owner decision, 2026-12-19); the
// cart ids kept their earlier names, so saved carts stay valid.
const SHUTTER_IMAGE = "/assets/img/shop/3d/roller-front.webp";
// Ids of retired products and the product that took their place, so a saved
// cart keeps its item.
const RETIRED_PRODUCTS = new Map([
  ["wifigate-roller-shutter-medium", "wifigate-roller-shutter"],
  ["wifigate-roller-shutter-large", "wifigate-roller-shutter"],
]);

export const CART_CATALOG = Object.freeze([
  ...withRf("wifigate-private-home", "WIFIGATE Private home"),
  ...withRf("wifigate-building-small", "WIFIGATE Building S"),
  ...withRf("wifigate-building", "WIFIGATE Building M"),
  futureController("wifigate-building-large", "WIFIGATE Building L"),
  futureController("wifigate-sensitive-area-small", "WIFIGATE Sensitive area S"),
  futureController("wifigate-sensitive-area", "WIFIGATE Sensitive area M"),
  futureController("wifigate-sensitive-area-large", "WIFIGATE Sensitive area L"),
  ...withRf("wifigate-work-small", "WIFIGATE Work S"),
  ...withRf("wifigate-work", "WIFIGATE Work M"),
  futureController("wifigate-work-large", "WIFIGATE Work L"),
  ...withRf("wifigate-stay", "WIFIGATE Stay"),
  ...withRf("wifigate-all-small", "WIFIGATE ALL S"),
  ...withRf("wifigate-999", "WIFIGATE ALL M"),
  futureController("wifigate-all-large", "WIFIGATE ALL L"),
  { ...controller("wifigate-roller-shutter", "WIFIGATE Roller shutter"), image: SHUTTER_IMAGE, soldOut: true },
  { id: "wifigate-host", name: "WIFIGATE Host", kind: "subscription", max: 1, image: null, tile: "Host" },
  { id: "wifigate-manager", name: "WIFIGATE Manager", kind: "subscription", max: 1, image: null, tile: "Manager" },
]);

export const cartProduct = (id) => CART_CATALOG.find((product) => product.id === id);
export const hasRfVariant = (id) => Boolean(cartProduct(`${id}${RF_SUFFIX}`));
export const rfNote = (language) => language === "he"
  ? "עם תמיכה בשלט 433.92MHz, למידת שלטי RF דיגיטליים"
  : "With 433.92MHz remote support: learns digital RF remotes";
export const soldOutLabel = (language) => language === "he" ? "אזל מהמלאי" : "Sold out";

// Cookie value: "wifigate-building:2,wifigate-manager:1", in catalog order.
function serialize(items) {
  return CART_CATALOG
    .map(({ id }) => items.find((item) => item.productId === id))
    .filter(Boolean)
    .map(({ productId, quantity }) => `${productId}:${quantity}`)
    .join(",");
}

// A saved item stays in the cookie by default, sold out or not: a sold-out item
// is shown as such and never ordered. The cart drawer passes a drop rule that
// removes future hardware only when live availability of a configured
// inventory (js/shop-stock.js) says it is sold out, so a missing or
// undeployed API never deletes a saved Large model.
const keepAll = () => false;

export function normalizeCart(items, { drop = keepAll } = {}) {
  const quantities = new Map();
  for (const item of Array.isArray(items) ? items : []) {
    const product = cartProduct(RETIRED_PRODUCTS.get(item?.productId) ?? item?.productId);
    const quantity = Number(item?.quantity);
    if (!product || drop(product) || !Number.isInteger(quantity) || quantity < 1) continue;
    quantities.set(product.id, Math.min(product.max, (quantities.get(product.id) ?? 0) + quantity));
  }
  return CART_CATALOG.filter(({ id }) => quantities.has(id)).map(({ id }) => ({ productId: id, quantity: quantities.get(id) }));
}

export function readCart(cookies = globalThis.document?.cookie ?? "", options) {
  const entry = cookies.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${CART_COOKIE}=`));
  if (!entry) return [];
  let value;
  try { value = decodeURIComponent(entry.slice(CART_COOKIE.length + 1)); } catch { return []; }
  return normalizeCart(value.split(",").map((pair) => {
    const [productId, quantity] = pair.split(":");
    return { productId, quantity: Number(quantity) };
  }), options);
}

export function writeCart(items, options) {
  const value = serialize(normalizeCart(items, options));
  const secure = globalThis.location?.protocol === "https:" ? "; Secure" : "";
  document.cookie = value
    ? `${CART_COOKIE}=${encodeURIComponent(value)}; Path=/; Max-Age=${MAX_AGE_SECONDS}; SameSite=Lax${secure}`
    : `${CART_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure}`;
  return readCart(undefined, options);
}
