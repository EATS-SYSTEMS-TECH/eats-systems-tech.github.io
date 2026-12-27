import { localeQuery } from "./site-locale.js";
import { workspaceText } from "./workspace-copy.js";

// Retain the dashboard's authenticated account, language, roles and product
// popovers. Open the Founder layout only after both access checks pass.
// Each verified page has its own title and scene.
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
  eyebrow.textContent = { reservations: "WIFIGATE Reservations", sales: "WIFIGATE Sales", reviews: "WIFIGATE Reviews", "cloud-profitability": "WIFIGATE Cloud" }[area] ?? "WIFIGATE Platform";
  eyebrow.dir = "ltr";
  const hero = document.createElement("img");
  hero.className = "founder-scene";
  hero.alt = "";
  hero.src = "/assets/img/dashboard/founder-" + ({ reservations: "orders", sales: "sales", reviews: "reviews", "cloud-profitability": "cloud" }[area] ?? "platform") + ".svg";
  heading.append(hero);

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
    },
    addGuide(section) {
      const summary = document.createElement("summary");
      summary.textContent = section.querySelector("h2").textContent;
      guide.replaceChildren(summary, section);
      directoryRoot.after(guide);
    },
    clear() {
      document.body.classList.remove("founder-workspace");
      guide.remove();
      guide.open = false;
      guide.replaceChildren();
      intro.textContent = defaultIntro;
    },
  };
}
