import { localeQuery } from "./site-locale.js";
import { workspaceText } from "./workspace-copy.js";

const icons = {
  reservations: "M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7 5l9 5v4",
  platform: "M12 2q4 3 9 4v5q0 7-9 11-9-4-9-11V6q5-1 9-4Zm-4 10 3 3 5-6",
  products: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
};

function icon(name) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("founder-symbol");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", icons[name]);
  svg.append(path);
  return svg;
}

// Retain the dashboard's authenticated account, language, roles and product
// popovers. Add the Founder shortcuts only after both access checks pass.
export function prepareFounderWorkspace({ reservationsPage, directoryRoot, language }) {
  const t = (he, en) => workspaceText(language, he, en);
  const url = localeQuery(language);
  const find = selector => document.querySelector(selector);
  const heading = find(".platform-heading");
  const intro = heading.querySelector('[data-copy="intro"]');
  intro.id = "founder-intro-detail";
  const defaultIntro = intro.textContent;
  document.body.classList.add("platform-management-page");
  const eyebrow = heading.querySelector(".platform-eyebrow");
  eyebrow.textContent = reservationsPage ? "WIFIGATE Reservations" : "WIFIGATE Platform";
  eyebrow.dir = "ltr";
  const hero = document.createElement("img");
  hero.className = "founder-scene";
  hero.alt = "";
  hero.src = "/assets/img/dashboard/founder-" + (reservationsPage ? "orders" : "platform") + ".svg";
  heading.append(hero);

  const nav = document.createElement("nav");
  nav.className = "founder-nav";
  nav.setAttribute("aria-label", t("למייסדים בלבד", "Founders only"));
  for (const [id, label, active] of [
    ["reservations", t("הזמנות מוצרים", "Product reservations"), reservationsPage],
    ["platform", t("ניהול הפלטפורמה", "Platform management"), !reservationsPage],
  ]) {
    const link = document.createElement("a");
    link.href = "/dashboard/" + id + "/" + url;
    link.append(icon(id), label);
    if (active) link.setAttribute("aria-current", "page");
    nav.append(link);
  }
  const back = document.createElement("a");
  back.className = "platform-management-back";
  back.href = (reservationsPage ? "/dashboard/platform/" : "/dashboard/") + url;
  back.textContent = reservationsPage
    ? t("חזרה לניהול הפלטפורמה", "Back to platform management")
    : t("חזרה לדשבורד", "Back to dashboard");
  directoryRoot.after(back);

  const account = document.createElement("span");
  account.className = "founder-identity";
  const guide = document.createElement("details");
  guide.className = "founder-guide";
  return {
    show(user) {
      document.body.classList.add("founder-workspace");
      find(".platform-header .brand").after(nav);
      const switcher = find("#product-switcher-button");
      if (switcher) {
        switcher.prepend(icon("products"));
        switcher.title = switcher.getAttribute("aria-label");
      }
      const profile = find("#manager-profile-button");
      const label = document.createElement("bdi");
      label.textContent = user.displayName || "";
      account.replaceChildren(label);
      const tag = find(".brand .dashboard-identity-tag");
      if (tag) {
        find(".brand .dashboard-identity-divider")?.remove();
        account.append(tag);
        profile.setAttribute("aria-description", tag.title);
      }
      profile.append(account);
    },
    addGuide(section) {
      const summary = document.createElement("summary");
      summary.textContent = section.querySelector("h2").textContent;
      guide.replaceChildren(summary, section);
      directoryRoot.after(guide);
    },
    clear() {
      document.body.classList.remove("founder-workspace");
      nav.remove();
      account.remove();
      account.replaceChildren();
      find("#manager-profile-button").removeAttribute("aria-description");
      guide.remove();
      guide.open = false;
      guide.replaceChildren();
      intro.textContent = defaultIntro;
    },
  };
}
