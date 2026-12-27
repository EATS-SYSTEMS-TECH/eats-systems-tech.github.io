import { localeQuery } from "./site-locale.js";
import { cloudReportAvailable, founderAreaIds, founderAreaName, founderAreaPath, founderReviewsAvailable } from "./founder-areas.js?v=cloud1";
import { workspaceText } from "./workspace-copy.js";

const icons = {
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

// The bar above every founder-only page: the dashboard, then its workspaces.
// Each page adds it only after its own founder check passes.
export function createFounderNav({ area, language, identity }) {
  const nav = document.createElement("nav");
  const homeLabel = workspaceText(language, "דשבורד", "Dashboard");
  nav.className = "founder-nav";
  nav.setAttribute("aria-label", homeLabel);
  const add = (id, label, href) => {
    const link = document.createElement("a");
    link.href = href;
    link.dataset.founderNav = id;
    link.append(icon(id), label);
    if (id === area) link.setAttribute("aria-current", "page");
    nav.append(link);
  };
  add("home", homeLabel, "/dashboard/" + localeQuery(language));
  for (const id of founderAreaIds) add(id, founderAreaName(language, id), founderAreaPath(language, id));
  if (cloudReportAvailable(identity)) {
    add("cloud-profitability", founderAreaName(language, "cloud-profitability"), founderAreaPath(language, "cloud-profitability"));
  }
  const reviews = () => add("reviews", founderAreaName(language, "reviews"), founderAreaPath(language, "reviews"));
  if (area === "reviews") reviews(); // The page already checked the capability.
  else void founderReviewsAvailable().then(enabled => {
    if (enabled && nav.isConnected) reviews();
  });
  return nav;
}
