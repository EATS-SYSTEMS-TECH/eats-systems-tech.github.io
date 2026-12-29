// The site cart drawer. Items live in the wifigate_cart cookie (cart-cookie.js).
// Prices are in shekels in Israel and in US dollars elsewhere (js/shop-prices.js). The drawer's order button leads to the order
// page (/shop/order/, js/shop-order.js), where the customer reviews the cart,
// adds delivery details and continues to WhatsApp. No online payment.
// Availability is live when founders configured the inventory (shop-stock.js).
import { CART_CATALOG, cartProduct, normalizeCart, readCart, rfNote, soldOutLabel, writeCart } from "./cart-cookie.js?v=20261225shutter199";
import { STOCK_EVENT, fetchAvailability, isSoldOut, liveSoldOut, maxQuantity, warmOrderIntegrity } from "./shop-stock.js?v=20261227coupons1";
import { CURRENCY_EVENT, formatPrice, shopCurrency, totalPrice, unitPrice } from "./shop-prices.js?v=20261229ils1";
import { captureCouponLink } from "./shop-coupon.js?v=20261225shutter199";

captureCouponLink();
// The page is built in its language's currency; a device in Israel shows shekels.
for (const price of document.querySelectorAll("[data-price-product]")) {
  price.textContent = formatPrice(unitPrice(price.dataset.priceProduct, shopCurrency()), shopCurrency());
}
const SUBSCRIPTION_LOGO = "/assets/img/shop/wifigate-stacked-logo.webp";
const TRASH_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>';

const trigger = document.querySelector(".site-cart__trigger");
const drawer = document.querySelector(".site-cart__drawer");
const backdrop = document.querySelector(".site-cart__backdrop");

if (trigger && drawer && backdrop) {
  const badge = trigger.querySelector(".site-cart__count");
  const closeButton = drawer.querySelector(".site-cart__close");
  const list = drawer.querySelector(".site-cart__items");
  const empty = drawer.querySelector(".site-cart__empty");
  const checkout = drawer.querySelector(".site-cart__checkout");
  const subtotal = drawer.querySelector(".site-cart__subtotal");
  // The page's own text stands for products without a published price.
  const total = subtotal.querySelector("strong");
  const arranged = total.textContent;
  const copy = JSON.parse(drawer.dataset.cartCopy || "{}");
  const isHebrew = document.documentElement.lang === "he";
  const text = copy.runtime ?? (isHebrew
    ? { items: "פריטים", controller: "בקר", subscription: "מנוי", subscriptionNote: "הצוות יתאם איתכם את המסלול", greeting: "שלום WIFIGATE, אשמח לשמוע פרטים על:", units: "יח׳" }
    : { items: "items", controller: "Controller", subscription: "Subscription", subscriptionNote: "Our team will arrange the plan with you", greeting: "Hi WIFIGATE, I'd like to hear more about:", units: "units" });
  const remoteNote = text.rfNote ?? rfNote(document.documentElement.lang);
  const outOfStock = text.soldOut ?? soldOutLabel(document.documentElement.lang);
  const orderNumber = text.orderNumber ?? (isHebrew ? "מספר הזמנה" : "Order number");
  const soldOutNow = text.soldOutNow ?? (isHebrew
    ? "חלק מהפריטים בסל אזלו הרגע מהמלאי. כדאי לעבור על הסל ולנסות שוב."
    : "Some items in your cart have just sold out. Please review your cart and try again.");
  // The order page of this page's language; the builder sets it on the drawer.
  const pageLanguage = document.documentElement.lang.toLowerCase();
  const orderHref = drawer.dataset.orderHref || (pageLanguage === "en" || !pageLanguage ? "/shop/order/" : `/${pageLanguage}/shop/order/`);
  const onOrderPage = () => location.pathname === new URL(orderHref, location.href).pathname;
  // Future hardware leaves the cookie only when live stock says it is sold out;
  // without live data it stays saved and is shown as sold out.
  const cartOptions = { drop: (product) => Boolean(product.futureHardware) && liveSoldOut(product.id) };
  // Earlier preview builds kept a priced test cart in local storage.
  try { localStorage.removeItem("wifigate-cart-v1"); } catch { /* Storage may be disabled. */ }
  // The cookie is the source of truth; memory keeps the cart usable when cookies are blocked.
  let items = readCart(undefined, cartOptions);
  let focusBeforeOpen = null;
  // While the order page sends an order, the cart stays as it was sent.
  let ordering = false;
  // What the item list shows, so stock updates rebuild it only on a change.
  let listKey = null;

  function save(next) {
    if (ordering) return getItems();
    const wanted = normalizeCart(next, cartOptions);
    const stored = writeCart(wanted, cartOptions);
    items = stored.length === wanted.length ? stored : wanted;
    render();
    window.dispatchEvent(new CustomEvent("wifigate:cart-change", { detail: { items: getItems() } }));
    return getItems();
  }

  function getItems() { return items.map((item) => ({ ...item })); }
  function orderableItems() { return items.filter(({ productId }) => !isSoldOut(productId)); }

  // The order page holds the cart while an order is on its way.
  function hold(active) {
    ordering = Boolean(active);
    list.inert = ordering;
    render();
  }

  function addItem({ productId, quantity = 1 } = {}) {
    const product = cartProduct(productId);
    if (!product || !Number.isInteger(quantity) || quantity < 1) throw new TypeError("Invalid cart item");
    if (isSoldOut(productId)) return getItems();
    warmOrderIntegrity();
    const current = items.find((item) => item.productId === productId)?.quantity ?? 0;
    return save([...items.filter((item) => item.productId !== productId), { productId, quantity: Math.max(current, Math.min(maxQuantity(productId), current + quantity)) }]);
  }

  function setQuantity(productId, quantity) {
    const product = cartProduct(productId);
    if (!product || !Number.isInteger(quantity) || quantity < 0) throw new TypeError("Invalid quantity");
    if (isSoldOut(productId) && quantity > 0) return getItems();
    const current = items.find((item) => item.productId === productId)?.quantity ?? 0;
    const capped = quantity > current ? Math.max(current, Math.min(maxQuantity(productId), quantity)) : quantity;
    const rest = items.filter((item) => item.productId !== productId);
    return save(quantity === 0 ? rest : [...rest, { productId, quantity: capped }]);
  }

  function clear() { return save([]); }

  function makeButton(label, action, product, content, role) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.action = role;
    button.textContent = content;
    button.setAttribute("aria-label", `${label}: ${product.name}`);
    button.addEventListener("click", action);
    return button;
  }

  function render() {
    const count = items.reduce((sum, item) => sum + item.quantity, 0);
    badge.hidden = count === 0;
    badge.textContent = count > 99 ? "99+" : String(count);
    trigger.setAttribute("aria-label", count ? `${copy.trigger}, ${count} ${text.items}` : copy.trigger);
    empty.hidden = items.length > 0;
    checkout.disabled = ordering || !orderableItems().length;
    list.hidden = items.length === 0;
    const currency = shopCurrency();
    const price = totalPrice(orderableItems(), currency);
    subtotal.hidden = !orderableItems().length;
    total.textContent = price === null ? arranged : formatPrice(price, currency);
    const key = JSON.stringify([currency, ...items.map(({ productId, quantity }) => [productId, quantity, isSoldOut(productId), maxQuantity(productId)])]);
    if (key === listKey) return;
    listKey = key;
    // Keep keyboard users on the same control when the list is rebuilt.
    const focused = list.contains(document.activeElement) ? document.activeElement : null;
    const focusRow = focused?.closest(".site-cart__item")?.dataset.product;
    const focusAction = focused?.dataset.action;
    list.replaceChildren();
    for (const { productId, quantity } of items) {
      const product = cartProduct(productId);
      const row = document.createElement("li");
      row.className = "site-cart__item";
      row.dataset.product = productId;
      if (product.image) {
        const image = document.createElement("img");
        image.className = "site-cart__image";
        image.src = product.image;
        image.alt = "";
        image.width = 80;
        image.height = 80;
        row.append(image);
      } else if (product.tile) {
        // Products without a photo get a tile: subscriptions show only the
        // WIFIGATE logo (their name is beside it), the controller a wordmark.
        const tile = document.createElement("span");
        tile.className = `site-cart__tile site-cart__tile--${productId}`;
        tile.dir = "ltr";
        tile.setAttribute("aria-hidden", "true");
        if (product.kind === "subscription") tile.append(Object.assign(document.createElement("img"), { src: SUBSCRIPTION_LOGO, alt: "", width: 60, height: 42 }));
        else tile.append(Object.assign(document.createElement("small"), { textContent: "WIFIGATE" }), Object.assign(document.createElement("b"), { textContent: product.tile }));
        row.append(tile);
      } else {
        const placeholder = document.createElement("span");
        placeholder.className = "site-cart__image-placeholder";
        placeholder.textContent = "W";
        placeholder.setAttribute("aria-hidden", "true");
        row.append(placeholder);
      }
      const details = document.createElement("div");
      const kind = document.createElement("span");
      kind.className = `site-cart__kind site-cart__kind--${product.kind}`;
      kind.textContent = text[product.kind];
      const name = document.createElement("p");
      name.className = "site-cart__item-name";
      name.dir = "ltr";
      name.textContent = product.rf ? `${product.name} *` : product.name;
      details.append(kind, name);
      // Remote support is part of the item: an asterisk on the name and its note.
      if (product.rf) {
        const rf = document.createElement("span");
        rf.className = "site-cart__item-note site-cart__item-rf";
        rf.textContent = `* ${remoteNote}`;
        details.append(rf);
      }
      if (isSoldOut(productId)) {
        const note = document.createElement("span");
        note.className = "site-cart__item-note";
        note.textContent = `${outOfStock} · ${quantity} ${text.units}`;
        details.append(note);
      } else if (product.max > 1) {
        const control = document.createElement("div");
        control.className = "site-cart__quantity";
        const less = makeButton(copy.decrease, () => setQuantity(productId, quantity - 1), product, "−", "decrease");
        const more = makeButton(copy.increase, () => setQuantity(productId, quantity + 1), product, "+", "increase");
        more.disabled = quantity >= maxQuantity(productId);
        control.append(less, Object.assign(document.createElement("output"), { textContent: String(quantity) }), more);
        details.append(control);
      } else {
        const note = document.createElement("span");
        note.className = "site-cart__item-note";
        note.textContent = text.subscriptionNote;
        details.append(note);
      }
      if (product.kind === "controller" && !isSoldOut(productId)) {
        const unit = unitPrice(productId, currency);
        details.append(Object.assign(document.createElement("span"), { className: "site-cart__item-price", textContent: unit === null ? arranged : formatPrice(unit * quantity, currency) }));
      }
      const remove = makeButton(copy.remove, () => setQuantity(productId, 0), product, "", "remove");
      remove.className = "site-cart__remove";
      remove.insertAdjacentHTML("beforeend", TRASH_ICON);
      row.append(details, remove);
      list.append(row);
    }
    if (focused && !focused.isConnected) {
      const row = [...list.children].find((item) => item.dataset.product === focusRow);
      const target = [row?.querySelector(`[data-action="${focusAction}"]:not(:disabled)`), row?.querySelector(".site-cart__remove"), list.querySelector(".site-cart__remove"), closeButton].find(Boolean);
      target.focus();
    }
  }

  function closeCart() {
    if (drawer.hidden) return;
    drawer.hidden = true;
    backdrop.hidden = true;
    document.body.classList.remove("site-cart-open");
    trigger.setAttribute("aria-expanded", "false");
    if (focusBeforeOpen?.isConnected) focusBeforeOpen.focus();
    focusBeforeOpen = null;
  }

  function openCart() {
    focusBeforeOpen = document.activeElement;
    // Opening the drawer starts the first availability request on other pages.
    fetchAvailability().then(() => {
      render();
      warmOrderIntegrity();
    });
    const nav = document.querySelector(".nav__links-wrapper");
    nav?.classList.remove("is-open");
    document.querySelector(".nav__toggle")?.setAttribute("aria-expanded", "false");
    const account = document.querySelector(".site-account");
    account?.classList.remove("is-open");
    const accountPanel = account?.querySelector(".site-account__panel");
    if (accountPanel) accountPanel.hidden = true;
    account?.querySelector(".site-account__button")?.setAttribute("aria-expanded", "false");
    document.querySelector(".language-selector")?.classList.remove("is-open");
    document.querySelector("#language-button")?.setAttribute("aria-expanded", "false");
    drawer.hidden = false;
    render();
    backdrop.hidden = false;
    document.body.classList.add("site-cart-open");
    trigger.setAttribute("aria-expanded", "true");
    closeButton.focus();
  }

  trigger.addEventListener("click", () => drawer.hidden ? openCart() : closeCart());
  closeButton.addEventListener("click", closeCart);
  backdrop.addEventListener("click", closeCart);
  checkout.addEventListener("click", (event) => {
    event.preventDefault();
    if (checkout.disabled) return;
    if (!onOrderPage()) { location.assign(orderHref); return; }
    // Already on the order page: return to it.
    closeCart();
    window.dispatchEvent(new CustomEvent("wifigate:order-focus"));
  });
  document.addEventListener("keydown", (event) => {
    if (drawer.hidden) return;
    if (event.key === "Escape") { event.preventDefault(); closeCart(); return; }
    if (event.key !== "Tab") return;
    const controls = [...drawer.querySelectorAll("button, a[href], input, select, textarea")]
      .filter((node) => !node.disabled && !node.closest("[inert]") && node.getClientRects().length);
    const first = controls[0];
    const last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });
  document.addEventListener("click", (event) => {
    if (!drawer.hidden && event.target.closest(".nav__toggle, .site-account__button, .language-selector__button")) closeCart();
  }, true);
  // Cookies raise no storage event: pick up changes from other tabs on return.
  const refresh = () => { if (navigator.cookieEnabled && document.visibilityState === "visible") { items = readCart(undefined, cartOptions); render(); } };
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("pageshow", refresh);
  window.addEventListener(CURRENCY_EVENT, render);
  // Live availability may drop sold-out future hardware from the cookie.
  window.addEventListener(STOCK_EVENT, () => {
    if (navigator.cookieEnabled) {
      const saved = readCart();
      const kept = normalizeCart(saved, cartOptions);
      if (kept.length !== saved.length) writeCart(kept, cartOptions);
      items = kept;
    } else items = normalizeCart(items, cartOptions);
    render();
  });
  if (document.body.classList.contains("shop-page")) fetchAvailability();
  // The order page reads the cart's runtime copy for its summary and WhatsApp message.
  const runtimeText = Object.freeze({ ...text, rfNote: remoteNote, soldOut: outOfStock, orderNumber, soldOutNow });
  window.WIFIGATE_CART = Object.freeze({ addItem, setQuantity, clear, getItems, hold, text: runtimeText, products: CART_CATALOG, open: openCart, close: closeCart });
  window.dispatchEvent(new CustomEvent("wifigate:cart-ready"));
  render();
}
