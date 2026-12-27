import { mountSystemPages } from "./system-pages.js";
import { workspaceFormat, workspaceText } from "./workspace-copy.js";
import { createOrganizationLogo } from "./manager-organization-card.js";
import { managerUiIcon } from "./manager-ui-icons.js";
import { enableSystemDrag } from "./my-systems-drag.js";

const node = (tag, text, cls) => {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (cls) el.className = cls;
  return el;
};

const defaultSearchText = (system) =>
  [system.name, system.id, system.targetId, system.systemId, system.displayName, system.config?.displayName]
    .filter((value) => value !== undefined && value !== null && value !== "")
    .join(" ");

// My systems in rows, shared by WIFIGATE Manager, Host and Pay so all three
// show the same order: one row per organization of the account (an
// organization with no systems yet too), a row for systems linked to an
// organization outside that list, and always a row for the systems linked to
// no organization. Every row has its own system search and scrolls sideways,
// with the scroll controls shown even when the row holds one system or none.
//
// `organizationOf(system)` returns the linked organization ID or null,
// `renderCard(system)` the product's own card, `onOpenOrganization(org)`
// opens that organization (optional) and `searchText(system)` the text the
// row's search matches (optional). `onDeleteOrganization(org, button)` starts
// deleting an organization (optional). Only organizations that
// `canDeleteOrganization(org)` allows offer it; the other rows never do.
//
// `onMoveSystem(system, org, card)` starts moving a system whose card was
// dropped on another row (optional): `org` is that row's organization, or null
// for the row without one. A row takes a card only if `canMoveTo(org, system)`
// allows it; without a system it answers for the row in general, and
// `closedRowText(org)` says why an empty row takes none. `emptyRowText(org)`
// replaces the text of an empty row that does take cards (optional).
export function createMySystemsRows({
  systems,
  organizations = [],
  organizationOf,
  renderCard,
  onOpenOrganization,
  onDeleteOrganization,
  canDeleteOrganization = () => false,
  onMoveSystem,
  canMoveTo = () => true,
  closedRowText = () => undefined,
  emptyRowText = () => undefined,
  searchText = defaultSearchText,
  language = "en",
}) {
  const he = language === "he";
  const t = (hebrew, english) => (workspaceText(language, hebrew, english));
  const count = (n, unlinked) =>
    n === 0
      ? unlinked
        ? t("אין מערכות ללא ארגון", "No unassigned systems")
        : t("עדיין אין מערכות בארגון", "No systems yet")
      : n === 1
        ? t("מערכת אחת", "1 system")
        : workspaceFormat(language, `${n} מערכות`, "{0} systems", n);
  const groups = new Map(organizations.map((org) => [org.id, []]));
  const elsewhere = [], unassigned = [];
  for (const system of systems) {
    const id = organizationOf(system);
    const group = id ? groups.get(id) ?? elsewhere : unassigned;
    group.push(system);
  }
  const placesToMove = [null, ...organizations];
  const lower = (text) => String(text ?? "").toLocaleLowerCase(language);
  const rtl = () => getComputedStyle(document.documentElement).direction === "rtl";
  // Index off-screen systems too, without building the cards to search them.
  const texts = new WeakMap();
  const matches = (system, query) => {
    if (!texts.has(system)) texts.set(system, lower(searchText(system)));
    return texts.get(system).includes(query);
  };
  // Whether a row takes a dropped card, and the systems whose card may be dragged.
  const takes = (org, system) => Boolean(onMoveSystem) && canMoveTo(org, system);
  const dragged = new WeakMap();

  // Previous and next buttons, always shown; disabled while there is nothing
  // further to scroll to. Touch users also swipe the row.
  const scroller = (track, title) => {
    const nav = node("div", undefined, "manager-systems-row-nav");
    nav.setAttribute("role", "group");
    nav.setAttribute("aria-label", workspaceFormat(language, `גלילה בשורה ${title}`, "Scroll {0}", title));
    const step = (direction) => {
      const card = track.querySelector(".manager-system:not([hidden])");
      const width = card ? card.getBoundingClientRect().width + 12 : track.clientWidth;
      track.scrollBy({ left: direction * width * (rtl() ? -1 : 1), behavior: "smooth" });
    };
    const make = (label, glyph, direction) => {
      const btn = node("button", glyph, "manager-systems-row-step");
      btn.type = "button";
      btn.setAttribute("aria-label", label);
      btn.addEventListener("click", () => step(direction));
      return btn;
    };
    // ‹ and › are bidi-mirrored, so in Hebrew "more" already points left.
    const previous = make(t("מערכות קודמות", "Previous systems"), "‹", -1);
    const next = make(t("מערכות נוספות", "More systems"), "›", 1);
    nav.append(previous, next);
    const update = () => {
      const max = track.scrollWidth - track.clientWidth;
      const at = Math.abs(track.scrollLeft);
      previous.disabled = at <= 2;
      next.disabled = at >= max - 2;
    };
    track.addEventListener("scroll", update, { passive: true });
    if (typeof ResizeObserver === "function") new ResizeObserver(update).observe(track);
    requestAnimationFrame(update);
    return { nav, update };
  };

  const row = (key, title, rowSystems, { org = null, unlinked = false } = {}) => {
    const section = node("section", undefined, "manager-systems-row");
    section.dataset.row = key;
    section.dataset.dropLabel = t("שחררו כאן", "Drop here");
    if (unlinked) section.dataset.unlinked = "";
    const head = node("header", undefined, "manager-systems-row-head");
    let mark;
    if (org) mark = createOrganizationLogo(org, language, "manager-systems-row-mark");
    else {
      mark = node("div", unlinked ? "—" : "•", "manager-systems-row-mark");
      mark.setAttribute("aria-hidden", "true");
    }
    const text = node("div", undefined, "manager-systems-row-title");
    const heading = node("h4", title);
    heading.id = "manager-systems-row-" + key;
    section.setAttribute("aria-labelledby", heading.id);
    const counter = node("p", count(rowSystems.length, unlinked), "manager-muted");
    text.append(heading, counter);
    head.append(mark, text);

    const track = node("div", undefined, "manager-grid system-grid");
    track.tabIndex = 0;
    track.setAttribute("aria-label", title);
    const render = (system) => {
      const card = renderCard(system);
      const from = organizationOf(system) ?? null;
      if (onMoveSystem && placesToMove.some((place) => (place?.id ?? null) !== from && takes(place, system))) {
        dragged.set(card, system);
        card.dataset.draggable = "";
        const grip = node("span", undefined, "manager-system-grip");
        grip.append(managerUiIcon("grip"));
        card.append(grip);
      }
      return card;
    };
    // The empty place in the row: a row without systems, or no search match.
    // The row for an organization outside the list always holds a system.
    const emptyText = unlinked
      ? emptyRowText(null) ??
        (systems.length
          ? t("כל המערכות שלכם משויכות לארגון.", "Every system of yours is in an organization.")
          : t("עדיין אין לכם מערכות.", "You have no systems yet."))
      : !org
        ? undefined
        : !onMoveSystem
          ? t(
              "שייכו מערכת לארגון הזה מתפריט הפעולות שלה, בשורה ״ללא ארגון״.",
              "Assign a system to this organization from its actions menu in the “No organization” row.",
            )
          : takes(org)
            ? emptyRowText(org) ??
              t("גררו לכאן מערכת כדי לשייך אותה לארגון הזה.", "Drag a system here to assign it to this organization.")
            : closedRowText(org);
    const placeholder = node("p", emptyText, "manager-systems-row-empty");
    placeholder.hidden = rowSystems.length > 0;
    // Nobody can say here how many systems its owner has in this organization.
    counter.hidden = !rowSystems.length && Boolean(org && onMoveSystem && !takes(org));

    const { nav, update } = scroller(track, title);
    const pages = mountSystemPages(track, rowSystems, render, language, (visible) => {
      track.append(placeholder);
      placeholder.hidden = visible > 0;
      counter.textContent =
        visible === rowSystems.length
          ? count(rowSystems.length, unlinked)
          : workspaceFormat(language, `${visible} מתוך ${rowSystems.length}`, "{0} of {1}", visible, rowSystems.length);
      if (track.isConnected) update();
    });
    const tools = node("div", undefined, "manager-systems-row-tools");
    tools.append(nav);
    if (org && onDeleteOrganization && canDeleteOrganization(org)) {
      const name = t("מחיקת ארגון", "Delete organization");
      const remove = node("button", undefined, "manager-button manager-systems-row-delete");
      remove.type = "button";
      remove.title = name;
      // Phones show the icon only, so the name also says which organization.
      remove.setAttribute("aria-label", `${name}: ${title}`);
      remove.setAttribute("aria-haspopup", "dialog");
      remove.append(managerUiIcon("remove"), node("span", name));
      remove.addEventListener("click", () => onDeleteOrganization(org, remove));
      tools.append(remove);
    }
    if (org && onOpenOrganization) {
      const open = node("button", t("כניסה לארגון", "Open organization"), "manager-button manager-systems-row-open");
      open.type = "button";
      open.addEventListener("click", () => onOpenOrganization(org));
      tools.append(open);
    }
    head.append(tools);

    // The row's own search: it looks for systems in this row only.
    const label = node("label", undefined, "manager-systems-row-search");
    label.append(node("span", workspaceFormat(language, `חיפוש מערכת ב${title}`, "Search systems in {0}", title), "manager-systems-row-search-label"));
    const input = node("input");
    input.type = "search";
    input.maxLength = 100;
    input.autocomplete = "off";
    input.placeholder = t("חיפוש מערכת", "Search systems");
    input.disabled = rowSystems.length === 0;
    label.append(input);
    input.addEventListener("input", () => {
      const query = lower(input.value.trim());
      placeholder.textContent = query ? t("לא נמצאו מערכות לחיפוש הזה.", "No systems match this search.") : emptyText;
      pages.filter(query ? (system) => matches(system, query) : null);
    });

    section.append(head, label, track);
    if (!pages.controls.hidden) section.append(pages.controls);
    return section;
  };

  const places = organizations.map((org) => ({
    org,
    accepts: (system) => takes(org, system),
    section: row(
      "org-" + org.id,
      org.name,
      groups.get(org.id),
      { org },
    ),
  }));
  if (elsewhere.length)
    places.push({
      accepts: () => false,
      section: row("other", t("ארגון אחר", "Another organization"), elsewhere),
    });
  places.push({
    org: null,
    accepts: (system) => takes(null, system),
    section: row(
      "none",
      t("ללא ארגון", "No organization"),
      unassigned,
      { unlinked: true },
    ),
  });
  const sections = places.map((place) => place.section);
  if (!sections.some((section) => section.querySelector("[data-draggable]"))) return sections;
  enableSystemDrag({
    rows: places,
    systemOf: (card) => dragged.get(card),
    onDrop: (system, place, card) => onMoveSystem(system, place.org, card),
  });
  const hint = node("p", undefined, "manager-systems-hint");
  hint.append(
    managerUiIcon("grip"),
    node(
      "span",
      t(
        "כדי להעביר מערכת בין ארגונים, גררו את הכרטיס שלה לשורה אחרת.",
        "To move a system between organizations, drag its card to another row.",
      ),
      "manager-hint-mouse",
    ),
    node(
      "span",
      t(
        "כדי להעביר מערכת בין ארגונים, לחצו לחיצה ארוכה על הכרטיס שלה וגררו אותו לשורה אחרת.",
        "To move a system between organizations, press and hold its card, then drag it to another row.",
      ),
      "manager-hint-touch",
    ),
  );
  return [hint, ...sections];
}
