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
    wallet: "M20 8V5a2 2 0 0 0-2-2L5 6a3 3 0 0 0-2 3v9a3 3 0 0 0 3 3h14V8H5m15 4h-5a2 2 0 1 0 0 4h5m-4-2h.2",
    person: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM5 21a7 7 0 0 1 14 0",
    invite: "M14 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM3 21a7 7 0 0 1 14 0m0-12h6m-3-3v6",
    close: "m6 6 12 12M18 6 6 18",
    arrow: "m9 6 6 6-6 6",
    down: "m6 9 6 6 6-6",
    back: "M20 12H4m7-7-7 7 7 7",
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
  const copy = label => t(label, label);
  const format = (he, en, ...args) => t(he, en).replace(/\{(\d+)\}/g, (_, i) => String(args[i]));
  const unavailable = () => t("לא זמין", "Unavailable");
  const amount = value => value === "Unavailable" ? unavailable() : value;
  const accountRoles = [
    ["all", t("כל החשבונות", "All accounts")],
    ["admin", t("מייסדים", "Founders")],
    ["user", t("משתמשים", "Users")],
  ];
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
  if (!standalone) for (const [key, label, description, choices] of [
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
  if (!standalone) for (const role of ["all", ...organizationRoles]) {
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
  if (!standalone) for (const id of visibleProductIds) {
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
  const more = element("button", t("טעינת עוד רשומות", "Load more"), "platform-button");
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
  const searchLabel=element("label");
  const searchTitle = element("span", t("חיפוש חשבון","Search accounts"));
  const search=element("input");search.type="search";search.maxLength=254;search.autocomplete="off";search.placeholder=t("שם או כתובת אימייל","Name or email address");
  const searchField = element("span", null, "platform-admin-search-field");
  searchField.append(directoryIcon("search"), search);
  searchLabel.append(searchTitle, searchField);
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
          onChanged: changed,
        })
      : null;
  let invite, inviteFounder;
  if (actions) {
    invite = element(
      "button",
      t("הזמנת משתמש", "Invite a person"),
      "platform-button platform-admin-invite",
    );
    invite.type = "button";
    invite.prepend(directoryIcon("invite"));
    invite.addEventListener("click", () => actions.invite(selectedProduct));
    listToolbar.append(invite);
    if (ensureRecent) {
      inviteFounder = element(
        "button",
        t("הזמנת מייסד", "Invite a Founder"),
        "platform-button platform-admin-invite-founder",
      );
      inviteFounder.type = "button";
      inviteFounder.hidden = true;
      inviteFounder.prepend(directoryIcon("admin"));
      inviteFounder.addEventListener("click", () => {
        if (selected === "admin") actions.inviteFounder();
      });
    }
  }
  const revenue = element(standalone ? "button" : "section", null, "platform-admin-revenue");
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
  const directory = standalone ? mountDirectory() : null;
  if (!standalone) root.replaceChildren(header,overview,products,workbench,explanation);

  function control(label, className, handler, icon) {
    const button = element("button", label, className);
    button.type = "button";
    if (icon) button.prepend(directoryIcon(icon));
    button.addEventListener("click", handler);
    return button;
  }

  function selector(label, className, options, changed) {
    const select = element("select", null, className);
    select.setAttribute("aria-label", label);
    for (const [value, text] of options) select.append(new Option(text, value));
    select.addEventListener("change", () => changed(select.value));
    return select;
  }

  function picker(select) {
    const shell = element("span", null, "directory-picker");
    shell.append(select, directoryIcon("down"));
    return shell;
  }

  // A single drawer belongs to the authenticated directory. Existing mutation
  // dialogs keep their own focus, confirmation and reauthentication flows.
  function openDrawer(title, content, backLabel) {
    const drawer = directory.drawer;
    const head = element("div", null, "directory-drawer-head");
    const heading = element("h2", title);
    heading.id = "directory-drawer-title";
    const close = () => drawer.close();
    const dismiss = control(null, "directory-dismiss", close, "close");
    dismiss.setAttribute("aria-label", t("סגירה", "Close"));
    dismiss.autofocus = true;
    head.append(heading, dismiss);
    drawer.replaceChildren(head, ...content, control(backLabel, "directory-back", close, "back"));
    drawer.showModal();
    drawer.scrollTop = 0;
  }

  function metric(button, icon, label, value = element("strong")) {
    const symbol = element("span", null, "founder-metric-icon");
    if (icon === "wallet") symbol.classList.add("mint");
    symbol.append(directoryIcon(icon));
    const text = element("span");
    value.classList.add("founder-value");
    text.append(value, element("span", label, "founder-caption"));
    button.classList.add("founder-metric");
    button.replaceChildren(symbol, text);
    return value;
  }

  function mountDirectory() {
    function changeView(role, org = "") {
      selected = role;
      selectedOrganizationRole = "all";
      organizationId = org;
      search.value = "";
      clearTimeout(searchTimer);
      void load();
    }
    const overview = element("div", null, "founder-metrics four");
    const metrics = accountRoles.map(([role, label], i) => {
      const button = control(null, null, () => changeView(selected === role ? "all" : role));
      button.dataset.role = role;
      const value = metric(button, ["accounts", "admin", "person"][i],
        i === 0 ? t("סה״כ חשבונות", "Total accounts") : label);
      overview.append(button);
      return { button, value, key: ["total", "admins", "users"][i] };
    });
    revenue.type = "button";
    revenue.setAttribute("aria-haspopup", "dialog");
    metric(revenue, "wallet", t("אומדן חודשי", "Monthly estimate"), revenueValue);
    revenue.addEventListener("click", () => {
      const total = element("strong", revenueValue.textContent, "directory-sum");
      total.dir = "auto";
      openDrawer(t("סה״כ הכנסות חודשיות (אומדן)", "Total monthly revenue (estimate)"),
        [total, element("p", revenueStatus.textContent), note.cloneNode(true), footnote.cloneNode(true)],
        t("חזרה לחשבונות", "Back to accounts"));
    });
    revenueStatus.className = "directory-revenue-status";
    overview.append(revenue);

    const panel = element("section", null, "founder-panel directory-panel");
    const toolbar = element("div", null, "founder-toolbar");
    const tabs = element("nav", null, "directory-tabs");
    tabs.setAttribute("aria-label", t("סינון משתמשים", "Filter people"));
    for (const [role, label] of [
      ["all", t("חשבונות", "Accounts")],
      ["organizations", t("ארגונים", "Organizations")],
      ["organization-users", t("משתמשי ארגון", "Organization users")],
    ]) {
      const button = control(label, null, () => changeView(role));
      button.dataset.role = role;
      tabs.append(button);
    }
    const tools = element("div", null, "directory-actions");
    refresh.className = "directory-refresh";
    refresh.setAttribute("aria-label", t("רענון", "Refresh"));
    refresh.replaceChildren(directoryIcon("refresh"));
    tools.append(refresh);
    if (invite) tools.append(invite);
    if (inviteFounder) tools.append(inviteFounder);
    if (organizationActions) tools.append(createOrganization);
    toolbar.append(tabs, tools);
    const finder = element("div", null, "directory-finder");
    const plan = selector(t("סינון לפי מסלול", "Filter by plan"), "platform-admin-product-select",
      [["all", t("כל המסלולים", "All plans")], ...visibleProductIds.map(id => [id, nameFor(id)])], selectProduct);
    const role = selector(t("סוג חשבון", "Account type"), "platform-admin-role-select", accountRoles, changeView);
    const membership = selector(t("תפקיד בארגון", "Organization role"), "directory-member-select",
      [["all", t("כל התפקידים", "All roles")], ...organizationRoles.map(id => [id, roleHeading(id)])],
      value => { selectedOrganizationRole = value; renderOrganizations(); });
    organizationSelect.setAttribute("aria-label", t("בחירת ארגון", "Choose organization"));
    searchTitle.className = "directory-sr";
    searchField.className = "directory-search";
    searchLabel.className = "directory-search-label";
    finder.append(searchLabel, picker(plan), picker(role), picker(organizationSelect), picker(membership));
    const columnNames = element("div", null, "directory-columns directory-row");
    columnNames.setAttribute("aria-hidden", "true");
    const footer = element("div", null, "directory-footer");
    const resultCount = element("span");
    resultCount.setAttribute("role", "status");
    more.className = "directory-more";
    more.append(directoryIcon("down"));
    footer.append(resultCount, more);
    hint.className = "directory-hint";
    rows.className = "directory-rows";
    status.className = actionStatus.className = "directory-feedback";
    explanation.className = "directory-notes";
    panel.append(toolbar, finder, hint, status, actionStatus, columnNames, rows, footer);
    const drawer = element("dialog", null, "founder-drawer directory-drawer");
    drawer.setAttribute("aria-labelledby", "directory-drawer-title");
    drawer.addEventListener("close", () => { if (!drawer.open) drawer.replaceChildren(); });
    drawer.addEventListener("click", event => {
      if (event.target !== drawer) return;
      const box = drawer.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right ||
          event.clientY < box.top || event.clientY > box.bottom) drawer.close();
    });
    root.replaceChildren(overview, revenueStatus, panel, explanation, drawer);
    return {
      drawer, changeView,
      counts(values) {
        for (const { button, value, key } of metrics) {
          value.textContent = values[key] ?? "—";
          button.setAttribute("aria-pressed", String(selected === button.dataset.role));
        }
      },
      results(total) {
        const n = rows.childElementCount;
        resultCount.textContent = !n ? "" : !search.value.trim() && Number.isInteger(total) && total >= n
          ? format("מוצגים {0} מתוך {1}", "Showing {0} of {1}", n, total)
          : format("מוצגים {0}", "{0} shown", n);
        footer.hidden = !n;
      },
      sync() {
        const orgs = selected === "organizations", members = selected === "organization-users";
        const people = !organizationView();
        overview.classList.toggle("four", people);
        if (!people) revenueStatus.hidden = true;
        role.parentElement.hidden = !people;
        membership.parentElement.hidden = !members;
        organizationSelect.parentElement.hidden = people;
        if (!organizationActions) createOrganization.hidden = true;
        panel.dataset.view = people ? "accounts" : selected;
        for (const tab of tabs.children)
          tab.setAttribute("aria-pressed", String(tab.dataset.role === (people ? "all" : selected)));
        search.placeholder = members ? t("שם ארגון או כתובת אימייל", "Organization name or email address")
          : orgs ? t("חיפוש לפי שם הארגון", "Search by organization name")
          : t("חיפוש לפי שם או אימייל", "Search by name or email");
        for (const option of plan.options) {
          if (option.value === "all") continue;
          const count = productCounts[option.value];
          option.textContent = nameFor(option.value) + " · " + (Number.isInteger(count) ? count : unavailable());
        }
        plan.value = selectedProduct;
        role.value = people ? selected : "all";
        membership.value = selectedOrganizationRole;
        hint.hidden = !people || !search.value.trim();
        const labels = orgs ? [t("שם הארגון", "Organization name"), t("מסלולים", "Plans"), t("סטטוס", "Status")]
          : members ? [t("כתובת אימייל", "Email address"), t("תפקיד", "Role"), t("ארגון", "Organization"), t("מסלולים", "Plans")]
          : [t("שם ואימייל", "Name and email"), t("סוג חשבון", "Account type"), t("מסלולים", "Plans"), t("אומדן חודשי", "Monthly estimate")];
        columnNames.replaceChildren(...labels.map(label => element("span", label)));
      },
    };
  }

  function selectProduct(id) {
    if (selectedProduct === id) return;
    selectedProduct = id;
    organizationId="";search.value="";clearTimeout(searchTimer);
    void load();
  }

  function renderProductFilters() {
    if (directory) return directory.sync();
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

  function identityLabel(person) {
    const identity = element("span", null, "directory-who");
    // The directory does not expose the private profile artwork preference.
    const face = element("span", null, "directory-face");
    const image = element("img");
    image.src = "/assets/img/dashboard/profile-neutral.webp?v=20261216avatar1";
    image.alt = "";
    face.append(image);
    const label = element("span", null, "platform-admin-person-identity");
    const title = element("strong", person.name || person.email);
    title.dir = person.name ? "auto" : "ltr";
    label.append(title);
    if (person.name && person.name !== person.email) {
      const email = element("small", person.email);
      email.dir = "ltr";
      label.append(email);
    }
    identity.append(face, label);
    return identity;
  }

  function badges(ids) {
    const tags = element("span", null, "directory-tags");
    for (const id of ids) {
      const tag = element("bdi", nameFor(id).replace("WIFIGATE ", ""));
      tag.dir = "ltr";
      tags.append(tag);
    }
    if (!ids.length) tags.textContent = "—";
    return tags;
  }

  function statusText(value) {
    return ({
      active: t("פעיל", "Active"),
      pending: t("ממתין", "Pending"),
      blocked: t("חסום", "Blocked"),
      expired: t("פג תוקף", "Expired"),
      "no-plan": t("ללא תוכנית", "No plan"),
      "mfa-required": t("נדרש אימות", "Verification required"),
    })[value] ?? unavailable();
  }
  function stateBadge(state) {
    const label = element("span", statusText(state), "directory-state");
    label.dataset.state = state;
    return label;
  }
  function detailLine(name, value, description) {
    const row = element("div", null, "directory-detail");
    const text = element("div");
    const title = element("strong", name);
    title.dir = "auto";
    text.append(title);
    if (description) text.append(element("small", description));
    row.append(text, value);
    return row;
  }
  function sensitive(...items) {
    const details = element("details", null, "directory-sensitive");
    details.append(element("summary", t("פעולות רגישות", "Sensitive actions")), ...items);
    return details;
  }
  function drawerRow(type, handler, ...items) {
    const button = control(null, "directory-row " + type, handler);
    button.setAttribute("aria-haspopup", "dialog");
    button.append(...items, directoryIcon("arrow"));
    return button;
  }
  function organizationRow(org) {
    const identity = element("span", null, "directory-who");
    const name = element("strong", org.name);
    name.dir = "auto";
    identity.append(organizationArtwork(org), name);
    const row = drawerRow("platform-admin-organization", () => {
      const header = element("div", null, "directory-summary");
      header.append(identity.cloneNode(true), stateBadge(org.status));
      const members = control(t("צפייה בחברי הארגון", "View members"), "directory-primary", () => {
        directory.drawer.close();
        directory.changeView("organization-users", org.id);
      }, "accounts");
      const content = [header, ...Object.entries(org.products).map(([id, state]) =>
        detailLine(nameFor(id), stateBadge(state))), members];
      if (organizationDeletion) {
        const remove = control(t("מחיקת ארגון", "Delete organization"), "platform-admin-organization-delete",
          () => organizationDeletion.open(org));
        remove.setAttribute("aria-label", t("מחיקת ארגון: ", "Delete organization: ") + org.name);
        content.push(sensitive(remove));
      }
      openDrawer(t("פרטי הארגון", "Organization details"), content, t("חזרה לארגונים", "Back to organizations"));
    }, identity, badges(Object.keys(org.products)), stateBadge(org.status));
    return row;
  }

  function membershipRow(org, person, role) {
    const roleLabel = copy(organizationRoleName(role, language));
    const badge = element("span", roleLabel, "directory-role");
    badge.prepend(directoryIcon(role));
    const orgName = element("bdi", org.name, "directory-org-name");
    const plans = badges(person.accesses.map(([id]) => id));
    person.accesses.forEach(([id, access], index) => {
      const state = access.status ?? org.products[id];
      if (state) plans.children[index].append(" · " + statusText(state));
    });
    const row = drawerRow("directory-member", () => {
      const header = element("div", null, "directory-summary");
      header.append(identityLabel(person), badge.cloneNode(true));
      const content = [header, element("h3", org.name)];
      for (const [id, access] of person.accesses) {
        content.push(detailLine(nameFor(id), stateBadge(access.status || org.products[id]), roleLabel));
      }
      if (person.owner) {
        const total = person.billingExempt ? t("מייסד · ללא עלות", "Founder · Free") : person.subscriptionStatus === "active"
          ? amount(monthlyTotal({host:{state:"no-plan"},manager:{state:"no-plan"},...person.products}, language))
          : t("נתוני המנוי אינם זמינים", "Subscription data unavailable");
        content.push(detailLine(t("אומדן חודשי", "Monthly estimate"), element("bdi", total)),
          element("p", t("אומדן המנוי הכולל של הבעלים; אינו חיוב עבור התפקיד בארגון.", "Owner's total subscription estimate; not a fee for this organization role.")));
      } else content.push(element("p", t("חברות בארגון · ללא דמי מנוי", "Organization membership · No subscription fee")));
      openDrawer(t("פרטי חברות בארגון", "Membership details"), content, t("חזרה למשתמשי ארגון", "Back to organization users"));
    }, identityLabel(person), badge, orgName, plans);
    row.dataset.organizationRole = role;
    return row;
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
    if (directory) {
      const members = selected === "organization-users";
      const missing = new Set();
      const entries = members ? matches.flatMap(org => visibleRoles.flatMap(role => {
        if ((role === "owner" && !org.owner) || (role !== "owner" && !org.members)) missing.add(org.name);
        return peopleForRole(org, role).map(person => membershipRow(org, person, role));
      })) : matches.map(organizationRow);
      rows.replaceChildren(...entries);
      directory.results();
      status.textContent = missing.size
        ? t("נתוני התפקיד אינם זמינים.", "Role data unavailable.") + " " + [...missing].join(", ")
        : entries.length ? "" : t("לא נמצאו תוצאות תואמות.", "No matching results found.");
      return;
    }
    rows.classList.toggle("platform-admin-organization-columns", selected === "organization-users");
    rows.replaceChildren(...matches.map(selected === "organization-users" ? organizationPeopleCard : organizationCard));
    status.textContent = matches.length
      ? format("{0} ארגונים מוצגים", "{0} organizations shown", matches.length)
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

  function openAccount(person, founder, exempt, total, role) {
    const self = person.email.toLowerCase() === user.email?.toLowerCase();
    const summary = element("div", null, "directory-summary");
    summary.append(identityLabel(person), role.cloneNode(true));
    const content = [summary];
    if (person.identityStatus === "verified") {
      content.push(element("h3", t("מסלולים והרשאות", "Plans and permissions")));
      for (const id of selectedProduct === "all" ? visibleProductIds : [selectedProduct]) {
        const plan = person.products[id];
        const estimate = monthlyEstimate({ ...plan, billingExempt: exempt });
        const details = [plan?.plan];
        let action = stateBadge(plan?.state);
        if (plan?.state === "no-plan" && !founder && !self && actions) {
          details.push(t("ללא הרשאה", "No access"));
          action = control(t("הזמנה", "Invite"), "directory-invite",
            () => actions.invite(id, person), "invite");
        } else {
          if (plan?.state === "active" && id === "host" && !plan.role)
            details.push(t("גישה דרך ארגון", "Organization access"));
          if (id === "pay") {
            if (plan?.personalRole) details.push(copy(planRoleName(plan.personalRole, language)));
            else if (plan?.personalAccessState === "blocked")
              details.push(t("גישה אישית חסומה", "Personal access blocked"));
            if (plan?.state === "active" && plan.personalRole === null)
              details.push(t("גישה דרך ארגון", "Organization access"));
          }
          if (plan?.state !== "no-plan") {
            if (Number.isInteger(estimate?.physicalGates))
              details.push(t("שערים לחיוב", "Billable physical gates") + " " + estimate.physicalGates);
            details.push(exempt ? t("ללא עלות", "Free") : id === "pay" ? t("מחוץ לאומדן", "Excluded from estimate")
              : amount(formatMoney(estimate?.monthlyCents, estimate?.currency, language)));
          }
        }
        const item = detailLine(nameFor(id), action, details.filter(Boolean).join(" · "));
        item.classList.add("platform-admin-access");
        content.push(item);
      }
      const sum = detailLine(t("אומדן חודשי לפני מס", "Monthly estimate before tax"), element("bdi", total));
      sum.classList.add("directory-total");
      content.push(sum, element("p", founder
        ? t("הרשאות מנהלים מוגנות מפעולות למסלול יחיד.", "Administrator roles are protected from single-product actions.")
        : t("האומדן כולל את Manager ואת Host. חברות בארגון אינה כרוכה בתשלום.", "The estimate includes Manager and Host. Organization membership is free."), "directory-note"));
    } else content.push(element("p", t("זהות לא זמינה או טרם אומתה. נתוני תוכניות אינם זמינים.", "Identity unavailable or not verified. Plan details are unavailable.")));
    const controls = [];
    if (actions && !founder) {
      const remove = control(t("הסרה ממסלול…", "Remove product access…"), "platform-admin-remove",
        () => actions.remove(person, selectedProduct));
      remove.disabled = self;
      controls.push(remove);
    }
    if (deletions) {
      const protect = person.deletionProtected === true
        ? protectedAccountDeletionMessage(language)
        : self ? t("אי אפשר למחוק את החשבון שממנו אתם מנהלים", "You cannot delete your own administrator account here") : "";
      const remove = control(t("מחיקת החשבון לצמיתות", "Delete account permanently"), "platform-admin-delete",
        () => { if (!remove.disabled) deletions.open(person); });
      remove.setAttribute("aria-label", t("מחיקת חשבון לצמיתות: ", "Permanently delete account: ") + person.email);
      remove.disabled = self || person.deletionProtected === true;
      if (protect) {
        remove.title = protect;
        remove.setAttribute("aria-description", protect);
        controls.push(element("p", protect));
      }
      controls.push(remove);
    }
    if (controls.length) content.push(sensitive(...controls));
    openDrawer(t("פרטי חשבון", "Account details"), content, t("חזרה לחשבונות", "Back to accounts"));
  }

  function personCard(person) {
    const founder = person.role === "admin";
    const exempt = person.billingExempt === true || (person.products.host?.role === "admin" && person.products.host?.state === "active");
    const estimate = monthlyEstimate(person.products[selectedProduct]);
    const total = person.identityStatus !== "verified" ? unavailable()
      : exempt ? (directory ? t("ללא עלות", "Free") : t("ללא עלות · מייסד", "Free · Founder"))
      : amount(selectedProduct === "all" ? monthlyTotal(person.products, language)
        : formatMoney(estimate?.monthlyCents, estimate?.currency, language));
    if (directory) {
      const role = element("span", copy(planRoleName(person.role, language)), "directory-role");
      if (founder) {
        role.classList.add("directory-founder");
        role.prepend(directoryIcon("admin"));
      }
      const access = person.identityStatus !== "verified" ? [] :
        visibleProductIds.filter(id => founder || person.products[id]?.state === "active").reverse();
      const price = element("bdi", total, "platform-admin-person-price");
      const row = drawerRow("platform-admin-person platform-admin-person-summary",
        () => openAccount(person, founder, exempt, total, role), identityLabel(person), role, badges(access), price);
      if (person.deletionProtected === true) row.setAttribute("aria-description", protectedAccountDeletionMessage(language));
      return row;
    }
    const card = element("details", null, "platform-admin-person");
    const summary = element("summary", null, "platform-admin-person-summary");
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
    const price = element("span", null, "platform-admin-person-price");
    const value = element(
      "strong",
      person.identityStatus === "verified" ? total : t("לא זמין", "Unavailable"),
    );
    value.dir = "auto";
    price.append(element("small", t("אומדן לחודש", "Monthly estimate")), value);
    const chevron = element("span", "⌄", "platform-admin-chevron");
    chevron.setAttribute("aria-hidden", "true");
    summary.append(avatar, identity, badge, price, chevron);
    const content = element("div", null, "platform-admin-person-content");
    card.append(summary, content);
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
    if (directory) return directory.counts(values);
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
    if (directory) {
      revenue.disabled = true;
      revenueStatus.hidden = true;
    }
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
      if (directory) revenueStatus.hidden = Boolean(data.complete && policyReady && !data.unknownAccounts);
      revenueValue.textContent = data.complete && policyReady ? total : t("לא זמין", "Unavailable");
      revenueValue.classList.toggle("directory-long", total.length > 10);
      revenueValue.classList.toggle("platform-admin-unavailable", !data.complete || !policyReady);
      revenueStatus.textContent = !policyReady
        ? t("אומדן ההכנסות ממתין לעדכון הפרדת בעלי מנויים ומשתמשי ארגון בשרת.", "The revenue estimate awaits the server update separating subscription owners from organization users.")
        : data.unknownAccounts
        ? format(
            "סכום ידוע: {0}. חסרים נתונים עבור {1} חשבונות.",
            "Known amount: {0}. Data is missing for {1} accounts.",
            total, data.unknownAccounts,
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
      if (directory && !closed && epoch === financialGeneration) revenueStatus.hidden = false;
      if (!closed && epoch === financialGeneration)
        revenueStatus.textContent = t(
          "אומדן ההכנסות אינו זמין כרגע. אפשר לנסות לרענן.",
          "The revenue estimate is currently unavailable. Try refreshing.",
        );
    } finally {
      if (!closed && epoch === financialGeneration) {
        if (directory) revenue.disabled = false;
        revenue.setAttribute("aria-busy", "false");
      }
    }
  }

  async function load(append = false) {
    const epoch = ++generation;
    root.setAttribute("aria-busy", "true");
    renderProductFilters();
    rows.classList.remove("platform-admin-organization-columns");
    organizationLabel.hidden=!organizationView();
    createOrganization.hidden=!organizationView() || !organizationActions;
    searchLabel.firstChild.textContent = selected === "organization-users" ? t("חיפוש חברי ארגון", "Search organization members") : organizationView() ? t("חיפוש ארגון", "Search organizations") : t("חיפוש חשבון", "Search accounts");
    if (!directory) search.placeholder = selected === "organization-users" ? t("שם ארגון או כתובת אימייל", "Organization name or email address") : organizationView() ? t("שם ארגון", "Organization name") : t("שם או כתובת אימייל", "Name or email address");
    hint.textContent=search.value.trim()?t("החיפוש מסנן את הרשימה בלבד; סיכום ההכנסות נשאר לפי המסלול והתפקיד שנבחרו.","Search filters the list only; revenue totals still follow the selected product and role."):t("הרחיבו כרטיס חשבון כדי לראות תוכניות ועלויות לפי מוצר.","Expand an account to see plans and costs by product.");
    refresh.disabled = true;
    if (!append) {
      if (directory?.drawer.open) directory.drawer.close();
      rows.replaceChildren();
      directory?.results();
      organizationItems = [];
      renderCounts();
      revenue.hidden = organizationView();
      hint.hidden = organizationView() || Boolean(directory && !search.value.trim());
      footnote.hidden = organizationView();
      if (invite) invite.hidden = organizationView() || selected === "admin";
      if (inviteFounder) inviteFounder.hidden = selected !== "admin";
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
      directory?.results(data.counts?.[selected === "all" ? "total" : selected + "s"]);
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
      if (directory?.drawer.open) directory.drawer.close();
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
