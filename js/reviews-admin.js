import { adminListReviews, adminModerateReview, adminReviewMedia } from "./api/index.js";
import { cartProduct } from "./cart-cookie.js";
import { formatDate, reservationsText } from "./reservations-copy.js";
import { reviewAdminCopy } from "./reviews-admin-copy.js";

function node(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text != null) el.textContent = text;
  return el;
}

function button(label, action, onClick) {
  const el = node("button", "", label);
  el.type = "button";
  el.dataset.action = action;
  el.addEventListener("click", onClick);
  return el;
}

// A private attachment is fetched only when opened. Closing a preview,
// changing queues, a moderation decision or sign-out discards its bytes.
function preview(user, review, media, label, t) {
  const box = node("details", "review-preview");
  const title = node("summary", "", label);
  const content = node("div");
  content.setAttribute("aria-live", "polite");
  box.append(title, content);
  let request, objectUrl;
  function clear() {
    request?.abort();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = undefined;
    content.replaceChildren();
  }
  box.addEventListener("toggle", async () => {
    clear();
    if (!box.open || !box.isConnected) return;
    request = new AbortController();
    const { signal } = request;
    const fail = () => {
      if (signal.aborted) return;
      clear();
      content.textContent = t("errorGeneric");
    };
    content.textContent = t("loading");
    try {
      const data = await adminReviewMedia(user, review.id, media, signal);
      if (signal.aborted || !box.open || !box.isConnected) return;
      const visual = document.createElement(media.type === "video" ? "video" : "img");
      if (media.type === "image") visual.alt = label;
      else {
        visual.controls = true;
        visual.playsInline = true;
        visual.setAttribute("aria-label", label);
      }
      visual.addEventListener("error", fail, { once: true });
      objectUrl = URL.createObjectURL(data);
      visual.src = objectUrl;
      content.replaceChildren(visual);
    } catch { fail(); }
  });
  return { box, clear };
}

export function createReviewsAdmin({ root, user, language }) {
  const words = reviewAdminCopy(language);
  const t = reservationsText(language);
  const number = new Intl.NumberFormat(language);
  const statuses = ["pending", "published", "rejected"];
  const filters = node("div", "reviews-filters");
  filters.setAttribute("role", "group");
  filters.setAttribute("aria-label", t("newStatus"));
  const refresh = button(t("refresh"), "refresh", () => load(selected));
  const more = button(t("loadMore"), "more", () => load(selected, cursor));
  const message = node("div", "reviews-note");
  message.setAttribute("role", "status");
  const toolbar = node("div", "reviews-tools founder-panel");
  const list = node("div", "reviews-list");
  let selected = "pending", cursor, closed = false, busy = false;
  const rows = new Map();
  for (const status of statuses) {
    filters.append(button(words[status], status, () => load(status)));
  }
  toolbar.append(filters, refresh);
  root.className = "reviews-admin";
  root.hidden = false;
  root.setAttribute("aria-label", words.title);
  root.replaceChildren(toolbar, message, list, more);

  function release(id) {
    const entry = rows.get(id);
    entry.previews.forEach(item => item.clear());
    entry.card.remove();
    rows.delete(id);
  }
  function setBusy(value) {
    busy = value;
    list.setAttribute("aria-busy", String(value));
    for (const control of root.querySelectorAll("button")) {
      control.disabled = value || !!control.closest("[data-stale]");
    }
  }
  function failure(error) {
    if (error.status === 401) return t("errorSession");
    if (error.status === 403) return t("adminDenied");
    if (error.code === "HOST_API_UNAVAILABLE") return t("errorNetwork");
    return t("errorGeneric");
  }

  async function decide(review, status, feedback) {
    if (closed || busy) return;
    setBusy(true);
    message.textContent = "";
    feedback.textContent = t("saving");
    try {
      const result = await adminModerateReview(user, review, status);
      if (closed) return;
      if (result.review?.id !== review.id || result.review.status !== status) throw new Error("invalid-review-response");
      const card = rows.get(review.id).card;
      const next = card.nextElementSibling ?? card.previousElementSibling;
      release(review.id);
      if (!rows.size && cursor) {
        setBusy(false);
        await load(selected, cursor);
        return;
      }
      message.textContent = t("saved") + (rows.size ? "" : " " + words.empty);
      (next ?? message).focus();
    } catch (error) {
      if (closed) return;
      const conflict = error.status === 409;
      const ineligible = error.status === 403 && error.code === "REVIEW_NOT_ELIGIBLE";
      const card = rows.get(review.id).card;
      if (conflict) card.dataset.stale = "";
      if (ineligible) card.querySelector('[data-action="publish"]').dataset.stale = "";
      feedback.textContent = ineligible ? words.ineligible : conflict ? words.conflict : failure(error);
    } finally {
      if (!closed) setBusy(false);
    }
  }

  function add(review) {
    if (rows.has(review.id)) return;
    const card = node("article", "founder-panel review-card");
    card.tabIndex = -1;
    const head = node("header");
    const author = node("h2", "", review.displayName);
    author.id = "review-author-" + review.id;
    author.dir = "auto";
    card.setAttribute("aria-labelledby", author.id);
    const date = node("time", "", formatDate(review.createdAt, language));
    const rating = node("span", "review-rating");
    const stars = node("span", "", "★".repeat(review.stars) + "☆".repeat(5 - review.stars));
    stars.setAttribute("aria-hidden", "true");
    rating.dir = "ltr";
    rating.append(stars, number.format(review.stars) + "/" + number.format(5));
    head.append(author, rating, date);
    const text = node("p", "review-text", review.text);
    text.dir = "auto";
    const products = node("div", "review-products");
    products.append(node("strong", "", t("reservation", { id: "\u2066" + review.orderId + "\u2069" })));
    for (const { product, quantity } of review.products) {
      const item = cartProduct(product) ?? cartProduct(product.replace(/-rf$/, ""));
      const name = item ? item.name + (product.endsWith("-rf") ? " · RF" : "") : product;
      const tag = node("bdi", "", name + " × " + number.format(quantity));
      tag.dir = "ltr";
      products.append(tag);
    }
    const previews = [];
    card.append(head, products, text);
    let photo = 0;
    for (const media of review.media) {
      const label = media.type === "video" ? words.video : t("openPhoto", { n: number.format(++photo) });
      const item = preview(user, review, media, label, t);
      previews.push(item);
      card.append(item.box);
    }
    const actions = node("footer");
    const feedback = node("span");
    feedback.setAttribute("role", "status");
    if (review.status !== "published") {
      actions.append(button(words.publish, "publish", () => decide(review, "published", feedback)));
    }
    if (review.status !== "rejected") {
      const label = review.status === "published" ? words.unpublish : words.reject;
      actions.append(button(label, "reject", () => decide(review, "rejected", feedback)));
    }
    actions.append(feedback);
    card.append(actions);
    rows.set(review.id, { card, previews });
    list.append(card);
  }

  async function load(status, after) {
    if (closed || busy) return;
    setBusy(true);
    selected = status;
    if (!after) {
      for (const id of rows.keys()) release(id);
      cursor = null;
    }
    for (const filter of filters.children) filter.setAttribute("aria-pressed", String(filter.dataset.action === status));
    more.hidden = true;
    message.textContent = t("loading");
    try {
      const data = await adminListReviews(user, status, after);
      if (closed) return;
      data.reviews.forEach(add);
      cursor = data.nextCursor;
      message.textContent = rows.size || cursor ? "" : words.empty;
    } catch (error) {
      if (!closed) message.textContent = failure(error);
    } finally {
      if (!closed) {
        more.hidden = !cursor;
        setBusy(false);
      }
    }
  }

  message.tabIndex = -1;
  void load(selected);
  return {
    close() {
      closed = true;
      for (const id of rows.keys()) release(id);
      root.replaceChildren();
      root.hidden = true;
      root.removeAttribute("aria-label");
    },
  };
}
