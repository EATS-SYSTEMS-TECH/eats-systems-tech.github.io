// One moderated store-wide feed, on every current product page. A purchase
// grant stays in this form only. Neither the order nor its email goes in a URL.
import { hostApiBaseUrl } from "./host-api-config.js";
import { cartProduct } from "./cart-cookie.js?v=20261225shutter199";
import { shippingCopy } from "./shop-shipping-copy.js";
import { reviewCopy } from "./shop-review-copy.js?v=reviews1";

const endpoint = hostApiBaseUrl + "/api/v1/shop/reviews";
const lang = document.documentElement.lang;
const copy = reviewCopy(lang);
const shipping = shippingCopy(lang);
const numbers = new Intl.NumberFormat(lang, { maximumFractionDigits: 1 });
const dates = new Intl.DateTimeFormat(lang, { dateStyle: "medium" });
const idPattern = /^[0-9a-f]{32}$/;
const MiB = 1024 * 1024;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = "shop-reviews__" + className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(label, style = "button") {
  const node = el("button", style, label);
  node.type = "button";
  return node;
}

async function api(path, options = {}) {
  const response = await fetch(endpoint + path, {
    credentials: "omit", redirect: "error", cache: "no-store",
    signal: AbortSignal.timeout(options.body instanceof FormData ? 120_000 : 15_000),
    ...options,
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body?.error?.code || "FAILED");
  return body;
}

function products(items) {
  const list = el("ul", "products");
  for (const { product, quantity } of items) {
    // A past order may include an RF option no longer sold on this line.
    const entry = cartProduct(product) ?? cartProduct(product.replace(/-rf$/, ""));
    if (!entry) continue;
    const item = el("li", null, entry.name + (product.endsWith("-rf") ? " · 433.92 MHz" : "") + " × " + numbers.format(quantity));
    item.dir = "ltr";
    list.append(item);
  }
  return list;
}

function stars(score) {
  const row = el("span", "stars", "★".repeat(score) + "☆".repeat(5 - score));
  row.setAttribute("role", "img");
  row.setAttribute("aria-label", copy.rating + " " + numbers.format(score) + "/5");
  return row;
}

// Only render normalized media from the indicated review on our API.
// Never accept an external URL, redirect target or arbitrary HTML from a post.
function addMedia(card, review) {
  if (!idPattern.test(review.id) || !Array.isArray(review.media)) return;
  const gallery = el("div", "gallery");
  for (const { type, id, url } of review.media) {
    if (!idPattern.test(id) || url !== "/api/v1/shop/reviews/" + review.id + "/media/" + id) continue;
    const src = hostApiBaseUrl + url;
    if (type === "image") {
      const link = el("a");
      link.href = src;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      const photo = el("img");
      photo.loading = "lazy";
      photo.decoding = "async";
      photo.referrerPolicy = "no-referrer";
      photo.crossOrigin = "anonymous";
      photo.alt = copy.photos + " · " + review.displayName;
      photo.src = src;
      link.append(photo);
      gallery.append(link);
    } else if (type === "video") {
      const video = el("video");
      video.controls = true;
      video.playsInline = true;
      video.preload = "none";
      video.crossOrigin = "anonymous";
      video.setAttribute("aria-label", copy.video + " · " + review.displayName);
      video.src = src;
      gallery.append(video);
    }
  }
  if (gallery.childElementCount) card.append(gallery);
}

function reviewCard(review) {
  const card = el("article", "card");
  const top = el("div", "byline");
  const author = el("h3", null, review.displayName);
  author.dir = "auto";
  const time = el("time", null, dates.format(review.createdAt));
  time.dateTime = new Date(review.createdAt).toISOString();
  top.append(author, time);
  const badge = el("div", "badge");
  badge.append(stars(review.stars), el("span", null, copy.verified));
  const message = el("p", "message", review.text);
  message.dir = "auto";
  card.append(top, badge, message, products(review.products));
  addMedia(card, review);
  return card;
}

function feed(section, summary) {
  const list = el("div", "list");
  const status = el("p", "status");
  status.setAttribute("role", "status");
  const next = button(copy.more, "secondary");
  let cursor = null;
  const seen = new Set();
  async function load() {
    next.disabled = true;
    status.textContent = "…";
    try {
      const { reviews, nextCursor, summary: data } = await api(cursor ? "?after=" + encodeURIComponent(cursor) : "");
      const rows = reviews.filter((review) => !seen.has(review.id));
      const cards = rows.map(reviewCard);
      rows.forEach((review) => seen.add(review.id));
      list.append(...cards);
      status.textContent = seen.size ? "" : copy.empty;
      summary.replaceChildren();
      if (data.count) {
        const score = el("strong", null, numbers.format(data.average) + " / 5");
        score.dir = "ltr";
        const icon = el("span", "stars", "★");
        icon.setAttribute("aria-hidden", "true");
        summary.append(icon, score, el("span", null, "(" + numbers.format(data.count) + ")"));
      }
      if (cursor && cards.length) {
        cards[0].tabIndex = -1;
        cards[0].focus();
      }
      cursor = nextCursor;
      next.hidden = !cursor;
      next.textContent = copy.more;
    } catch {
      status.textContent = copy.error;
      next.hidden = false;
      next.textContent = copy.retry;
    } finally {
      next.disabled = false;
    }
  }
  next.hidden = true;
  next.addEventListener("click", load);
  section.append(list, status, next);
  // Loading the gallery must not compete with the product's own photos.
  if (typeof IntersectionObserver === "undefined") return load();
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      observer.disconnect();
      void load();
    }
  }, { rootMargin: "500px" });
  observer.observe(section);
}

function field(parent, caption, name, options, hint) {
  const label = el("label", "field");
  const input = el(name === "text" ? "textarea" : "input");
  Object.assign(input, { name, required: true, ...options });
  label.append(el("span", null, caption), input);
  if (hint) {
    const note = el("small", null, hint);
    note.id = "review-" + name + "-note";
    input.setAttribute("aria-describedby", note.id);
    label.append(note);
  }
  parent.append(label);
  return input;
}

function ratingField(parent) {
  const fieldset = el("fieldset", "rating");
  fieldset.append(el("legend", null, copy.rating));
  for (let i = 1; i <= 5; i++) {
    const label = el("label");
    const radio = el("input");
    Object.assign(radio, { name: "stars", type: "radio", value: String(i), required: true });
    radio.setAttribute("aria-label", numbers.format(i) + "/5");
    label.append(radio, el("span", null, "★"));
    fieldset.append(label);
  }
  parent.append(fieldset);
}

function attachment(parent, caption, name, accept, hint) {
  const box = el("div", "attachment");
  const input = field(box, caption + " (" + shipping.optional + ")", name,
    { type: "file", multiple: name === "photos", accept, required: false }, hint);
  const clear = button("×", "clear");
  clear.setAttribute("aria-label", copy.remove + " · " + caption);
  clear.hidden = true;
  const changed = () => { clear.hidden = !input.files.length; };
  input.addEventListener("change", changed);
  clear.addEventListener("click", () => {
    input.value = "";
    changed();
    input.focus();
  });
  box.append(clear);
  parent.append(box);
  return input;
}

function validFiles(photos, video) {
  const formats = new Map([["image/jpeg", /\.jpe?g$/i], ["image/png", /\.png$/i], ["image/webp", /\.webp$/i]]);
  return photos.length <= 2 && video.length <= 1
    && photos.every((f) => formats.get(f.type)?.test(f.name) && f.size > 0 && f.size <= 5 * MiB)
    && video.every((f) => f.type === "video/mp4" && /\.mp4$/i.test(f.name) && f.size > 0 && f.size <= 20 * MiB);
}

// Mirror the API's plain-text rule before spending a single-use upload token.
// The server still verifies the fields and processes every attachment itself.
function plainText(value) {
  return !/[<>@]|https?:\/\/|www\.|\bS(?=[A-Z0-9]{0,10}\d)[0-9A-HJKMNP-TV-Z]{11}\b|[\u202a-\u202e\u2066-\u2069]|\d{9}/iu.test(value)
    && !/\p{Cc}/u.test(value.replace(/[\n\r\t]/g, ""))
    && /[\p{L}\p{N}\p{S}]/u.test(value);
}

function reviewForm(section, write, { warmOrderIntegrity, integrityHeaders }) {
  const cart = JSON.parse(document.querySelector(".site-cart__drawer").dataset.cartCopy);
  const panel = el("div", "panel");
  panel.id = "shop-review-editor";
  panel.hidden = true;
  const close = button("×", "close");
  close.setAttribute("aria-label", copy.close);
  const status = el("p", "status");
  status.setAttribute("role", "status");
  status.tabIndex = -1;
  const verify = el("form", "verify");
  verify.autocomplete = "off";
  const instructions = el("p", "instructions", copy.intro + " ");
  const support = el("a", null, "support@wifigate.io");
  support.href = "mailto:support@wifigate.io";
  instructions.append(support);
  verify.append(instructions);
  const orderId = field(verify, cart.runtime?.orderNumber ?? (lang === "he" ? "מספר הזמנה" : "Order number"),
    "orderId", { dir: "ltr", maxLength: 12, spellcheck: false, autocapitalize: "characters" });
  const email = field(verify, shipping.email, "email", { type: "email", dir: "ltr", maxLength: 254 });
  const check = button(copy.verify);
  check.type = "submit";
  verify.append(check);

  const form = el("form", "form");
  form.hidden = true;
  form.autocomplete = "off";
  const purchase = el("div", "purchase");
  form.append(purchase);
  const displayName = field(form, copy.name, "displayName", { dir: "auto", maxLength: 60 });
  ratingField(form);
  const text = field(form, copy.review, "text", { dir: "auto", rows: 4, maxLength: 1500 });
  for (const input of [displayName, text]) {
    input.addEventListener("input", () => input.setCustomValidity(""));
  }
  const limit = el("small", "count", "0 / 1500");
  limit.dir = "ltr";
  text.addEventListener("input", () => { limit.textContent = text.value.length + " / 1500"; });
  form.append(limit);
  const files = el("div", "files");
  const photos = attachment(files, copy.photos, "photos", "image/jpeg,image/png,image/webp",
    "≤ 2 · JPEG, PNG, WebP · ≤ 5 MiB · ≤ 16 MP");
  const video = attachment(files, copy.video, "video", "video/mp4",
    "1 MP4 · H.264 / HEVC · AAC · ≤ 20 MiB · ≤ 30 s · ≤ 1080p · ≤ 60 fps");
  const send = button(copy.submit);
  send.type = "submit";
  form.append(files, el("p", "notice", copy.notice), send);
  panel.append(close, verify, form, status);
  section.append(panel);

  let uploadToken = "";
  let verifiedOrder = "";
  function clearDraft() {
    uploadToken = "";
    verifiedOrder = "";
    form.reset();
    for (const clear of files.querySelectorAll("button")) clear.hidden = true;
    limit.textContent = "0 / 1500";
    purchase.replaceChildren();
  }
  function reset() {
    clearDraft();
    verify.reset();
    displayName.setCustomValidity("");
    text.setCustomValidity("");
    verify.hidden = false;
    form.hidden = true;
    status.textContent = "";
  }
  function toggle() {
    reset();
    panel.hidden = !panel.hidden;
    write.setAttribute("aria-expanded", String(!panel.hidden));
    if (panel.hidden) write.focus();
    else {
      warmOrderIntegrity();
      orderId.focus();
    }
  }
  write.setAttribute("aria-controls", panel.id);
  write.setAttribute("aria-expanded", "false");
  write.addEventListener("click", toggle);
  close.addEventListener("click", toggle);
  panel.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !close.disabled) toggle();
  });
  function busy(value) {
    write.disabled = close.disabled = value;
    for (const control of panel.querySelectorAll("form input, textarea, form button")) control.disabled = value;
    panel.setAttribute("aria-busy", String(value));
    status.textContent = value ? "…" : "";
  }
  async function post(path, body, headers) {
    const integrity = await integrityHeaders();
    if (!integrity["X-Firebase-AppCheck"]) throw new Error("APP_CHECK_REQUIRED");
    return api(path, { method: "POST", headers: { ...headers, ...integrity }, body });
  }
  function fail(error, reverify = false) {
    busy(false);
    if (reverify) {
      uploadToken = "";
      form.hidden = true;
      verify.hidden = false;
      purchase.replaceChildren();
      orderId.focus();
    }
    const message = ({
      REVIEW_NOT_ELIGIBLE: copy.invalid,
      REVIEW_EXISTS: copy.exists,
      INVALID_REVIEW_TOKEN: copy.again,
      INVALID_REVIEW_MEDIA: copy.mediaInvalid,
      PAYLOAD_TOO_LARGE: copy.mediaInvalid,
      INVALID_REQUEST: reverify ? copy.plain : copy.invalid,
    })[error.message] || copy.error;
    status.textContent = reverify && message !== copy.again && message !== copy.exists
      ? message + " " + copy.again : message;
    status.focus();
  }
  verify.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (verify.hidden || check.disabled) return;
    const order = orderId.value.trim().toUpperCase();
    if (!/^S[0-9A-HJKMNP-TV-Z]{11}$/.test(order)) return fail(new Error("REVIEW_NOT_ELIGIBLE"));
    busy(true);
    try {
      const result = await post("/verify", JSON.stringify({ orderId: order, email: email.value.trim() }),
        { "Content-Type": "application/json" });
      if (!result.uploadToken || !Array.isArray(result.products)) throw new Error("FAILED");
      if (verifiedOrder !== order) clearDraft();
      verifiedOrder = order;
      uploadToken = result.uploadToken;
      purchase.replaceChildren(el("strong", null, copy.verified), products(result.products));
      verify.reset();
      verify.hidden = true;
      form.hidden = false;
      busy(false);
      displayName.focus();
    } catch (error) { fail(error); }
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (form.hidden || send.disabled || !uploadToken) return;
    for (const input of [displayName, text]) {
      const value = input.value.trim();
      if (!plainText(value) || value.toUpperCase().includes(verifiedOrder) || (input === displayName && /[\r\n\t]/.test(value))) {
        input.setCustomValidity(copy.plain);
        input.reportValidity();
        return;
      }
    }
    if (!validFiles([...photos.files], [...video.files])) return fail(new Error("INVALID_REVIEW_MEDIA"));
    const data = new FormData();
    data.append("displayName", displayName.value.trim());
    data.append("stars", form.elements.stars.value);
    data.append("text", text.value.trim());
    // Keep personal file names off the wire, retaining the verified extension.
    for (const [i, file] of [...photos.files, ...video.files].entries()) {
      data.append("media", file, "review-" + i + file.name.slice(file.name.lastIndexOf(".")));
    }
    busy(true);
    try {
      const result = await post("", data, { "X-Review-Token": uploadToken });
      if (result.status !== "pending") throw new Error("FAILED");
      reset();
      verify.hidden = true;
      busy(false);
      status.textContent = copy.pending;
      status.focus();
    } catch (error) { fail(error, true); }
  });
}

export async function mountReviews(detail, auth) {
  if (document.getElementById("shop-reviews")) return;
  const stylesheet = el("link");
  stylesheet.rel = "stylesheet";
  stylesheet.href = new URL("../css/shop-reviews.css?v=reviews1", import.meta.url).href;
  await new Promise((resolve, reject) => {
    stylesheet.onload = resolve;
    stylesheet.onerror = reject;
    document.head.append(stylesheet);
  });
  const section = el("section");
  section.className = "shop-reviews";
  section.id = "shop-reviews";
  section.setAttribute("aria-labelledby", "shop-reviews-title");
  const header = el("div", "header");
  const heading = el("div");
  const title = el("h2", null, copy.title);
  title.id = "shop-reviews-title";
  heading.append(el("p", "scope", copy.scope), title);
  const summary = el("div", "summary");
  const write = button(copy.write);
  header.append(heading, summary, write);
  section.append(header);
  reviewForm(section, write, auth);
  detail.after(section);
  feed(section, summary);
}
