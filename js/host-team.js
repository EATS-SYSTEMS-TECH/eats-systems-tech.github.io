import { hostText, hostLanguage } from "./host-locale.js";
import { node, infoTip } from "./host-ui.js";
import { accessBadge, roleLabel } from "./host-role-badge.js";
import { readHostPages } from "./host-pages.js";
import { can, organizationRole } from "./host-permissions.js";
import {
  chooseInvitationRole,
  renderOwnerMembershipInvitations,
} from "./host-membership-invitations.js";
import { openSystemDialog, changeTracker } from "./host-system-cards.js";
import { initial } from "./host-org-selector.js";
import { managerUiIcon } from "./manager-ui-icons.js";
import { createOrganizationRoleMatrix } from "./role-guide.js";
import { workspaceText } from "./workspace-copy.js";

// Settings → Team (the owner: members:write), as Manager's organization
// people: how many people each role has, a search, one card per role, the
// invitations and what each role may do. Each person has a role and access
// the owner can change; new people join only through an invitation (below
// the cards). The signed-in person's own row has no Change: another owner
// changes their role.
const roles = ["owner", "admin", "staff", "viewer"];
const refusals = {
  LAST_OWNER_PROTECTED: "At least one active owner must remain.",
  MEMBER_NOT_FOUND: "This person is no longer in the organization.",
  SELF_ACCESS_PROTECTED: "You can't change your own role or access.",
};

const sameEmail = (a, b) =>
  typeof a === "string" &&
  typeof b === "string" &&
  a.trim().toLowerCase() === b.trim().toLowerCase();

const t = (he, en) => workspaceText(hostLanguage, he, en);

// Manager's words and icon for each role. An owner is added from the
// invitation's own list of roles, never from a shortcut.
export const roleIcon = (role) =>
  managerUiIcon(
    { owner: "founder", admin: "admin", viewer: "viewer" }[role] ?? "people",
  );
const roleCards = () => [
  {
    role: "owner",
    title: t("בעל הארגון", "Organization owner"),
    tile: t("בעל הארגון", "Organization owner"),
  },
  {
    role: "admin",
    title: t("מנהלי הארגון", "Organization admins"),
    tile: t("מנהלי ארגון", "Organization admins"),
    add: t("הוספת מנהל", "Add admin"),
  },
  {
    role: "staff",
    title: t("צוות הארגון", "Organization staff"),
    tile: t("צוות הארגון", "Organization staff"),
    add: t("הוספת צוות", "Add staff"),
  },
  {
    role: "viewer",
    title: t("צופים בארגון", "Organization viewers"),
    tile: t("צופים בארגון", "Organization viewers"),
    add: t("הוספת צופה", "Add viewer"),
  },
];

// context: {user, email (the signed-in person's), organization, isCurrent,
// onChanged()}. Returns the page's main action, for its heading.
export async function renderTeam(panel, context) {
  const { user, organization } = context;
  const ownEmail = context.email ?? user?.email;
  const base = `/api/v1/organizations/${encodeURIComponent(organization.id)}`;
  const section = node("section", undefined, {
    "aria-label": "Team",
    class: "team-view manager-organization-people-panel",
  });
  section.append(node("h3", hostText("Team")));
  panel.append(section);
  const { items } = await readHostPages(
    user,
    `${base}/members`,
    context.isCurrent,
  );
  if (!context.isCurrent()) return;
  const manage = can(organization, "members:write");
  const known = items.filter((member) => typeof member?.email === "string");
  const cards = roleCards();
  // A role this page does not know yet still shows its people.
  for (const role of new Set(known.map((member) => member.role)))
    if (!roles.includes(role))
      cards.push({ role, title: roleLabel(role), tile: roleLabel(role) });
  const invite = (role) => chooseInvitationRole(panel, role);

  const metrics = node("div", undefined, {
    class: "manager-organization-metrics manager-people-metrics",
  });
  const people = node("div", undefined, { class: "manager-organization-people" });
  for (const { role, title, tile, add } of cards) {
    const members = known.filter((member) => member.role === role);
    const column = node("section", undefined, {
      class: "manager-organization-person-column",
      "data-organization-role": role,
    });
    column.setAttribute("aria-label", title);
    const head = node("div", undefined, { class: "manager-people-card-head" });
    const icon = node("span", undefined, { class: "manager-people-role-icon" });
    icon.append(roleIcon(role));
    head.append(
      icon,
      node("h3", title),
      node("span", String(members.length), { class: "manager-organization-people-count" }),
    );
    if (manage && add) {
      const button = node("button", undefined, {
        type: "button",
        class: "manager-button manager-people-add",
        title: add,
      });
      button.append(managerUiIcon("add"), node("span", add));
      button.addEventListener("click", () => invite(role));
      head.append(button);
    }
    const list = node("div", undefined, { class: "manager-people-list" });
    if (!members.length) list.append(emptyRole(role, manage && Boolean(add)));
    for (const member of members) list.append(memberRow(member));
    const noMatches = node("p", t("לא נמצאו אנשים מתאימים", "No matching people"), {
      class: "manager-muted manager-organization-search-empty",
      hidden: "",
    });
    list.append(noMatches);
    column.append(head, list);
    people.append(column);

    const metric = node("button", undefined, {
      type: "button",
      class: "manager-button manager-organization-metric",
      "data-people-role": role,
    });
    metric.append(
      roleIcon(role),
      node("strong", String(members.length)),
      node("span", tile),
    );
    metric.addEventListener("click", () => {
      column.tabIndex = -1;
      column.focus({ preventScroll: true });
      column.scrollIntoView({ block: "start", behavior: "auto" });
    });
    metrics.append(metric);
  }
  const directory = node("div", undefined, { class: "manager-organization-directory" });
  directory.append(people);
  const body = node("div", undefined, { class: "manager-organization-people-body" });
  body.append(...searchPeople(people), directory);
  section.append(metrics, body);

  function memberRow(member) {
    const row = node("div", undefined, {
      class: "manager-organization-person",
      "data-member-email": member.email,
    });
    const avatar = node("span", initial(member.displayName || member.email), {
      class: "manager-organization-person-avatar",
      "aria-hidden": "true",
    });
    if (member.role === "owner") {
      row.dataset.owner = "true";
      avatar.replaceChildren(roleIcon("owner"));
    }
    const who = node("div", undefined, { class: "manager-member-details" });
    if (member.displayName)
      who.append(node("bdi", member.displayName, { class: "manager-member-name" }));
    who.append(node("strong", member.email, { dir: "ltr" }));
    const own = sameEmail(member.email, ownEmail);
    if (own) who.append(node("span", t("אתם", "You"), { class: "manager-people-you" }));
    // The card names the role, and access is said only where it is not open.
    if ((member.status ?? "active") !== "active") who.append(accessBadge(member.status));
    row.append(avatar, who);
    if (manage && own) {
      row.dataset.self = "true";
      row.append(
        infoTip(hostText("Another owner can change your role or access.")),
      );
    } else if (manage) {
      const change = node("button", hostText("Change"), {
        type: "button",
        class: "manager-button",
        "aria-label": hostText("Change {p0}", { p0: member.email }),
      });
      change.addEventListener("click", () => edit(member, change));
      row.append(change);
    }
    return row;
  }

  function edit(member, trigger) {
    const tracker = changeTracker({
      user,
      isCurrent: context.isCurrent,
      onChanged: () => context.onChanged(),
    });
    openSystemDialog({
      container: section,
      trigger,
      title: hostText("Change {p0}", { p0: member.email }),
      submitLabel: hostText("Save"),
      build(form) {
        const roleGroup = node("fieldset", undefined, { class: "choice-list" });
        roleGroup.append(node("legend", hostText("Role")));
        for (const role of roles) {
          const choice = node("label", undefined, { class: "choice" });
          const radio = node("input", undefined, {
            type: "radio",
            name: "role",
            value: role,
          });
          radio.checked = member.role === role;
          choice.append(
            radio,
            node("span", roleLabel(role), { class: "choice__name" }),
          );
          roleGroup.append(choice);
        }
        const accessGroup = node("fieldset", undefined, {
          class: "choice-list",
        });
        accessGroup.append(node("legend", hostText("Access")));
        for (const [value, label] of [
          ["active", "Active"],
          ["blocked", "Blocked"],
        ]) {
          const choice = node("label", undefined, { class: "choice" });
          const radio = node("input", undefined, {
            type: "radio",
            name: "status",
            value,
          });
          radio.checked = (member.status ?? "active") === value;
          choice.append(
            radio,
            node("span", hostText(label), { class: "choice__name" }),
          );
          accessGroup.append(choice);
        }
        form.append(roleGroup, accessGroup);
      },
      onClosed: () => tracker.closed(),
      submit: ({ data, status }) => {
        const role = data.get("role");
        const access = data.get("status");
        if (role === member.role && access === member.status) return true;
        return tracker.run({
          path: `${base}/members`,
          body: { email: member.email, role, status: access },
          status,
          onRefused: (error) => {
            if (!refusals[error?.code]) return false;
            status.textContent = hostText(refusals[error.code]);
            return true;
          },
        });
      },
    });
  }
  await renderOwnerMembershipInvitations({
    container: panel,
    user,
    organization,
    isCurrent: context.isCurrent,
  });
  if (!context.isCurrent()) return;
  // What each role can do, last in the team view.
  panel.append(roleMatrix(organization));
  return manage
    ? { label: t("הזמנה לארגון", "Invite to organization"), icon: "add", run: () => invite() }
    : undefined;
}

// A role nobody has yet: who will appear here, and when.
function emptyRole(role, invitable) {
  const empty = node("div", undefined, { class: "manager-people-role-empty" });
  empty.append(
    roleIcon(role),
    node("strong", t("עדיין אין אנשים בתפקיד הזה", "No people in this role yet")),
    node(
      "p",
      invitable
        ? t("כשתזמינו אנשים והם יאשרו, הם יופיעו כאן.", "Invite someone to this role. They will appear here after accepting.")
        : t("אנשים שיצטרפו בתפקיד הזה יופיעו כאן.", "People who join in this role will appear here."),
    ),
  );
  return empty;
}

// Manager's search in the organization's people: by email or name.
function searchPeople(people) {
  const label = t("חיפוש באנשי הארגון", "Search organization people");
  const search = node("label", undefined, { class: "manager-organization-search" });
  const input = node("input", undefined, { type: "search" });
  input.placeholder = t("חיפוש לפי אימייל", "Search by email");
  input.setAttribute("aria-label", label);
  const field = node("span", undefined, { class: "manager-people-search-field" });
  field.append(managerUiIcon("search"), input);
  search.append(node("span", label), field);
  const status = node("p", "", {
    class: "manager-organization-search-status",
    role: "status",
    "aria-live": "polite",
  });
  input.addEventListener("input", () => {
    const term = input.value.trim().toLowerCase();
    let total = 0;
    let shown = 0;
    for (const column of people.children) {
      const rows = [...column.querySelectorAll("[data-member-email]")];
      for (const row of rows)
        row.hidden = !row
          .querySelector(".manager-member-details")
          .textContent.toLowerCase()
          .includes(term);
      const visible = rows.filter((row) => !row.hidden).length;
      total += rows.length;
      shown += visible;
      column.querySelector(".manager-organization-search-empty").hidden =
        !term || visible > 0;
      const empty = column.querySelector(".manager-people-role-empty");
      if (empty) empty.hidden = Boolean(term);
    }
    status.textContent = term
      ? t("מוצגים {count} מתוך {total} אנשים", "Showing {count} of {total} people")
          .replace("{count}", shown)
          .replace("{total}", total)
      : "";
  });
  return [search, status];
}

// What each role may do. The table names each role with the icon of its card,
// and says what its parts are: a phone lays its rows out as a grid.
function roleMatrix(organization) {
  const matrix = createOrganizationRoleMatrix({
    product: "host",
    language: hostLanguage,
    role: organizationRole(organization),
  });
  matrix
    .querySelectorAll(".role-guide-matrix__role > :first-child")
    .forEach((badge, index) => badge.replaceChildren(roleIcon(roles[index])));
  for (const [selector, role] of [
    ["table", "table"],
    ["thead, tbody", "rowgroup"],
    ["tr", "row"],
    ["thead th", "columnheader"],
    ["tbody th", "rowheader"],
    ["td", "cell"],
  ])
    matrix
      .querySelectorAll(selector)
      .forEach((part) => part.setAttribute("role", role));
  return matrix;
}
