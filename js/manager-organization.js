import { workspaceText } from "./workspace-copy.js";
import {
  createOrganizationLogo,
  hasOrganizationLogo,
} from "./manager-organization-card.js";
import { managerUiIcon } from "./manager-ui-icons.js";
import { createManagerSectionHeading } from "./manager-section-heading.js";
import {
  createOrganizationRoleCard,
  createOrganizationRoleMatrix,
  sharedOrganizationRole,
} from "./role-guide.js";

// Invitations keep the legacy names the API accepted before the shared roles,
// so admin and staff invitations work against either API version.
const organizationRoleIcon = (role) => managerUiIcon({ owner: "founder", staff: "people" }[role] ?? role);
const invitationRole = {
  admin: "organization-admin",
  staff: "organization-user",
  viewer: "viewer",
};

const node = (tag, text, className) => {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
};
const trash =
  '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7M14 10v7"/></svg>';
// Scoped to the mounted dashboard and organization, never shared across accounts
// or persisted to browser storage. Refreshing after an edit preserves context.
const disclosureStates = new WeakMap();

/** Normalize locally before transmission: no metadata, external image URL or active format. */
export async function prepareOrganizationLogo(file) {
  if (
    !file ||
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > 5 * 1024 * 1024
  )
    throw new Error("INVALID_ORGANIZATION_LOGO");
  const image = await createImageBitmap(file).catch(() => {
    throw new Error("INVALID_ORGANIZATION_LOGO");
  });
  try {
    if (!image.width || !image.height || image.width * image.height > 20000000)
      throw new Error("INVALID_ORGANIZATION_LOGO");
    for (const size of [256, 192, 128, 96]) {
      const canvas = document.createElement("canvas");
      const ratio = Math.min(size / image.width, size / image.height, 1);
      canvas.width = Math.max(1, Math.round(image.width * ratio));
      canvas.height = Math.max(1, Math.round(image.height * ratio));
      canvas
        .getContext("2d")
        .drawImage(image, 0, 0, canvas.width, canvas.height);
      const result = canvas.toDataURL("image/png");
      if (result.length <= 32022) return result;
    }
    throw new Error("INVALID_ORGANIZATION_LOGO");
  } finally {
    image.close();
  }
}

export async function renderManagerOrganization({
  root,
  path,
  api,
  language,
  user,
  dialogs,
  ensureRecent,
  run,
  onRefresh,
  onBack,
  onSectionChange = () => {},
  partitioned = false,
  errorText,
  isCurrent,
}) {
  const t = (he, en) => (workspaceText(language, he, en));
  const detail = await api(path);
  if (!isCurrent()) return null;
  const { organization: org, permissions, owner } = detail;
  // The roles this person may give and take away. A server from before the
  // role permissions of 2026-12-25 does not list them: there whoever manages
  // people gives every role.
  const grantable = permissions.managePeople ? permissions.grantableRoles ?? ["admin", "staff", "viewer"] : [];
  // Older API responses count staff and viewers together as users.
  const counts = {
    ...detail.counts,
    staff: detail.counts?.staff ?? detail.counts?.users,
    viewers: detail.counts?.viewers ?? 0,
  };
  const all = async (suffix) => {
    const items = [],
      seen = new Set();
    let cursor;
    do {
      const row = await api(
        path +
          suffix +
          "?limit=100" +
          (cursor ? "&cursor=" + encodeURIComponent(cursor) : ""),
      );
      items.push(...row.items);
      cursor = row.nextCursor;
      if ((cursor && seen.has(cursor)) || items.length > 10000)
        throw new Error("LIST_LIMIT");
      if (cursor) seen.add(cursor);
    } while (cursor);
    return items;
  };
  const [members, invitations] = await Promise.all([
    all("/members"),
    permissions.managePeople ? all("/invitations") : [],
  ]);
  if (!isCurrent()) return null;
  const roleOf = (member) => sharedOrganizationRole(member.role);
  // The server's legacy administrator total includes the owner. The people
  // directory uses four disjoint roles, counted from the loaded memberships.
  counts.owners = owner ? 1 : 0;
  for (const [key, role] of [["administrators", "admin"], ["staff", "staff"], ["viewers", "viewer"]]) {
    counts[key] = members.filter(m => m.status === "active" && roleOf(m) === role && m.uid !== owner?.uid).length;
  }
  const ownRole =
    owner?.uid === user.uid
      ? "owner"
      : sharedOrganizationRole(detail.role) ??
        roleOf(members.find((m) => m.uid === user.uid && m.status === "active") ?? {});
  const section = node("section", undefined, "manager-organization-workspace");
  if (!path.startsWith("/admin/") && ownRole) {
    document.body.dataset.organizationRole = ownRole ?? "";
    const roleCard = createOrganizationRoleCard({
        product: "manager",
        language,
        role: ownRole,
        organizationName: org.name,
      });
    if (partitioned) roleCard.dataset.organizationSection = "settings";
    section.append(roleCard);
  }
  if (!disclosureStates.has(root)) disclosureStates.set(root, new Map());
  const states = disclosureStates.get(root);
  const stateKey = user.uid + ":" + path + ":" + org.id;
  if (!states.has(stateKey)) states.set(stateKey, {});
  const state = states.get(stateKey);
  const disclosure = (key, title, open = false) => {
    const details = node(
      "details",
      undefined,
      "dashboard-examples manager-organization-disclosure",
    );
    details.dataset.organizationDisclosure = key;
    details.dataset.organizationSection = key === "branding" ? "settings" : "people";
    details.open = state[key] ?? open;
    details.append(node("summary", title));
    details.addEventListener("toggle", () => {
      state[key] = details.open;
    });
    return details;
  };
  const branding = partitioned ? node("section", undefined, "manager-settings-brand-card") : disclosure(
    "branding",
    t("פרטי הארגון והלוגו", "Organization details and logo"),
  );
  if (partitioned) {
    branding.dataset.organizationSection = "settings";
    const brandHeading = node("div", undefined, "manager-settings-card-heading");
    brandHeading.append(managerUiIcon("organizations"), node("h4", t("לוגו הארגון", "Organization logo")));
    branding.append(brandHeading, node("p", t("כך הארגון שלכם מזוהה באתר וברשימות הארגונים.", "How your organization appears in its workspace and organization lists."), "manager-settings-card-description"));
  }
  const brandingBody = node(
    "div",
    undefined,
    "manager-organization-branding-body",
  );
  branding.append(brandingBody);
  const peopleDisclosure = partitioned ? node("section", undefined, "manager-organization-people-panel") : disclosure(
    "people",
    t("אנשי הארגון", "Organization people"),
  );
  if (partitioned) peopleDisclosure.dataset.organizationSection = "people";
  if (
    !partitioned &&
    Number.isSafeInteger(counts.administrators) &&
    Number.isSafeInteger(counts.staff) &&
    Number.isSafeInteger(counts.viewers)
  )
    peopleDisclosure
      .querySelector("summary")
      .append(
        node(
          "span",
          String(counts.owners + counts.administrators + counts.staff + counts.viewers),
          "manager-organization-people-count",
        ),
      );
  const peopleBody = node("div", undefined, "manager-organization-people-body");
  peopleDisclosure.append(peopleBody);
  const button = (text, action, cls = "") => {
    const b = node("button", text, "manager-button " + cls);
    b.type = "button";
    b.addEventListener("click", () => void run(action, b));
    return b;
  };
  const back = button(
    t("כל הארגונים", "All organizations"),
    onBack,
    "manager-organization-back",
  );
  const header = node("div", undefined, "manager-organization-header");
  if (partitioned) header.dataset.organizationSection = "settings";
  const artwork = createOrganizationLogo(
    org,
    language,
    "manager-organization-logo",
  );
  const validLogo = hasOrganizationLogo(org);
  const identity = node("div", undefined, "manager-organization-identity");
  identity.append(
    node(
      "span",
      partitioned ? t("הגדרות הארגון", "Organization settings") : t("סביבת הארגון", "Organization workspace"),
      "manager-eyebrow",
    ),
    node("h2", org.name),
    node(
      "p",
      partitioned
        ? t("שם הארגון, הלוגו והרשאות התפקיד שלכם", "Organization name, logo and your role permissions")
        : permissions.managePeople
        ? t(
            "ניהול האנשים והמערכות של הארגון",
            "Manage your organization’s people and systems",
          )
        : t(
            "גישה למערכות הארגון ולסביבת הניהול שלהן",
            "Access your organization’s systems and their workspaces",
          ),
    ),
  );
  const organizationTitle = identity.querySelector("h2");
  const nameRow = node("div", undefined, "manager-organization-name-row");
  organizationTitle.replaceWith(nameRow); nameRow.append(organizationTitle);
  if (permissions.manageLogo) {
    const editName = button("", async () => {
      const saved = await dialogs.form({
        title: t("שינוי שם הארגון", "Rename organization"),
        message: t("השם המעודכן יופיע לכל אנשי הארגון ובכל רשימות הארגונים.", "The updated name will appear for all organization members and in organization lists."),
        fields: [["name", t("שם הארגון", "Organization name")]],
        initialValues: { name: org.name },
        submitLabel: t("שמירת השם", "Save name"), errorText,
        onSubmit: async (values) => {
          if (!isCurrent()) throw new Error("CANCELLED");
          const name = values.name.trim();
          if (!name || name.length > 100) throw new Error("INVALID_REQUEST");
          if (name === org.name) return;
          await ensureRecent();
          if (!isCurrent()) throw new Error("CANCELLED");
          await api(path + "/name", "POST", { name, expectedVersion: org.version });
        },
      });
      if (saved && isCurrent()) await onRefresh();
    }, "manager-organization-rename");
    editName.setAttribute("aria-label", t("שינוי שם הארגון", "Rename organization"));
    editName.title = t("שינוי שם הארגון", "Rename organization");
    editName.innerHTML = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 5 4 4M4 20l4-1L20 7a2.8 2.8 0 0 0-4-4L4 15z"/></svg>';
    nameRow.append(editName);
  }
  const ownerLine = node("p", undefined, "manager-organization-owner-line");
  const ownerEmail = node("span", owner?.email ?? t("לא זמין", "Unavailable"));
  ownerEmail.dir = "ltr";
  ownerLine.append(
    node("span", t("בעל הארגון", "Organization owner")),
    ownerEmail,
  );
  brandingBody.append(ownerLine);
  const headerActions = node("div", undefined, "manager-organization-header-actions");
  headerActions.append(back);
  if (permissions.managePeople === true && !partitioned) {
    const manage = button(t("ניהול ארגון", "Manage organization"), () => {
      if (!isCurrent()) return;
      onSectionChange("people");
      for (const fold of [branding, peopleDisclosure]) {
        fold.open = true;
        state[fold.dataset.organizationDisclosure] = true;
      }
      peopleDisclosure.querySelector("summary").focus({ preventScroll: true });
      peopleDisclosure.scrollIntoView({ block: "start", behavior: "auto" });
    }, "primary manager-organization-manage");
    headerActions.append(manage);
  }
  header.append(artwork, identity, headerActions);
  if (permissions.manageLogo) {
    const tools = node("div", undefined, "manager-organization-brand-actions");
    const input = node("input");
    input.type = "file";
    input.accept = "image/png,image/jpeg,image/webp";
    input.hidden = true;
    input.setAttribute("aria-label", t("בחירת קובץ לוגו", "Choose logo file"));
    const upload = button(
      validLogo
        ? t("החלפת לוגו", "Change logo")
        : t("העלאת לוגו", "Upload logo"),
      () => input.click(),
    );
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      input.value = "";
      if (!file) return;
      void run(async () => {
        const dataUrl = await prepareOrganizationLogo(file);
        if (!isCurrent()) return;
        const preview = node(
            "div",
            undefined,
            "manager-organization-logo-preview",
          ),
          image = node("img");
        image.src = dataUrl;
        image.alt = t("תצוגה מקדימה של הלוגו", "Logo preview");
        preview.append(image);
        const saved = await dialogs.form({
          title: t("עדכון לוגו הארגון", "Update organization logo"),
          message: t(
            "כך הלוגו יוצג בסביבת הארגון.",
            "This logo will appear in your organization workspace.",
          ),
          content: preview,
          fields: [],
          submitLabel: t("שמירת לוגו", "Save logo"),
          errorText,
          onSubmit: async () => {
            if (!isCurrent()) throw new Error("CANCELLED");
            await ensureRecent();
            await api(path + "/logo", "POST", {
              logoDataUrl: dataUrl,
              expectedVersion: org.version,
            });
          },
        });
        if (saved && isCurrent()) await onRefresh();
      }, upload);
    });
    tools.append(
      input,
      upload,
      node(
        "small",
        t("PNG, JPG או WebP · עד 5 MB", "PNG, JPG or WebP · up to 5 MB"),
      ),
    );
    if (validLogo)
      tools.append(
        button(t("הסרת לוגו", "Remove logo"), async () => {
          if (
            !(await dialogs.confirm(
              t("להסיר את לוגו הארגון?", "Remove the organization logo?"),
            ))
          )
            return;
          await ensureRecent();
          await api(path + "/logo", "POST", {
            logoDataUrl: null,
            expectedVersion: org.version,
          });
          await onRefresh();
        }),
      );
    brandingBody.append(tools);
  }
  if (partitioned) {
    header.classList.add("manager-settings-identity");
    brandingBody.prepend(artwork);
    branding.prepend(header);
    identity.querySelector(".manager-eyebrow").textContent = t("שם הארגון", "Organization name");
    identity.querySelector("p").textContent = t("השם מוצג לכל אנשי הארגון ובכל רשימות הארגונים.", "This name appears for everyone in the organization and in organization lists.");
    const renameButton = nameRow.querySelector("button");
    if (renameButton) renameButton.append(node("span", t("עריכת שם", "Edit name")));
    else identity.append(node("small", t("לשינוי שם או לוגו, פנו לבעל הארגון או למנהל ארגון.", "Ask the owner or an organization admin to change the name or logo."), "manager-settings-readonly"));
  } else section.append(header);
  let peopleHeader;
  if (partitioned) {
    const settingsHeader = createManagerSectionHeading({
      title: t("הגדרות הארגון", "Organization settings"),
      description: org.name,
      icon: "settings",
      className: "manager-toolbar manager-people-page-heading",
    });
    settingsHeader.dataset.organizationSection = "settings";
    const refreshSettings = button(t("רענון", "Refresh"), onRefresh);
    refreshSettings.prepend(managerUiIcon("refresh"));
    const showPeople = button(t("אנשי הארגון", "Organization people"), () => onSectionChange("people"));
    showPeople.prepend(managerUiIcon("people"));
    settingsHeader.append(refreshSettings, showPeople);
    section.prepend(settingsHeader);
    peopleHeader = createManagerSectionHeading({
      title: t("אנשי הארגון", "Organization people"),
      description: org.name,
      icon: "people",
      className: "manager-toolbar manager-people-page-heading",
    });
    peopleHeader.dataset.organizationSection = "people";
    const refreshPeople = button(t("רענון", "Refresh"), onRefresh);
    refreshPeople.prepend(managerUiIcon("refresh"));
    peopleHeader.append(refreshPeople);
    section.append(peopleHeader);
  }
  const metrics = node("div", undefined, "manager-organization-metrics");
  const metricRoles = { owners: "owner", administrators: "admin", staff: "staff", viewers: "viewer" };
  if (partitioned) metrics.classList.add("manager-people-metrics");
  if (partitioned) metrics.dataset.organizationSection = "people";
  for (const [key, label] of [
    ["owners", t("בעל הארגון", "Organization owner")],
    ["administrators", t("מנהלי ארגון", "Organization admins")],
    ["staff", t("צוות הארגון", "Organization staff")],
    ["viewers", t("צופים בארגון", "Organization viewers")],
    ["systems", t("מערכות", "Systems")],
  ]) {
    if (partitioned && key === "systems") continue;
    const tile = button(
      "",
      () => {
        onSectionChange(key === "systems" ? "systems" : "people");
        const target =
          key === "systems"
            ? root.querySelector('[data-organization-section="systems"]')
            : section.querySelector(
                `[data-organization-role="${metricRoles[key]}"]`,
              );
        if (target) {
          const fold = target.closest("details");
          if (fold) {
            fold.open = true;
            state[fold.dataset.organizationDisclosure] = true;
          }
          target.tabIndex = -1;
          target.focus({ preventScroll: true });
          target.scrollIntoView({ block: "start", behavior: "auto" });
        }
      },
      "manager-organization-metric",
    );
    tile.append(
      node(
        "strong",
        Number.isSafeInteger(counts[key])
          ? String(counts[key])
          : t("לא זמין", "Unavailable"),
      ),
      node("span", label),
    );
    if (partitioned) {
      tile.dataset.peopleRole = key;
      tile.prepend(managerUiIcon({ owners: "founder", administrators: "admin", staff: "people", viewers: "viewer" }[key]));
    }
    metrics.append(tile);
  }
  section.append(metrics);
  const search = node("label", undefined, "manager-organization-search");
  search.append(
    node("span", t("חיפוש באנשי הארגון", "Search organization people")),
  );
  const searchInput = node("input");
  searchInput.type = "search";
  searchInput.placeholder = t("חיפוש לפי אימייל", "Search by email");
  searchInput.setAttribute(
    "aria-label",
    t("חיפוש באנשי הארגון", "Search organization people"),
  );
  const searchField = node("span", undefined, "manager-people-search-field");
  searchField.append(managerUiIcon("search"), searchInput);
  search.append(searchField);
  const searchStatus = node("p", "", "manager-organization-search-status");
  searchStatus.setAttribute("role", "status");
  searchStatus.setAttribute("aria-live", "polite");
  peopleBody.append(search, searchStatus);
  const people = node("div", undefined, "manager-organization-people");
  const roleNames = {
    admin: t("מנהל ארגון", "Organization Admin"),
    staff: t("צוות הארגון", "Organization Staff"),
    viewer: t("צופה בארגון", "Organization Viewer"),
  };
  const roleDescriptions = {
    owner: t("כל הרשאות הארגון, כולל מערכות ובעלות.", "Full organization permissions, including systems and ownership."),
    admin: t("ניהול אנשים ומערכות, שם ולוגו ותפעול שוטף.", "People, systems, name and logo, and daily operations."),
    staff: t("ניהול אנשים ומערכות ותפעול שוטף.", "People, systems and daily operations."),
    viewer: t("צפייה בארגון, באנשים ובמערכות.", "View the organization, people and systems."),
  };
  const inviteLabel = t("הזמנה לארגון", "Invite to organization");
  const invite = async (role) => {
    if (!(role ? grantable.includes(role) : grantable.length) || !isCurrent()) return;
    const invitationTitle = {
      admin: t("הוספת מנהל לארגון", "Add an organization admin"),
      staff: t("הוספת צוות לארגון", "Add organization staff"),
      viewer: t("הוספת צופה לארגון", "Add an organization viewer"),
    }[role] ?? inviteLabel;
    const roleSummary = createManagerSectionHeading({
      title: roleNames[role] ?? org.name,
      description: role ? org.name : "",
      icon: role === "staff" || !role ? "people" : role,
      level: "h4",
      className: "manager-invitation-role",
    });
    let roleField;
    if (role) {
      roleSummary.dataset.role = role;
    } else {
      roleField = node("label", t("תפקיד בארגון", "Organization role"));
      const select = node("select");
      select.name = "role";
      select.required = true;
      const description = node("small", roleDescriptions.viewer);
      for (const key of ["viewer", "staff", "admin"]) if (grantable.includes(key)) select.add(new Option(roleNames[key], key));
      select.addEventListener("change", () => {
        description.textContent = roleDescriptions[select.value];
      });
      roleField.append(select, description);
    }
    const saved = await dialogs.form({
      title: invitationTitle,
      message: t(
        "הזינו את כתובת האימייל של מי שתרצו להזמין. ההצטרפות תושלם לאחר אישור ההזמנה בחשבון שלו. תפקיד בארגון אינו דורש מנוי.",
        "Enter the email address of the person you want to invite. They will join after accepting in their account. An organization role needs no subscription.",
      ),
      fields: [["email", t("כתובת אימייל", "Email address"), "email"]],
      content: roleSummary,
      formContent: roleField,
      submitLabel: t("שליחת הזמנה", "Send invitation"),
      errorText,
      onSubmit: async (values) => {
        if (!isCurrent()) throw new Error("CANCELLED");
        const selectedRole = role ?? values.role;
        if (!Object.hasOwn(invitationRole, selectedRole)) throw new Error("INVALID_REQUEST");
        await ensureRecent();
        if (!isCurrent()) throw new Error("CANCELLED");
        await api(path + "/invitations", "POST", {
          email: values.email.trim().toLowerCase(),
          role: invitationRole[selectedRole],
        });
      },
    });
    if (saved && isCurrent()) await onRefresh();
  };
  if (partitioned && grantable.length) {
    const add = button(inviteLabel, () => invite(), "primary");
    add.prepend(managerUiIcon("add"));
    peopleHeader.append(add);
  }
  const roleList = node("div", undefined, "manager-organization-permissions");
  for (const [role, label, count] of [
    ["owner", t("בעל הארגון", "Organization owner"), counts.owners],
    ["admin", t("מנהלי הארגון", "Organization admins"), counts.administrators],
    ["staff", t("צוות הארגון", "Organization staff"), counts.staff],
    ["viewer", t("צופים בארגון", "Organization viewers"), counts.viewers],
  ]) {
    const column = node(
        "section",
        undefined,
        "manager-organization-person-column",
      ),
      heading = node("div", undefined, "manager-organization-people-head");
    column.dataset.organizationRole = role;
    const title = node("div", undefined, "manager-organization-people-title");
    const peopleIcon = () => {
      const icon = node("span", undefined, "manager-people-role-icon");
      icon.append(organizationRoleIcon(role));
      return icon;
    };
    title.append(peopleIcon());
    title.append(
      node("h3", label),
      node("span", String(count ?? 0), "manager-organization-people-count"),
    );
    heading.append(title);
    heading.append(node("p", roleDescriptions[role], "manager-people-role-description"));
    // Every role has the same card: its icon, name, count and people.
    const card = partitioned ? node("div", undefined, "manager-people-card-head") : null;
    card?.append(peopleIcon(), node("h3", label), node("span", String(count ?? 0), "manager-organization-people-count"));
    if (grantable.includes(role)) {
      const addLabel = { admin: t("הוספת מנהל", "Add admin"), staff: t("הוספת צוות", "Add staff"), viewer: t("הוספת צופה", "Add viewer") }[role];
      const addPerson = button("", () => invite(role), "manager-people-add");
      addPerson.append(managerUiIcon("add"), node("span", addLabel));
      addPerson.title = addLabel;
      (card ?? heading).append(addPerson);
    }
    if (role === "owner") {
      const protectedRole = node("span", t("בעלות הארגון", "Organization ownership"), "manager-people-owner-locked");
      protectedRole.prepend(managerUiIcon("admin"));
      heading.append(protectedRole);
    }
    if (partitioned) {
      column.setAttribute("aria-label", label);
      if (ownRole === role) title.append(node("span", t("אתם", "You"), "manager-people-you"));
      roleList.append(heading);
      column.append(card);
    } else column.append(heading);
    const list = partitioned ? node("div", undefined, "manager-people-list") : column;
    if (partitioned) column.append(list);
    const rows = members.filter(
      (m) => m.status === "active" && roleOf(m) === role && m.uid !== owner?.uid,
    );
    if (role === "owner" && owner)
      rows.unshift({ ...owner, isOwner: true });
    if (!rows.length) {
      const empty = node("div", undefined, "manager-people-role-empty");
      empty.append(organizationRoleIcon(role), node("strong", t("עדיין אין אנשים בתפקיד הזה", "No people in this role yet")), node("p", grantable.includes(role) ? t("כשתזמינו אנשים והם יאשרו, הם יופיעו כאן.", "Invite someone to this role. They will appear here after accepting.") : t("אנשים שיצטרפו בתפקיד הזה יופיעו כאן.", "People who join in this role will appear here.")));
      list.append(empty);
    }
    for (const person of rows) {
      const row = node("div", undefined, "manager-organization-person"),
        avatar = node(
          "span",
          person.email?.slice(0, 1).toUpperCase(),
          "manager-organization-person-avatar",
        );
      row.dataset.organizationEmail = person.email?.toLowerCase() ?? "";
      if (person.isOwner) {
        row.dataset.owner = "true";
        avatar.replaceChildren(managerUiIcon("founder"));
      }
      avatar.setAttribute("aria-hidden", "true");
      const text = node("div", undefined, "manager-member-details");
      const displayName = person.displayName || person.name;
      if (partitioned && displayName) text.append(node("bdi", displayName, "manager-member-name"));
      const email = node("strong", person.email);
      email.dir = "ltr";
      text.append(email);
      // In the role cards the card itself names the role.
      if (!partitioned) text.append(
        node(
          "small",
          person.isOwner
            ? t("בעל הארגון", "Organization Owner")
            : roleNames[role],
        ),
      );
      row.append(avatar, text);
      if (person.uid === user.uid) text.append(node("span", t("אתם", "You"), "manager-people-you"));
      if (
        grantable.includes(role) &&
        !person.isOwner &&
        person.uid !== user.uid
      ) {
        const remove = button(
          "",
          async () => {
            if (
              !(await dialogs.confirm(
                t(
                  "להסיר את הגישה של {email} לארגון הזה? החשבון והגישה לארגונים אחרים יישארו.",
                  "Remove {email} from this organization? Their account and access to other organizations will remain.",
                ).replace("{email}", () => person.email),
              ))
            )
              return;
            await ensureRecent();
            await api(
              path + "/members/" + encodeURIComponent(person.uid) + "/remove",
              "POST",
              {},
            );
            await onRefresh();
          },
          "danger manager-organization-remove",
        );
        remove.innerHTML = trash;
        remove.setAttribute("aria-label", t("הסרת {email}", "Remove {email}").replace("{email}", () => person.email));
        row.append(remove);
      }
      list.append(row);
    }
    const noMatches = node(
      "p",
      t("לא נמצאו אנשים מתאימים", "No matching people"),
      "manager-muted manager-organization-search-empty",
    );
    noMatches.hidden = true;
    list.append(noMatches);
    people.append(column);
  }
  if (partitioned) {
    const directory = node("div", undefined, "manager-organization-directory");
    directory.append(people);
    peopleBody.append(directory);
  } else peopleBody.append(people);
  searchInput.addEventListener("input", () => {
    const term = searchInput.value.trim().toLowerCase();
    const rows = [...people.querySelectorAll("[data-organization-email]")];
    rows.forEach((row) => {
      row.hidden = !row.dataset.organizationEmail.includes(term);
    });
    for (const column of people.children) {
      const visible = [
        ...column.querySelectorAll("[data-organization-email]"),
      ].some((row) => !row.hidden);
      column.querySelector(".manager-organization-search-empty").hidden =
        !term || visible;
      const empty = column.querySelector(
        ".manager-people-role-empty",
      );
      if (empty) empty.hidden = Boolean(term);
    }
    const shown = rows.filter((row) => !row.hidden).length;
    searchStatus.textContent = term
      ? t(
          "מוצגים {count} מתוך {total} אנשים",
          "Showing {count} of {total} people",
        ).replace("{count}", shown).replace("{total}", rows.length)
      : "";
  });
  if (partitioned) {
    const settingsGrid = node("div", undefined, "manager-settings-grid");
    settingsGrid.dataset.organizationSection = "settings";
    const accessCard = node("section", undefined, "manager-settings-access-card");
    accessCard.append(node("h4", t("תפקידים והרשאות", "Roles & access")), roleList);
    const roleCard = section.querySelector(":scope > .role-guide-card");
    if (roleCard) {
      const description = roleCard.querySelector(".role-guide-card__summary");
      if (description) roleCard.querySelector(".role-guide-card__details > summary")?.after(description);
      accessCard.append(roleCard);
    }
    const ownerHeading = node("div", undefined, "manager-settings-card-heading");
    ownerHeading.append(managerUiIcon("founder"), node("h4", t("בעלות הארגון", "Organization ownership")));
    branding.append(ownerHeading, ownerLine);
    settingsGrid.append(branding, accessCard);
    section.append(settingsGrid, peopleDisclosure);
  } else section.append(branding, peopleDisclosure);
  if (invitations.length) {
    const pending = disclosure(
      "pending",
      t("הזמנות ממתינות", "Pending invitations"),
      true,
    );
    pending.classList.add("manager-organization-pending");
    const pendingBody = node(
      "div",
      undefined,
      "manager-organization-pending-body",
    );
    pending.append(pendingBody);
    pending
      .querySelector("summary")
      .append(
        node(
          "span",
          String(invitations.length),
          "manager-organization-people-count",
        ),
      );
    for (const inv of invitations) {
      const invitedRole = sharedOrganizationRole(inv.role) ?? "admin";
      const row = node("div", undefined, "manager-organization-person");
      const email = node("strong", inv.email);
      email.dir = "ltr";
      row.append(
        managerUiIcon("history"),
        email,
        node(
          "span",
          roleNames[invitedRole],
        ),
      );
      if (grantable.includes(invitedRole)) row.append(
        button(t("ביטול הזמנה", "Cancel invitation"), async () => {
          if (
            !(await dialogs.confirm(
              t(
                "לבטל את ההזמנה לארגון?",
                "Cancel this organization invitation?",
              ),
            ))
          )
            return;
          await ensureRecent();
          await api(
            path + "/invitations/" + encodeURIComponent(inv.id) + "/cancel",
            "POST",
            {},
          );
          await onRefresh();
        }),
      );
      pendingBody.append(row);
    }
    pending.dataset.organizationSection = "people";
    section.append(pending);
  }
  // What each role can do, last in the organization's people.
  if (!path.startsWith("/admin/") && ownRole) {
    const roleMatrix = createOrganizationRoleMatrix({
      product: "manager",
      language,
      role: ownRole,
    });
    if (partitioned) {
      roleMatrix.dataset.organizationSection = "people";
      // The table names each role with the icon of its card.
      roleMatrix.querySelectorAll(".role-guide-matrix__role > :first-child").forEach((badge, index) => {
        badge.replaceChildren(organizationRoleIcon(["owner", "admin", "staff", "viewer"][index]));
      });
      // Phones lay the rows out as a grid, so the table roles are named here.
      for (const [selector, role] of [["table", "table"], ["thead, tbody", "rowgroup"], ["tr", "row"], ["thead th", "columnheader"], ["tbody th", "rowheader"], ["td", "cell"]])
        roleMatrix.querySelectorAll(selector).forEach((part) => part.setAttribute("role", role));
      section.append(roleMatrix);
    } else peopleBody.append(roleMatrix);
  }
  root.append(section);
  return detail;
}
