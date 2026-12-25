import { localeQuery } from "./site-locale.js";
import { workspaceText } from "./workspace-copy.js";
import { founderAreaName } from "./founder-areas.js";

const icons = {
  reservations: "M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7 5l9 5v4",
  sales: "M4 5h16a1 1 0 0 1 1 1v3a3 3 0 0 0 0 6v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a3 3 0 0 0 0-6V6a1 1 0 0 1 1-1ZM15 9l-6 6M9.5 9.5h.01M14.5 14.5h.01",
  platform: "M12 2q4 3 9 4v5q0 7-9 11-9-4-9-11V6q5-1 9-4Zm-4 10 3 3 5-6",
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
// area is the page's own: "platform", "reservations" or "sales".
export function prepareFounderWorkspace({ area, directoryRoot, language }) {
  const t = (he, en) => workspaceText(language, he, en);
  const url = localeQuery(language);
  const find = selector => document.querySelector(selector);
  const heading = find(".platform-heading");
  const intro = heading.querySelector('[data-copy="intro"]');
  intro.id = "founder-intro-detail";
  const defaultIntro = intro.textContent;
  document.body.classList.add("platform-management-page");
  const eyebrow = heading.querySelector(".platform-eyebrow");
  eyebrow.textContent = { reservations: "WIFIGATE Reservations", sales: "WIFIGATE Sales" }[area] ?? "WIFIGATE Platform";
  eyebrow.dir = "ltr";
  const hero = document.createElement("img");
  hero.className = "founder-scene";
  hero.alt = "";
  hero.src = "/assets/img/dashboard/founder-" + ({ reservations: "orders", sales: "sales" }[area] ?? "platform") + ".svg";
  heading.append(hero);

  const nav = document.createElement("nav");
  nav.className = "founder-nav";
  nav.setAttribute("aria-label", t("למייסדים בלבד", "Founders only"));
  for (const [id, label] of [
    ["platform", t("ניהול הפלטפורמה", "Platform management")],
    ["reservations", t("הזמנות מוצרים", "Product reservations")],
    ["sales", founderAreaName(language, "sales")],
  ]) {
    const link = document.createElement("a");
    link.href = "/dashboard/" + id + "/" + url;
    link.append(icon(id), label);
    if (id === area) link.setAttribute("aria-current", "page");
    nav.append(link);
  }
  const back = document.createElement("a");
  back.className = "platform-management-back";
  back.href = (area === "platform" ? "/dashboard/" : "/dashboard/platform/") + url;
  back.textContent = area === "platform"
    ? t("חזרה לדשבורד", "Back to dashboard")
    : t("חזרה לניהול הפלטפורמה", "Back to platform management");
  directoryRoot.after(back);

  const guide = document.createElement("details");
  guide.className = "founder-guide";
  return {
    show() {
      document.body.classList.add("founder-workspace");
      heading.before(nav);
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
      guide.remove();
      guide.open = false;
      guide.replaceChildren();
      intro.textContent = defaultIntro;
    },
  };
}
