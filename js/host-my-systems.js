import { mountSystemPages } from "./system-pages.js";
import { createMySystemsRows } from "./my-systems-rows.js";
import { systemsEmptyCopy } from "./systems-empty-copy.js";
import { presentManagerSystems } from "./manager-presentation.js";
import { openSetupGuide } from "./host-guides.js";
import { hostText, hostLanguage } from "./host-locale.js";
import { node, nameBlock } from "./host-ui.js";
import { readHostPages } from "./host-pages.js";
import {
  readSystem,
  systemMessage,
  systemCard,
  organizationBadge,
  notLinkedBadge,
  iconSrc,
  action,
  emptyState,
  openSystemDialog,
  bookingsRefusal,
  changeTracker,
  organizationChoices,
} from "./host-system-cards.js";

// My systems: the Host plan holder's own systems, added from the WIFIGATE
// app. From here a system is linked to an organization where the person is
// an owner or admin, moved to another one, unlinked, or removed (only while
// not linked). Dropping its card on another row asks the same questions.
// Organization members without a plan never reach this screen or its routes.
const mine = "/api/v1/me/systems";

export async function readMySystems(user, isCurrent) {
  const { items } = await readHostPages(user, mine, isCurrent);
  return items
    .map(readSystem)
    .filter((system) => system && system.status === "active");
}

// Organizations a system can be linked to: active memberships whose
// workspace allows adding systems (owner and admin).
export const linkTargets = (organizations) =>
  organizations.filter((organization) =>
    organization.workspace?.permissions?.includes("systems:write"),
  );

// A target whose service is paused takes no systems for now: it stays in the
// list, disabled, with this reason in its ⓘ.
export const serviceBlocked = (organization) =>
  organization.workspace?.service?.available === false
    ? "Service is unavailable for this organization right now."
    : undefined;

const openTargets = (organizations) =>
  linkTargets(organizations).filter((organization) => !serviceBlocked(organization));

const dialogClosed = (dialog) =>
  new Promise((resolve) => dialog.addEventListener("close", resolve, { once: true }));

// Why Link is disabled on a card, or undefined when it can be used.
function linkBlocked(organizations) {
  const targets = linkTargets(organizations);
  if (!targets.length)
    return "Only an owner or admin of an organization can link systems to it.";
  if (targets.every(serviceBlocked))
    return "Service is unavailable right now for the organizations you can link to.";
  return undefined;
}

// The compact list in the sidebar: every system with its organization badge
// or "Not linked". A row opens My systems on that card.
export function renderSidebarSystems(systems, onSelect) {
  const list = document.getElementById("host-my-systems-list");
  if (!list) return;
  list.parentNode.querySelector(":scope > .system-pages")?.remove();
  const { controls } = mountSystemPages(list, systems, (system) => {
    const row = node("li");
    const button = node("button", undefined, {
      type: "button",
      class: "sidebar-system",
      "data-system-id": system.id,
    });
    const text = node("span", undefined, { class: "sidebar-system__text" });
    text.append(
      nameBlock("span", system.name, { class: "sidebar-system__name" }),
      system.linkedOrganization
        ? organizationBadge(system.linkedOrganization.name)
        : notLinkedBadge(),
    );
    button.append(
      node("img", undefined, {
        src: iconSrc(system),
        alt: "",
        width: "28",
        height: "28",
        class: "sidebar-system__icon",
      }),
      text,
    );
    button.addEventListener("click", () => onSelect(system.id));
    row.append(button);
    return row;
  }, hostLanguage);
  if (!controls.hidden) list.after(controls);
}

// `context`: {user, isCurrent, organizations, read, retry(), onChanged(focusId),
// openBookings(organizationId), canOpenBookings(organizationId)}. `read`
// returns the systems (cached by the workspace for this load).
export async function renderMySystems(panel, context) {
  const section = node("section", undefined, {
    "aria-label": "My systems",
    class: "systems-view my-systems manager-view",
  });
  panel.append(section);
  const toolbar = node("div", undefined, { class: "manager-toolbar" });
  const refresh = action("Refresh", async (button) => {
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    try {
      await context.retry();
    } finally {
      button.disabled = false;
      button.removeAttribute("aria-busy");
    }
  }, { name: "refresh" });
  toolbar.append(node("h3", hostText("My systems")), refresh);
  section.append(toolbar);
  let systems;
  try {
    systems = await context.read();
  } catch (error) {
    if (!context.isCurrent()) return;
    // A read that fails is one sentence and one action here.
    section.append(readFailure(error, context));
    return;
  }
  if (!context.isCurrent()) return;
  if (!systems.length) {
    const copy = systemsEmptyCopy(document.documentElement.lang);
    const empty = node("section", undefined, { class: "manager-empty manager-empty-systems" });
    empty.append(node("h4", copy.title), node("p", copy.description));
    section.append(empty);
  }
  const organizations = context.organizations ?? [];
  const language = hostLanguage;
  // The same rows as WIFIGATE Manager: one per organization, then no organization.
  const targets = new Set(openTargets(organizations));
  const rows = createMySystemsRows({
    systems,
    organizations,
    organizationOf: (system) => system.linkedOrganization?.id ?? null,
    renderCard: (system) => card(section, system, context),
    onOpenOrganization: context.openOrganization ? (org) => context.openOrganization(org.id) : undefined,
    canMoveTo: (org) => !org || targets.has(org),
    onMoveSystem: (system, org, element) =>
      dialogClosed(
        !org
          ? unlink(section, system, element, context)
          : system.linkedOrganization
            ? move(section, system, element, context, org)
            : link(section, system, element, context, org),
      ),
    closedRowText: (org) =>
      hostText(serviceBlocked(org) ?? "Only an owner or admin of an organization can link systems to it."),
    language,
  });
  for (const row of rows) section.append(row);
  // Manager's heading with its drawing, search and views. A change here builds
  // the page again; the panel keeps the chosen view and the search text.
  presentManagerSystems({
    view: section,
    bar: toolbar,
    onGuide: openSetupGuide,
    count: systems.length,
    organizations: organizations.length,
    language,
    product: "Host",
    state: (panel.systemsView ??= {}),
  });
}

function readFailure(error, context) {
  // The plan ended since the page opened: a local refusal, the rest of Host
  // stays open, and Check again reads the access afresh.
  if (error?.code === "HOST_PLAN_REQUIRED") {
    const check = node("button", hostText("Check again"), { type: "button" });
    check.addEventListener("click", () =>
      window.dispatchEvent(new CustomEvent("platform:refresh")),
    );
    return emptyState(hostText("My systems needs an active Host plan."), {
      action: check,
    });
  }
  const verify = error?.code === "TOTP_REQUIRED";
  const button = node(
    "button",
    hostText(verify ? "Verify authenticator" : "Try again"),
    { type: "button" },
  );
  button.addEventListener("click", () =>
    verify
      ? window.dispatchEvent(new CustomEvent("host:totp-required"))
      : context.retry(),
  );
  return emptyState(systemMessage(error), { action: button });
}

function card(section, system, context) {
  const linked = system.linkedOrganization;
  const elsewhere = openTargets(context.organizations ?? []).some(
    (organization) => organization.id !== linked?.id,
  );
  const actions = linked
    ? [
        ...(elsewhere
          ? [
              action(
                "Move to another organization",
                (button) => move(section, system, button, context),
                { name: "move" },
              ),
            ]
          : []),
        action("Unlink", (button) => unlink(section, system, button, context), {
          variant: "danger",
          name: "unlink",
        }),
      ]
    : [
        action(
          "Link to organization",
          (button) => link(section, system, button, context),
          { name: "link", blocked: linkBlocked(context.organizations) },
        ),
        action("Remove", (button) => remove(section, system, button, context), {
          variant: "danger",
          name: "remove",
        }),
      ];
  return systemCard(system, {
    badges: [linked ? organizationBadge(linked.name) : notLinkedBadge()],
    actions,
  });
}

// `to` is the organization whose row the card was dropped on; without it the
// person chooses one here.
function link(section, system, trigger, context, to) {
  const tracker = changeTracker(context);
  return openSystemDialog({
    container: section,
    trigger,
    title: to
      ? hostText("Link {p0} to {p1}?", { p0: system.name, p1: to.name })
      : hostText("Link {p0} to an organization", { p0: system.name }),
    text: to
      ? hostText("Its bookings and guest links then belong to {p0}.", { p0: to.name })
      : hostText(
          "Its bookings and guest links then belong to the organization you choose.",
        ),
    submitLabel: hostText("Link"),
    build: to
      ? undefined
      : (form) =>
          organizationChoices(form, linkTargets(context.organizations), {
            blocked: serviceBlocked,
          }),
    onClosed: () => tracker.closed(system.id),
    submit({ data, status }) {
      const organizationId = to?.id ?? data.get("organizationId");
      if (!organizationId) return false;
      return tracker.run({
        path: `${mine}/${encodeURIComponent(system.id)}/link`,
        body: { version: system.version, organizationId },
        status,
      });
    },
  });
}

// The refusal every unlink can meet: bookings still use the system.
const leaveRefused = (system, context, { status, extra, close, settle }) => (error) =>
  bookingsRefusal(error, {
    status,
    extra,
    close,
    settle,
    title: hostText("Can't unlink {p0} yet", { p0: system.name }),
    system,
    organization: system.linkedOrganization,
    openBookings: context.openBookings,
    canOpenBookings: context.canOpenBookings,
  });

function unlink(section, system, trigger, context) {
  const organization = system.linkedOrganization;
  const tracker = changeTracker(context);
  return openSystemDialog({
    container: section,
    trigger,
    danger: true,
    title: hostText("Unlink {p0} from {p1}?", {
      p0: system.name,
      p1: organization.name,
    }),
    text: hostText(
      "It leaves the organization's systems. Guests who already have a link can still enter until their stay ends.",
    ),
    submitLabel: hostText("Unlink"),
    onClosed: () => tracker.closed(system.id),
    submit: (dialog) =>
      tracker.run({
        path: `${mine}/${encodeURIComponent(system.id)}/unlink`,
        body: { version: system.version },
        status: dialog.status,
        onRefused: leaveRefused(system, context, dialog),
      }),
  });
}

// From one organization to another. The server links only a system that is in
// no organization, so this is an unlink and then a link. When the second one
// fails the dialog says where the system is now, and its button tries only
// the link again.
function move(section, system, trigger, context, to) {
  const from = system.linkedOrganization;
  const tracker = changeTracker(context);
  const path = `${mine}/${encodeURIComponent(system.id)}`;
  let unlinked;
  return openSystemDialog({
    container: section,
    trigger,
    title: to
      ? hostText("Move {p0} to {p1}?", { p0: system.name, p1: to.name })
      : hostText("Move {p0} to another organization", { p0: system.name }),
    text: hostText(
      "It leaves {p0}. Guests who already have a link can still enter until their stay ends.",
      { p0: from.name },
    ),
    submitLabel: hostText("Move"),
    build: to
      ? undefined
      : (form) =>
          organizationChoices(
            form,
            linkTargets(context.organizations).filter((organization) => organization.id !== from.id),
            { blocked: serviceBlocked },
          ),
    onClosed: () => tracker.closed(system.id),
    async submit(dialog) {
      const { data, status, extra } = dialog;
      const organizationId = to?.id ?? data.get("organizationId");
      if (!organizationId) return false;
      if (!unlinked) {
        await tracker.run({
          path: `${path}/unlink`,
          body: { version: system.version },
          status,
          onSaved: (result) => {
            unlinked = result.system;
          },
          onRefused: leaveRefused(system, context, dialog),
        });
        if (!unlinked) return false;
      }
      const linked = await tracker.run({
        path: `${path}/link`,
        body: { version: unlinked.version, organizationId },
        status,
      });
      if (!linked)
        extra.replaceChildren(
          node(
            "p",
            hostText(
              "{p0} is in no organization now. Try again, or close and link it later.",
              { p0: system.name },
            ),
          ),
        );
      return linked;
    },
  });
}

function remove(section, system, trigger, context) {
  const tracker = changeTracker(context);
  openSystemDialog({
    container: section,
    trigger,
    danger: true,
    title: hostText("Remove {p0} from My systems?", { p0: system.name }),
    text: hostText("You can add it again from the WIFIGATE app."),
    submitLabel: hostText("Remove"),
    onClosed: () => tracker.closed(),
    submit: ({ status }) =>
      tracker.run({
        path: `${mine}/${encodeURIComponent(system.id)}/remove`,
        body: { version: system.version },
        status,
      }),
  });
}
