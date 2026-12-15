import { workspaceText } from "./workspace-copy.js";
import {
  getPlatformDirectory,
  getPlatformOrganizationOverview,
  getPlatformDirectoryFinancials,
} from "./api/index.js";
import {
  monthlyEstimate,
  monthlyTotal,
  formatMoney,
} from "./profile-financials.js";
import { productLink, productIconPaths } from "./product-switcher.js";
import { visibleProductIds } from "./platform-model.js";
import { createPlatformAccountDeletion, protectedAccountDeletionMessage } from "./platform-account-deletion.js";
import { createPlatformAccountActions } from "./platform-account-actions.js";
import { createPlatformOrganizationDeletion } from "./platform-organization-deletion.js";
import { createPlatformOrganizationActions } from "./platform-organization-actions.js";
import { createDirectorySearchLoader } from "./platform-directory-search.js";
import { planRoleName, organizationRoleName } from "./role-names.js";
import { validOrganizationLogo } from "./manager-organization-card.js";

const element = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
};

const directoryIcon = key => {
  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", {
    ...productIconPaths,
    overview: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
    accounts: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M17 4a4 4 0 0 1 0 8M22 21v-2a4 4 0 0 0-3-3.87",
    organizations: "M4 21V3h12v18M16 9h4v12M2 21h20M8 7h4M8 11h4M8 15h4",
    owner: "m2 5 5 4 5-6 5 6 5-4-3 12H5ZM5 21h14",
    admin: "m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6ZM8 12l3 3 5-6",
    staff: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8m7 8 2 2 4-4",
    viewer: "M2 12s4-8 10-8 10 8 10 8-4 8-10 8S2 12 2 12Zm7 0a3 3 0 1 0 6 0 3 3 0 0 0-6 0",
    add: "M12 5v14M5 12h14",
    search: "M21 21l-5-5M10.5 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15",
    refresh: "M20 7V3l-4 4M4 17v4l4-4M20 7a9 9 0 0 0-15-2M4 17a9 9 0 0 0 15 2",
  }[key] ?? "M4 6h16M4 12h16M4 18h16");
  icon.append(path);
  return icon;
};

export function createPlatformAdminDirectory({
  root,
  user,
  language,
  product = "all",
  standalone = false,
  ensureRecent,
}) {
  const t = (he, en) => (workspaceText(language, he, en));
  const organizationView = () => ["organizations", "organization-users"].includes(selected);
  const directorySearch = createDirectorySearchLoader(user);
  let searchTimer, organizationId = "", organizationItems = [], selectedOrganizationRole = "all";
  const organizationRoles = ["owner", "admin", "staff", "viewer"];
  const roleHeading = role => ({
    owner: t("בעלי ארגונים", "Organization Owners"),
    admin: t("מנהלי ארגונים", "Organization Admins"),
    staff: t("צוותי ארגונים", "Organization Staff"),
    viewer: t("צופים בארגונים", "Organization Viewers"),
  })[role];
  let closed = false,
    generation = 0,
    selected = "all",
    selectedProduct = product === "all" && visibleProductIds.includes(new URLSearchParams(location.search).get("product")) ? new URLSearchParams(location.search).get("product") : product,
    productCounts = {},
    financialGeneration = 0,
    next;
  root.hidden = false;
  root.classList.add("platform-admin-management");
  root.dataset.standalone = String(standalone);
  const nameFor = (id) =>
    id === "all" ? "WIFIGATE" : `WIFIGATE ${id[0].toUpperCase() + id.slice(1)}`;
  const productName = nameFor(product);
  const title = element(
    "h2",
    (standalone
      ? t("מבט על הפלטפורמה", "Platform overview")
      : t("ניהול פלטפורמה", "Platform management")) +
      (product === "all" ? "" : ` · ${productName}`),
  );
  const note = element(
    "p",
    t(
      "מייסדי WIFIGATE ובעלי גישה אישית למוצרים נספרים פעם אחת. עובדי ארגון מוצגים בנפרד ואינם משלמים מנוי על ההזמנה לארגון. גישת Pay User אינה יוצרת מנוי. הסכומים הם אומדן לפני מס, ולא אישור גבייה.",
      "Founders and people with personal product access are counted once. Organization employees appear separately and pay no subscription for their invitation. Pay User access does not create a subscription. Amounts are estimates before tax, not collected payments.",
    ),
  );
  const counts = element("div", null, "platform-admin-counts");
  const filters = element("nav", null, "platform-admin-filters");
  filters.setAttribute("aria-label", t("סינון משתמשים", "Filter people"));
  for (const [key, label, description, choices] of [
    ["overview", t("סקירה כללית", "Overview"), t("כל החשבונות במקום אחד", "Every account, one view"), [["all", t("כל החשבונות", "All accounts")]]],
    ["accounts", t("חשבונות פלטפורמה", "Platform accounts"), t("גישה אישית למוצרי WIFIGATE", "Personal access to WIFIGATE products"), [["admin", t("מייסדים", "Founders")], ["user", t("משתמשים", "Users")]]],
    ["organizations", t("ארגונים וחברות בארגון", "Organizations and membership"), t("ארגונים, צוותים ותפקידים", "Workspaces, teams and roles"), [["organizations", t("ארגונים", "Organizations")], ["organization-users", t("משתמשי ארגון", "Organization users")]]],
  ]) {
    const group = element("div", null, "platform-admin-filter-group");
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", label);
    const choicesRow = element("div", null, "platform-admin-filter-choices");
    const groupLabel = element("strong", null, "platform-admin-filter-label");
    groupLabel.append(directoryIcon(key), element("span", label));
    group.append(groupLabel, element("small", description, "platform-admin-filter-description"), choicesRow);
    for (const [role, text] of choices) {
      const button = element("button", text, "platform-button");
      button.type = "button";
      button.dataset.role = role;
      button.addEventListener("click", () => {
        selected = role;
        selectedOrganizationRole = "all";
        clearTimeout(searchTimer);search.value="";organizationId="";
        void load();
      });
      choicesRow.append(button);
    }
    filters.append(group);
  }
  const membershipFilters = element("nav", null, "platform-admin-membership-filters");
  membershipFilters.setAttribute("aria-label", t("סינון לפי תפקיד בארגון", "Filter by organization role"));
  membershipFilters.append(element("span", t("תפקיד בארגון", "Organization role"), "platform-admin-membership-label"));
  for (const role of ["all", ...organizationRoles]) {
    const button = element("button", null, "platform-button");
    button.append(directoryIcon(role === "all" ? "overview" : role), element("span", role === "all" ? t("כל התפקידים", "All roles") : roleHeading(role)));
    button.type = "button";
    button.dataset.organizationRole = role;
    button.addEventListener("click", () => { selectedOrganizationRole = role; renderOrganizations(); });
    membershipFilters.append(button);
  }
  const businessTitle = element("h3", t("בחרו מסלול לניהול", "Choose a product to manage"));
  const resetProduct = element(
    "button",
    t("כל המסלולים", "All plans"),
    "platform-admin-product-reset",
  );
  resetProduct.type = "button";
  resetProduct.addEventListener("click", () => selectProduct("all"));
  const business = element("nav", null, "platform-admin-business");
  business.setAttribute("aria-label", t("סינון לפי מסלול", "Filter by plan"));
  for (const id of visibleProductIds) {
    if (product === "all") {
      const button = element("button", null, "platform-admin-product-filter");
      button.type = "button";
      button.dataset.product = id;
      const label = element("span", nameFor(id), "platform-admin-product-name");
      label.dir = "ltr";
      const count = element("strong", t("לא זמין", "Unavailable"), "platform-admin-product-count");
      const identity = element("span", null, "platform-admin-product-identity");
      const symbol = element("span", null, "platform-admin-product-symbol");
      symbol.append(directoryIcon(id));
      identity.append(symbol,label);
      button.append(
        identity,
        count,
        element("small", t("חשבונות עם גישה", "Provisioned accounts")),
        element("span", t("בחירת מסלול ←", "Select product →"), "platform-admin-product-select"),
      );
      button.addEventListener("click", () => selectProduct(id));
      business.append(button);
      continue;
    }
    const link = element("a", `WIFIGATE ${id[0].toUpperCase() + id.slice(1)}`);
    link.href = productLink(id, language);
    if (id === product) link.setAttribute("aria-current", "page");
    link.dir = "ltr";
    business.append(link);
  }
  const status = element("p");
  status.setAttribute("role", "status");
  const rows = element("div", null, "platform-admin-people");
  const more = element("button", t("טען עוד", "Load more"), "platform-button");
  more.type = "button";
  more.hidden = true;
  more.addEventListener("click", () => void load(true));
  const refresh = element("button", t("רענון", "Refresh"), "platform-button");
  refresh.type = "button";
  refresh.prepend(directoryIcon("refresh"));
  refresh.addEventListener("click", () => {directorySearch.clear();void load();});
  const header = element("div", null, "platform-admin-directory-heading");
  const heading = element("div");
  heading.className = "platform-admin-heading-copy";
  heading.append(element("span", "WIFIGATE FOR BUSINESS", "platform-admin-heading-eyebrow"),title,element("p",t("חשבונות, גישה למוצרים וארגונים — תמונת מצב אחת ברורה.", "Accounts, product access and organizations — one clear overview.")));
  const emblem = element("span",null,"platform-admin-heading-symbol");
  emblem.append(directoryIcon("admin"));
  header.append(emblem,heading, refresh);
  const products = element("section", null, "platform-admin-products");
  const productHeading = element(
    "div",
    null,
    "platform-admin-products-heading",
  );
  productHeading.append(businessTitle);
  if (product === "all") productHeading.append(resetProduct);
  products.append(element("span", "For Business", "platform-admin-products-eyebrow"), productHeading, element("p", t("בחרו מסלול כדי להציג את החשבונות והארגונים שלו. אפשר להחליף מסלול בכל רגע.", "Select a product to view its accounts and organizations. You can switch at any time."), "platform-admin-products-help"), business);
  const listHeading = element("h3", t("משתמשי הפלטפורמה", "Platform accounts"));
  const listToolbar = element("div", null, "platform-admin-list-toolbar");
  const listTitle = element("div",null,"platform-admin-list-title");
  const listSymbol = element("span",null,"platform-admin-list-symbol");
  listSymbol.append(directoryIcon("accounts"));
  listTitle.append(listSymbol,listHeading);
  listToolbar.append(listTitle);
  const organizationActions = standalone && product === "all" && ensureRecent ? createPlatformOrganizationActions({user,language,ensureRecent,onChanged:async created=>{
    selected="organizations";selectedProduct=created.product;organizationId=created.id??"";search.value="";directorySearch.clear();productCounts={};await load();
    actionStatus.textContent=t("הארגון נוצר בהצלחה.","Organization created successfully.");
  }}) : null;
  const createOrganization = element("button",t("יצירת ארגון חדש","Create organization"),"platform-button platform-admin-create-organization");
  createOrganization.prepend(directoryIcon("add"));
  createOrganization.type="button";createOrganization.hidden=true;
  createOrganization.addEventListener("click",()=>organizationActions?.open(selectedProduct));
  if(organizationActions)listToolbar.append(createOrganization);
  const searchTools=element("div",null,"platform-admin-search-tools");
  const searchLabel=element("label",t("חיפוש חשבון","Search accounts"));
  const search=element("input");search.type="search";search.maxLength=254;search.autocomplete="off";search.placeholder=t("שם או כתובת אימייל","Name or email address");
  const searchField = element("span", null, "platform-admin-search-field");
  searchField.append(directoryIcon("search"), search);
  searchLabel.append(searchField);
  const organizationLabel=element("label",t("בחירת ארגון","Choose organization"));
  const organizationSelect=element("select");organizationLabel.hidden=true;organizationLabel.append(organizationSelect);
  searchTools.append(searchLabel,organizationLabel);
  organizationSelect.addEventListener("change",()=>{organizationId=organizationSelect.value;renderOrganizations();});
  search.addEventListener("input",()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{if(organizationView())renderOrganizations();else void load();},350);});
  const actionStatus = element("p");
  actionStatus.setAttribute("role", "status");
  const changed = message => {
    actionStatus.textContent = message;
    directorySearch.clear();
    productCounts = {};
    void load();
  };
  const organizationDeletion = standalone && product === "all" && ensureRecent ? createPlatformOrganizationDeletion({user,language,ensureRecent,onChanged:changed}) : null;
  const deletions = standalone && product === "all" && ensureRecent
    ? createPlatformAccountDeletion({user,language,ensureRecent,onChanged:changed}) : null;
  const actions =
    standalone && product === "all"
      ? createPlatformAccountActions({
          user,
          language,
          ensureRecent,
          onChanged: (message) => {
            actionStatus.textContent = message;
            productCounts = {};
            void load();
          },
        })
      : null;
  if (actions) {
    const invite = element(
      "button",
      t("הזמנת משתמש", "Invite a person"),
      "platform-button platform-admin-invite",
    );
    invite.type = "button";
    invite.prepend(directoryIcon("add"));
    invite.addEventListener("click", () => actions.invite(selectedProduct));
    listToolbar.append(invite);
  }
  const revenue = element("section", null, "platform-admin-revenue");
  const revenueValue = element("strong", t("לא זמין", "Unavailable"));
  const revenueStatus = element("p");
  revenueStatus.setAttribute("role", "status");
  revenue.append(
    element(
      "h3",
      t("סה״כ הכנסות חודשיות (אומדן)", "Total monthly revenue (estimate)"),
    ),
    revenueValue,
    revenueStatus,
  );
  const hint = element(
    "p",
    t(
      "הרחיבו כרטיס חשבון כדי לראות תוכניות ועלויות לפי מוצר.",
      "Expand an account to see plans and costs by product.",
    ),
    "platform-admin-list-hint",
  );
  const footnote = element(
    "p",
    t(
      "הסכומים הם אומדנים לפני מס. כשחסרים נתונים מוצג ״לא זמין״. נתוני הכנסות Pay עדיין אינם מאומתים.",
      "Amounts are estimates before tax. Missing data is marked Unavailable. Pay revenue data is not verified yet.",
    ),
    "platform-admin-footnote",
  );
  const overview = element("div",null,"platform-admin-overview");
  overview.append(counts,...(product === "all" ? [revenue] : []));
  const workbench = element("section",null,"platform-admin-workbench");
  workbench.append(listToolbar,filters,membershipFilters,hint,searchTools,status,actionStatus,rows,more);
  const explanation = element("details",null,"platform-admin-explanation");
  explanation.append(element("summary",t("על הספירה והחיוב", "About account counts and billing")),note,footnote);
  root.replaceChildren(header,overview,products,workbench,explanation);

  function selectProduct(id) {
    if (selectedProduct === id) return;
    selectedProduct = id;
    organizationId="";search.value="";clearTimeout(searchTimer);
    void load();
  }

  function renderProductFilters() {
    listSymbol.replaceChildren(directoryIcon(organizationView() ? "organizations" : "accounts"));
    resetProduct.setAttribute(
      "aria-pressed",
      String(selectedProduct === "all"),
    );
    for (const button of business.querySelectorAll("button[data-product]")) {
      const id = button.dataset.product;
      button.setAttribute("aria-pressed", String(id === selectedProduct));
      const value = productCounts[id];
      button.querySelector("strong").textContent = Number.isInteger(value)
        ? String(value)
        : t("לא זמין", "Unavailable");
      button.querySelector("strong").classList.toggle("platform-admin-unavailable", !Number.isInteger(value));
      button.setAttribute(
        "aria-label",
        `${nameFor(id)} · ${Number.isInteger(value) ? value : t("לא זמין", "Unavailable")} ${t("חשבונות עם גישה", "provisioned accounts")}`,
      );
    }
    if (organizationView()) {
      listHeading.textContent = (selected === "organization-users" ? t("משתמשי הארגונים", "Organization users") : t("ארגוני הפלטפורמה", "Platform organizations")) + (selectedProduct === "all" ? "" : " · " + nameFor(selectedProduct));
    } else if (selectedProduct === "all") {
      listHeading.textContent = t("משתמשי הפלטפורמה", "Platform accounts");
    } else {
      const name = element("bdi", nameFor(selectedProduct));
      name.dir = "ltr";
      listHeading.replaceChildren(
        document.createTextNode(t("חשבונות", "Accounts") + " · "),
        name,
      );
    }
    membershipFilters.hidden = selected !== "organization-users";
  }

  // The organization's logo, or a generic picture with a question mark when
  // it has none (Host and Pay organizations have no logo).
  function organizationArtwork(organization) {
    const artwork = element("span", "", "platform-admin-organization-icon");
    if (validOrganizationLogo(organization.logoDataUrl)) {
      artwork.classList.add("has-logo");
      const image = element("img");
      image.src = organization.logoDataUrl;
      image.alt = t("לוגו של ", "Logo of ") + organization.name;
      image.decoding = "async";
      artwork.append(image);
    } else {
      artwork.classList.add("no-logo");
      artwork.title = t("אין תמונת ארגון", "No organization image");
      artwork.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.2 9.2a2.9 2.9 0 1 1 4.1 2.6c-.8.4-1.3 1.1-1.3 2v.5"/><circle cx="12" cy="17.6" r=".5" fill="currentColor"/></svg>';
    }
    return artwork;
  }

  function organizationCard(organization) {
    const card = element("article", null, "platform-admin-organization");
    const artwork = organizationArtwork(organization);
    const identity=element("div");identity.append(element("h4",organization.name),element("small",t("ארגון", "Organization")));
    const products=element("div",null,"platform-admin-organization-products");
    const state = value => ({active:t("פעיל","Active"),pending:t("ממתין","Pending"),blocked:t("חסום","Blocked"),expired:t("פג תוקף","Expired")})[value] || t("לא זמין","Unavailable");
    for(const [id,value] of Object.entries(organization.products)) products.append(element("span", `${nameFor(id)} · ${state(value)}`));
    card.append(artwork,identity,element("span",state(organization.status),"platform-admin-organization-status"),products);
    if(organizationDeletion){
      const remove=element("button",null,"platform-admin-organization-delete platform-admin-delete");remove.type="button";
      remove.setAttribute("aria-label",t("מחיקת ארגון: ","Delete organization: ")+organization.name);remove.title=t("מחיקת ארגון","Delete organization");
      remove.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/></svg>';
      remove.addEventListener("click",()=>organizationDeletion.open(organization));card.append(remove);
    }
    return card;
  }
  const normalizedOrganizationRole = role => ({
    "organization-admin": "admin", "organization-user": "staff",
    "organization-staff": "staff", "organization-viewer": "viewer",
  })[role] ?? role;
  const searchText = value => String(value ?? "").normalize("NFKC").toLowerCase();
  function peopleForRole(organization, role) {
    const people = [];
    if (role === "owner" && organization.owner) {
      people.push({ ...organization.owner, owner: true, accesses: Object.keys(organization.products)
        .filter(id => selectedProduct === "all" || selectedProduct === id)
        .map(product => [product, { role: "owner" }]) });
    }
    for (const member of organization.members ?? []) {
      if (role === "owner" && member.email === organization.owner?.email) continue;
      const accesses = Object.entries(member.products ?? {}).filter(([product, access]) =>
        (selectedProduct === "all" || selectedProduct === product) && normalizedOrganizationRole(access.role) === role);
      if (accesses.length) people.push({ ...member, accesses });
    }
    const q = searchText(search.value.trim());
    if (!q || searchText(`${organization.name} ${organization.id}`).includes(q)) return people;
    return people.filter(member => searchText(member.email).includes(q));
  }
  function renderOrganizations() {
    const q = searchText(search.value.trim());
    const visibleRoles = selectedOrganizationRole === "all" ? organizationRoles : [selectedOrganizationRole];
    for (const button of membershipFilters.querySelectorAll("button"))
      button.setAttribute("aria-pressed", String(button.dataset.organizationRole === selectedOrganizationRole));
    const matches = organizationItems.filter(org => {
      if (organizationId && org.id !== organizationId) return false;
      if (selected === "organization-users") {
        if (selectedOrganizationRole === "all" && !q) return true;
        return visibleRoles.some(role => peopleForRole(org, role).length)
          || ((!org.members || (selectedOrganizationRole === "owner" && !org.owner)) && (!q || searchText(`${org.name} ${org.id}`).includes(q)));
      }
      return searchText(`${org.name} ${org.id}`).includes(q);
    });
    rows.classList.toggle("platform-admin-organization-columns", selected === "organization-users");
    rows.replaceChildren(...matches.map(selected === "organization-users" ? organizationPeopleCard : organizationCard));
    status.textContent = matches.length
      ? t(`${matches.length} ארגונים מוצגים`, `${matches.length} organizations shown`)
      : t("לא נמצאו תוצאות תואמות.", "No matching results found.");
  }

  function organizationPeopleCard(organization) {
    const card = element("section", null, "platform-admin-organization-column");
    const heading = element("header", null, "platform-admin-organization-heading");
    heading.append(organizationArtwork(organization), element("h4", organization.name));
    card.append(heading);
    const labels = { active: t("פעיל", "Active"), pending: t("ממתין", "Pending"), blocked: t("חסום", "Blocked") };
    for (const role of organizationRoles) {
      if (selectedOrganizationRole !== "all" && selectedOrganizationRole !== role) continue;
      const section = element("section", null, "platform-admin-membership-section");
      section.dataset.organizationRole = role;
      const people = peopleForRole(organization, role);
      const heading = element("h5", roleHeading(role));
      heading.prepend(directoryIcon(role));
      heading.append(element("span", String(people.length), "platform-admin-membership-count"));
      section.append(heading);
      const list = element("ul", null, "platform-admin-organization-members");
      for (const member of people) {
        const row = element("li");
        const avatar = element("span", member.email.slice(0, 1).toUpperCase(), "platform-admin-member-avatar");
        avatar.setAttribute("aria-hidden", "true");
        row.append(avatar);
        const email = element("strong", member.email); email.dir = "ltr";
        row.append(email);
        for (const [product, access] of member.accesses) {
          const state = access.status ? ` · ${labels[access.status] ?? t("לא זמין", "Unavailable")}` : "";
          row.append(element("small", member.owner ? nameFor(product) : `${nameFor(product)} · ${organizationRoleName(role, language)}${state}`));
        }
        if (member.owner) {
          row.classList.add("platform-admin-organization-owner");
          row.append(element("small", member.billingExempt ? t("מייסד · ללא עלות", "Founder · Free") : member.subscriptionStatus === "active"
            ? monthlyTotal({host:{state:"no-plan"},manager:{state:"no-plan"},...member.products}, language)
            : t("נתוני המנוי אינם זמינים", "Subscription data unavailable")));
          row.append(element("small", t("אומדן המנוי הכולל של הבעלים; אינו חיוב עבור התפקיד בארגון.", "Owner's total subscription estimate; not a fee for this organization role.")));
        } else row.append(element("small", t("חברות בארגון · ללא דמי מנוי", "Organization membership · No subscription fee")));
        list.append(row);
      }
      section.append(list);
      if (!people.length) {
        const unavailable = role === "owner" ? !organization.owner : !organization.members;
        if (unavailable) heading.lastChild.textContent = "—";
        section.append(element("p", unavailable
          ? t("נתוני התפקיד אינם זמינים.", "Role data unavailable.")
          : t("אין משתמשים תואמים בתפקיד זה.", "No matching people in this role."), "platform-admin-membership-empty"));
      }
      card.append(section);
    }
    return card;
  }

  function personCard(person) {
    const card = element("details", null, "platform-admin-person");
    const summary = element("summary", null, "platform-admin-person-summary");
    const deletionProtection = deletions && person.deletionProtected === true
      ? protectedAccountDeletionMessage(language)
      : null;
    const avatar = element(
      "span",
      (person.name || person.email)
        .trim()
        .slice(0, 1)
        .toLocaleUpperCase(language),
      "platform-admin-avatar",
    );
    avatar.setAttribute("aria-hidden", "true");
    const identity = element("span", null, "platform-admin-person-identity");
    identity.append(element("strong", person.name || person.email));
    const email = element("span", person.email);
    email.dir = "ltr";
    identity.append(email);
    const badge = element(
      "span",
      planRoleName(person.role, language),
      "platform-admin-role",
    );
    badge.dataset.role = person.role;
    const exempt = person.billingExempt === true || (person.products.host?.role === "admin" && person.products.host?.state === "active");
    const total = exempt ? t("ללא עלות · מייסד", "Free · Founder") :
      selectedProduct === "all"
        ? monthlyTotal(person.products, language)
        : formatMoney(
            monthlyEstimate(person.products[selectedProduct])?.monthlyCents,
            monthlyEstimate(person.products[selectedProduct])?.currency,
            language,
          );
    const price = element("span", null, "platform-admin-person-price");
    const value = element(
      "strong",
      person.identityStatus === "verified" ? total : t("לא זמין", "Unavailable"),
    );
    value.dir = "auto";
    price.append(element("small", t("אומדן לחודש", "Monthly estimate")), value);
    const chevron = element("span", "⌄", "platform-admin-chevron");
    chevron.setAttribute("aria-hidden", "true");
    summary.append(avatar, identity, badge, price);
    if (deletions) {
      const remove = element("button", null, "platform-admin-delete");
      remove.type = "button";
      const self = person.email.toLowerCase() === user.email?.toLowerCase();
      remove.disabled = self || Boolean(deletionProtection);
      remove.setAttribute("aria-label", t("מחיקת חשבון לצמיתות: ", "Permanently delete account: ") + person.email);
      if (deletionProtection) {
        remove.setAttribute("aria-description", deletionProtection);
        summary.setAttribute("aria-description", deletionProtection);
      }
      remove.title = deletionProtection ?? (self ? t("אי אפשר למחוק את החשבון שממנו אתם מנהלים", "You cannot delete your own administrator account here") : t("מחיקת חשבון לצמיתות", "Permanently delete account"));
      remove.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M9 6V4h6v2M5 6l1 15h12l1-15M10 10v7m4-7v7"/></svg>';
      remove.addEventListener("click", event => {event.preventDefault();event.stopPropagation();if (!remove.disabled) deletions.open(person);});
      summary.append(remove);
    }
    summary.append(chevron);
    card.append(summary);
    const content = element("div", null, "platform-admin-person-content");
    if (deletionProtection) content.append(element("p", deletionProtection));
    card.append(content);
    if (actions) {
      const controls = element("div", null, "platform-admin-person-actions");
      if (person.role === "admin")
        controls.append(
          element(
            "small",
            t(
              "הרשאות מנהלים מוגנות מפעולות למסלול יחיד.",
              "Administrator roles are protected from single-product actions.",
            ),
          ),
        );
      else {
        const remove = element(
          "button",
          t("הסרה ממסלול…", "Remove product access…"),
          "platform-admin-remove",
        );
        remove.type = "button";
        remove.disabled =
          person.email.toLowerCase() === user.email?.toLowerCase();
        remove.addEventListener("click", () =>
          actions.remove(person, selectedProduct),
        );
        controls.append(remove);
      }
      content.append(controls);
    }
    if (person.identityStatus !== "verified") {
      content.append(
        element(
          "p",
          t(
            "זהות לא זמינה או טרם אומתה. נתוני תוכניות אינם זמינים.",
            "Identity unavailable or not verified. Plan details are unavailable.",
          ),
        ),
      );
      return card;
    }
    const tableWrap = element("div", null, "platform-admin-table-wrap");
    const table = element("table");
    const caption = element(
      "caption",
      t("תוכניות, מערכות ואומדן חודשי", "Plans, systems and monthly estimate"),
    );
    table.append(caption);
    const head = table.createTHead().insertRow();
    for (const label of [
      t("מוצר", "Product"),
      t("גישה ותוכנית", "Access and plan"),
      t("שערים לחיוב", "Billable physical gates"),
      t("אומדן חודשי", "Monthly estimate"),
    ]) {
      const th = element("th", label);
      th.scope = "col";
      head.append(th);
    }
    const body = table.createTBody();
    const labels = {
      active: t("פעיל", "Active"),
      pending: t("ממתין", "Pending"),
      blocked: t("חסום", "Blocked"),
      "no-plan": t("ללא תוכנית", "No plan"),
      unavailable: t("לא זמין", "Unavailable"),
      "mfa-required": t("נדרש אימות", "Verification required"),
    };
    for (const id of selectedProduct === "all"
      ? visibleProductIds
      : [selectedProduct]) {
      const plan = person.products[id];
      const estimate = monthlyEstimate({ ...plan, billingExempt: exempt });
      const row = body.insertRow();
      const name = element(
        "th",
        `WIFIGATE ${id[0].toUpperCase() + id.slice(1)}`,
      );
      name.scope = "row";
      name.dir = "ltr";
      row.append(name);
      const member =
        plan?.state === "active" && ((id === "host" && !plan.role)
          || (id === "pay" && plan.personalRole === null))
          ? t("גישה דרך ארגון", "Organization access")
          : null;
      const personalAccess = id === "pay"
        ? plan?.personalRole === "user" ? planRoleName("user", language)
          : plan?.personalRole === "admin" ? planRoleName("admin", language)
          : plan?.personalAccessState === "blocked" ? t("גישה אישית חסומה", "Personal access blocked") : null
        : null;
      const access = [
        labels[plan?.state] || labels.unavailable,
        plan?.plan,
        personalAccess,
        member,
      ]
        .filter(Boolean)
        .join(" · ");
      const accessCell = element("td", access);
      accessCell.className = "platform-admin-access";
      row.append(accessCell);
      const quantity = element(
        "td",
        estimate ? String(estimate.physicalGates) : t("לא זמין", "Unavailable"),
      );
      quantity.dataset.label = t("שערים לחיוב", "Billable physical gates");
      row.append(quantity);
      const amount = element(
        "td",
        exempt ? t("ללא עלות", "Free") : formatMoney(estimate?.monthlyCents, estimate?.currency, language),
      );
      amount.dataset.label = t("אומדן חודשי", "Monthly estimate");
      amount.dir = "auto";
      row.append(amount);
    }
    tableWrap.append(table);
    content.prepend(tableWrap);
    return card;
  }

  function renderCounts(values = {}) {
    counts.replaceChildren(
      ...[
        [t("מייסדים", "Founders"), values.admins,"owner"],
        [t("משתמשים", "Users"), values.users,"accounts"],
        [t("סה״כ חשבונות", "Total accounts"), values.total,"overview"],
      ].map(([label, count,icon]) => {
        const tile = element("div");
        tile.dataset.metric = icon;
        const title = element("span",null,"platform-admin-metric-label");
        title.append(directoryIcon(icon),element("span",label));
        tile.append(
          title,
          element("strong", String(count ?? t("לא זמין", "Unavailable")), count == null ? "platform-admin-unavailable" : null),
        );
        return tile;
      }),
    );
  }

  async function loadFinancials() {
    const epoch = ++financialGeneration;
    revenue.setAttribute("aria-busy", "true");
    revenueValue.textContent = t("לא זמין", "Unavailable");
    revenueValue.classList.add("platform-admin-unavailable");
    revenueStatus.textContent = t(
      "מחשב אומדן לכל החשבונות בסינון…",
      "Calculating the estimate for every matching account…",
    );
    try {
      const data = await getPlatformDirectoryFinancials(
        user,
        selectedProduct,
        selected,
      );
      if (closed || epoch !== financialGeneration) return;
      const total =
        data.totals
          .map((value) =>
            formatMoney(value.amountCents, value.currency, language),
          )
          .join(" + ") || formatMoney(0, "USD", language);
      const policyReady = data.billingPolicy === "subscription-owners-v2";
      revenueValue.textContent = data.complete && policyReady ? total : t("לא זמין", "Unavailable");
      revenueValue.classList.toggle("platform-admin-unavailable", !data.complete || !policyReady);
      revenueStatus.textContent = !policyReady
        ? t("אומדן ההכנסות ממתין לעדכון הפרדת בעלי מנויים ומשתמשי ארגון בשרת.", "The revenue estimate awaits the server update separating subscription owners from organization users.")
        : data.unknownAccounts
        ? t(
            `סכום ידוע: ${total}. חסרים נתונים עבור ${data.unknownAccounts} חשבונות.`,
            `Known amount: ${total}. Data is missing for ${data.unknownAccounts} accounts.`,
          )
        : selectedProduct === "pay"
          ? t(
              "נתוני הכנסות Pay אינם זמינים כרגע.",
              "Pay revenue data is currently unavailable.",
            )
          : t(
              "אומדן לחודש מלא לפני מס עבור Host ו־Manager, לפי הסינון הנוכחי. הכנסות Pay וגבייה בפועל אינן כלולות.",
              "Full-month estimate before tax for Host and Manager, matching the current filters. Pay revenue and collected payments are excluded.",
            );
    } catch {
      if (!closed && epoch === financialGeneration)
        revenueStatus.textContent = t(
          "אומדן ההכנסות אינו זמין כרגע. אפשר לנסות לרענן.",
          "The revenue estimate is currently unavailable. Try refreshing.",
        );
    } finally {
      if (!closed && epoch === financialGeneration)
        revenue.setAttribute("aria-busy", "false");
    }
  }

  async function load(append = false) {
    const epoch = ++generation;
    root.setAttribute("aria-busy", "true");
    renderProductFilters();
    rows.classList.remove("platform-admin-organization-columns");
    organizationLabel.hidden=!organizationView();
    createOrganization.hidden=!organizationView();
    searchLabel.firstChild.textContent = selected === "organization-users" ? t("חיפוש חברי ארגון", "Search organization members") : organizationView() ? t("חיפוש ארגון", "Search organizations") : t("חיפוש חשבון", "Search accounts");
    search.placeholder = selected === "organization-users" ? t("שם ארגון או כתובת אימייל", "Organization name or email address") : organizationView() ? t("שם ארגון", "Organization name") : t("שם או כתובת אימייל", "Name or email address");
    hint.textContent=search.value.trim()?t("החיפוש מסנן את הרשימה בלבד; סיכום ההכנסות נשאר לפי המסלול והתפקיד שנבחרו.","Search filters the list only; revenue totals still follow the selected product and role."):t("הרחיבו כרטיס חשבון כדי לראות תוכניות ועלויות לפי מוצר.","Expand an account to see plans and costs by product.");
    refresh.disabled = true;
    if (!append) {
      rows.replaceChildren();
      organizationItems = [];
      renderCounts();
      revenue.hidden = organizationView();
      hint.hidden = organizationView();
      footnote.hidden = organizationView();
      listToolbar.querySelector(".platform-admin-invite")?.toggleAttribute("hidden", organizationView());
      if (product === "all" && !organizationView()) void loadFinancials();
      else financialGeneration++;
      next = null;
    }
    more.hidden = true;
    status.textContent = organizationView() ? t("טוען ארגונים…", "Loading organizations…") : t("טוען משתמשים ותוכניות…", "Loading people and plans…");
    for (const button of filters.querySelectorAll("button[data-role]"))
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.role === selected),
      );
    try {
      const data = await directorySearch.get(
        organizationView() ? "all" : selected,
        append ? next : undefined,
        selectedProduct,
        organizationView() ? "" : search.value.trim(),
      );
      if (closed || epoch !== generation) return;
      if (data.productCounts) {
        productCounts = data.productCounts;
        renderProductFilters();
      }
      if (!Object.keys(productCounts).length && selectedProduct !== "all") {
        const overview = await getPlatformDirectory(user, "all", undefined, "all");
        if (closed || epoch !== generation) return;
        productCounts = overview.productCounts ?? {};
        renderProductFilters();
      }
      renderCounts(data.counts);
      if (organizationView()) {
        const organizations = await getPlatformOrganizationOverview(user, selectedProduct, selected === "organization-users");
        if (closed || epoch !== generation) return;
        organizationItems=organizations.items;
        organizationSelect.replaceChildren(element("option",t("כל הארגונים","All organizations")),...organizationItems.map(org=>{const option=element("option",org.name);option.value=org.id;return option;}));
        organizationSelect.options[0].value="";
        if(!organizationItems.some(org=>org.id===organizationId))organizationId="";
        organizationSelect.value=organizationId;
        renderOrganizations();
        more.hidden = true;
        return;
      }
      rows.append(...data.items.map(personCard));
      next = data.nextCursor;
      more.hidden = !next;
      status.textContent = rows.childElementCount
        ? ""
        : t("לא נמצאו חשבונות.", "No accounts found.");
    } catch (error) {
      if (!closed && epoch === generation) {
        status.textContent =
          error.status === 403
            ? t(
                "נדרשת הרשאת מנהל מתאימה ואימות דו־שלבי כדי לצפות בנתונים.",
                "The appropriate administrator role and authenticator verification are required.",
              )
            : error.status === 413
              ? t(
                  "הרשימה חורגת ממגבלת הסקירה. נדרשת הרחבת הדפדוף בשרת.",
                  "The directory exceeds the overview limit. Backend pagination needs extending.",
                )
              : t(
                  "הנתונים אינם זמינים כרגע. אפשר לנסות לרענן.",
                  "Data is currently unavailable. Try refreshing.",
                );
      }
    } finally {
      if (!closed && epoch === generation) {
        root.setAttribute("aria-busy", "false");
        refresh.disabled = false;
      }
    }
  }
  void load();
  return {
    close() {
      closed = true;
      clearTimeout(searchTimer);directorySearch.clear();organizationActions?.destroy();organizationDeletion?.destroy();
      generation++;
      financialGeneration++;
      actions?.close();
      deletions?.close();
      root.replaceChildren();
      root.hidden = true;
    },
  };
}
