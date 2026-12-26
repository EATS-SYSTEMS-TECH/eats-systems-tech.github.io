import { exampleSystems } from "./host-example-systems.js";
import { hostText } from "./host-locale.js";
import { emptyState, systemGrid } from "./host-system-cards.js";
import { hostUiIcon } from "./host-ui-icons.js";
import { allowedSettingsTabs, allowedWorkspaceViews } from "./host-workspace-model.js";
import { createManagerOrganizationCard } from "./manager-organization-card.js";
import { createManagerSectionHeading } from "./manager-section-heading.js";
import { createManagerSystemCard } from "./manager-system-card.js";
import { localeDirection } from "./site-locale.js";
import { workspaceText } from "./workspace-copy.js";

const icons = {
  "my-systems": "systems",
  "my-organizations": "organizations",
  systems: "systems",
  calendar: "calendar",
  bookings: "list",
  settings: "settings",
  invitations: "inbox",
};
const personalViews = new Set(["my-systems", "my-organizations", "invitations"]);
const samplePermissions = ["read"];
// The whole preview is a sample, so it has no simulator of its own.
const viewDefinitions = allowedWorkspaceViews({ plan: true, permissions: samplePermissions })
  .filter(({ placement }) => placement !== "simulator");
const settingsDefinitions = allowedSettingsTabs({ permissions: samplePermissions });
let previewCount = 0;

function element(tag, className = "", text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function dateAt(now, offset) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offset, 12));
}

function factList(entries) {
  const list = element("dl", "manager-facts");
  for (const [name, value] of entries) {
    const description = element("dd", "", value);
    description.dir = "auto";
    list.append(element("dt", "", name), description);
  }
  return list;
}

export function mountHostPreview({ root, language = "en" }) {
  const text = (hebrew, english) => workspaceText(language, hebrew, english);
  const label = (english) => hostText(english, {}, language);
  const direction = localeDirection(language);
  const instance = `founder-host-preview-${++previewCount}`;
  const preview = element("div", "founder-preview-host host-app host-manager-workspace");
  preview.dir = direction;
  preview.lang = language;
  const shell = element("div", "manager-shell host-manager-shell");
  shell.dataset.mode = "workspace";
  const navigation = element("nav", "manager-nav");
  navigation.setAttribute("aria-label", label("Host navigation"));
  const personal = element("div", "manager-personal-navigation");
  const organizationNav = element("div", "manager-organization-area");
  personal.append(element("p", "manager-nav-title", label("Personal workspace")));
  organizationNav.append(element("p", "manager-nav-title", label("Organization workspace")));
  navigation.append(personal, organizationNav);
  const content = element("section", "manager-main manager-view");
  content.id = `${instance}-view`;
  shell.append(navigation, content);

  const systems = exampleSystems.slice(0, 2).map((system, index) => ({
    ...system,
    name: index === 0 ? text("חדר אירוח 212", "Guest room 212") : text("מחסום החניה", "Parking barrier"),
    systemIds: Array.from({ length: system.gates }, (_, number) => `${system.id}-${number}`),
  }));
  const demoEmail = "host-preview@example.test";
  const organization = {
    id: "preview-guesthouse",
    name: text("בית ההארחה לדוגמה", "Sample Guesthouse"),
    owner: { email: demoEmail },
    linkedSystemCount: systems.length,
  };
  const now = new Date();
  const bookings = [
    { group: "today", guest: text("אורח לדוגמה א׳", "Sample guest A"), system: systems[0], arrival: dateAt(now, 0), departure: dateAt(now, 2), status: "Confirmed" },
    { group: "upcoming", guest: text("אורחת לדוגמה ב׳", "Sample guest B"), system: systems[0], arrival: dateAt(now, 4), departure: dateAt(now, 6), status: "Confirmed" },
    { group: "past", guest: text("אורח לדוגמה ג׳", "Sample guest C"), system: systems[0], arrival: dateAt(now, -6), departure: dateAt(now, -4), status: "Completed" },
  ];
  const dateLabel = new Intl.DateTimeFormat(language, { dateStyle: "medium", timeZone: "UTC" });
  const viewButtons = new Map();

  function systemCards() {
    return systemGrid(systems.map((system) => createManagerSystemCard({
      system,
      language,
      actions: document.createDocumentFragment(),
      example: true,
    })));
  }

  function tabbedView(key, title, definitions, render) {
    const wrapper = element("div");
    const tabs = element("div", "manager-tabs workspace-tabs");
    tabs.setAttribute("role", "tablist");
    tabs.setAttribute("aria-label", title);
    const panel = element("div");
    panel.id = `${instance}-${key}-panel`;
    panel.tabIndex = 0;
    panel.setAttribute("role", "tabpanel");
    const buttons = definitions.map(({ id, label: name }) => {
      const button = element("button", "manager-button", label(name));
      button.id = `${instance}-${key}-${id}`;
      button.type = "button";
      button.setAttribute("role", "tab");
      button.setAttribute("aria-controls", panel.id);
      return button;
    });
    const select = (index) => {
      buttons.forEach((button, position) => {
        button.tabIndex = index === position ? 0 : -1;
        button.setAttribute("aria-selected", String(index === position));
      });
      panel.setAttribute("aria-labelledby", buttons[index].id);
      panel.replaceChildren(render(definitions[index].id));
    };
    buttons.forEach((button, index) => {
      button.addEventListener("click", () => select(index));
      button.addEventListener("keydown", (event) => {
        const backwards = direction === "rtl" ? "ArrowRight" : "ArrowLeft";
        const forwards = direction === "rtl" ? "ArrowLeft" : "ArrowRight";
        const next = {
          Home: 0,
          End: buttons.length - 1,
          [backwards]: (index + buttons.length - 1) % buttons.length,
          [forwards]: (index + 1) % buttons.length,
        }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        select(next);
        buttons[next].focus();
      });
      tabs.append(button);
    });
    select(0);
    wrapper.append(tabs, panel);
    return wrapper;
  }

  function bookingRow(booking, calendar = false) {
    const item = element("li");
    const row = element("div", calendar ? "agenda-item" : "booking-row");
    const who = element("span", calendar ? "" : "booking-row__who");
    who.append(element("strong", "", booking.guest));
    const room = element("span", calendar ? "agenda-item__system" : "booking-row__system", booking.system.name);
    if (calendar) row.append(who, room);
    else {
      who.append(room);
      row.append(who);
    }
    row.append(
      element("span", calendar ? "agenda-item__time" : "booking-row__stay", dateLabel.formatRange(booking.arrival, booking.departure)),
      element("span", `booking-status booking-status--${booking.status.toLowerCase()}`, label(booking.status)),
    );
    item.append(row);
    return item;
  }

  const viewContents = {
    "my-systems": systemCards,
    "my-organizations": () => {
      const cards = element("div", "manager-org-columns");
      const actions = element("div", "manager-org-actions");
      const open = element("button", "manager-button", label("Open organization"));
      open.type = "button";
      open.addEventListener("click", () => showView("systems", true));
      actions.append(open);
      cards.append(createManagerOrganizationCard({ organization, language, actions, example: true }));
      return cards;
    },
    systems: systemCards,
    calendar: () => {
      const agenda = element("div", "host-calendar calendar-agenda");
      for (const booking of bookings.filter(({ group }) => group !== "past")) {
        const day = element("section", "calendar-agenda__day");
        const items = element("ul");
        items.append(bookingRow(booking, true));
        day.append(element("h4", "", dateLabel.format(booking.arrival)), items);
        agenda.append(day);
      }
      return agenda;
    },
    bookings: () => tabbedView("bookings", label("Bookings"), [
      { id: "today", label: "Today" },
      { id: "upcoming", label: "Upcoming" },
      { id: "past", label: "Past" },
      { id: "cancelled", label: "Cancelled bookings" },
    ], (id) => {
      const records = bookings.filter(({ group }) => group === id);
      if (!records.length) return emptyState(label("No bookings here."));
      const list = element("ul", "booking-list");
      list.append(...records.map((booking) => bookingRow(booking)));
      return list;
    }),
    settings: () => tabbedView("settings", label("Settings"), settingsDefinitions, (id) =>
      id === "organization"
        ? factList([
            [label("Organization"), organization.name],
            [label("Your role"), label("Organization Viewer")],
            [label("Time zone"), "UTC"],
          ])
        : factList([
            [label("Name"), text("משתמש לדוגמה", "Sample user")],
            [label("Email"), demoEmail],
            [label("Role"), label("User")],
            [label("Authenticator"), label("Authenticator is on.")],
          ]),
    ),
    invitations: () => emptyState(label("No organization is waiting for you to join.")),
  };

  function showView(id, focusContent = false) {
    const view = viewDefinitions.find((item) => item.id === id);
    const heading = createManagerSectionHeading({
      title: label(view.label),
      description: view.permission === "read" ? organization.name : undefined,
      icon: icons[id],
    });
    const title = heading.querySelector("h3");
    title.id = `${instance}-title`;
    title.tabIndex = -1;
    content.setAttribute("aria-labelledby", title.id);
    content.replaceChildren(heading, viewContents[id]());
    for (const [name, button] of viewButtons) {
      if (name === id) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    }
    if (focusContent) title.focus();
  }

  for (const { id, label: name } of viewDefinitions) {
    const button = element("button", "manager-button");
    button.type = "button";
    button.dataset.previewSection = id;
    button.setAttribute("aria-controls", content.id);
    button.append(hostUiIcon(icons[id]), element("span", "", label(name)));
    button.addEventListener("click", () => showView(id));
    viewButtons.set(id, button);
    (personalViews.has(id) ? personal : organizationNav).append(button);
  }
  showView("my-systems");
  preview.append(shell);
  root.replaceChildren(preview);
  return { close: () => preview.remove() };
}
