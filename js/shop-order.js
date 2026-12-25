// The dedicated order page (/shop/order/). It shows what is in the cart (the
// wifigate_cart cookie, owned by js/site-cart.js), collects delivery details
// when the cart holds a controller and the order API records them, and then
// continues to WhatsApp (js/shop-checkout.js). No online payment yet.
// Delivery details stay in this page's form and the order request only.
import { cartProduct } from "./cart-cookie.js?v=20261225prices2";
import { STOCK_EVENT, canRecordShipping, fetchAvailability, isSoldOut, maxQuantity, warmOrderIntegrity } from "./shop-stock.js?v=20261225prices2";
import { formatPrice, unitPrice } from "./shop-prices.js?v=20261225prices2";
// The checkout and the delivery form load when needed, so a failed download
// is reported on the page instead of leaving it waiting.
const loadCheckout = () => import("./shop-checkout.js?v=20261225prices2");
const loadShipping = () => import("./shop-shipping.js?v=20261224copy3");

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
  const [loading, layout, empty, done, list, count, edit, direct, slot, status, submit, privacy, steps] =
    ["loading", "layout", "empty", "done", "items", "count", "edit", "direct", "form", "status", "submit", "privacy", "steps"].map(part);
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
          const unit = unitPrice(productId);
          amount.append(Object.assign(document.createElement("span"), { textContent: `× ${quantity}` }));
          if (unit !== null && !soldOut) amount.append(Object.assign(document.createElement("strong"), { textContent: formatPrice(unit * quantity) }));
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
        if (!busy) void checkoutReady.then(() => checkout?.clearPendingOrder());
        setStep(0);
        return;
      }
      renderItems(items);
      renderPrice();
      const withShipping = needsShipping();
      if (withShipping && !shipping) {
        // Never bypass the required delivery step: wait for its form.
        submit.disabled = true;
        if (!loadingForm) {
          loadingForm = true;
          loadShipping().then(({ createShippingForm }) => {
            shipping = createShippingForm({ language, onSubmit: (details) => void send(details) });
            slot.append(shipping.form);
            submit.setAttribute("form", shipping.form.id);
            privacy.textContent = shipping.text.privacy;
            update();
          }, () => showStatus(copy.loadError)).finally(() => { loadingForm = false; });
        }
        return;
      }
      slot.hidden = !withShipping;
      direct.hidden = withShipping;
      privacy.hidden = !withShipping;
      submit.type = withShipping ? "submit" : "button";
      submit.textContent = withShipping ? shipping.text.confirm : copy.directButton;
      submit.disabled = busy || !orderable().length;
      if (!orderable().length) showStatus(copy.allSoldOut);
      else if (status.textContent === copy.allSoldOut) showStatus("");
      setStep(1);
    }

    function finish({ orderId, url }) {
      finished = true;
      root.classList.add("shop-order--done");
      layout.hidden = true;
      empty.hidden = true;
      done.hidden = false;
      part("number").textContent = `${text.orderNumber}: ${orderId}`;
      part("whatsapp").href = url;
      setStep(3);
      shipping?.form.reset();
      cart.clear();
      done.focus({ preventScroll: true });
      const still = document.documentElement.classList.contains("a11y-reduced-motion") || matchMedia("(prefers-reduced-motion: reduce)").matches;
      root.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" });
    }

    async function send(details) {
      const items = orderable();
      if (busy || !items.length || Boolean(details) !== needsShipping()) return;
      if (!checkout) { showStatus(copy.loadError); return; }
      busy = true;
      cart.hold(true);
      if (shipping) shipping.form.inert = true;
      submit.disabled = true;
      submit.setAttribute("aria-busy", "true");
      showStatus("");
      setStep(2);
      const result = await checkout.placeOrder({ orderable: items, shipping: details, language: document.documentElement.lang, text });
      busy = false;
      cart.hold(false);
      if (shipping) shipping.form.inert = false;
      submit.removeAttribute("aria-busy");
      if (result.orderId) { finish(result); return; }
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
      // Keep the entered fields: a retry reuses the same order number.
      if (result.failed) showStatus(shipping.text.error);
    }

    submit.addEventListener("click", (event) => {
      if (submit.type === "submit") return; // The form validates and submits, also on Enter.
      event.preventDefault();
      void send();
    });
    edit.addEventListener("click", () => cart.open());
    window.addEventListener("wifigate:order-focus", () => {
      if (finished) return;
      const field = shipping && !slot.hidden ? shipping.form.querySelector("input, select, textarea") : null;
      (field ?? (submit.disabled ? edit : submit)).focus();
    });
    // site-cart.js registered its listeners first, so the cart is current here.
    for (const event of ["wifigate:cart-change", STOCK_EVENT, "pageshow"]) window.addEventListener(event, update);
    document.addEventListener("visibilitychange", update);

    fetchAvailability().then(() => {
      ready = true;
      update();
      warmOrderIntegrity();
    }, () => {
      loading.textContent = copy.loadError;
    });
  }
}
