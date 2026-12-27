import { localeQuery, siteLocale } from "./site-locale.js";
import { cloudReportAvailable, founderAreaPath, founderReviewsAvailable } from "./founder-areas.js?v=cloud1";
import { founderTopics } from "./founder-topics.js";
import { workspaceText } from "./workspace-copy.js";

const menuLabels = {
  en: "Founder menu", he: "תפריט מייסדים", es: "Menú de fundadores", fr: "Menu des fondateurs",
  de: "Gründermenü", nl: "Oprichtersmenu", it: "Menu fondatori", pt: "Menu dos fundadores",
  "pt-BR": "Menu dos fundadores", pl: "Menu założycieli", no: "Gründermeny", cs: "Nabídka zakladatelů",
  ru: "Меню основателей", uk: "Меню засновників", tr: "Kurucu menüsü", ar: "قائمة المؤسسين",
  hi: "संस्थापकों का मेन्यू", bn: "প্রতিষ্ঠাতাদের মেনু", mr: "संस्थापकांचा मेनू", te: "వ్యవస్థాపకుల మెను",
  "zh-Hans": "创始人菜单", "zh-Hant": "創辦人選單", ja: "創業者メニュー", ko: "창립자 메뉴",
  da: "Stiftermenu", sv: "Grundarmeny", el: "Μενού ιδρυτών", ro: "Meniul fondatorilor",
  hr: "Izbornik osnivača", fi: "Perustajien valikko", bg: "Меню на основателите", sr: "Мени оснивача",
  sk: "Ponuka zakladateľov", sl: "Meni ustanoviteljev", id: "Menu pendiri", th: "เมนูผู้ก่อตั้ง",
  vi: "Menu nhà sáng lập", ms: "Menu pengasas", fil: "Menu ng mga tagapagtatag", hu: "Alapítói menü",
};

const icons = {
  menu: "M4 6h16M4 12h16M4 18h16",
  chevron: "m6 9 6 6 6-6",
  "cloud-profitability": "M7 17H5a4 4 0 0 1 0-8 7 7 0 0 1 13 0 4 4 0 0 1 1 8h-1M9 20v-5m4 5v-9m4 9v-7",
  home: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  platform: "M12 2q4 3 9 4v5q0 7-9 11-9-4-9-11V6q5-1 9-4Zm-4 10 3 3 5-6",
  reservations: "M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7 5l9 5v4",
  sales: "M4 5h16a1 1 0 0 1 1 1v3a3 3 0 0 0 0 6v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a3 3 0 0 0 0-6V6a1 1 0 0 1 1-1ZM15 9l-6 6M9.5 9.5h.01M14.5 14.5h.01",
  factory: "M3 21V10l6 4v-4l6 4V4h6v17zM7 17.5h.01M11.5 17.5h.01M16 17.5h.01",
  reviews: "M12 2.5l3 6 6.5 1-4.75 4.6 1.1 6.5L12 17.5l-5.85 3.1 1.1-6.5-4.75-4.6 6.5-1z",
  "social-media": "M15 5.5a3 3 0 1 0 6 0 3 3 0 1 0-6 0M3 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0M15 18.5a3 3 0 1 0 6 0 3 3 0 1 0-6 0M8.6 10.6l6.8-3.7M8.6 13.4l6.8 3.7",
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

// Handle the completed click so folding the menu cannot move the target
// between touch-down and release. Keep no reference to a replaced workspace.
function dismissOutside(event) {
  const toggle = document.querySelector('.founder-nav-toggle[aria-expanded="true"]');
  if (toggle && (!toggle.offsetWidth || event.composedPath().includes(toggle.closest(".founder-nav")))) return;
  toggle?.setAttribute("aria-expanded", "false");
  document.removeEventListener("click", dismissOutside, true);
}

// The bar above every founder-only page: the dashboard, then its workspaces.
// Each page adds it only after its own founder check passes.
export function createFounderNav({ area, language, identity }) {
  const nav = document.createElement("nav");
  const homeLabel = workspaceText(language, "דשבורד", "Dashboard");
  nav.className = "founder-nav";
  nav.setAttribute("aria-label", homeLabel);
  const panel = document.createElement("div");
  panel.id = "founder-nav-panel";
  panel.className = "founder-nav-panel";
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "founder-nav-toggle";
  toggle.setAttribute("aria-controls", panel.id);
  toggle.setAttribute("aria-expanded", "false");
  const current = document.createElement("span");
  current.className = "founder-nav-current";
  toggle.append(icon("menu"), menuLabels[siteLocale(language)] ?? menuLabels.en, current, icon("chevron"));
  function setExpanded(open) {
    toggle.setAttribute("aria-expanded", String(open));
    if (open) document.addEventListener("click", dismissOutside, true);
    else document.removeEventListener("click", dismissOutside, true);
  }
  toggle.addEventListener("click", () => setExpanded(toggle.getAttribute("aria-expanded") !== "true"));
  nav.addEventListener("keydown", event => {
    if (event.key === "Escape" && toggle.offsetWidth && toggle.getAttribute("aria-expanded") === "true") {
      event.preventDefault();
      setExpanded(false);
      toggle.focus();
    }
  });
  nav.append(toggle, panel);
  const add = (parent, id, label, href) => {
    const link = document.createElement("a");
    link.href = href;
    link.dataset.founderNav = id;
    const name = document.createElement("span");
    name.textContent = label;
    link.append(icon(id), name);
    if (id === area) link.setAttribute("aria-current", "page");
    parent.append(link);
  };
  add(panel, "home", homeLabel, "/dashboard/" + localeQuery(language));
  for (const topic of founderTopics(language)) {
    const group = document.createElement("div");
    group.className = "founder-nav-topic";
    group.dataset.topic = topic.id;
    group.setAttribute("role", "group");
    const title = document.createElement("span");
    title.className = "founder-nav-title";
    title.id = "founder-nav-" + topic.id;
    title.textContent = topic.title;
    group.setAttribute("aria-labelledby", title.id);
    const links = document.createElement("div");
    links.className = "founder-nav-links";
    group.append(title, links);
    panel.append(group);
    for (const { id, title: label } of topic.tiles) {
      if (id === "cloud-profitability" && !cloudReportAvailable(identity)) continue;
      if (id === area) {
        current.textContent = label;
        toggle.dataset.topic = topic.id;
      }
      // The reviews page has already checked availability. On other pages the
      // response may arrive after a sign-out, so only update a connected group.
      if (id === "reviews" && area !== "reviews") {
        void founderReviewsAvailable().then(enabled => {
          if (enabled && links.isConnected) add(links, id, label, founderAreaPath(language, id));
        });
      } else add(links, id, label, founderAreaPath(language, id));
    }
  }
  return nav;
}
