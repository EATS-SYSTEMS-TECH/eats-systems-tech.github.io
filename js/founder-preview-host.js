import { exampleSystems } from "./host-example-systems.js";
import {
  assignmentGuideTitle,
  closeHostGuides,
  openAssignmentGuide,
  openOrganizationGuide,
  openSetupGuide,
  organizationGuideTitle,
  setupGuideTitle,
} from "./host-guides.js";
import { hostText } from "./host-locale.js";
import { clearOrganizationSelector, renderOrganizationSelector } from "./host-org-selector.js";
import { presentTab, renderAccount, renderOrganizationTab } from "./host-settings.js";
import { action, systemGrid, systemsToolbar } from "./host-system-cards.js";
import { hostUiIcon } from "./host-ui-icons.js";
import { infoTip } from "./host-ui.js";
import { allowedSettingsTabs, allowedWorkspaceViews } from "./host-workspace-model.js";
import { createManagerOrganizationCard } from "./manager-organization-card.js";
import { addManagerMore, presentManagerSystems } from "./manager-presentation.js";
import { createManagerSystemCard } from "./manager-system-card.js";
import { createMySystemsRows } from "./my-systems-rows.js";
import { localeDirection } from "./site-locale.js";
import { workspaceText } from "./workspace-copy.js";

// Founders see Host as a member with a plan and one organization sees it: the
// parts of the real page (css/host-manager-theme.css styles both) with sample
// data. Nothing here reads or changes an account.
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

export function mountHostPreview({ root, language = "en" }) {
  const text = (hebrew, english) => workspaceText(language, hebrew, english);
  const label = (english) => hostText(english, {}, language);
  const direction = localeDirection(language);
  const instance = `founder-host-preview-${++previewCount}`;
  const preview = element("div", "founder-preview-host");
  preview.dir = direction;
  preview.lang = language;
  const shell = element("div", "manager-shell host-manager-shell");
  // The page's name for it: the guides open their window inside.
  shell.id = "host-workspace-shell";
  shell.dataset.mode = "workspace";
  const navigation = element("nav", "manager-nav");
  navigation.setAttribute("aria-label", label("Host navigation"));
  const personal = element("div", "manager-personal-navigation");
  const organizationNav = element("div", "manager-organization-area");
  const help = element("div", "manager-help-navigation");
  const organizationPicker = element("div", "org-switcher");
  organizationPicker.id = "workspace-org-switcher";
  personal.append(element("p", "manager-nav-title", label("Personal workspace")));
  organizationNav.append(element("p", "manager-nav-title", label("Organization workspace")), organizationPicker);
  help.append(element("p", "manager-nav-title", text("הסבר", "Help")));
  for (const [title, icon, open] of [
    [setupGuideTitle(), "add", openSetupGuide],
    [assignmentGuideTitle(), "organizations", openAssignmentGuide],
    [organizationGuideTitle(), "info", openOrganizationGuide],
  ]) {
    const button = element("button", "manager-button");
    button.type = "button";
    button.setAttribute("aria-haspopup", "dialog");
    button.append(hostUiIcon(icon), title);
    button.addEventListener("click", open);
    help.append(button);
  }
  navigation.append(personal, organizationNav, help);
  const main = element("div", "manager-main");
  const workspace = element("div", "manager-view");
  const management = element("div");
  management.id = "host-management";
  const content = element("section", "workspace-view-panel");
  content.id = `${instance}-view`;
  content.tabIndex = -1;
  management.append(content);
  workspace.append(management);
  main.append(workspace);
  shell.append(navigation, main);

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
    workspace: { role: "viewer", permissions: samplePermissions },
  };
  const identity = {
    user: { displayName: text("משתמש לדוגמה", "Sample user"), email: demoEmail },
    role: "user",
    mfa: { enrolled: true },
  };
  const now = new Date();
  const bookings = [
    { group: "today", guest: text("אורח לדוגמה א׳", "Sample guest A"), system: systems[0], arrival: dateAt(now, 0), departure: dateAt(now, 2), status: "Confirmed" },
    { group: "upcoming", guest: text("אורחת לדוגמה ב׳", "Sample guest B"), system: systems[0], arrival: dateAt(now, 4), departure: dateAt(now, 6), status: "Confirmed" },
    { group: "past", guest: text("אורח לדוגמה ג׳", "Sample guest C"), system: systems[0], arrival: dateAt(now, -6), departure: dateAt(now, -4), status: "Completed" },
  ];
  const dateLabel = new Intl.DateTimeFormat(language, { dateStyle: "medium", timeZone: "UTC" });
  const viewButtons = new Map();

  // The sample has nothing to read again: Refresh leaves the screen as it is.
  const refresh = () => {};
  const systemsView = {};

  function screen(className, ...parts) {
    const view = element("section", `${className} manager-view`);
    view.append(...parts);
    return view;
  }

  function toolbar(title, ...actions) {
    const bar = element("div", "manager-toolbar");
    bar.append(element("h3", "", label(title)), ...actions);
    return bar;
  }

  const systemCard = (system) => createManagerSystemCard({
    system,
    language,
    actions: document.createDocumentFragment(),
    example: true,
  });

  // [the tabs, the panel of the chosen one]
  function tabbedView(key, title, definitions, render) {
    const tabs = element("div", `workspace-tabs ${key}-tabs`);
    tabs.setAttribute("role", "tablist");
    tabs.setAttribute("aria-label", title);
    const panel = element("div");
    panel.id = `${instance}-${key}-panel`;
    panel.tabIndex = 0;
    panel.setAttribute("role", "tabpanel");
    const buttons = definitions.map(({ id, label: name }) => {
      const button = element("button", "", label(name));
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
    return [tabs, panel];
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
    "my-systems": () => {
      const bar = toolbar("My systems", action("Refresh", refresh, { name: "refresh" }));
      const view = screen("systems-view my-systems", bar, ...createMySystemsRows({
        systems,
        organizations: [organization],
        organizationOf: () => organization.id,
        renderCard: systemCard,
        onOpenOrganization: () => showView("systems", true),
        language,
      }));
      presentManagerSystems({
        view,
        bar,
        onGuide: openSetupGuide,
        count: systems.length,
        organizations: 1,
        language,
        product: "Host",
        state: systemsView,
      });
      return view;
    },
    "my-organizations": () => {
      const cards = element("div", "manager-org-columns");
      const actions = element("div", "manager-org-actions");
      const open = action("Open organization", () => showView("systems", true));
      open.prepend(hostUiIcon("systems"));
      actions.append(open);
      cards.append(createManagerOrganizationCard({ organization, language, actions, example: true }));
      return screen("host-organizations", toolbar("My organizations"), cards);
    },
    systems: () => screen(
      "systems-view organization-systems",
      systemsToolbar(label("To rename a system, rename it in the WIFIGATE app."), refresh),
      systemGrid(systems.map(systemCard)),
    ),
    calendar: () => {
      const agenda = element("div", "host-calendar calendar-agenda");
      for (const booking of bookings.filter(({ group }) => group !== "past")) {
        const day = element("section", "calendar-agenda__day");
        const items = element("ul");
        items.append(bookingRow(booking, true));
        day.append(element("h4", "", dateLabel.format(booking.arrival)), items);
        agenda.append(day);
      }
      return screen("host-agenda", toolbar("Calendar"), agenda);
    },
    bookings: () => {
      const header = element("div", "bookings-header");
      const [tabs, panel] = tabbedView("bookings", label("Bookings"), [
        { id: "today", label: "Today" },
        { id: "upcoming", label: "Upcoming" },
        { id: "past", label: "Past" },
        { id: "cancelled", label: "Cancelled bookings" },
      ], (id) => {
        const records = bookings.filter(({ group }) => group === id);
        if (!records.length) return element("p", "bookings-status", label("No bookings here."));
        const list = element("ul", "booking-list");
        list.append(...records.map((booking) => bookingRow(booking)));
        return list;
      });
      header.append(tabs);
      return screen("host-bookings", toolbar("Bookings"), header, panel);
    },
    settings: () => {
      const view = element("div");
      view.append(...tabbedView("settings", label("Settings"), settingsDefinitions, (id) => {
        const tab = element("div", "manager-organization-workspace");
        if (id === "organization") renderOrganizationTab(tab, { organization });
        else renderAccount(tab, identity);
        presentTab(tab, settingsDefinitions.find((item) => item.id === id), { organizationName: organization.name, refresh });
        return tab;
      }));
      return view;
    },
    invitations: () => {
      const heading = element("div", "view-heading");
      heading.append(
        element("h2", "", label("Organizations waiting for you")),
        infoTip(label("Organizations that asked your verified email to join appear here. Owner and admin roles ask for your authenticator.")),
      );
      return screen(
        "join-view",
        heading,
        element("p", "join-view__status", label("No organization is waiting for you to join.")),
        action("Check again", refresh),
      );
    },
  };

  function showView(id, focusContent = false) {
    content.dataset.workspaceView = id;
    content.setAttribute("aria-label", label(viewDefinitions.find((item) => item.id === id).label));
    content.replaceChildren(viewContents[id]());
    for (const [name, button] of viewButtons) {
      if (name === id) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    }
    more.update();
    if (focusContent) content.focus({ preventScroll: true });
  }

  for (const { id, label: name } of viewDefinitions) {
    const button = element("button", "manager-button");
    button.type = "button";
    button.dataset.previewSection = id;
    button.setAttribute("aria-controls", content.id);
    button.append(hostUiIcon(icons[id]), element("span", "", label(id === "calendar" ? "Organization calendar" : name)));
    button.addEventListener("click", () => showView(id));
    viewButtons.set(id, button);
    (personalViews.has(id) ? personal : organizationNav).append(button);
  }
  // On a phone the menu is a bottom bar; the organization's screens open there.
  const more = addManagerMore(navigation, language);
  preview.append(shell);
  root.replaceChildren(preview);
  renderOrganizationSelector(organization, [organization], () => showView("systems", true));
  showView("my-systems");
  // The guides' last button leads back to My systems.
  const leaveGuide = () => showView("my-systems", true);
  window.addEventListener("host:workspace-view", leaveGuide);
  return {
    close() {
      window.removeEventListener("host:workspace-view", leaveGuide);
      closeHostGuides();
      clearOrganizationSelector();
      preview.remove();
    },
  };
}
