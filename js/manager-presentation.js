import { managerUiIcon } from "./manager-ui-icons.js";
import { workspaceText } from "./workspace-copy.js";
import { managerHistoryRecord } from "./manager-history-workspace.js";
import { formatMinutes, upcomingDates } from "./manager-events-model.js";

function element(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text != null) el.textContent = text;
  return el;
}

function action(label, icon, run, className = "") {
  const button = element("button", className);
  button.type = "button";
  button.setAttribute("aria-label", label);
  button.title = label;
  button.append(managerUiIcon(icon));
  button.addEventListener("click", run);
  return button;
}

export function managerCity() {
  const image = element("img", "wm-city");
  image.alt = "";
  image.width = 570;
  image.height = 210;
  image.src = "/assets/img/manager/city.svg";
  return image;
}

export function managerBreadcrumb(...parts) {
  const trail = element("div", "wm-trail");
  for (const part of parts.filter(Boolean)) {
    if (trail.childElementCount) trail.append(managerUiIcon("next"));
    trail.append(typeof part === "string" ? element("bdi", "", part) : part);
  }
  return trail;
}

// Reuse the working per-organization filters and their search metadata.
// The global search never inspects note contents, menu labels or account data.
// `state` ({ list, query }) keeps the chosen view and the search text for a
// product that builds the whole page again after a change.
export function presentManagerSystems({ view, bar, onGuide, count, organizations, language, product = "Manager", state = {} }) {
  const t = (he, en) => workspaceText(language, he, en);
  const heading = bar.querySelector("h3");
  const hero = element("section", "wm-hero");
  const intro = element("div", "wm-intro");
  const numbers = new Intl.NumberFormat(language);
  const counts = element("p");
  const systemsLabel = t(count === 1 ? "מערכת אחת" : `${numbers.format(count)} מערכות`, count === 1 ? "1 system" : `${numbers.format(count)} systems`);
  const organizationLabel = t(organizations === 1 ? "ארגון אחד" : `${numbers.format(organizations)} ארגונים`, organizations === 1 ? "1 organization" : `${numbers.format(organizations)} organizations`);
  counts.textContent = ["he","en"].includes(language)
    ? `${systemsLabel} · ${organizationLabel}`
    : `${t("מערכות", "Systems")}   ${numbers.format(count)}  ·  ${t("ארגונים", "Organizations")}   ${numbers.format(organizations)}`;
  intro.append(heading, counts);
  if (onGuide) {
    const label = t("איך מוסיפים מערכת?", "How do I add a system?");
    const add = action(label, "add", onGuide, "manager-button primary");
    add.append(label);
    add.setAttribute("aria-haspopup", "dialog");
    intro.append(add);
  }
  hero.append(intro, managerCity());
  const trail = managerBreadcrumb(product, heading.textContent);
  view.prepend(trail, hero);
  bar.classList.add("wm-systems-tools");
  const search = element("label", "wm-search");
  const input = element("input");
  input.type = "search";
  input.maxLength = 100;
  input.placeholder = t("חיפוש מערכת", "Search systems");
  input.setAttribute("aria-label", input.placeholder);
  search.append(managerUiIcon("search"), input);
  const rows = () => [...view.querySelectorAll(":scope > .manager-systems-row")];
  const find = () => {
    state.query = input.value;
    for (const row of rows()) {
      const filter = row.querySelector(".manager-systems-row-search input");
      filter.value = input.value;
      filter.dispatchEvent(new Event("input"));
    }
  };
  input.addEventListener("input", find);
  const refresh = bar.querySelector("button");
  // On a phone only the icon shows; the text stays the button's name.
  refresh.replaceChildren(managerUiIcon("refresh"), element("span", "", refresh.textContent));
  const modes = element("div", "wm-modes");
  const select = list => {
    state.list = list;
    for (const row of rows()) row.classList.toggle("wm-list", list);
    grid.setAttribute("aria-pressed", String(!list));
    lines.setAttribute("aria-pressed", String(list));
  };
  const mode = (label, title, icon, list) => {
    const button = action(label, icon, () => select(list));
    button.title = title;
    button.append(element("span", "", label));
    return button;
  };
  const grid = mode(t("כרטיסים", "Cards"), t("תצוגת כרטיסים", "Grid view"), "systems", false);
  const lines = mode(t("רשימה", "List"), t("תצוגת רשימה", "List view"), "list", true);
  modes.append(grid, lines);
  bar.prepend(search);
  bar.append(modes);
  const dress = (row, index) => {
    // Small versions of the My organizations card drawings, in the same order.
    const art = element("img", "wm-row-art");
    art.alt = "";
    art.width = 56;
    art.height = 52;
    art.src = `/assets/img/manager/row-${row.dataset.row === "none" ? "unassigned" : index % 2 ? "offices" : "residential"}.svg`;
    row.querySelector(".manager-systems-row-mark").replaceWith(art);
    const tools = row.querySelector(".manager-systems-row-tools");
    const local = row.querySelector(".manager-systems-row-search");
    const filter = local.querySelector("input");
    const show = action(local.textContent, "search", () => {
      local.classList.toggle("wm-local-open");
      const expanded = local.classList.contains("wm-local-open");
      show.setAttribute("aria-expanded", String(expanded));
      if (expanded) filter.focus();
    }, "wm-local-toggle");
    show.setAttribute("aria-expanded", "false");
    if (!filter.disabled) tools.prepend(show);
    tools.querySelector(".manager-systems-row-open")?.append(managerUiIcon("arrow"));
  };
  rows().forEach(dress);
  input.value = state.query ?? "";
  select(Boolean(state.list));
  if (input.value) find();
  // New rows after a system moved keep the chosen view and the search text.
  return {
    refreshRows() {
      rows().forEach(dress);
      select(lines.getAttribute("aria-pressed") === "true");
      if (input.value) find();
    },
  };
}

// The example systems have a page of their own, opened from the sidebar.
export function presentManagerExamples({ view, section, language, product = "Manager" }) {
  const t = (he, en) => workspaceText(language, he, en);
  const heading = element("h3", "", t("מערכות לדוגמה", "Example systems"));
  delete section.dataset.organizationSection;
  section.classList.add("manager-examples-page");
  section.prepend(
    element("p", "manager-muted", t(
      "אפשר לנסות את כל מסכי הניהול על נתוני דוגמה, ללא חיבור למערכת פיזית.",
      "Explore the management screens using sample data, without connecting to a physical gate.",
    )),
  );
  view.prepend(managerBreadcrumb(product, heading.textContent), heading);
}

// Keep a single set of controls and a single active tab. On narrow screens
// the same rail expands into a sheet. Restore focus after keyboard dismissal.
// A rail that stays while its current item changes calls `update` after each
// change, and `close` when the page moves on without a click in the rail.
const railListeners = new WeakMap();
export function addManagerMore(rail, language) {
  railListeners.get(rail)?.abort();
  const controller = new AbortController();
  railListeners.set(rail, controller);
  const name = workspaceText(language, "עוד", "More");
  const toggle = action(name, "more", () => select(!rail.classList.contains("wm-expanded")), "wm-more");
  const close = action(workspaceText(language, "סגירה", "Close"), "add", () => select(false), "wm-hide");
  toggle.append(element("span", "", name));
  toggle.setAttribute("aria-expanded", "false");
  rail.append(toggle, close);
  function select(open) {
    rail.classList.toggle("wm-expanded", open);
    toggle.setAttribute("aria-expanded", String(open));
    if (open) {
      rail.scrollTop = 0;
      close.focus({ preventScroll: true });
    }
    else toggle.focus({ preventScroll: true });
  }
  rail.addEventListener("keydown", event => {
    if (event.key === "Escape" && rail.classList.contains("wm-expanded")) select(false);
  }, { signal: controller.signal });
  function collapse() {
    rail.classList.remove("wm-expanded");
    toggle.setAttribute("aria-expanded", "false");
  }
  rail.addEventListener("click", event => {
    const chosen = event.target.closest(".manager-button");
    if (rail.classList.contains("wm-expanded") && chosen) {
      collapse();
      // Focus returns here when a window opened from the sheet closes.
      if (chosen.matches("[aria-haspopup=dialog]")) toggle.focus({ preventScroll: true });
    }
  }, { signal: controller.signal, capture: true });
  function update() {
    const current = rail.querySelector('[aria-selected="true"],[aria-current="page"]');
    const inside = Boolean(current) && !current.matches('[data-tab="overview"],[data-tab="users"],[data-tab="guests"],[data-tab="events"],.manager-personal-navigation > button');
    toggle.classList.toggle("wm-active-more", inside);
    toggle.setAttribute("aria-label", inside ? `${name} · ${current.textContent}` : name);
  }
  update();
  return { update, close: collapse };
}

export const technicalTabs = ["override", "sensor", "rf", "firmware", "system", "qr", "reset"];
// The gate itself: who administers it, the label that lets someone become an
// administrator, and factory reset.
export const gateAdministrationTabs = ["admins", "qr", "reset"];
export const tabIcons = {
  overview: "systems", users: "people", admins: "admin", guests: "account", settings: "settings",
  events: "calendar", history: "history", rf: "remote", system: "storage", override: "gate",
  sensor: "signal", firmware: "firmware", qr: "qr", reset: "refresh",
};

export function managerSettingsLinks({ content, tabNames, t, button, navigate, offers = () => true }) {
  const links = element("section", "wm-setting-links");
  const heading = element("h3", "wm-settings-heading", t("הגדרות המערכת", "System settings"));
  links.setAttribute("aria-label", heading.textContent);
  for (const key of ["settings", ...technicalTabs.slice(0, 3), "history", ...technicalTabs.slice(3)]) {
    if (!offers(key)) continue;
    const label = key === "settings" ? t("אופן פתיחה ושעון", "Opening method and clock")
      : key === "history" ? t("שמירת היסטוריה", "Keep history") : t(...tabNames[key]);
    const entry = button(label, () => {
      if (key === "settings") {
        const target = content.querySelector(".manager-opening-settings");
        if (!target) return;
        target.tabIndex = -1;
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: "start" });
      } else return navigate(key);
    });
    entry.dataset.destination = key;
    entry.prepend(managerUiIcon(key === "settings" ? "clock" : tabIcons[key]));
    entry.append(managerUiIcon("next"));
    links.append(entry);
  }
  content.prepend(heading, links);
}

function eventRows(table, language, t) {
  if (!table?.today || !Array.isArray(table.items)) return [];
  const date = new Intl.DateTimeFormat(language, { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
  return table.items.map(([day, state, start, end, offset]) => ({
    day: offset == null ? upcomingDates(day, table.today)[0] : table.today + offset,
    state, start, end,
  })).filter(event => event.day >= table.today)
    .sort((a, b) => a.day - b.day || a.start - b.start).slice(0, 3)
    .map(item => [`${formatMinutes(item.start)} – ${formatMinutes(item.end)}`, date.format(item.day * 86400000),
      item.state === 0 ? t("שער פתוח", "Gate open") : t("שער סגור", "Gate closed"), item.state === 0 ? "done" : "refused"]);
}

// Real controllers answer only on demand. Results live for this view and
// session only. Never retain the signed-in user's history in browser storage.
export function addManagerSummaries({ content, language, read, navigate, button, current, historyAvailable }) {
  const t = (he, en) => workspaceText(language, he, en);
  const panels = element("div", "wm-previews");
  content.append(panels);
  const render = (name, label, destination, icon, load) => {
    const panel = element("section", "wm-preview");
    const head = element("header");
    const link = button(destination, () => navigate(name));
    link.append(managerUiIcon("next"));
    head.append(element("h4", "", label), link);
    panel.append(head);
    panels.append(panel);
    if (!load) {
      panel.append(element("p", "manager-muted", t("היסטוריה אינה זמינה", "History unavailable")));
      return;
    }
    const update = async () => {
      const rows = await load();
      if (!current() || !panel.isConnected) return;
      refresh.remove();
      if (!rows.length) panel.append(element("p", "manager-muted", name === "history" ? t("אין רשומות", "No records") : t("אין אירועים", "No events")));
      for (const [title, caption, value, state] of rows) {
        const row = element("div", "wm-preview-row");
        row.dataset.state = state;
        const id = element("div");
        id.append(element("bdi", "", title), element("small", "", caption));
        row.append(managerUiIcon(icon), id, element("span", "", value));
        panel.append(row);
      }
    };
    const refresh = button(t("טעינת נתונים", "Load data"), update);
    refresh.prepend(managerUiIcon("refresh"));
    panel.append(refresh);
  };
  render("history", t("פעילות אחרונה", "Recent activity"), t("היסטוריה", "History"), "history", historyAvailable === false ? null : async () => {
    const page = { limit: 20, cursor: null };
    const days = await read("ADMIN_LIST_HISTORY", { dayKey: null, page });
    if (!current() || !days?.days?.length) return [];
    const data = await read("ADMIN_LIST_HISTORY", { dayKey: days.days[0][0], page });
    return (data?.items || []).slice(0, 3).map(row => {
      const record = managerHistoryRecord(row, language);
      return [record.name, `${record.source} · ${record.action} · ${record.result}`, record.time.slice(0, 5) || record.date, record.state];
    });
  });
  render("events", t("אירועים מתוזמנים", "Scheduled events"), t("לוח שבועי", "Weekly planner"), "calendar",
    async () => eventRows(await read("ADMIN_LIST_EVENTS", {}), language, t));
}
