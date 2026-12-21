// The site cart drawer. Items live in the wifigate_cart cookie (cart-cookie.js).
// Products are not on sale yet: the cart is sent as a WhatsApp message to the
// WIFIGATE WhatsApp Business account asking for details. No online payment.
// Availability is live when founders configured the inventory (shop-stock.js);
// checkout then records the order first and adds its number to the message.
import { CART_CATALOG, cartProduct, normalizeCart, readCart, rfNote, soldOutLabel, writeCart } from "./cart-cookie.js?v=20261219lines1";
import { STOCK_EVENT, canRecordOrders, canRecordShipping, fetchAvailability, isSoldOut, liveSoldOut, markSoldOut, maxQuantity, newOrderId, recordShopOrder, warmOrderIntegrity } from "./shop-stock.js?v=20261221shipping1";

// The number behind the public wa.me/message/NZWNMX6V2XVHJ1 business link; only a
// number link can carry the prefilled cart text.
const WHATSAPP_BUSINESS = "972553092029";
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
  const title = drawer.querySelector("#site-cart-title");
  const note = drawer.querySelector(".site-cart__note");
  const cartTitle = title.textContent;
  const cartNote = note.textContent;
  const cartButton = checkout.textContent;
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
  // Announces checkout problems politely inside the drawer. The live region
  // stays rendered; only its text changes (CSS hides it while empty).
  const status = Object.assign(document.createElement("p"), { className: "site-cart__status" });
  status.setAttribute("role", "status");
  checkout.before(status);
  // Future hardware leaves the cookie only when live stock says it is sold out;
  // without live data it stays saved and is shown as sold out.
  const cartOptions = { drop: (product) => Boolean(product.futureHardware) && liveSoldOut(product.id) };
  // Earlier preview builds kept a priced test cart in local storage.
  try { localStorage.removeItem("wifigate-cart-v1"); } catch { /* Storage may be disabled. */ }
  // The cookie is the source of truth; memory keeps the cart usable when cookies are blocked.
  let items = readCart(undefined, cartOptions);
  let focusBeforeOpen = null;
  let ordering = false;
  let checking = false;
  let loadingForm = false;
  let delivery = null;
  // A retry of the same cart reuses its order number (the API is idempotent).
  let lastOrder = null;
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
  function needsShipping() {
    return canRecordShipping() && orderableItems().some(({ productId }) => cartProduct(productId).kind === "controller");
  }

  async function loadDelivery() {
    loadingForm = true;
    try {
      const { createShippingForm } = await import("./shop-shipping.js?v=20261221shipping1");
      delivery = createShippingForm({
        language: drawer.lang || document.documentElement.lang, cartTitle,
        onBack: () => showDelivery(false), onSubmit: sendOrder,
      });
      list.after(delivery.form);
      render();
    } catch {
      // Never silently bypass a required shipping step if its assets are unavailable.
      showStatus(isHebrew ? "לא ניתן לטעון את פרטי המשלוח. רעננו את הדף ונסו שוב." : "Cannot load shipping details. Reload the page and try again.");
    } finally {
      loadingForm = false;
    }
  }

  function showDelivery(visible) {
    delivery.form.hidden = !visible;
    list.hidden = visible || !items.length;
    title.textContent = visible ? delivery.text.title : cartTitle;
    note.textContent = visible ? delivery.text.privacy : cartNote;
    drawer.classList.toggle("site-cart__drawer--shipping", visible);
    checkout.type = visible ? "submit" : "button";
    if (visible) checkout.setAttribute("form", delivery.form.id);
    else checkout.removeAttribute("form");
    checkout.textContent = visible ? delivery.text.confirm : needsShipping() ? delivery.text.title : cartButton;
    showStatus("");
    list.parentElement.scrollTop = 0;
    if (!drawer.hidden) (visible ? delivery.form.elements.firstName : checkout.disabled ? closeButton : checkout).focus({ preventScroll: true });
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
    const shipping = needsShipping();
    if (shipping && !drawer.hidden && !delivery && !loadingForm) void loadDelivery();
    checkout.disabled = checking || ordering || !orderableItems().length || (shipping && !delivery);
    const key = JSON.stringify(items.map(({ productId, quantity }) => [productId, quantity, isSoldOut(productId), maxQuantity(productId)]));
    // A changed cart must be reviewed before its shipping details can be submitted.
    if (delivery && !delivery.form.hidden && (key !== listKey || !shipping)) showDelivery(false);
    const filling = delivery && !delivery.form.hidden;
    list.hidden = items.length === 0 || filling;
    if (!filling) checkout.textContent = shipping && delivery ? delivery.text.title : cartButton;
    if (!items.length) {
      delivery?.form.reset();
      if (!ordering) lastOrder = null;
    }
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

  // The order number appears only when the API recorded the order, so the
  // team can match the chat to the pending order.
  function whatsappMessage(orderable, orderId) {
    const lines = orderable.map(({ productId, quantity }) => {
      const product = cartProduct(productId);
      if (product.kind === "subscription") return `• ${product.name} (${text.subscription})`;
      const rf = product.rf ? ` (* ${remoteNote})` : "";
      return `• ${product.name}${product.rf ? " *" : ""} × ${quantity} ${text.units}${rf}`;
    });
    return [text.greeting, ...lines, ...(orderId ? [`${orderNumber}: ${orderId}`] : [])].join("\n");
  }

  function showStatus(message) {
    if (status.textContent !== message) status.textContent = message;
  }

  const whatsappUrl = (orderable, orderId) => `https://wa.me/${WHATSAPP_BUSINESS}?text=${encodeURIComponent(whatsappMessage(orderable, orderId))}`;

  // Keep only a fingerprint on the secure storefront, so a lost response
  // can be retried after closing the drawer without retaining an address.
  async function orderSignature(orderable, shipping) {
    const request = JSON.stringify([orderable, shipping]);
    if (!shipping || !crypto.subtle) return request;
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(request));
    return new Uint8Array(hash).join(".");
  }

  async function sendOrder(shipping) {
    const orderable = orderableItems();
    if (!orderable.length || ordering || checking || Boolean(shipping) !== needsShipping()) return;
    // Where the order API has not answered (not deployed, offline, not checked
    // yet) checkout is the plain WhatsApp link: no Firebase, no blank tab.
    if (!canRecordOrders()) {
      window.open(whatsappUrl(orderable), "_blank", "noopener");
      return;
    }
    // Open the WhatsApp tab within the click, before any network wait, so
    // pop-up blockers allow it; it is pointed at WhatsApp once the order is in.
    const popup = window.open("", "_blank");
    if (popup) popup.opener = null;
    ordering = true;
    list.inert = true;
    if (shipping) delivery.form.inert = true;
    checkout.disabled = true;
    checkout.setAttribute("aria-busy", "true");
    showStatus("");
    const signature = await orderSignature(orderable, shipping);
    if (lastOrder?.signature !== signature) lastOrder = { signature, id: newOrderId() };
    const result = await recordShopOrder({
      orderId: lastOrder.id,
      items: orderable.map(({ productId, quantity }) => ({ product: productId, quantity })),
      language: document.documentElement.lang,
      shipping,
    });
    if (result.soldOut) {
      // Nothing was ordered: keep the cart and show what is left.
      popup?.close();
      // Products share board pools, so a refreshed per-product maximum may
      // still look available: mark the refused products after the refresh.
      await fetchAvailability({ force: true });
      markSoldOut(result.soldOut);
    }
    ordering = false;
    list.inert = false;
    if (shipping) delivery.form.inert = false;
    checkout.removeAttribute("aria-busy");
    if (result.soldOut) {
      // Fewer units left than the cart holds: keep what can still be ordered.
      save(items.map((item) => (isSoldOut(item.productId) ? item : { ...item, quantity: Math.min(item.quantity, maxQuantity(item.productId)) })));
      showStatus(soldOutNow);
      return;
    }
    // Without confirmation, the founders may not have received this shipment.
    // Keep the entered fields and order number for an idempotent retry.
    if (shipping && !result.order) {
      popup?.close();
      render();
      showStatus(delivery.text.error);
      return;
    }
    const url = whatsappUrl(orderable, result.order?.id);
    if (popup && !popup.closed) popup.location.href = url;
    else window.open(url, "_blank", "noopener");
    if (result.order) { lastOrder = null; clear(); }
    else render();
  }

  function closeCart() {
    if (drawer.hidden) return;
    drawer.hidden = true;
    if (delivery) {
      showDelivery(false);
      delivery.form.reset();
    }
    backdrop.hidden = true;
    document.body.classList.remove("site-cart-open");
    trigger.setAttribute("aria-expanded", "false");
    if (focusBeforeOpen?.isConnected) focusBeforeOpen.focus();
    focusBeforeOpen = null;
  }

  function openCart() {
    focusBeforeOpen = document.activeElement;
    showStatus("");
    // The availability response also selects the checkout contract. Wait on
    // non-shop pages too, where opening the drawer starts the first request.
    checking = true;
    fetchAvailability().then(() => {
      checking = false;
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
    if (checkout.type === "submit") return; // Native form submission also handles Enter.
    event.preventDefault();
    if (needsShipping()) showDelivery(true);
    else void sendOrder();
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
  window.WIFIGATE_CART = Object.freeze({ addItem, setQuantity, clear, getItems, products: CART_CATALOG, open: openCart, close: closeCart });
  render();
}
