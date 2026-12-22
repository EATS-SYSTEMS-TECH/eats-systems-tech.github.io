import { homeCopy, homeGreeting } from "./dashboard-home-copy.js";
import { createIllustrationPicker } from "./dashboard-illustration.js";
import { managerUiIcon } from "./manager-ui-icons.js";
import { entitledProductIds, visibleProductIds } from "./platform-model.js";

const $ = selector => document.querySelector(selector);
function node(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
}

function icon(kind) {
  const graphic = managerUiIcon(kind);
  const path = {
    close: "M6 6 18 18M6 18 18 6",
    receipt: "M5 21V3l3 2 4-2 4 2 3-2v18l-3-2-4 2-4-2ZM9 9h6m-6 5h5",
    lock: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4m-4 4v2",
    rays: "m6 12 3-9m3 13 9-7m-6 13 8-1",
    refresh: "M20 9a8.5 8.5 0 1 0 .3 5.6M20 3.5V9h-5.5",
  }[kind];
  if (path) graphic.querySelector("path").setAttribute("d", path);
  graphic.classList.add("home-icon", "home-icon-" + kind);
  return graphic;
}

function trigger(id, caption, drawer) {
  const el = node("button", "home-link", caption);
  el.type = "button";
  el.id = id;
  el.setAttribute("aria-haspopup", "dialog");
  el.setAttribute("aria-controls", drawer.id);
  el.append(icon("arrow"));
  el.addEventListener("click", () => {
    drawer.showModal();
    drawer.scrollTop = 0;
  });
  return el;
}

function drawer(id, title, closeLabel) {
  const dialog = node("dialog", "home-drawer");
  dialog.id = id;
  const header = node("div", "home-drawer-heading");
  const heading = node("h2", null, title);
  heading.id = id + "-title";
  dialog.setAttribute("aria-labelledby", heading.id);
  const close = node("button", "home-drawer-close");
  close.type = "button";
  close.setAttribute("aria-label", closeLabel);
  close.append(icon("close"));
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", e => {
    if (e.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right) dialog.close();
  });
  header.append(heading, close);
  dialog.append(header);
  return dialog;
}

// This module arranges the existing authorized controls. It never decides which
// links to create, initiates a controller request or copies account data to storage.
export function createDashboardHome({ language, avatar, factory, tools, toolButton, toolContent, refreshLabel }) {
  const t = key => homeCopy(language, key);
  const welcome = $(".profile-dashboard-overview");
  const heading = $(".platform-heading");
  const title = $("#platform-title");
  const status = $("#platform-status");
  const retry = $("#platform-retry");
  const section = $("#profile-subscriptions");
  const note = $(".profile-subscriptions-note");
  const total = $(".profile-subscription-total");
  const profile = drawer("home-account", t("details"), t("close"));
  const billing = drawer("home-billing", t("costDetails"), t("close"));
  const founders = drawer("home-founders", t("founderTitle"), t("close"));
  const cards = node("div", "home-cost-cards");
  const userLine = node("div", "home-userline");
  const identity = node("span", "home-role");
  const security = node("span", "home-verification");
  const account = $("#platform-account-panel");
  const deletion = $(".profile-account-management");
  const accountLabel = $("#platform-account-title");
  const emailState = node("span", "home-email-state");
  const subscriptionAmount = $("#profile-subscription-total");
  const overview = node("div", "home-cost-overview home-tiled");
  const root = node("div", "dashboard-home");
  welcome.before(root);
  root.append(welcome, status, retry, section, $("#platform-security"), $("#account-deleted"));
  welcome.classList.add("home-tiled");
  accountLabel.textContent = t("accountDetails");
  const accountHead = account.querySelector(".platform-account__head");
  accountHead.classList.add("home-tiled");
  accountHead.querySelector("div").append(emailState);
  accountHead.after(accountLabel);
  const profileButton = trigger("home-profile", t("details"), profile);
  userLine.append(identity, security);
  const scene = node("div", "home-city");
  scene.setAttribute("aria-hidden", "true");
  welcome.prepend(scene);
  heading.append(userLine, profileButton);
  $(".profile-subscriptions-heading").append(retry);
  const receipt = node("span", "home-receipt");
  receipt.append(icon("receipt"));
  total.prepend(receipt);
  total.querySelector(":scope > span:not(.home-receipt)").textContent = t("total");
  const costsButton = trigger("home-costs", t("costDetails"), billing);
  total.append(note, costsButton);
  billing.append(overview, cards);
  profile.append(account, deletion);
  const illustration = createIllustrationPicker(profile, accountHead, language, avatar);
  deletion.querySelector("#profile-account-management-title").textContent = t("accountDelete");
  document.body.append(profile, billing);
  factory.classList.add("home-tiled");
  factory.querySelector("h2").after(node("p", "home-tool-desc", t("factoryNote")));
  factory.querySelector("a").replaceChildren(t("openFactory"), icon("arrow"));
  tools.classList.add("home-tiled");
  const header = tools.querySelector(".platform-admin-tools-header");
  const toolTitle = $("#platform-admin-tools-title") || header.querySelector("h2");
  toolTitle.removeAttribute("dir");
  toolTitle.textContent = t("founderTitle");
  toolTitle.after(node("p", "home-tool-desc", t("founderNote")));
  toolButton.setAttribute("aria-haspopup", "dialog");
  toolButton.setAttribute("aria-controls", founders.id);
  tools.append(founders);
  founders.append(toolContent);

  // A normal click on the current profile opens details here. Modified
  // clicks, navigation from other products and preview links retain their URLs.
  $(".platform-header").addEventListener("click", event => {
    const link = event.target.closest("a.dashboard-profile-identity, a.product-switcher__all");
    if (!link || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
        !document.body.classList.contains("dashboard-home-page") || account.hidden) return;
    event.preventDefault();
    const toggle = link.matches(".dashboard-profile-identity") ? $("#manager-profile-button") : $("#product-switcher-button");
    if (toggle?.getAttribute("aria-expanded") === "true") toggle.click();
    profileButton.focus({ preventScroll: true });
    profileButton.click();
  });

  function clear() {
    illustration.clear();
    for (const dialog of [profile, billing, founders]) if (dialog.open) dialog.close();
    for (const el of [title, identity, security, cards, overview, emailState]) el.replaceChildren();
    welcome.hidden = true;
    section.before(retry);
    document.body.classList.add("dashboard-home-page");
  }

  function updateAccount(data, account, preview) {
    const metadata = account?.metadata;
    illustration.bind(account, preview);
    const { user, mfa } = data;
    const plans = entitledProductIds(data);
    const isFounder = data.platformRole === "admin";
    const hasPlan = visibleProductIds.some(id => data.products[id].state === "active" && data.products[id].role === "user");
    const member = visibleProductIds.some(id => data.products[id].organizations > 0 ||
      ["organization-user", "organization-admin"].includes(data.products[id].role));
    const role = isFounder ? t("founder") : hasPlan ? t("user") : member ? t("organizationUser") : t("noPlan");
    const hour = new Date().getHours();
    const period = hour < 5 ? "hello" : hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
    const name = typeof user.displayName === "string" ? user.displayName.trim().split(/\s+/u)[0] : "";
    const label = node("bdi", null, homeGreeting(language, period, name));
    title.replaceChildren(label, icon("rays"));
    identity.textContent = isFounder ? role : member && !hasPlan ? t("organizationUser") : t("user");
    security.replaceChildren(icon("admin"), !user.emailVerified ? t("emailPending") :
      !mfa.enrolled ? t("securityOff") : mfa.verified ? t("verified") : t("verify"));
    emailState.replaceChildren(icon("admin"), user.emailVerified ? t("verifiedEmail") : t("emailPending"));
    emailState.classList.toggle("is-pending", !user.emailVerified);
    const formatDate = value => {
      const time = typeof value === "string" ? Date.parse(value) : NaN;
      return Number.isFinite(time) ? new Intl.DateTimeFormat(language, { dateStyle: "long" }).format(time) : t("unavailable");
    };
    const details = $("#profile-details");
    details.replaceChildren();
    for (const [key, value] of [
      ["role", role],
      ["joined", formatDate(metadata?.creationTime)],
      ["lastLogin", formatDate(metadata?.lastSignInTime)],
      ["products", plans.map(id => id[0].toUpperCase() + id.slice(1)).join(", ") || t("noAccess")],
      ["securityMethod", t(mfa.enrolled ? "connected" : "notConnected")],
      ["securitySession", t(mfa.verified ? "confirmed" : "unconfirmed")],
    ]) {
      const row = node("div");
      row.dataset.detail = key;
      const dd = node("dd", null, value);
      dd.dir = "auto";
      row.append(node("dt", null, t(key)), dd);
      details.append(row);
    }
    const securityTitle = node("h3", "home-security-title", t("security"));
    details.querySelector('[data-detail="securityMethod"]').before(securityTitle);
    welcome.hidden = false;
  }

  function updateProducts(plans, preview) {
    cards.replaceChildren();
    const grid = $("#product-grid");
    grid.dataset.count = plans.length;
    const onlyPay = plans.length === 1 && plans[0] === "pay";
    for (const id of plans) {
      const tile = grid.querySelector(`[data-product="${id}"]`);
      const pay = id === "pay";
      const state = tile.dataset.state;
      const get = selector => tile.querySelector(selector);
      const picture = node("div", "home-picture home-tiled");
      const illustration = node("div", "home-illustration");
      illustration.setAttribute("aria-hidden", "true");
      const badge = get(".product-state");
      const guidance = get(".product-guidance");
      if (["active", "unavailable", "mfa-required"].includes(state)) {
        badge.textContent = t(state === "mfa-required" ? "verify" : state);
      }
      if (pay && state === "unavailable") {
        badge.title = guidance.textContent;
        guidance.hidden = true;
      }
      picture.append(illustration, badge);
      tile.prepend(picture);
      get(".product-icon").remove();
      get(".product-description").textContent = t(id);
      const open = get(".profile-plan-footer > *");
      open.append(icon(open.disabled ? "lock" : "arrow"));
      const pricing = get(".profile-plan-pricing");
      const billingRow = get(".profile-product-billing");
      const cost = billingRow.querySelector("dd");
      const detail = node("section", "home-cost-plan");
      detail.dataset.plan = id;
      const name = get("h3").cloneNode(true);
      if (!pay) name.append(node("span", null, cost.textContent));
      detail.append(name, get(".profile-product-role"));
      if (pay) detail.append(billingRow.cloneNode(true));
      const table = get(".profile-product-totals");
      if (table) {
        if (plans.length === 1) {
          const stats = node("div", "home-quantities");
          for (const count of table.querySelectorAll("[data-personal-count]")) {
            const key = count.dataset.personalCount;
            const singular = count.textContent === new Intl.NumberFormat(language).format(1);
            const stat = node("span");
            stat.append(node("strong", null, count.textContent), t(singular ? key.slice(0, -1) : key));
            stats.append(stat);
          }
          pricing.before(stats);
        }
        detail.append(table);
      }
      const basis = get(".profile-cost-basis");
      if (basis) detail.append(basis);
      const links = get(".product-actions");
      const more = id === "manager" && links.querySelector("a");
      if (more) {
        more.title = t("learnManager");
        more.setAttribute("aria-label", t("learnManager"));
        more.replaceChildren(icon("info"));
        get(".profile-product-identity").append(more);
      }
      if (links.childElementCount) detail.append(links);
      cards.append(detail);
    }
    if (plans.length) $(".profile-subscriptions-heading").append(retry);
    else section.before(retry);
    if (!preview) {
      retry.title = refreshLabel;
      retry.setAttribute("aria-label", refreshLabel);
      retry.replaceChildren(icon("refresh"), node("span", null, refreshLabel));
    }
    total.hidden = !plans.length;
    total.classList.toggle("home-revenue-only", onlyPay);
    const caption = t(onlyPay ? "payDetails" : "costDetails");
    billing.querySelector("h2").textContent = caption;
    costsButton.textContent = caption;
    costsButton.append(icon("arrow"));
    overview.hidden = onlyPay;
    overview.replaceChildren(node("span", null, t("total")),
      node("strong", null, subscriptionAmount.textContent), node("p", null, note.textContent));
  }
  function showSocialMedia(href, openLabel) {
    const grid = $("#product-grid");
    const tile = node("article", "product-tile");
    tile.dataset.product = "social-media";
    const picture = node("div", "home-picture home-tiled");
    const illustration = node("div", "home-illustration");
    illustration.setAttribute("aria-hidden", "true");
    picture.append(illustration, node("span", "product-state", t("founder")));

    const overview = node("div", "profile-plan-overview");
    const heading = node("div", "profile-product-identity");
    const name = node("bdi", null, "WIFIGATE Social Media");
    name.dir = "ltr";
    const title = node("h3");
    title.append(name);
    heading.append(title);
    overview.append(heading, node("p", "product-description", language === "he"
      ? "העלאת מדיה ואישור פוסטים"
      : "Upload media and approve posts"));

    const footer = node("footer", "product-actions profile-plan-footer");
    const open = node("a", null, openLabel);
    open.href = href;
    open.setAttribute("aria-label", language === "he" ? "פתיחת מדיה חברתית" : "Open Social Media");
    open.append(icon("arrow"));
    footer.append(open);
    tile.append(picture, overview, footer);
    grid.append(tile);
  }

  return { clear, updateAccount, updateProducts, showSocialMedia, founders, t, icon };
}
