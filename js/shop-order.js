// The dedicated order page (/shop/order/). It shows what is in the cart (the
// wifigate_cart cookie, owned by js/site-cart.js), collects delivery details
// when the cart holds a controller and the order API records them, and then
// continues to WhatsApp (js/shop-checkout.js). No online payment yet.
// Delivery details stay in this page's form and the order request only.
import { cartProduct } from "./cart-cookie.js?v=20261225shutter199";
import { STOCK_EVENT, canRecordShipping, canUseCoupons, checkCoupon, fetchAvailability, isSoldOut, maxQuantity, warmOrderIntegrity } from "./shop-stock.js?v=20261227coupons1";
import { CURRENCY_EVENT, discountAmount, formatPrice, setDeliveryCountry, shopCurrency, totalPrice, unitPrice } from "./shop-prices.js?v=20261229ils1";
import { normalizeCoupon, saveCoupon, savedCoupon } from "./shop-coupon.js?v=20261225shutter199";
// The checkout and the delivery form load when needed, so a failed download
// is reported on the page instead of leaving it waiting.
const loadCheckout = () => import("./shop-checkout.js?v=20261227coupons1");
const loadShipping = () => import("./shop-shipping.js?v=20261229privacy1");

const SUBSCRIPTION_LOGO = "/assets/img/shop/wifigate-stacked-logo.webp";
// js/site-cart.js runs after this module (the builder appends it to the
// body) and announces its API once it is ready.
if (window.WIFIGATE_CART) start();
else {
  window.addEventListener("wifigate:cart-ready", start, { once: true });
  // Without the cart (blocked or failed script) the page says so after loading.
  window.addEventListener("load", () => { if (!window.WIFIGATE_CART) start(); }, { once: true });
}

function start() {
  const root = document.querySelector(".shop-order");
  const cart = window.WIFIGATE_CART;
  if (!root) return;
  const copy = JSON.parse(root.dataset.orderCopy || "{}");
  const part = (name) => root.querySelector(`.shop-order__${name}`);
  const [loading, layout, empty, done, list, count, edit, direct, slot, status, submit, deliveryPrivacy, directPrivacy, steps] =
    ["loading", "layout", "empty", "done", "items", "count", "edit", "direct", "form", "status", "submit", "privacy--delivery", "privacy--direct", "steps"].map(part);
  const stepItems = [...steps.querySelectorAll("li")];

  if (!cart) {
    loading.textContent = copy.loadError;
  } else {
    const language = root.lang || document.documentElement.lang;
    const text = cart.text;
    let shipping = null;
    let loadingForm = false;
    // Loaded ahead, so the order is sent within the click and the WhatsApp
    // tab is not blocked as a pop-up.
    let checkout = null;
    const checkoutReady = loadCheckout().then((module) => { checkout = module; }, () => showStatus(copy.loadError));
    let ready = false;
    let busy = false;
    let finished = false;

    // The price row repeats the cart drawer's, which is already up to date here.
    function renderPrice() {
      const price = document.querySelector(".site-cart__subtotal");
      part("price").hidden = !price || price.hidden;
      if (price) part("price").replaceChildren(...[...price.children].map((node) => node.cloneNode(true)));
    }

    // The coupon: a field, or the applied code with a remove button. A code
    // from a shared link is checked once, when the API is known to support it.
    const couponPart = (name) => root.querySelector(`.shop-order-coupon__${name}`);
    const couponForm = part("coupon");
    const [couponInput, couponApply, couponApplied, couponCode, couponRemove, couponStatus] =
      ["input", "apply", "applied", "code", "remove", "status"].map(couponPart);
    let coupon = null; // Only the code and discount terms confirmed by the API.
    let couponChecks = 0;

    function renderCoupon() {
      couponForm.hidden = !canUseCoupons();
      couponPart("field").hidden = Boolean(coupon);
      couponApplied.hidden = !coupon;
      couponCode.textContent = coupon?.code ?? "";
      // Match the order service. One fixed discount per order, limited to
      // priced products. A tracking-only code never implies a price reduction.
      // The order service values coupons in dollars, whatever currency is shown.
      const currency = shopCurrency();
      const price = coupon ? totalPrice(orderable()) : null;
      const discountCents = price === null ? 0 :
        Math.min(price * 100, coupon.discountAmountCents || price * coupon.discountPercent);
      part("discounted").hidden = discountCents === 0;
      if (!discountCents) return;
      const discount = discountAmount(orderable(), { subtotalCents: price * 100, discountCents }, currency);
      const amount = formatPrice(discount, currency);
      couponCode.textContent += ` · −${coupon.discountPercent ? coupon.discountPercent + "%" : amount}`;
      couponPart("discount").textContent = `−${amount}`;
      couponPart("total").textContent = formatPrice(currency === "USD" ? (price * 100 - discountCents) / 100 : totalPrice(orderable(), currency) - discount, currency);
    }

    async function applyCoupon(value) {
      const check = ++couponChecks;
      const code = normalizeCoupon(value);
      if (!code) { couponStatus.textContent = copy.couponInvalid; return; }
      couponStatus.textContent = "";
      couponApply.disabled = true;
      const result = await checkCoupon(code);
      if (check !== couponChecks) return;
      couponApply.disabled = false;
      if (result.coupon) {
        const focused = couponForm.contains(document.activeElement);
        coupon = result.coupon;
        saveCoupon(code);
        couponInput.value = "";
        couponStatus.textContent = copy.couponApplied;
        renderCoupon();
        if (focused) couponRemove.focus();
      } else {
        // Keep the code in its field, to correct it or try again.
        couponInput.value = code;
        if (result.invalid) saveCoupon(null);
        couponStatus.textContent = result.invalid ? copy.couponInvalid : copy.couponError;
      }
    }

    function removeCoupon() {
      ++couponChecks;
      coupon = null;
      couponApply.disabled = false;
      saveCoupon(null);
      couponInput.value = couponStatus.textContent = "";
      renderCoupon();
    }

    // The code to send: the confirmed one, or one still in the field or link,
    // which the API then checks with the order itself.
    function orderCoupon() {
      if (coupon) return coupon.code;
      if (!canUseCoupons()) return savedCoupon();
      return couponInput.value.trim() ? normalizeCoupon(couponInput.value) : null;
    }

    const orderable = () => cart.getItems().filter(({ productId }) => !isSoldOut(productId));
    const needsShipping = () => canRecordShipping() && orderable().some(({ productId }) => cartProduct(productId).kind === "controller");

    function showStatus(message) {
      if (status.textContent !== message) status.textContent = message;
    }

    function setStep(current) {
      stepItems.forEach((item, index) => {
        item.classList.toggle("is-done", index < current);
        if (index === current) item.setAttribute("aria-current", "step");
        else item.removeAttribute("aria-current");
      });
    }

    function media(product, productId) {
      if (product.image) return Object.assign(document.createElement("img"), { className: "shop-order-item__image", src: product.image, alt: "", width: 72, height: 72 });
      const tile = Object.assign(document.createElement("span"), { className: `shop-order-item__tile shop-order-item__tile--${product.kind}` });
      tile.setAttribute("aria-hidden", "true");
      tile.dataset.product = productId;
      tile.append(Object.assign(document.createElement("img"), { src: SUBSCRIPTION_LOGO, alt: "", width: 52, height: 36 }));
      return tile;
    }

    function renderItems(items) {
      const units = items.reduce((sum, { productId, quantity }) => sum + (cartProduct(productId).kind === "controller" ? quantity : 1), 0);
      count.textContent = `${units} ${text.items}`;
      list.replaceChildren(...items.map(({ productId, quantity }) => {
        const product = cartProduct(productId);
        const soldOut = isSoldOut(productId);
        const row = Object.assign(document.createElement("li"), { className: `shop-order-item${soldOut ? " shop-order-item--sold-out" : ""}` });
        row.dataset.product = productId;
        const details = Object.assign(document.createElement("div"), { className: "shop-order-item__details" });
        const kind = Object.assign(document.createElement("span"), { className: `shop-order-item__kind shop-order-item__kind--${product.kind}`, textContent: text[product.kind] });
        const name = Object.assign(document.createElement("p"), { className: "shop-order-item__name", dir: "ltr", textContent: product.rf ? `${product.name} *` : product.name });
        details.append(kind, name);
        if (product.rf) details.append(Object.assign(document.createElement("span"), { className: "shop-order-item__note", textContent: `* ${text.rfNote}` }));
        if (soldOut) details.append(Object.assign(document.createElement("span"), { className: "shop-order-item__note shop-order-item__note--sold-out", textContent: text.soldOut }));
        else if (product.kind === "subscription") details.append(Object.assign(document.createElement("span"), { className: "shop-order-item__note", textContent: text.subscriptionNote }));
        const amount = Object.assign(document.createElement("span"), { className: "shop-order-item__quantity" });
        if (product.kind === "controller") {
          const unit = unitPrice(productId, shopCurrency());
          amount.append(Object.assign(document.createElement("span"), { textContent: `× ${quantity}` }));
          if (unit !== null && !soldOut) amount.append(Object.assign(document.createElement("strong"), { textContent: formatPrice(unit * quantity, shopCurrency()) }));
        }
        row.append(media(product, productId), details, amount);
        return row;
      }));
    }

    function update() {
      if (!ready) return;
      const items = cart.getItems();
      if (finished) {
        // A new cart (another tab, or Back to this page) starts a new order.
        if (!items.length) return;
        finished = false;
        root.classList.remove("shop-order--done");
        done.hidden = true;
      }
      loading.hidden = true;
      empty.hidden = items.length > 0;
      layout.hidden = items.length === 0;
      root.classList.toggle("shop-order--empty", items.length === 0);
      if (!items.length) {
        shipping?.form.reset();
        setDeliveryCountry(null);
        if (!busy) void checkoutReady.then(() => checkout?.clearPendingOrder());
        setStep(0);
        return;
      }
      renderItems(items);
      renderPrice();
      renderCoupon();
      const withShipping = needsShipping();
      // Both notices are in the page, so one shows even before the form loads.
      deliveryPrivacy.hidden = !withShipping;
      directPrivacy.hidden = withShipping;
      if (withShipping && !shipping) {
        // Never bypass the required delivery step: wait for its form.
        submit.disabled = true;
        if (!loadingForm) {
          loadingForm = true;
          loadShipping().then(({ createShippingForm }) => {
            shipping = createShippingForm({ language, onSubmit: (details) => void send(details) });
            slot.append(shipping.form);
            // An order to Israel is priced in shekels, any other in dollars.
            const country = shipping.form.elements.country;
            country.addEventListener("change", () => setDeliveryCountry(country.value));
            submit.setAttribute("form", shipping.form.id);
            update();
          }, () => showStatus(copy.loadError)).finally(() => { loadingForm = false; });
        }
        return;
      }
      slot.hidden = !withShipping;
      direct.hidden = withShipping;
      submit.type = withShipping ? "submit" : "button";
      submit.textContent = withShipping ? shipping.text.confirm : copy.directButton;
      submit.disabled = busy || !orderable().length;
      if (!orderable().length) showStatus(copy.allSoldOut);
      else if (status.textContent === copy.allSoldOut) showStatus("");
      setStep(1);
    }

    // Show the saved amounts even for a code entered directly at submission.
    // Reuse the localized labels and never reconstruct a receipt from a preview.
    function showCouponReceipt(used, items) {
      part("coupon-receipt")?.remove();
      if (!used || !normalizeCoupon(used.code)) return;
      const receipt = document.createElement("p");
      receipt.className = "shop-order__coupon-receipt";
      const value = (textContent) => Object.assign(document.createElement("bdi"), { dir: "ltr", textContent });
      receipt.append(copy.couponLabel, " · ", value(used.code));
      const { subtotalCents, discountCents, totalCents } = used;
      if (Number.isSafeInteger(discountCents) && discountCents > 0 && Number.isSafeInteger(totalCents) &&
          totalCents >= 0 && discountCents + totalCents === subtotalCents) {
        const [discount, total] = part("discounted").querySelectorAll("dt");
        const currency = shopCurrency();
        const saved = discountAmount(items, used, currency);
        const paid = currency === "USD" ? totalCents / 100 : totalPrice(items, currency) - saved;
        receipt.append(document.createElement("br"), discount.textContent, " · ", value(`−${formatPrice(saved, currency)}`),
          document.createElement("br"), total.textContent, " · ", value(formatPrice(paid, currency)));
      }
      part("number").after(receipt);
    }

    function finish({ orderId, url, coupon: used }, items) {
      finished = true;
      root.classList.add("shop-order--done");
      layout.hidden = true;
      empty.hidden = true;
      done.hidden = false;
      part("number").textContent = `${text.orderNumber}: ${orderId}`;
      showCouponReceipt(used, items);
      part("whatsapp").href = url;
      setStep(3);
      shipping?.form.reset();
      removeCoupon();
      cart.clear();
      // After the cart is empty: a currency change with items would start a new order.
      setDeliveryCountry(null);
      done.focus({ preventScroll: true });
      const still = document.documentElement.classList.contains("a11y-reduced-motion") || matchMedia("(prefers-reduced-motion: reduce)").matches;
      root.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" });
    }

    // Nothing was ordered: show the message at the field, with the code in it.
    function refuseCoupon(code) {
      if (code) {
        removeCoupon();
        couponInput.value = code;
      }
      couponStatus.textContent = copy.couponInvalid;
      couponInput.focus();
    }

    async function send(details) {
      const items = orderable();
      if (busy || !items.length || Boolean(details) !== needsShipping()) return;
      if (!checkout) { showStatus(copy.loadError); return; }
      const code = orderCoupon();
      if (!code && !couponForm.hidden && couponInput.value.trim()) { refuseCoupon(); return; }
      if (code && canUseCoupons()) saveCoupon(code);
      ++couponChecks;
      couponApply.disabled = false;
      busy = true;
      couponForm.inert = true;
      cart.hold(true);
      if (shipping) shipping.form.inert = true;
      submit.disabled = true;
      submit.setAttribute("aria-busy", "true");
      showStatus("");
      setStep(2);
      const result = await checkout.placeOrder({ orderable: items, shipping: details, language: document.documentElement.lang, text,
        coupon: code ? { code, label: copy.couponLabel } : undefined });
      busy = false;
      couponForm.inert = false;
      cart.hold(false);
      if (shipping) shipping.form.inert = false;
      submit.removeAttribute("aria-busy");
      if (result.orderId) { finish(result, items); return; }
      if (result.soldOut) {
        // Fewer units left than the cart holds: keep what can still be ordered.
        for (const { productId, quantity } of cart.getItems()) {
          if (!isSoldOut(productId) && quantity > maxQuantity(productId)) cart.setQuantity(productId, maxQuantity(productId));
        }
        update();
        showStatus(text.soldOutNow);
        return;
      }
      update();
      if (result.couponRefused) { refuseCoupon(code); return; }
      // Keep the entered fields: a retry reuses the same order number.
      if (result.failed) showStatus(details ? shipping.text.error : copy.couponError);
    }

    submit.addEventListener("click", (event) => {
      if (submit.type === "submit") return; // The form validates and submits, also on Enter.
      event.preventDefault();
      void send();
    });
    edit.addEventListener("click", () => cart.open());
    couponInput.addEventListener("input", () => {
      // Typing over a linked code must win over an earlier request in flight.
      ++couponChecks;
      couponApply.disabled = false;
      couponStatus.textContent = "";
      saveCoupon(null);
    });
    couponForm.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!busy) void applyCoupon(couponInput.value);
    });
    couponRemove.addEventListener("click", () => {
      removeCoupon();
      couponInput.focus();
    });
    window.addEventListener("wifigate:order-focus", () => {
      if (finished) return;
      const field = shipping && !slot.hidden ? shipping.form.querySelector("input, select, textarea") : null;
      (field ?? (submit.disabled ? edit : submit)).focus();
    });
    // site-cart.js registered its listeners first, so the cart is current here.
    for (const event of ["wifigate:cart-change", CURRENCY_EVENT, STOCK_EVENT, "pageshow"]) window.addEventListener(event, update);
    document.addEventListener("visibilitychange", update);

    fetchAvailability().then(() => {
      ready = true;
      update();
      warmOrderIntegrity();
      const linked = savedCoupon();
      if (linked && canUseCoupons()) {
        couponInput.value = linked;
        void applyCoupon(linked);
      }
    }, () => {
      loading.textContent = copy.loadError;
    });
  }
}
