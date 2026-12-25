import { workspaceText } from "./workspace-copy.js";
import { managerUiIcon } from "./manager-ui-icons.js";
import { sharedOrganizationRole } from "./role-guide.js";
const node = (tag, text, className) => {
  const value = document.createElement(tag);
  if (text !== undefined) value.textContent = text;
  if (className) value.className = className;
  return value;
};
export const validOrganizationLogo = (value) =>
  typeof value === "string" &&
  value.length <= 32022 &&
  /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(value);
const exampleLogo = (org) =>
  org.example === true &&
  org.logoAsset === "/assets/img/manager/example-organization-logo.png";
export const hasOrganizationLogo = (org) =>
  validOrganizationLogo(org.logoDataUrl) || exampleLogo(org);

export function createOrganizationLogo(org, language, className) {
  const artwork = node("div", undefined, className);
  if (hasOrganizationLogo(org)) {
    artwork.classList.add("has-logo");
    const image = node("img");
    image.src = validOrganizationLogo(org.logoDataUrl)
      ? org.logoDataUrl
      : org.logoAsset;
    image.alt = workspaceText(language, "לוגו של {organization}", "Logo of {organization}").replace("{organization}", () => org.name);
    image.decoding = "async";
    artwork.append(image);
  } else {
    artwork.textContent = org.name.trim().slice(0, 1).toUpperCase();
    artwork.setAttribute("aria-hidden", "true");
  }
  return artwork;
}

/** Owned, appointed and simulated organizations share one card structure. */
export function createManagerOrganizationCard({
  organization: org,
  language = "en",
  actions,
  onPeople,
  example = false,
}) {
  const t = (he, en) => (workspaceText(language, he, en));
  const card = node("article", undefined, "manager-card manager-org-column");
  actions.firstElementChild?.classList.add("primary");
  if (example) card.dataset.exampleOrganization = "true";
  else card.dataset.organization = org.id;
  const identity = node("div", undefined, "manager-org-identity");
  const name = node("div", undefined, "manager-org-name");
  name.append(node("small", t("ארגון", "Organization")), node("h4", org.name));
  identity.append(
    createOrganizationLogo(org, language, "manager-org-avatar"),
    name,
  );
  if (example)
    identity.append(
      node("span", t("דוגמה", "Example"), "manager-example-badge"),
    );
  card.append(identity);
  const owner = node("section", undefined, "manager-org-owner");
  const email = node("strong", org.owner?.email ?? t("לא זמין", "Unavailable"));
  email.dir = "ltr";
  owner.append(node("small", t("בעל הארגון", "Organization owner")), email);
  card.append(owner);
  const count = node("p", undefined, "manager-org-count");
  count.append(
    node("b", String(org.linkedSystemCount)),
    node("span", t("מערכות משויכות", "Linked systems")),
  );
  // Host and Pay also render this card. A Manager workspace provides both
  // destinations; preserve the shared card when the caller has only one.
  if (onPeople) {
    const role = sharedOrganizationRole(org.role);
    if (!example && role) {
      const roleName = {
        owner: t("בעל הארגון", "Organization owner"),
        admin: t("מנהל ארגון", "Organization admin"),
        staff: t("צוות ארגון", "Organization staff"),
        viewer: t("צופה בארגון", "Organization viewer"),
      }[role];
      identity.append(node("span", roleName, "manager-org-role"));
    }
    count.prepend(managerUiIcon("systems"));
    owner.prepend(managerUiIcon("founder"));
    const open = actions.firstElementChild;
    open.prepend(managerUiIcon("systems"));
    const people = node("button", t("אנשי הארגון", "Organization people"), "manager-button manager-org-people");
    people.type = "button";
    people.prepend(managerUiIcon("people"));
    people.addEventListener("click", onPeople);
    open.after(people);
  }
  card.append(count, actions);
  return card;
}
