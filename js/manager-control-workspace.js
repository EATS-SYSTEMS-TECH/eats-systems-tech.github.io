import { createSystemIcon } from "./wifigate-system-icons.js";
import { workspaceFormat, workspaceText } from "./workspace-copy.js";
import { managerGateCount } from "./manager-gate-count.js";
import { managerCity } from "./manager-presentation.js";
import { managerUiIcon } from "./manager-ui-icons.js";
import { isRollerShutter, rollerShutterAppOnlyText, systemKindLabel } from "./wifigate-objects.js";

const node = (tag, text, className) => {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
};
const copy = language => (he, en) => workspaceText(language, he, en);
// "today" in the language itself.
const todayText = language => new Intl.RelativeTimeFormat(language, { numeric: "auto" }).format(0, "day");
const number = value => typeof value === "number" && Number.isFinite(value) && value >= 0;

export function createManagerControlHeader({ system, language, returnButton, actions }) {
  const t = copy(language);
  const header = node("header", undefined, "manager-workspace-head");
  const identity = node("div", undefined, "manager-workspace-identity");
  const icon = createSystemIcon(system);
  icon.classList.add("manager-workspace-icon");
  const heading = node("div", undefined, "manager-workspace-heading");
  const count = system.systemIds.length;
  const type = systemKindLabel(system, "en", { gate:"System", "dual-control":"Dual Control", group:"Group" }) ?? "System";
  const context = node("p", undefined, "manager-workspace-context");
  const kind = node("span", t(type, type), "manager-system-kind-tag");
  kind.lang = language === "he" ? "en" : language;
  kind.dir = "auto";
  context.append(kind, node("span", managerGateCount(language, count), "manager-system-gate-count"));
  // One row under the name: what the system is, then its live connection
  // state and any access details.
  const meta = node("div", undefined, "manager-workspace-meta");
  meta.append(context, node("span", "", "manager-workspace-status"));
  heading.append(
    node("span", "WIFIGATE MANAGER", "manager-workspace-eyebrow"),
    node("h3", system.name),
    meta,
  );
  const loading = node("div", undefined, "manager-workspace-progress");
  identity.append(icon, heading);
  const tools = node("div", undefined, "manager-workspace-tools");
  tools.append(returnButton, actions);
  header.append(identity, tools, loading);
  setManagerControlState(header, "waiting", language);
  return header;
}

export function setManagerControlState(container, state, language) {
  const badge = container.querySelector(".manager-workspace-status");
  if (!badge) return;
  const t = copy(language);
  badge.dataset.state = state;
  badge.setAttribute("role", "status");
  badge.setAttribute("aria-live", "polite");
  badge.textContent = {
    waiting: t("ממתינים לחיבור", "Waiting for connection"),
    loading: t("מכינים את סביבת הניהול", "Preparing your workspace"),
    connecting: t("מתחברים למערכת", "Connecting to the system"),
    connected: t("חיבור מאובטח פעיל", "Secure connection active"),
    simulation: t("סימולציה פעילה", "Simulation active"),
    error: t("החיבור נעצר", "Connection interrupted"),
  }[state] || t("מתחברים למערכת", "Connecting to the system");
}

export function createManagerGatePicker({ system, language, onChange }) {
  const t = copy(language);
  const wrapper = node("section", undefined, "manager-gate-picker");
  const heading = node("div", undefined, "manager-gate-picker-heading");
  const label = node("label", t("על איזה בקר עובדים?", "Which controller are you managing?"));
  label.htmlFor = "manager-selected-gate";
  heading.append(label, node("small", t("הפעולות חלות על הבקר הנבחר בלבד.", "Actions apply to the selected controller only.")));
  const select = node("select", undefined, "manager-button");
  select.id = "manager-selected-gate";
  select.setAttribute("aria-label", t("בחירת בקר", "Choose controller"));
  system.systemIds.forEach((id, index) => select.append(new Option(workspaceFormat(language, `בקר ${index + 1}`, "Controller {0}", index + 1), id)));
  select.addEventListener("change", () => onChange(select.value));
  wrapper.append(heading, select);
  return wrapper;
}

export function updateManagerSelectedGate(container, gate, name, language) {
  const select = container.querySelector("#manager-selected-gate");
  if (!select) return;
  select.value = gate;
  if (!name) return;
  const t = copy(language);
  [...select.options].forEach((option, index) => {
    if (option.value === gate) option.textContent = `${workspaceFormat(language, `בקר ${index + 1}`, "Controller {0}", index + 1)} · ${name}`;
  });
}

// Presentation only: the caller owns the opening action and the details window.
export function renderManagerControlOverview({ content, system, overview, limits, language, openButton, detailsButton, appOnly = isRollerShutter(system) }) {
  const t = copy(language);
  const format = value => number(value) ? new Intl.NumberFormat(language).format(value) : t("לא זמין", "Unavailable");
  const layout = node("div", undefined, "manager-control-overview");
  const primary = node("section", undefined, "manager-primary-control");
  primary.setAttribute("aria-label", t("שליטה במערכת", "System control"));
  const symbol = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  for (const [key, value] of Object.entries({ viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": "1.7", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" })) symbol.setAttribute(key, value);
  symbol.classList.add("manager-control-symbol");
  const path = document.createElementNS(symbol.namespaceURI, "path");
  path.setAttribute("d", "M4 21V4l12-2v19M16 6h4v15M2 21h20M12 12h.01");
  symbol.append(path);
  primary.append(
    symbol,
    node("span", t("שליטה במערכת", "System control"), "manager-control-eyebrow"),
    node("h4", overview?.systemName || system.name),
  );
  // A Roller Shutter (or one of its sides) has no remote Open: it runs only
  // in the app.
  openButton.prepend(managerUiIcon("gate"));
  if (appOnly) {
    const note = node("p", t(rollerShutterAppOnlyText("he"), rollerShutterAppOnlyText("en")), "manager-note manager-roller-shutter-note");
    note.dataset.rollerShutterAppOnly = "";
    primary.append(note);
  } else primary.append(
    node("p", t("פתיחה מרחוק, עם אישור לפני ביצוע.", "Open remotely, with confirmation before the action.")),
    openButton,
    node("small", t("הפעולה תתבצע אחרי האישור שלכם.", "The action runs after your confirmation."), "manager-control-confirmation"),
  );
  const health = node("div", undefined, "manager-control-health");
  if (overview?.health?.state != null) {
    const healthy = overview.health.state === "OK";
    const label = healthy ? t("מצב המערכת: תקין", "System health: OK")
      : `${t("מצב המערכת", "System health")}: ${String(overview.health.state)}`;
    health.append(node("span", label, healthy ? "manager-control-chip wm-healthy" : "manager-control-chip wm-check-health"));
  }
  if (typeof overview?.health?.historyAvailable === "boolean") health.append(node("span", overview.health.historyAvailable ? t("היסטוריה זמינה", "History available") : t("היסטוריה אינה זמינה", "History unavailable"), "manager-control-chip"));
  if (health.childElementCount) primary.append(health);
  const metrics = node("dl", undefined, "manager-overview-metrics manager-facts");
  let showGuests;
  metrics.setAttribute("aria-label", t("תמונת מצב", "At a glance"));
  for (const [key, label, icon] of [
    ["users", t("משתמשים", "Users"), "people"],
    ["admins", t("מנהלים", "Administrators"), "admin"],
    ["guests", t("אורחים", "Guests"), "account"],
    ["events", t("אירועים", "Events"), "calendar"],
  ]) {
    const value = overview?.counts?.[key], limit = limits?.[key];
    const metric = node("div", undefined, "manager-overview-metric");
    metric.dataset.metric = key;
    const title = node("dt");
    const illustration = node("span", undefined, "manager-metric-icon");
    illustration.append(managerUiIcon(icon));
    title.append(illustration, node("span", label));
    const amount = node("dd");
    metric.append(title, amount);
    if (key === "guests") {
      showGuests = result => amount.replaceChildren(...result
        ? [node("span", format(result.count) + (result.more ? "+" : ""), "manager-metric-value"), " ", node("span", todayText(language), "manager-metric-total")]
        : [node("span", t("לא זמין", "Unavailable"), "manager-metric-total")]);
      if (overview?.health?.historyAvailable === true) amount.append(node("span", "…", "manager-metric-total"));
      else showGuests(null);
    } else if (number(value) && number(limit) && limit > 0) {
      // Used and total read left to right in every language: 30/500.
      const ratio = node("bdi", undefined, "manager-metric-ratio");
      ratio.dir = "ltr";
      const total = node("span", "/" + format(limit), "manager-metric-total");
      total.setAttribute("aria-hidden", "true");
      ratio.append(node("span", format(value), "manager-metric-value"), total);
      amount.append(ratio);
      metric.append(node("small", workspaceFormat(language, `מתוך ${format(limit)} מקומות`, "of {0} places", format(limit))));
      const progress = node("progress");
      progress.max = limit;
      progress.value = Math.min(value, limit);
      progress.setAttribute("aria-hidden", "true");
      metric.append(progress);
    } else amount.append(node("span", format(value), "manager-metric-value"));
    metrics.append(metric);
  }
  layout.append(primary, metrics);
  detailsButton.prepend(managerUiIcon("info"));
  detailsButton.classList.add("manager-overview-details");
  detailsButton.setAttribute("aria-haspopup", "dialog");
  primary.append(managerCity(), detailsButton);
  content.append(layout);
  return { showGuests };
}
