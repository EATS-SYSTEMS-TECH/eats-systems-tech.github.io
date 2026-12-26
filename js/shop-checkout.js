// Sends a shop order from the order page (js/shop-order.js). Products are not
// on sale yet: the order is recorded first where the order API answers, then
// the cart goes as a WhatsApp message to the WIFIGATE WhatsApp Business account.
// No online payment. Delivery details travel only in the order request: never
// put them in the cart cookie, analytics events or the WhatsApp URL.
import { cartProduct } from "./cart-cookie.js?v=20261225shutter199";
import { canRecordOrders, fetchAvailability, markSoldOut, newOrderId, recordShopOrder } from "./shop-stock.js?v=20261227coupons1";

// The number behind the public wa.me/message/NZWNMX6V2XVHJ1 business link; only a
// number link can carry the prefilled cart text.
const WHATSAPP_BUSINESS = "972553092029";

// The order number appears only when the API recorded the order, so the team
// can match the chat to the pending order. `text` is the cart's runtime copy.
function whatsappMessage(orderable, orderId, text, coupon) {
  const lines = orderable.map(({ productId, quantity }) => {
    const product = cartProduct(productId);
    if (product.kind === "subscription") return `• ${product.name} (${text.subscription})`;
    const rf = product.rf ? ` (* ${text.rfNote})` : "";
    return `• ${product.name}${product.rf ? " *" : ""} × ${quantity} ${text.units}${rf}`;
  });
  return [text.greeting, ...lines, ...(coupon ? [`${coupon.label}: ${coupon.code}`] : []), ...(orderId ? [`${text.orderNumber}: ${orderId}`] : [])].join("\n");
}

export const whatsappUrl = (orderable, orderId, text, coupon) => `https://wa.me/${WHATSAPP_BUSINESS}?text=${encodeURIComponent(whatsappMessage(orderable, orderId, text, coupon))}`;

// A retry of the same cart reuses its order number (the API is idempotent),
// also after the order page was reloaded. The tab's session storage keeps only
// the order number and the request's fingerprint, never the details.
const PENDING_ORDER = "wifigate_shop_pending_order";
let lastOrder = (() => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(PENDING_ORDER));
    return typeof saved?.signature === "string" && /^S[0-9A-HJKMNP-TV-Z]{11}$/.test(saved.id) ? saved : null;
  } catch { return null; }
})();
function rememberOrder(order, { store = true } = {}) {
  lastOrder = order;
  try {
    if (order && store) sessionStorage.setItem(PENDING_ORDER, JSON.stringify(order));
    else sessionStorage.removeItem(PENDING_ORDER);
  } catch { /* Storage may be disabled: the number then lasts for this page. */ }
}

// Keep only a fingerprint, so a lost response can be retried without
// retaining an address after the order went through.
// The API fingerprints the whole request, language included.
async function orderSignature(orderable, shipping, language, coupon) {
  const request = JSON.stringify([orderable, shipping ?? null, String(language || "").toLowerCase(), ...(coupon ? [coupon.code] : [])]);
  if (!shipping || !crypto.subtle) return request;
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(request));
  return new Uint8Array(hash).join(".");
}

/** Forgets an unconfirmed order number, for example once the cart is emptied. */
export const clearPendingOrder = () => rememberOrder(null);

/**
 * Sends `orderable` ([{ productId, quantity }]) with optional delivery details
 * and an optional coupon ({ code, label }; label names it in the message).
 * Call it within the click that confirms the order, so pop-up blockers allow
 * the WhatsApp tab. Returns { soldOut: true } when the API refused sold-out
 * items (availability is refreshed), { couponRefused: true } when it refused the
 * coupon (nothing was ordered), { failed: true } when a shipment or coupon
 * could not be confirmed (keep the fields for an idempotent retry), and
 * otherwise { url, orderId, coupon } once WhatsApp was opened. A recorded
 * order includes its number and any coupon amounts confirmed by the server.
 */
export async function placeOrder({ orderable, shipping, language, text, coupon }) {
  // Where the order API has not answered (not deployed, offline, not checked
  // yet) the order is the plain WhatsApp message: no Firebase, no blank tab.
  if (!canRecordOrders()) {
    const url = whatsappUrl(orderable, null, text, coupon);
    window.open(url, "_blank", "noopener");
    return { url, orderId: null };
  }
  // Open the WhatsApp tab within the click, before any network wait; it is
  // pointed at WhatsApp once the order is in.
  const popup = window.open("", "_blank");
  if (popup) popup.opener = null;
  const signature = await orderSignature(orderable, shipping, language, coupon);
  // Without Web Crypto a shipment's fingerprint is its plain request: keep it in memory only.
  if (lastOrder?.signature !== signature) rememberOrder({ signature, id: newOrderId() }, { store: !shipping || Boolean(crypto.subtle) });
  const result = await recordShopOrder({
    orderId: lastOrder.id,
    items: orderable.map(({ productId, quantity }) => ({ product: productId, quantity })),
    language,
    shipping,
    coupon: coupon?.code,
  });
  if (result.couponRefused) {
    popup?.close();
    return { couponRefused: true };
  }
  if (result.soldOut) {
    // Nothing was ordered. Products share board pools, so a refreshed
    // per-product maximum may still look available: mark the refused products
    // after the refresh.
    popup?.close();
    await fetchAvailability({ force: true });
    markSoldOut(result.soldOut);
    return { soldOut: true };
  }
  // Keep the pending number until the shipment or coupon is recorded, even
  // when the cart contains only subscriptions and needs no delivery details.
  if ((shipping || coupon) && !result.order) {
    popup?.close();
    return { failed: true };
  }
  const url = whatsappUrl(orderable, result.order?.id, text, coupon);
  if (popup && !popup.closed) popup.location.href = url;
  else window.open(url, "_blank", "noopener");
  if (result.order) rememberOrder(null);
  return { url, orderId: result.order?.id ?? null, coupon: result.order?.coupon };
}
