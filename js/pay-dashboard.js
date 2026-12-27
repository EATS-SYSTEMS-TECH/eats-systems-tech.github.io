import { mountSystemPages, showSystemPageFor } from "./system-pages.js";
import { createPageReader } from "./workspace-pages.js";
import { workspaceText } from "./workspace-copy.js";
import { payRequest } from "./api/index.js";
import qrcode from "./vendor/qrcode-generator.js";
import { createManagerSystemCard, managerSystemArt } from "./manager-system-card.js";
import { createMySystemsRows } from "./my-systems-rows.js";
import { createManagerOrganizationCard, createOrganizationLogo } from "./manager-organization-card.js";
import { createManagerOrganizationPicker } from "./manager-organization-picker.js";
import { createManagerActivity } from "./manager-activity.js";
import { createOrganizationRoleCard } from "./role-guide.js";
import { planRoleName, organizationRoleName } from "./role-names.js";
import { isRollerShutter } from "./wifigate-objects.js";

const BASE = "/api/v1/pay";
const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
const icons = {
  gate: "M3 20v-8h4v8M5 12V7h15v5H5Zm4-5 3 5m2-5 3 5M3 20h6",
  "dual-control": "M4 4h16v16H4V4Zm3 4h10M7 12h10M7 16h10",
  group: "M3 6h7l2 2h9v12H3V6Zm1-3h7l2 2h6",
  systems: "M3 4h7v7H3V4Zm11 0h7v7h-7V4ZM3 15h7v6H3v-6Zm11 0h7v6h-7v-6Z",
  tune: "M4 7h16M4 17h16M8 4v6m8 4v6",
  qr: "M3 3h6v6H3V3Zm12 0h6v6h-6V3ZM3 15h6v6H3v-6Zm12 0h2v2h4v4h-6v-2m6-7v2m-10 1v6",
  arrow: "m15 5-7 7 7 7",
  info: "M12 11v6m0-10v1M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  trash: "M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7",
  refresh: "M20 7v5h-5M4 17v-5h5M6 7a7 7 0 0 1 12-1l2 6M4 12l2 6a7 7 0 0 0 12-1",
};
function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.6");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  const path = document.createElementNS(svg.namespaceURI, "path");
  path.setAttribute("d", icons[name] || icons.gate);
  svg.append(path);
  return svg;
}
export function payMoney(amount, currency, language = "en") {
  return Number.isSafeInteger(amount) && amount >= 0 && ["ILS", "USD", "EUR"].includes(currency)
    ? new Intl.NumberFormat(language === "he" ? "he-IL" : "en-GB", { style: "currency", currency }).format(amount / 100)
    : language === "he" ? "טרם הוגדר" : "Not configured";
}
export function safePayPointUrl(value, origin = location.origin) {
  if (typeof value !== "string" || !/^\/pay\/point\/\?id=[a-f0-9]{64}$/.test(value)) return null;
  return new URL(value, origin).href;
}
export function payTariff(config, language = "en") {
  const mode = config?.accessMode || "single-entry";
  const amount = payMoney(mode === "metered" ? config?.hourlyRateMinor : config?.priceMinor, config?.currency, language);
  const unit = mode === "metered" ? language === "he" ? "לשעה" : "per hour" : mode === "timed" ? language === "he" ? `${config?.windowMin || 60} דקות` : `${config?.windowMin || 60} minutes` : language === "he" ? "לכניסה" : "per entry";
  return `${amount} · ${unit}`;
}

export function createPayDashboard({ root, user, language = "en", api, onProfile = () => {}, ensureRecent = async () => {} }) {
  const t = (he, en) => workspaceText(language, he, en);
  const rawRequest = api ?? ((path, method = "GET", body, key) => payRequest(user, path, method, body, key));
  const request = (path, method = "GET", body, key) => activity.track(
    method !== "GET" ? t("מעדכן את הנתונים…", "Updating data…") : path.endsWith("/me") ? t("טוען את סביבת העבודה…", "Loading your workspace…") : t("טוען מערכות…", "Loading systems…"),
    // A price estimate and a ticket check change nothing.
    () => method === "GET" || /\/(?:estimate|verify)$/.test(path) ? rawRequest(path, method, body, key) : sendChange(path, method, body, key),
  );
  // The server accepts a change only soon after a sign-in. It checks this before
  // it touches anything, so a change it refused for this can be sent once more.
  async function sendChange(...change) {
    const guard = generation;
    const verifyIdentity = async options => {
      await activity.track(t("מאמת את הזהות…", "Verifying your identity…"), () => ensureRecent(options));
      if (closed || guard !== generation) throw new Error("CANCELLED");
    };
    await verifyIdentity();
    try {
      return await rawRequest(...change);
    } catch (error) {
      if (error?.code !== "RECENT_REAUTH_REQUIRED") throw error;
      await verifyIdentity({ force: true });
      return rawRequest(...change);
    }
  }
  let closed = false, generation = 0, profile, items = [], nextCursor = null, selected, tab = "overview", busy = false, organizationId = null, listView = "systems";
  let activeDialog, organizationPicker;
  let lastFocus;
  let draft;
  const historyToken = history.state?.payWorkspace?.token ?? crypto.randomUUID();
  let historyIndex = history.state?.payWorkspace?.index ?? 0, restoringHistory = false;
  let currentUrl = location.href, currentHistory = history.state;
  const hasPersonalWorkspace = () => ["admin", "user"].includes(profile?.personalRole);
  const formValues = form => JSON.stringify([...form.elements].filter(input => input.name).map(input => [input.name, input.type === "checkbox" ? input.checked : input.value]));
  const hasDraft = () => draft?.form.isConnected && draft.values !== formValues(draft.form);
  const canLeave = () => !hasDraft() || window.confirm(t("לעזוב את סביבת העבודה ולמחוק שינויים שלא נשמרו?", "Leave this workspace and discard unsaved changes?"));
  function readLocation() {
    const url = new URL(location.href);
    organizationId = url.searchParams.get("org") || null;
    listView = !organizationId && ["my-organizations", "choose-organization", "organizations"].includes(url.searchParams.get("view")) ? "organizations" : "systems";
  }
  function rememberLocation(push = false) {
    const url = new URL(location.href);
    if (organizationId) url.searchParams.set("org", organizationId);
    else url.searchParams.delete("org");
    url.searchParams.set("view", organizationId ? "systems" : listView === "organizations" ? hasPersonalWorkspace() ? "my-organizations" : "choose-organization" : "my-systems");
    if (push && url.href !== currentUrl) historyIndex++;
    const state = { ...history.state, payWorkspace: { token: historyToken, index: historyIndex } };
    history[push && url.href !== currentUrl ? "pushState" : "replaceState"](state, "", url);
    currentUrl = url.href; currentHistory = state;
  }
  function navigateTo(id, view = "systems") {
    if (!canLeave()) return;
    organizationId = id; listView = view;
    rememberLocation(true);
    return load();
  }
  function onHistory(event) {
    if (closed) return;
    if (restoringHistory) { restoringHistory = false; return; }
    if (!canLeave()) {
      const target = event.state?.payWorkspace;
      if (target?.token === historyToken && target.index !== historyIndex) {
        restoringHistory = true;
        history.go(historyIndex - target.index);
      } else history.replaceState(currentHistory, "", currentUrl);
      return;
    }
    const target = event.state?.payWorkspace;
    if (target?.token === historyToken) historyIndex = target.index;
    readLocation();
    void load();
  }
  const beforeUnload = event => {
    if (!hasDraft()) return;
    event.preventDefault(); event.returnValue = "";
  };
  root.className = "pay-dashboard";
  root.replaceChildren();
  const shell = el("div", undefined, "manager-shell pay-shell");
  shell.dataset.mode = "workspace";
  const navigation = el("nav", undefined, "manager-nav pay-nav");
  navigation.setAttribute("aria-label", t("ניווט Pay", "Pay navigation"));
  const main = el("div", undefined, "manager-main pay-main");
  const live = el("p", "", "manager-status pay-live");
  live.setAttribute("role", "status");
  live.setAttribute("aria-live", "polite");
  const content = el("section", undefined, "manager-view pay-view pay-content");
  main.append(live, content);
  shell.append(navigation, main);
  root.append(shell);
  const activity = createManagerActivity({ main, view: content, language });
  function button(text, action, cls = "") {
    const b = el("button", text, "manager-button pay-button " + cls);
    b.type = "button";
    b.addEventListener("click", action);
    return b;
  }
  function errorText(error) {
    const code = String(error?.code ?? error?.message);
    if (code === "RECENT_REAUTH_REQUIRED") return t("נדרש אימות חשבון חדש לפני הפעולה. נסו שוב והשלימו את האימות.", "A new account verification is required. Try again and complete verification.");
    if (code === "auth/popup-blocked") return t("הדפדפן חסם את חלון האימות. אפשרו חלונות קופצים לאתר ולחצו שוב.", "The browser blocked the verification window. Allow pop-ups for this site and try again.");
    if (code === "auth/user-mismatch") return t("בחלון האימות נבחר חשבון אחר. בחרו את החשבון שמחובר לאתר. לא בוצע שינוי.", "A different account was chosen for verification. Choose the account you are signed in with. Nothing was changed.");
    if (code === "auth/network-request-failed") return t("אין חיבור לאינטרנט לאימות החשבון. בדקו את החיבור ונסו שוב.", "There is no connection for account verification. Check the connection and try again.");
    if (/^(?:auth\/|mfa-)/.test(code)) return t("אימות הזהות לא הושלם. לא בוצע שינוי.", "Identity verification was not completed. Nothing was changed.");
    if (error?.status === 409 || error?.code === "VERSION_CONFLICT") return t("הפרטים עודכנו במקביל. טענו את הפרטים העדכניים לפני שמירה נוספת.", "These details changed in another session. Load the latest details before saving again.");
    if (error?.status === 403) return t("הגישה לפעולה הזו אינה זמינה. רעננו את סביבת העבודה ובחרו ארגון מורשה.", "Access to this action is unavailable. Refresh the workspace and choose an authorized organization.");
    if (error?.status === 404) return t("המערכת אינה זמינה לחשבון הזה. ייתכן שהקישור אליה הוסר.", "This system is not available to this account. Its link may have been removed.");
    if (error?.status === 429) return t("בוצעו בקשות רבות בזמן קצר. המתינו מעט ונסו שוב.", "Too many requests. Wait a moment and try again.");
    if (error?.code === "PAY_MODE_UNSUPPORTED") return t("התעריף שנבחר אינו זמין למערכת הזו. טענו את פרטי המערכת העדכניים ובחרו מתוך האפשרויות הזמינות.", "The selected tariff is not available for this system. Load the latest system details and choose an available option.");
    return t("לא הצלחנו להשלים את הפעולה. בדקו את החיבור ונסו שוב.", "We could not complete the action. Check your connection and try again.");
  }
  function announce(text, state = "info") {
    if (closed) return;
    live.textContent = text;
    live.dataset.state = state;
    live.setAttribute("role", state === "error" ? "alert" : "status");
  }
  function loading() {
    content.replaceChildren();
    content.setAttribute("aria-busy", "true");
    announce("");
  }
  function failure(error, retry) {
    content.setAttribute("aria-busy", "false");
    content.replaceChildren();
    const box = el("section", undefined, "manager-empty manager-empty-systems pay-empty pay-error");
    box.setAttribute("role", "alert");
    box.append(icon("info"), el("h4", t("לא ניתן לטעון כרגע", "Unable to load right now")), el("p", errorText(error)), button(t("ניסיון נוסף", "Try again"), retry));
    content.append(box);
  }
  function cancelDialog() {
    if (!activeDialog) return;
    activeDialog.close();
    activeDialog.remove();
    activeDialog = undefined;
    activity.pause(false);
    if (lastFocus?.isConnected) lastFocus.focus();
  }
  function closeView() { ++generation; cancelDialog(); activity.reset(); selected = undefined; busy = false; }
  const organizationRole = role => organizationRoleName(role, language);
  function renderNavigation() {
    organizationPicker?.destroy();
    organizationPicker = undefined;
    navigation.replaceChildren();
    if (!profile) return;
    if (hasPersonalWorkspace()) {
      const personalNavigation = el("section", undefined, "manager-personal-navigation");
      personalNavigation.setAttribute("aria-label", t("סביבת עבודה אישית", "Personal workspace"));
      personalNavigation.append(el("p", t("סביבת עבודה אישית", "Personal workspace"), "manager-nav-title"));
      navigation.append(personalNavigation);
      const roles = el("div", undefined, "manager-sidebar-roles");
      const role = el("span", planRoleName(profile.personalRole, language));
      role.dir = "ltr";
      roles.append(role);
      personalNavigation.append(roles);
      const personal = button(t("המערכות שלי", "My systems"), () => void navigateTo(null));
      const organizations = button(t("הארגונים שלי", "My organizations"), () => void navigateTo(null, "organizations"));
      if (!organizationId) (listView === "organizations" ? organizations : personal).setAttribute("aria-current", "page");
      personalNavigation.append(personal, organizations);
    }
    if (profile.organizations?.length) {
      const organizationArea = el("section", undefined, "manager-organization-area");
      organizationArea.setAttribute("aria-label", t("סביבת הארגון", "Organization workspace"));
      organizationArea.append(el("p", t("סביבת הארגון", "Organization workspace"), "manager-nav-title"));
      navigation.append(organizationArea);
      organizationPicker = createManagerOrganizationPicker({
        organizations: profile.organizations.map(org => ({ ...org, name: org.name || t("ארגון", "Organization"), role: org.role })),
        selectedId: organizationId,
        language,
        onSelect: id => navigateTo(id),
      });
      organizationArea.append(organizationPicker.root);
      if (organizationId && profile.organizations.some(org => org.id === organizationId)) {
        const organizationSystems = button(t("מערכות הארגון", "Organization systems"), () => void navigateTo(organizationId));
        organizationSystems.dataset.organizationView = "systems";
        organizationSystems.setAttribute("aria-current", "page");
        organizationArea.append(organizationSystems);
      }
    }
  }
  function renderOrganizations() {
    const heading = el("div", undefined, "manager-toolbar pay-list-toolbar");
    heading.append(el("h3", hasPersonalWorkspace() ? t("הארגונים שלי", "My organizations") : t("בחירת ארגון", "Choose organization")), button(t("רענון", "Refresh"), () => void load()));
    content.append(heading);
    if (!hasPersonalWorkspace()) content.append(el("p", t("בחרו ארגון כדי לצפות במערכות ובתעריפים בהתאם לתפקיד שלכם.", "Choose an organization to view its systems and tariffs with your assigned role."), "manager-muted"));
    const grid = el("div", undefined, "manager-org-columns pay-organization-list");
    for (const organization of profile?.organizations || []) {
      const actions = el("div", undefined, "manager-org-actions");
      actions.append(button(t("כניסה לארגון", "Open organization"), () => void navigateTo(organization.id), "primary"));
      const knownCount = Number.isSafeInteger(organization.linkedSystemCount) && organization.linkedSystemCount >= 0;
      const card = createManagerOrganizationCard({ organization: { ...organization, name: organization.name || t("ארגון", "Organization"), linkedSystemCount: knownCount ? organization.linkedSystemCount : 0 }, language, actions });
      card.classList.add("pay-organization-card");
      if (!organization.owner?.email) card.querySelector(".manager-org-owner").replaceChildren(el("small", t("הגישה שלכם", "Your access")), el("strong", organizationRole(organization.role)));
      if (!knownCount) card.querySelector(".manager-org-count").remove();
      grid.append(card);
    }
    content.append(grid);
    if (!grid.childElementCount) {
      const empty = el("section", undefined, "manager-empty manager-empty-systems pay-empty");
      empty.append(el("h4", t("הארגונים שלכם יופיעו כאן", "Your organizations will appear here")), el("p", t("כאן מוצגים ארגונים שבהם הוגדרה לחשבון שלכם גישת Pay פעילה.", "This area shows organizations where your account has active Pay access.")));
      content.append(empty);
    }
  }
  function card(system) {
    const actions = el("div", undefined, "manager-system-actions");
    actions.append(button(t("פתיחת סביבת ניהול", "Open workspace"), () => void openSystem(system), "primary"));
    const value = createManagerSystemCard({ system: { ...system, name: system.name || system.config?.displayName || t("מערכת", "System"), systemIds: system.systemIds || [system.targetId] }, language, actions });
    value.classList.add("pay-system-card");
    value.dataset.systemId = system.id;
    if (system.config) {
      const price = el("div", undefined, "pay-card-rate");
      price.append(el("span", modeLabel(system.config.accessMode)), el("strong", payTariff(system.config, language)));
      actions.before(price);
    }
    return value;
  }
  function fold(title, subtitle, body, open = false) {
    const details = el("details", undefined, "manager-examples dashboard-examples pay-fold");
    details.open = open;
    details.append(el("summary", title));
    if (subtitle) details.append(el("p", subtitle, "manager-muted"));
    details.append(body);
    return details;
  }
  function setupGuide() {
    const guide = el("details", undefined, "manager-setup-guide dashboard-examples pay-fold");
    guide.append(el("summary", t("איך מוסיפים מערכת?", "How do I add a system?")), el("p", t("מקשרים את המערכת לחשבון שלכם בתהליך הפעלה מאומת, ואז מנהלים את נקודת Pay כאן באתר.", "Link a system to your account through verified activation, then manage its Pay point here on the website.")));
    const steps = el("ol", undefined, "manager-setup-steps");
    for (const [title, description] of [
      [t("התחברו לאותו חשבון", "Sign in with the same account"), t("השתמשו בחשבון WIFIGATE שבו אתם מחוברים באתר.", "Use the WIFIGATE account you use on this website.")],
      [t("ודאו שגישת Pay פעילה", "Check your Pay access"), t("קישור מערכת זמין לאחר אישור גישת Pay ובהפעלה מבוקרת.", "System linking is available after Pay access approval through controlled activation.")],
      [t("בחרו את המערכת באפליקציה", "Choose your system in the app"), t("נדרשת גישת מנהל מקומי מאומתת. הפעילו Bluetooth והישארו ליד המערכת לצורך אימות הקישור.", "Verified local administrator access is required. Enable Bluetooth and stay near the system to verify its link.")],
      [t("השלימו את הקישור המאומת", "Complete verified linking"), t("בתהליך ההפעלה המבוקר השלימו את אימות המערכת והמתינו לאישור שקושרה לחשבון.", "During controlled activation, complete system verification and wait for confirmation that it is linked to your account.")],
      [t("חזרו אל המערכות שלי באתר", "Return to My systems on the website"), t("פתחו את Pay עם אותו חשבון ולחצו רענון. בחרו את המערכת כדי להכין את הנקודה והתעריף.", "Open Pay with the same account and select Refresh. Choose your system to prepare its point and tariff.")],
    ]) { const step = el("li"); step.append(el("strong", title), el("p", description)); steps.append(step); }
    guide.append(steps);
    return guide;
  }
  function organizationHeader(organization) {
    const header = el("section", undefined, "manager-organization-header pay-organization-header");
    const name = organization.name || t("ארגון", "Organization");
    const text = el("div", undefined, "manager-organization-identity");
    text.append(el("p", t("סביבת הארגון", "Organization workspace"), "manager-eyebrow"), el("h2", name), el("p", t("גישה לנקודות ולתעריפים של הארגון", "Access to your organization's points and tariffs"), "manager-muted"));
    header.append(createOrganizationLogo({ ...organization, name }, language, "manager-organization-logo"), text, button(t("כל הארגונים", "All organizations"), () => void navigateTo(null, "organizations")));
    content.append(header);
    const details = el("div");
    details.append(createOrganizationRoleCard({ product: "pay", language, role: organization.role, plan: hasPersonalWorkspace() ? profile.personalRole : null, organizationName: organization.name }));
    const disclosure = fold(t("התפקיד וההרשאות שלי", "My role and permissions") + " · " + organizationRole(organization.role), "", details);
    disclosure.classList.add("manager-organization-disclosure");
    content.append(disclosure);
  }
  function renderList(firstNewId) {
    // A continuation must keep the text typed while the request was in flight.
    const queries = new Map();
    if (firstNewId) for (const field of content.querySelectorAll('input[type="search"]')) {
      queries.set(field.closest("[data-row]")?.dataset.row ?? "", field.value);
    }
    content.setAttribute("aria-busy", "false");
    content.replaceChildren();
    renderNavigation();
    delete document.body.dataset.organizationRole;
    if (listView === "organizations" || (!organizationId && !hasPersonalWorkspace())) { renderOrganizations(); return; }
    const organization = profile?.organizations?.find(item => item.id === organizationId);
    if (organization) {
      organizationHeader(organization);
      document.body.dataset.organizationRole = organization.role;
    } else delete document.body.dataset.organizationRole;
    const bar = el("div", undefined, "manager-toolbar pay-list-toolbar");
    bar.append(el("h3", organizationId ? t("מערכות הארגון", "Organization systems") : t("המערכות שלי", "My systems")), button(t("רענון", "Refresh"), () => void load()));
    content.append(bar);
    const searchLabel = el("label", undefined, "manager-organization-search pay-search");
    searchLabel.append(el("span", t("חיפוש במערכות שנטענו", "Search loaded systems"), "pay-sr-only"));
    const search = el("input"); search.type = "search"; search.placeholder = t("חיפוש מערכת", "Search systems"); search.maxLength = 100;
    // My systems uses the shared search of the organization rows.
    searchLabel.append(search); if (organizationId) content.append(searchLabel);
    const grid = el("div", undefined, "manager-grid pay-system-grid");
    // My systems uses the same organization rows as Manager and Host.
    const rows = el("div", undefined, "pay-system-rows");
    const emptySearch = el("p", t("לא נמצאו מערכות לחיפוש הזה.", "No systems match this search."), "pay-empty-search"); emptySearch.hidden = true;
    const searchText = (system) => `${system.name || ""} ${system.targetId || ""} ${system.config?.displayName || ""}`;
    if (organizationId) {
      const pages = mountSystemPages(grid, items, card, language, (n) => {
        emptySearch.hidden = n !== 0 || items.length === 0;
      });
      search.addEventListener("input", () => {
        const query = search.value.trim().toLocaleLowerCase(language);
        pages.filter(query ? (system) => searchText(system).toLocaleLowerCase(language).includes(query) : null);
      });
      content.append(grid, emptySearch);
      if (!pages.controls.hidden) content.append(pages.controls);
    } else if (items.length) {
      const groups = createMySystemsRows({
        systems: items,
        organizations: profile?.organizations ?? [],
        organizationOf: (system) => system.organization?.id ?? null,
        renderCard: card,
        onOpenOrganization: (org) => void navigateTo(org.id),
        searchText,
        language,
      });
      for (const group of groups) rows.append(group);
      content.append(rows);
    }
    if (firstNewId) {
      for (const field of content.querySelectorAll('input[type="search"]')) {
        const query = queries.get(field.closest("[data-row]")?.dataset.row ?? "");
        if (query) {
          field.value = query;
          field.dispatchEvent(new Event("input"));
        }
      }
      showSystemPageFor(content, firstNewId);
    }
    if (!items.length) {
      const empty = el("section", undefined, "manager-empty manager-empty-systems pay-empty");
      empty.append(icon("systems"), el("h3", organizationId ? t("עדיין אין מערכות בארגון הזה", "No systems in this organization yet") : t("המערכת הראשונה שלכם מתחילה כאן", "Your first system starts here")), el("p", organizationId ? t("בעל מערכת יכול לשייך אותה לארגון מתוך סביבת הניהול האישית שלו, אם הוא מנהל בארגון.", "A system owner who administers this organization can assign a system from their personal workspace.") : t("מערכות שקושרו לחשבון שלכם יוצגו כאן. חברו מערכת דרך האפליקציה.", "Systems linked to your account will appear here. Connect a system in the app.")));
      content.append(empty);
    }
    if (nextCursor) {
      const more = button(t("טעינת מערכות נוספות", "Load more systems"), async () => {
        if (busy) return; busy = true; more.disabled = true; more.setAttribute("aria-busy", "true");
        const guard = generation;
        try {
          const result = await request(`${BASE}/systems?limit=50&cursor=${encodeURIComponent(nextCursor)}${organizationId ? `&organizationId=${encodeURIComponent(organizationId)}` : ""}`);
          if (closed || guard !== generation) return;
          const offset = items.length;
          appendPage(result);
          if (items.length !== offset) renderList(items[offset].id);
          else if (!nextCursor) more.remove();
          announce(t("מערכות נוספות נטענו.", "More systems loaded."));
        } catch (error) { if (!closed && guard === generation) announce(errorText(error), "error"); }
        finally { if (!closed && guard === generation) { busy = false; more.disabled = false; more.removeAttribute("aria-busy"); } }
      });
      content.append(more);
    }
  }
  let appendSystems;
  function appendPage(result) {
    if (result?.paymentsEnabled !== false) throw new Error("invalid-response");
    nextCursor = appendSystems(result, items);
  }
  async function load(successMessage = "") {
    closeView(); const guard = generation;
    items = []; nextCursor = null;
    appendSystems = createPageReader({ key: (system) => system.id, invalid: "invalid-response" });
    loading();
    try {
      const me = await request(`${BASE}/me`);
      if (closed || guard !== generation) return;
      if (!["admin", "user"].includes(me?.role) || me.user?.uid !== user.uid || me.paymentsEnabled !== false || !Array.isArray(me.organizations) || me.organizations.some(org => !org || typeof org.id !== "string" || !org.id || !["owner", "admin", "staff", "viewer"].includes(org.role))) throw new Error("invalid-response");
      profile = me;
      if (organizationId && !me.organizations.some(org => org.id === organizationId)) {
        organizationId = null; listView = "organizations";
      }
      if (!organizationId && !hasPersonalWorkspace()) listView = "organizations";
      rememberLocation();
      onProfile(me);
      renderNavigation();
      if (listView === "organizations") { renderList(); announce(successMessage); return; }
      const systems = await request(`${BASE}/systems?limit=50${organizationId ? `&organizationId=${encodeURIComponent(organizationId)}` : ""}`);
      if (closed || guard !== generation) return;
      appendPage(systems);
      renderList(); announce(successMessage);
    } catch (error) {
      if (!closed && guard === generation) {
        profile = undefined; renderNavigation();
        delete document.body.dataset.organizationRole;
        failure(error, () => void load());
      }
    }
  }
  async function openSystem(system, initialTab = "overview") {
    cancelDialog(); activity.reset(); const guard = ++generation;
    selected = system; tab = initialTab; busy = false;
    loading();
    try {
      const result = await request(`${BASE}/systems/${encodeURIComponent(system.id)}`);
      if (closed || guard !== generation) return;
      if (!result.system || result.system.id !== system.id || result.paymentsEnabled !== false) throw new Error("invalid-response");
      selected = result.system; renderSystem(); announce("");
    } catch (error) { if (!closed && guard === generation) failure(error, () => void openSystem(system)); }
  }
  function back() { if (canLeave()) void load(); }
  function renderSystem() {
    content.setAttribute("aria-busy", "false"); content.replaceChildren();
    renderNavigation();
    const header = el("header", undefined, "manager-workspace-head pay-detail-header");
    header.append(el("h3", selected.name || selected.config?.displayName || t("מערכת", "System")), button(t("סיום וחזרה", "End and return"), back, "pay-back"));
    if ((selected.permissions?.canRemove || selected.permissions?.canAssignOrganization)) {
      const menu = el("details", undefined, "manager-system-menu pay-system-actions");
      const trigger = el("summary"); trigger.setAttribute("aria-label", t("פעולות מערכת", "System actions"));
      trigger.title = t("פעולות מערכת", "System actions");
      trigger.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';
      const actions = el("div", undefined, "manager-system-options");
      if (selected.permissions?.canAssignOrganization) actions.append(button(t("שיוך לארגון", "Assign to organization"), () => { menu.open = false; showAssignment(); }));
      if (selected.permissions?.canRemove) { const remove = button(t("ניתוק מ־Pay", "Unlink from Pay"), () => { menu.open = false; showRemoval(); }, "pay-danger-outline"); remove.prepend(icon("trash")); actions.append(remove); }
      menu.addEventListener("keydown", event => { if (event.key === "Escape") { event.preventDefault(); menu.open = false; trigger.focus(); } });
      menu.addEventListener("focusout", event => { if (event.relatedTarget && !menu.contains(event.relatedTarget)) menu.open = false; });
      menu.append(trigger, actions); header.append(menu);
    }
    content.append(header);
    const navigation = el("nav", undefined, "manager-tabs pay-tabs");
    navigation.setAttribute("aria-label", t("סביבת ניהול Pay", "Pay management workspace"));
    navigation.setAttribute("role", "tablist");
    for (const [id, label, glyph] of [["overview", t("סקירה", "Overview"), "systems"], ["settings", t("נקודה ותעריף", "Point and tariff"), "tune"], ["activity", t("כרטיסים ותשלומים", "Tickets and payments"), "info"], ["preview", t("תצוגת לקוח", "Customer preview"), "qr"]]) {
      const b = button(label, () => { if (!busy && id !== tab && canLeave()) { tab = id; renderSystem(); } }); b.prepend(icon(glyph)); b.dataset.payTab = id; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String(tab === id));
      if (tab === id) b.setAttribute("aria-current", "page"); navigation.append(b);
    }
    content.append(navigation);
    if (tab === "settings") renderSettings();
    else if (tab === "activity") renderActivity();
    else if (tab === "preview") renderPreview();
    else renderOverview();
  }
  function modeLabel(mode) {
    return mode === "metered" ? t("לפי זמן שהייה", "Pay on exit") : mode === "timed" ? t("גישה לזמן מוגדר", "Timed access") : t("כניסה אחת", "Single entry");
  }
  const statusNames = {
    closed: t("נסגרה על ידי הצוות", "Closed by staff"), entering: t("ממתין לבקר", "Awaiting controller"), entry_failed: t("כניסה לא אושרה", "Entry declined"),
    inside: t("בשהייה", "Inside"), unpaid: t("יתרה לתשלום", "Balance due"), paid: t("שולם", "Paid"), exited: t("יצא", "Exited"), used: t("נוצל", "Used"),
    payment_verified: t("בתוקף", "Valid"), expired: t("פג תוקף", "Expired"), refunded: t("זוכה", "Refunded")
  };
  const statusOf = row => row.status === "payment_verified" && Date.parse(row.validUntil) <= Date.now() ? "expired" : row.status;
  function ledger() {
    return (selected.paymentActivity || []).filter(row =>
      row?.paymentMode === "mock" && row.chargedMinor === 0 && row.currency === "ILS" &&
      /^[a-f0-9]{64}$/.test(row.id) && /^WGT-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/.test(row.number) &&
      Object.hasOwn(statusNames, row.status) && Number.isSafeInteger(row.priceMinor) && row.priceMinor >= 0 &&
      Number.isFinite(Date.parse(row.verifiedAt)) && Number.isFinite(Date.parse(row.validUntil)));
  }
  function summary(rows) {
    const line = el("dl", undefined, "pay-totals");
    for (const [name, count] of [
      [t("כרטיסים שהונפקו", "Tickets issued"), rows.length],
      [t("בתוקף", "Valid now"), rows.filter(row => statusOf(row) === "payment_verified").length],
      [t("פג תוקף", "Expired"), rows.filter(row => statusOf(row) === "expired").length],
      [t("זיכויים", "Refunds"), rows.filter(row => row.refundedAt).length]
    ]) {
      const item = el("div");
      item.append(el("dt", name), el("dd", count));
      line.append(item);
    }
    if (rows.length === 101) line.append(el("small", t("לפי 101 הכרטיסים האחרונים", "Latest 101 tickets")));
    return line;
  }
  function showRefund(row) {
    const closeStay = row.accessMode === "metered" && ["entering", "inside", "paid", "unpaid"].includes(row.status);
    if (busy || !selected.organization || !selected.permissions.canConfigure || (!closeStay && (row.pending || row.lastOpenedAt || statusOf(row) !== "payment_verified"))) return;
    cancelDialog();
    lastFocus = document.activeElement;
    const guard = generation;
    const dialog = el("dialog", undefined, "manager-confirm-dialog pay-dialog");
    dialog.dir = language === "he" ? "rtl" : "ltr";
    const title = el("h2", closeStay ? t("סגירת שהייה וויתור על היתרה", "Close stay and waive balance") : t("זיכוי כרטיס", "Refund ticket"));
    title.id = "pay-refund-title";
    dialog.setAttribute("aria-labelledby", title.id);
    const label = el("label", closeStay ? t("סיבת הסגירה לאחר בדיקת היציאה", "Reason for closure after checking the exit") : t("סיבת הזיכוי", "Refund reason"));
    const form = el("form", undefined, "manager-form pay-refund-form");
    const reason = el("textarea");
    reason.maxLength = 120; reason.minLength = 2; reason.required = true; reason.rows = 3;
    label.append(reason);
    const alert = el("p"); alert.setAttribute("role", "alert");
    const controls = el("div", undefined, "manager-confirm-actions");
    const cancel = button(t("ביטול", "Cancel"), cancelDialog);
    const confirm = el("button", closeStay ? t("אישור סגירה", "Confirm closure") : t("אישור זיכוי", "Confirm refund"), "manager-button pay-button primary");
    confirm.type = "submit"; controls.append(cancel, confirm);
    form.append(label, alert, controls);
    let attempt;
    form.onsubmit = async event => {
      event.preventDefault();
      if (busy) return;
      const value = reason.value.trim();
      if (value.length < 2) { alert.textContent = t("יש לציין סיבה.", "Enter a reason."); reason.focus(); return; }
      if (attempt?.reason !== value) attempt = { reason: value, key: crypto.randomUUID() };
      busy = true; confirm.disabled = cancel.disabled = reason.disabled = true;
      try {
        const result = await request(BASE + "/tickets/" + row.id + (closeStay ? "/close" : "/refund"), "POST", { reason: value }, attempt.key);
        if (closed || guard !== generation || !dialog.isConnected) return;
        if (result.ticket?.id !== row.id || result.ticket.status !== (closeStay ? "closed" : "refunded") || result.paymentsEnabled !== false) throw new Error("invalid-response");
        Object.assign(row, {pending: false}, result.ticket);
        busy = false; cancelDialog(); renderSystem();
        announce(closeStay ? t("השהייה נסגרה ללא פקודה לבקר.", "Stay closed without a command to the controller.") : t("הכרטיס זוכה ותוקפו בוטל.", "Ticket refunded and invalidated."));
      } catch (error) {
        if (closed || guard !== generation) return;
        alert.textContent = errorText(error);
        busy = false; confirm.disabled = cancel.disabled = reason.disabled = false;
      }
    };
    const ref = el("strong", row.number + " · " + payMoney(row.priceMinor, row.currency, language)); ref.dir = "ltr";
    dialog.append(title, ref, el("p", t("לאחר האישור הכרטיס לא יהיה תקף.", "This ticket will no longer be valid.")), form);
    dialog.oncancel = event => { event.preventDefault(); if (!busy) cancelDialog(); };
    activeDialog = dialog; root.append(dialog); activity.pause(true); dialog.showModal(); reason.focus();
  }
  function staffCheck() {
    const scope = profile?.organizations.find(item => item.id === selected.organization?.id);
    if (!scope || !["admin", "owner", "staff"].includes(scope.role)) return null;
    const form = el("form", undefined, "pay-staff-form");
    const input = el("input");
    input.type = "password";
    input.autocomplete = "off"; input.maxLength = 900; input.required = true;
    input.setAttribute("aria-label", t("קוד כרטיס", "Ticket code"));
    input.placeholder = t("סרקו את קוד הכרטיס בקורא QR", "Scan the ticket with a QR reader");
    const submit = el("button", t("בדיקת כרטיס", "Check ticket"), "manager-button pay-button primary");
    submit.type = "submit";
    const output = el("output");
    output.setAttribute("aria-live", "polite");
    const panel = fold(t("אימות כרטיס בקורא QR", "Verify with a QR reader"), "", form);
    let sequence = 0;
    const clear = () => { sequence++; output.replaceChildren(); delete output.dataset.tone; };
    input.oninput = clear;
    panel.ontoggle = () => {
      if (panel.open) input.focus();
      else { clear(); input.value = ""; }
    };
    form.onsubmit = async event => {
      event.preventDefault();
      if (submit.disabled) return;
      clear();
      const token = input.value.trim(); input.value = "";
      const attempt = sequence;
      const error = t("לא ניתן לאמת את הכרטיס בנקודה זו.", "Could not verify this ticket at this point.");
      if (!/^WGT1\.[A-Za-z0-9_-]{1,800}\.[A-Za-z0-9_-]{86}$/.test(token)) {
        output.textContent = error; return;
      }
      submit.disabled = input.disabled = true;
      try {
        const result = await request(BASE + "/systems/" + selected.id + "/verify", "POST", { token });
        if (!panel.isConnected || attempt !== sequence) return;
        if (!Object.hasOwn(statusNames, result?.status) || result.canOpen !== false || !Number.isFinite(Date.parse(result.validUntil))) throw new Error("invalid-response");
        const status = statusOf(result);
        output.dataset.tone = ["payment_verified", "paid"].includes(status) ? "valid" : "inactive";
        output.textContent = statusNames[status] + " · " + result.number + " · " + payMoney(result.priceMinor, result.currency, language);
        const hold = status === "payment_verified" ? Math.min(20000, Math.max(0, Date.parse(result.validUntil) - Date.now())) : 20000;
        setTimeout(() => { if (sequence === attempt) clear(); }, hold);
      } catch {
        if (panel.isConnected && attempt === sequence) output.textContent = error;
      } finally {
        submit.disabled = input.disabled = false;
        if (panel.isConnected && panel.open) input.focus();
      }
    };
    form.append(input, submit, output);
    panel.classList.add("pay-staff");
    return panel;
  }
  function renderActivity() {
    const panel = el("section", undefined, "pay-ledger");
    const data = ledger();
    const verification = staffCheck();
    if (verification) panel.append(verification);
    if (!Array.isArray(selected.paymentActivity)) panel.append(el("p", t("יש לרענן כדי לראות כרטיסים.", "Refresh to view tickets.")));
    else {
      panel.append(summary(data));
      const toolbar = el("div", undefined, "pay-tools");
      const search = el("input"); search.type = "search";
      search.placeholder = t("חיפוש לפי מספר כרטיס", "Search by ticket number");
      search.setAttribute("aria-label", search.placeholder);
      const filter = el("select"); filter.setAttribute("aria-label", t("מצב כרטיס", "Ticket status"));
      for (const [value, label] of Object.entries({ all: t("כל הכרטיסים", "All tickets"), ...statusNames })) {
        const option = el("option", label); option.value = value; filter.append(option);
      }
      const rows = el("div", undefined, "pay-ledger-rows");
      const result = () => data.filter(row => (filter.value === "all" || filter.value === statusOf(row)) &&
        row.number.toLowerCase().includes(search.value.trim().toLowerCase()));
      const paint = () => {
        rows.replaceChildren();
        for (const row of result()) {
          const line = el("article", undefined, "pay-ledger-row");
          const info = el("div");
          const code = el("strong", row.number); code.dir = "ltr";
          info.append(code, el("small", new Date(row.verifiedAt).toLocaleString(language === "he" ? "he-IL" : "en-GB", {dateStyle:"short",timeStyle:"short"})));
          const state = el("span", statusNames[statusOf(row)], "pay-state"); state.dataset.state = statusOf(row);
          const details = el("div"); details.append(el("strong", payMoney(row.priceMinor, row.currency, language)), el("small", modeLabel(row.accessMode)));
          for (const [at, label] of [[row.entryAt, t("כניסה", "Entry")], [row.exitAt, row.exitSource === "declared" ? t("יציאה מדווחת", "Declared exit") : t("יציאה", "Exit")], [row.status === "paid" && row.exitBy, t("יציאה עד", "Exit by")]]) {
            if (at && Number.isFinite(Date.parse(at))) info.append(el("small", label + " · " + new Date(at).toLocaleString(language === "he" ? "he-IL" : "en-GB")));
          }
          if (row.pending) info.append(el("small", t("ממתינים לאישור הבקר", "Awaiting controller confirmation")));
          line.append(info, details, state);
          if (selected.organization && selected.permissions?.canConfigure && row.accessMode === "metered" && ["entering", "inside", "paid", "unpaid"].includes(row.status)) {
            line.append(button(t("סגירת שהייה", "Close stay"), () => showRefund(row)));
          } else if (selected.organization && selected.permissions?.canConfigure && !row.pending && !row.lastOpenedAt && statusOf(row) === "payment_verified") {
            line.append(button(t("זיכוי", "Refund"), () => showRefund(row)));
          } else if (row.refundedAt) line.append(el("small", t("זוכה", "Refunded")));
          rows.append(line);
        }
        if (!rows.childElementCount) rows.append(el("p", data.length ? t("אין תוצאות", "No matches") : t("כרטיסים שיונפקו בנקודה יופיעו כאן.", "Tickets issued at this point will appear here.")));
      };
      search.oninput = filter.onchange = paint;
      const download = button(t("הורדת CSV", "Download CSV"), () => {
        const lines = ["number,verifiedAt,status,paymentMode,priceMinor,chargedMinor,currency,refundedAt"];
        for (const row of result()) lines.push([row.number, new Date(row.verifiedAt).toISOString(), statusOf(row), row.paymentMode,
          row.priceMinor, 0, "ILS", row.refundedAt ? new Date(row.refundedAt).toISOString() : ""].join(","));
        const a = el("a");
        a.href = URL.createObjectURL(new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8" }));
        a.download = "pay-receipts.csv"; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      });
      toolbar.append(search, filter, download); panel.append(toolbar, rows); paint();
    }
    panel.append(button(t("רענון", "Refresh"), () => openSystem(selected, "activity")));
    content.append(panel);
  }
  function renderOverview() {
    const config = selected.config || {};
    const panel = el("section", undefined, "pay-desk");
    const detail = el("div", undefined, "pay-desk-info");
    detail.append(el("span", modeLabel(config.accessMode), "pay-mode"), el("h2", config.displayName || selected.name),
      el("strong", payTariff(config, language), "pay-rate"));
    if (config.description) detail.append(el("p", config.description));
    if (config.accessMode === "single-entry") detail.append(el("p", t("הכרטיס תקף למשך " + config.validityMin + " דקות", "Ticket valid for " + config.validityMin + " minutes")));
    const actions = el("div", undefined, "pay-desk-actions");
    actions.append(button(t("נקודה ותעריף", "Point and tariff"), () => { tab = "settings"; renderSystem(); }, "primary"),
      button(t("קוד QR", "QR code"), () => { tab = "preview"; renderSystem(); }));
    detail.append(actions);
    const art = el("img"); art.src = managerSystemArt(selected); art.alt = "";
    panel.append(detail, art); content.append(panel);
    if (selected.capabilities?.gates?.length) {
      const list = el("div", undefined, "pay-controller-list");
      const ids = config.controllerIds?.length ? config.controllerIds : selected.capabilities.gates.map(g=>g.systemId);
      for (const gate of selected.capabilities.gates) {
        const linked = selected.capabilities.connectedGates?.includes(gate.systemId) === true;
        const index = ids.indexOf(gate.systemId);
        const usage = index < 0 ? t("לא נבחר","Not assigned") : config.accessMode === "metered"
          ? ids.length === 1 ? t("כניסה ויציאה","Entry and exit") : index === 0 ? t("כניסה","Entry") : t("יציאה","Exit")
          : t("בקר","Controller");
        const label = el("span", [usage,gate.systemId,linked ? t("מחובר","Connected") : t("ממתין לחיבור","Not connected")].join(" · "));
        label.dataset.connected = String(linked);
        list.append(label);
      }
      content.append(list);
    }
    if (selected.capabilities?.physicalOpening === false)
      content.append(el("p", t("פתיחה מהכרטיס דורשת חיבור של הבקר.", "Connect the controller to enable opening with a ticket."), "pay-hardware"));
    if (config.accessMode === "metered") renderEstimate(config);
    if (Array.isArray(selected.paymentActivity)) {
      const section = el("section", undefined, "pay-quick");
      section.append(el("h3", t("פעילות בנקודה", "Point activity")), summary(ledger()),
        button(t("לכל הכרטיסים", "View tickets"), () => { tab = "activity"; renderSystem(); }));
      content.append(section);
    }
  }
  function renderEstimate(config) {
    const form = el("form", undefined, "pay-estimate");
    const label = el("label", t("משך שהייה בדקות", "Duration in minutes"));
    const minutes = el("input"); minutes.type = "number"; minutes.min = "0";
    minutes.max = String(config.maxSessionMinutes); minutes.value = String(Math.min(60,config.maxSessionMinutes)); minutes.required = true; label.append(minutes);
    const calculate = el("button", t("חישוב מחיר", "Calculate price"), "manager-button pay-button primary");
    calculate.type = "submit";
    const output = el("output");
    minutes.oninput = () => output.replaceChildren();
    form.onsubmit = async event => {
      event.preventDefault();
      if (calculate.disabled) return;
      const duration = Number(minutes.value);
      calculate.disabled = true;
      try {
        const result = await request(BASE + "/systems/" + selected.id + "/estimate", "POST", { minutes: duration, version: selected.version });
        if (result.minutes !== duration || result.currency !== config.currency) throw new Error("invalid-response");
        if (form.isConnected && Number(minutes.value) === duration) output.textContent = payMoney(result.amountMinor, config.currency, language);
      } catch (error) { if (form.isConnected) output.textContent = errorText(error); }
      finally { calculate.disabled = false; }
    };
    form.append(label, calculate, output); content.append(form);
  }
  // Pay's own eligibility decides; a Roller Shutter (PUSH_BUTTON sides) is
  // named in the reason.
  function unsupportedReason() {
    return isRollerShutter(selected)
      ? t("תריס חשמלי אינו תומך בהגדרת נקודת תשלום.", "Payment point configuration is not supported for a Roller Shutter.")
      : t("מערכת זו אינה תומכת כרגע בהגדרת נקודת תשלום.", "Payment point configuration is not currently supported for this system.");
  }
  function renderSettings() {
    const config = selected.config || {};
    const panel = el("section", undefined, "manager-settings-card pay-panel pay-edit");
    panel.append(el("h3", t("הגדרות נקודת תשלום", "Payment point settings")));
    const form = el("form", undefined, "manager-form manager-settings-form pay-settings-form");
    const fields = new Map();
    let saveAttempt;
    const supportedModes = Array.isArray(selected.capabilities?.paymentModes) ? selected.capabilities.paymentModes.filter(mode => ["single-entry", "metered", "timed"].includes(mode)) : [];
    const unsupported = supportedModes.length === 0;
    const readOnly = unsupported || (selected.permissions?.canConfigure !== true);
    function field(name, label, value, options = {}) {
      const wrapper = el("label", undefined, options.wide ? "wide" : "");
      const caption = el("span", label); caption.id = `pay-field-${name}-label`; wrapper.append(caption);
      let input;
      if (options.choices) {
        input = el("select");
        for (const [value, text] of options.choices) { const option = el("option", text); option.value = value; input.append(option); }
      } else input = el(options.multiline ? "textarea" : "input");
      input.name = name; input.value = value ?? "";
      input.setAttribute("aria-labelledby", caption.id);
      if (!options.multiline && !options.choices) input.type = options.number ? "number" : "text";
      if (options.number) { input.min = String(options.min ?? 0); input.max = String(options.max ?? 100000); input.step = String(options.step ?? 1); input.inputMode = "decimal"; input.dir = "ltr"; }
      input.required = options.required !== false;
      if (options.maxLength) input.maxLength = options.maxLength;
      if (options.multiline) input.rows = 3;
      wrapper.append(input);
      if (options.hint) { const hint = el("small", options.hint); hint.id = `pay-field-${name}-hint`; wrapper.append(hint); input.setAttribute("aria-describedby", hint.id); }
      form.append(wrapper); fields.set(name, input);
      return wrapper;
    }
    const publicHint = t("השם וההנחיות יוצגו בסריקת הקוד.", "The name and instructions appear when the code is scanned.");
    field("displayName", t("שם הנקודה שיוצג למבקר", "Point name shown to the visitor"), config.displayName || selected.name, { wide: true, maxLength: 80, hint: publicHint });
    field("description", t("הסבר למבקר", "Visitor instructions"), config.description || "", { multiline: true, wide: true, required: false, maxLength: 300 });
    const modeChoices = [["single-entry", t("כניסה בודדת", "Single entry")], ["metered", t("לפי זמן", "By time")], ["timed", t("גישה לחלון זמן", "Timed access")]].filter(([mode]) => unsupported ? mode === (config.accessMode || "single-entry") : supportedModes.includes(mode));
    field("accessMode", t("סוג תעריף", "Tariff type"), config.accessMode || supportedModes[0] || "single-entry", { choices: modeChoices });
    field("currency", t("מטבע", "Currency"), config.currency || "ILS", { choices: [["ILS", "ILS · ₪"], ["USD", "USD · $"], ["EUR", "EUR · €"]] });
    // Older runtimes validate an exact object. Only offer these controls when advertised.
    const station = selected.capabilities?.stationSetup === true;
    const gates = selected.capabilities?.gates || [];
    const dual = selected.type === "dual-control";
    const ordered = config.controllerIds || [];
    let controller, departure, schedule, refreshStation;
    const windows = [];
    if (station && gates.length) {
      const choices = gates.map(g => [g.systemId, g.systemId]);
      controller = field("payController", t("בקר כניסה", "Entry controller"),
        ordered[0] || choices[0][0], { choices });
      departure = field("payExit", t("בקר יציאה", "Exit controller"),
        ordered.length ? ordered[1] || "" : choices[1]?.[0] || "",
        { choices: [["", t("אותו בקר בשני הכיוונים", "Same controller in both directions")], ...choices], required: false });
      const route = el("p", undefined, "pay-route-note wide");
      form.append(route);
      controller.append(el("small", t("בקרי המערכת שיובאה מהטלפון", "Controllers imported from the phone")));
      schedule = el("fieldset", undefined, "pay-hours wide");
      schedule.disabled = readOnly;
      schedule.append(el("legend", t("שעות פעילות", "Operating hours")),
        el("p", t("לפי שעון ישראל. אפשר לסיים שהייה גם אחרי הסגירה.", "Israel time. Ongoing stays can end after closing.")));
      const empty = el("strong", t("פתוח בכל יום, כל היום", "Open all day, every day"));
      const list = el("div");
      const add = button(t("הוספת חלון פעילות", "Add hours"), () => addWindow({day: ((windows.at(-1)?.day.selectedIndex ?? -1) + 1) % 7, from: 480, to: 1080}));
      const fmt = n => String(Math.floor(n / 60)).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0");
      function addWindow(row) {
        const node = el("div", undefined, "pay-hours-row");
        const day = el("select");
        const week = [t("ראשון","Sunday"),t("שני","Monday"),t("שלישי","Tuesday"),t("רביעי","Wednesday"),t("חמישי","Thursday"),t("שישי","Friday"),t("שבת","Saturday")];
        week.forEach((name, i) => day.add(new Option(name, String(i))));
        day.value = String(row.day);
        const id = crypto.randomUUID();
        const input = (control, name, title) => {
          control.name = name + "-" + id;
          const label = el("label",title);
          label.append(control); node.append(label);
          return control;
        };
        input(day, "day", t("יום","Day"));
        function time(value, name, label) {
          const c = el("input"); c.type = "time"; c.dir = "ltr"; c.step = "600"; c.required = true; c.value = fmt(value);
          return input(c,name,label);
        }
        const from = time(row.from, "from", t("משעה", "From"));
        const to = time(row.to,"to",t("עד שעה","Until"));
        const record = {day,from,to};
        const hint = el("small");
        function validate() {
          to.setCustomValidity(from.value && from.value === to.value ? t("בחרו שעות שונות לפתיחה ולסגירה.", "Choose different start and end times.") : "");
          hint.textContent = to.value && to.value < from.value ? t("סגירה ביום הבא","Closes the following day") : "";
          hint.hidden = !hint.textContent;
        }
        node.addEventListener("input",validate); validate();
        node.append(button(t("הסרה","Remove"), () => {
          windows.splice(windows.indexOf(record),1); node.remove(); empty.hidden = windows.length > 0; add.hidden = false;
        }),hint);
        windows.push(record); list.append(node); empty.hidden = true; add.hidden = windows.length >= 84;
      }
      schedule.append(empty,list,add);
      (config.activeHours || []).forEach(addWindow);
      form.append(schedule);
      refreshStation = function updateRoute() {
        const mode = fields.get("accessMode").value;
        const metered = mode === "metered";
        const entry = fields.get("payController"), exit = fields.get("payExit");
        const many = !metered && selected.type === "group";
        if (many && !entry.querySelector('option[value=""]')) {
          entry.add(new Option(t("כל בקרי הקבוצה","All group controllers"), ""),0);
          if (ordered.length !== 1 && !entry.dataset.chosen) entry.value = "";
        }
        entry.required = !many;
        if (!many && entry.options[0].value === "") entry.remove(0);
        if (!many && !entry.value) entry.value = choices[0][0];
        controller.querySelector("span").textContent = metered ? t("בקר כניסה","Entry controller") : t("בקר להפעלה","Controller");
        entry.disabled = readOnly || dual || choices.length === 1;
        departure.hidden = !metered;
        exit.disabled = readOnly || dual || !metered || choices.length === 1;
        if (dual) { entry.value = choices[0][0]; exit.value = choices[1]?.[0] || ""; }
        if (exit.value === entry.value) exit.value = "";
        for (const o of exit.options) o.disabled = o.value !== "" && o.value === entry.value;
        const selectedIds = entry.value ? [entry.value,...(metered && exit.value ? [exit.value] : [])] : choices.map(([id])=>id);
        const missing = selectedIds.filter(id => !selected.capabilities.connectedGates?.includes(id));
        route.textContent = missing.length ? t("יש לחבר באפליקציה את הבקרים הבאים", "Connect these controllers in the app") + " · " + missing.join(", ") : t("כל הבקרים שנבחרו מחוברים ל־Pay","All selected controllers are connected to Pay");
      }
      fields.get("payController").onchange = () => { fields.get("payController").dataset.chosen = "1"; refreshStation(); };
      fields.get("payExit").onchange = refreshStation;
      fields.get("accessMode").addEventListener("change",refreshStation);
      refreshStation();
    }
    const price = field("price", t("מחיר", "Price"), ((config.priceMinor || 0) / 100).toFixed(2), { number: true, step: .01, max: 1000 });
    const hourly = field("hourlyRate", t("תעריף לשעה", "Hourly rate"), ((config.hourlyRateMinor || 0) / 100).toFixed(2), { number: true, step: .01, min: 1, max: 100 });
    const cap = field("dailyCap", t("תקרת מחיר יומית", "Daily price cap"), config.dailyCap == null ? "" : (config.dailyCap / 100).toFixed(2), { number: true, step: .01, min: .01, max: 1000, required: false, hint: t("אפשר להשאיר ריק", "Optional") });
    const window = field("windowMin", t("חלון גישה בדקות", "Access window in minutes"), config.windowMin ?? 60, { number: true, min: 15, max: 1440, step: 5 });
    const validity = field("validityMin", t("תוקף כניסה בדקות", "Entry validity in minutes"), config.validityMin ?? 15, { number: true, min: 5, max: 120 });
    const grace = field("graceMinutes", t("משך שהייה ללא תשלום בדקות", "Free stay in minutes"), config.graceMinutes ?? 10, { number: true, max: 30 });
    const installation = field("installationConfirmed", t("בדקתי יציאה מבוקרת, קליטה סלולרית, סיוע ושילוט תעריף", "I verified controlled exit, data coverage, on-site help and tariff signs"), "", {wide: true});
    const installed = fields.get("installationConfirmed"); installed.type = "checkbox"; installed.checked = config.installationConfirmed === true;
    const exitGrace = field("exitGraceMin", t("זמן ליציאה אחרי תשלום בדקות", "Minutes to exit after payment"), config.exitGraceMin ?? 15, { number: true, min: 5, max: 30 });
    const capacity = field("capacity", t("מספר מקומות ב־Pay", "Pay capacity"), config.capacity ?? "", { number: true, min: 1, max: 10000, required: false });
    const support = field("supportPhone", t("טלפון לסיוע ביציאה", "Exit support phone"), config.supportPhone ?? "", { maxLength: 25 });
    fields.get("supportPhone").pattern = "[+0-9 \\(\\)\\-]{5,25}";
    const maxSession = field("maxSessionMinutes", t("משך שהייה מרבי בדקות", "Maximum session in minutes"), config.maxSessionMinutes ?? 1440, { number: true, min: 60, max: 10080 });
    const rate = el("output", undefined, "pay-live-rate");
    rate.setAttribute("aria-live", "polite");
    form.append(rate);
    function updateRate() {
      const mode = fields.get("accessMode").value;
      const read = name => fields.get(name).value;
      const amount = read(mode === "metered" ? "hourlyRate" : "price");
      rate.replaceChildren(el("span", modeLabel(mode)));
      if (amount === "" || !Number.isFinite(Number(amount))) return;
      const price = Math.round(Number(amount) * 100);
      rate.append(el("strong", payTariff({ accessMode: mode, priceMinor: price, hourlyRateMinor: price, currency: read("currency"), windowMin: read("windowMin") }, language)));
    }
    form.addEventListener("input", updateRate);
    function conditional() {
      updateRate();
      const mode = fields.get("accessMode").value;
      for (const [wrapper, visible] of [[price, mode !== "metered"], [hourly, mode === "metered"], [cap, mode === "metered"], [window, mode === "timed"], [validity, mode === "single-entry"], [grace, mode === "metered"], [maxSession, mode === "metered"], [installation, mode === "metered" && Object.hasOwn(config, "installationConfirmed")], [exitGrace, mode === "metered" && Object.hasOwn(config, "exitGraceMin")], [capacity, mode === "metered" && Object.hasOwn(config, "capacity")], [support, mode === "metered" && Object.hasOwn(config, "supportPhone")]]) {
        wrapper.hidden = !visible; wrapper.querySelector("input").disabled = readOnly || !visible;
      }
      if (readOnly) for (const input of fields.values()) input.disabled = true;
    }
    fields.get("accessMode").addEventListener("change", conditional); conditional();
    const notice = el("p", "", "pay-form-message"); notice.setAttribute("role", "status"); notice.setAttribute("aria-live", "polite");
    const actions = el("div", undefined, "manager-confirm-actions pay-form-actions");
    const save = el("button", t("שמירת ההגדרות", "Save settings"), "manager-button pay-button primary"); save.type = "submit";
    const reload = button(t("טעינת הפרטים העדכניים", "Load latest details"), () => void openSystem(selected)); reload.hidden = true;
    if (readOnly) { save.hidden = true; notice.textContent = unsupported ? unsupportedReason() : t("לחשבון שלכם יש הרשאת צפייה. מנהל הארגון יכול לעדכן את ההגדרות.", "Your account has view access. An organization administrator can update these settings."); notice.classList.add("pay-read-only"); }
    actions.append(save, reload); form.append(notice, actions);
    form.addEventListener("submit", async event => {
      event.preventDefault(); if (busy || readOnly) return;
      const nameInput = fields.get("displayName");
      nameInput.setCustomValidity(nameInput.value.trim() ? "" : t("יש להזין שם לנקודה.", "Enter a point name."));
      if (!form.reportValidity()) return;
      const guard = generation; busy = true; form.setAttribute("aria-busy", "true");
      save.disabled = true; save.textContent = t("שומרים את ההגדרות…", "Saving settings…"); notice.textContent = ""; reload.hidden = true;
      const values = name => fields.get(name).value;
      const numeric = (name, fallback) => fields.get(name).disabled ? fallback : Number(values(name));
      const next = {
        displayName: values("displayName").trim(), description: values("description").trim(),
        accessMode: values("accessMode"), currency: values("currency"),
        priceMinor: Math.round(numeric("price", (config.priceMinor || 0) / 100) * 100),
        hourlyRateMinor: Math.round(numeric("hourlyRate", (config.hourlyRateMinor || 0) / 100) * 100),
        dailyCap: fields.get("dailyCap").disabled ? config.dailyCap ?? null : values("dailyCap") === "" ? null : Math.round(Number(values("dailyCap")) * 100),
        windowMin: numeric("windowMin", config.windowMin ?? 60), validityMin: numeric("validityMin", config.validityMin ?? 15),
        ...(Object.hasOwn(config, "exitGraceMin") ? { installationConfirmed: installed.checked, exitGraceMin: numeric("exitGraceMin", config.exitGraceMin), capacity: values("capacity") === "" ? null : numeric("capacity", config.capacity), supportPhone: values("supportPhone").trim() } : {}),
        graceMinutes: numeric("graceMinutes", config.graceMinutes ?? 0), maxSessionMinutes: numeric("maxSessionMinutes", config.maxSessionMinutes ?? 1440), enabled: false,
      };
      if (schedule) {
        const id = values("payController"), exit = values("payExit");
        next.controllerIds = id ? [id,...(next.accessMode === "metered" && exit ? [exit] : [])] : [];
        next.activeHours = windows.map(({day,from,to}) => ({day:Number(day.value),from:from.valueAsNumber/60000,to:to.valueAsNumber/60000}));
        schedule.disabled = true;
      }
      for (const input of fields.values()) input.disabled = true;
      try {
        if (!next.displayName) throw new Error("empty-name");
        const data = { version: selected.version, config: next }, fingerprint = JSON.stringify(data);
        if (saveAttempt?.fingerprint !== fingerprint) saveAttempt = { fingerprint, key: crypto.randomUUID() };
        const result = await request(`${BASE}/systems/${encodeURIComponent(selected.id)}/config`, "PATCH", data, saveAttempt.key);
        if (closed || guard !== generation) return;
        if (!result.system || result.system.id !== selected.id || result.paymentsEnabled !== false) throw new Error("invalid-response");
        selected = { ...result.system, paymentActivity: selected.paymentActivity };
        { const at = items.findIndex(system => system.id === selected.id); if (at >= 0) items[at] = selected; }
        busy = false; renderSystem(); announce(t("ההגדרות נשמרו.", "Settings saved."));
      } catch (error) {
        if (!closed && guard === generation) { notice.textContent = errorText(error); notice.setAttribute("role", "alert"); reload.hidden = !(error?.status === 409 || error?.code === "VERSION_CONFLICT"); }
      } finally {
        if (!closed && guard === generation) { busy = false; form.removeAttribute("aria-busy"); save.disabled = false; save.textContent = t("שמירת ההגדרות", "Save settings"); for (const input of fields.values()) input.disabled = false; conditional(); if (schedule) { schedule.disabled = readOnly; refreshStation(); } }
      }
    });
    fields.get("displayName").addEventListener("input", () => fields.get("displayName").setCustomValidity(""));
    panel.append(form); content.append(panel);
    draft = { form, values: formValues(form) };
  }
  function renderPreview() {
    const panel = el("section", undefined, "manager-card pay-panel pay-preview-layout");
    const customer = el("article", undefined, "pay-customer-preview");
    customer.append(el("span", "WIFIGATE PAY", "pay-eyebrow"), el("span", t("תצוגה מקדימה", "Preview"), "pay-pill"), el("h2", selected.config?.displayName || selected.name), el("p", selected.config?.description || t("פרטי נקודת התשלום", "Payment point details")), el("strong", payMoney(selected.config?.accessMode === "metered" ? selected.config.hourlyRateMinor : selected.config?.priceMinor, selected.config?.currency, language), "pay-preview-price"));
    customer.append(el("p", selected.config?.accessMode === "metered" ? t("לשעה, בחישוב לפי דקה", "Per hour, billed by the minute") : selected.config?.accessMode === "timed" ? t(`חלון גישה: ${selected.config.windowMin} דקות`, `Access window: ${selected.config.windowMin} minutes`) : t("עבור כניסה בודדת", "For a single entry"), "pay-muted"));
    customer.append(el("div", modeLabel(selected.config?.accessMode), "pay-mode"));
    if (selected.config?.accessMode === "single-entry") customer.append(el("p", selected.config.validityMin + t(" דקות למימוש הכרטיס", " minutes to use your ticket")));
    if (selected.config?.accessMode === "metered") {
      const cfg = selected.config;
      if (cfg.graceMinutes) customer.append(el("p", t("שהייה ללא תשלום עד ", "Stay free up to ") + cfg.graceMinutes + t(" דקות", " minutes")));
      if (cfg.dailyCap) customer.append(el("p", t("תקרה יומית", "Daily cap") + " · " + payMoney(cfg.dailyCap, cfg.currency, language)));
    }
    const sharing = el("section", undefined, "pay-sharing"); sharing.append(el("h2", t("קישור ו־QR לנקודה", "Point link and QR")));
    const baseUrl = safePayPointUrl(selected.publicPoint?.url, "https://wifigate.io");
    const url = baseUrl ? baseUrl + (language === "he" ? "&lang=he" : "") : null;
    if (url) {
      const qr = qrcode(0, "M"); qr.addData(url); qr.make();
      const image = el("img"); image.src = qr.createDataURL(5, 20); image.alt = t("קוד QR לקישור התצוגה המקדימה", "QR code for the preview link"); image.width = 220; image.height = 220;
      const input = el("input"); input.readOnly = true; input.value = url; input.dir = "ltr"; input.setAttribute("aria-label", t("קישור לתצוגה מקדימה", "Preview link"));
      const copy = button(t("העתקת קישור", "Copy link"), async () => {
        try { await navigator.clipboard.writeText(url); announce(t("הקישור הועתק.", "Link copied.")); }
        catch { input.focus(); input.select(); announce(t("סמנו והעתיקו את הקישור משדה הקישור.", "Select and copy the link from the link field.")); }
      });
      const download = el("a", t("שמירת קוד QR", "Save QR code"), "manager-button pay-button primary");
      download.download = "WIFIGATE-Pay.gif"; download.href = qr.createDataURL(16, 64);
      sharing.append(image, input, copy, download);
    } else sharing.append(icon("qr"), el("p", t("טענו מחדש את פרטי המערכת לקבלת קוד.", "Reload the system details to get a code.")));
    sharing.append(el("small", t("סרקו באפליקציית WIFIGATE מתוך Pay בחשבון מורשה.", "Scan in WIFIGATE Pay with an authorized account.")));
    panel.append(customer, sharing); content.append(panel);
  }
  function showAssignment() {
    if (selected.permissions?.canAssignOrganization !== true || busy) return;
    cancelDialog(); lastFocus = document.activeElement?.closest(".pay-system-actions")?.querySelector("summary") || document.activeElement;
    const dialog = el("dialog", undefined, "manager-confirm-dialog pay-dialog"); dialog.dir = language === "he" ? "rtl" : "ltr";
    dialog.setAttribute("aria-labelledby", "pay-assign-title"); dialog.setAttribute("aria-describedby", "pay-assign-description");
    const title = el("h2", t("שיוך המערכת לארגון", "Assign system to an organization")); title.id = "pay-assign-title";
    const description = el("p", t("אנשי הארגון יוכלו לצפות בנקודה. בעלי הארגון ומנהליו יוכלו לעדכן אותה. השיוך חל על Pay בלבד.", "Organization members can view the point. Owners and administrators can update it. This assignment applies to Pay only.")); description.id = "pay-assign-description";
    const form = el("form", undefined, "manager-form pay-assignment-form");
    let assignmentAttempt;
    const label = el("label", t("ארגון", "Organization"));
    const select = el("select"); select.name = "organization";
    select.id = "pay-assign-organization"; label.htmlFor = select.id;
    const none = el("option", t("מערכת אישית", "Personal system")); none.value = ""; select.append(none);
    for (const organization of profile?.organizations || []) {
      if (!["owner", "admin"].includes(organization.role)) continue;
      const option = el("option", organization.name || t("ארגון", "Organization")); option.value = organization.id; select.append(option);
    }
    if (selected.organization && !Array.from(select.options).some(option => option.value === selected.organization.id)) {
      const current = el("option", selected.organization.name || t("הארגון הנוכחי", "Current organization")); current.value = selected.organization.id; current.disabled = true; select.append(current);
    }
    select.value = selected.organization?.id || "";
    const error = el("p", "", "pay-form-message"); error.setAttribute("role", "alert");
    const actions = el("div", undefined, "manager-confirm-actions pay-form-actions");
    const cancel = button(t("ביטול", "Cancel"), cancelDialog);
    const confirm = el("button", t("שמירת השיוך", "Save assignment"), "manager-button pay-button primary"); confirm.type = "submit";
    const reload = button(t("טעינת הפרטים העדכניים", "Load latest details"), () => { cancelDialog(); void openSystem(selected); }); reload.hidden = true;
    actions.append(cancel, confirm, reload); form.append(label, select, error, actions);
    form.addEventListener("submit", async event => {
      event.preventDefault(); if (busy || !form.reportValidity()) return;
      const targetOrganization = select.value || null;
      if (targetOrganization === (selected.organization?.id || null)) { cancelDialog(); return; }
      const guard = generation; busy = true; confirm.disabled = true; cancel.disabled = true; select.disabled = true; dialog.setAttribute("aria-busy", "true"); confirm.textContent = t("שומרים…", "Saving…");
      try {
        const data = { version: selected.version, organizationId: targetOrganization }, fingerprint = JSON.stringify(data);
        if (assignmentAttempt?.fingerprint !== fingerprint) assignmentAttempt = { fingerprint, key: crypto.randomUUID() };
        const result = await request(`${BASE}/systems/${encodeURIComponent(selected.id)}/organization`, "POST", data, assignmentAttempt.key);
        if (closed || guard !== generation) return;
        if (!result.system || result.system.id !== selected.id || result.paymentsEnabled !== false) throw new Error("invalid-response");
        selected = result.system;
        items = items.flatMap(system => system.id !== selected.id ? [system] : organizationId && selected.organization?.id !== organizationId ? [] : [selected]);
        busy = false; cancelDialog(); renderSystem(); announce(t("שיוך המערכת נשמר.", "System assignment saved."));
      } catch (failure) { if (!closed && guard === generation && dialog.isConnected) { error.textContent = errorText(failure); reload.hidden = failure?.status !== 409; } }
      finally { if (!closed && guard === generation) { busy = false; confirm.disabled = false; cancel.disabled = false; select.disabled = false; confirm.textContent = t("שמירת השיוך", "Save assignment"); dialog.removeAttribute("aria-busy"); } }
    });
    dialog.append(title, description, form);
    dialog.addEventListener("cancel", event => { event.preventDefault(); if (!busy) cancelDialog(); });
    activeDialog = dialog; root.append(dialog); activity.pause(true); dialog.showModal(); select.focus();
  }
  function showRemoval() {
    if (selected.permissions?.canRemove !== true || busy) return;
    cancelDialog(); lastFocus = document.activeElement?.closest(".pay-system-actions")?.querySelector("summary") || document.activeElement;
    const dialog = el("dialog", undefined, "manager-confirm-dialog pay-dialog"); dialog.dir = language === "he" ? "rtl" : "ltr";
    dialog.setAttribute("aria-labelledby", "pay-remove-title"); dialog.setAttribute("aria-describedby", "pay-remove-description");
    const title = el("h2", t("לנתק את המערכת מ־Pay?", "Unlink this system from Pay?")); title.id = "pay-remove-title";
    const description = el("p", t("נקודת התשלום והקישור הציבורי שלה לא יהיו זמינים. חשבון WIFIGATE וקישורי Host ו־Manager נשארים בחשבון.", "Its payment point and public link will become unavailable. Your WIFIGATE account and Host and Manager links stay in your account.")); description.id = "pay-remove-description";
    const alert = el("p", "", "pay-form-message"); alert.setAttribute("role", "alert");
    const actions = el("div", undefined, "manager-confirm-actions pay-form-actions");
    const cancel = button(t("ביטול", "Cancel"), cancelDialog);
    const removalKey = crypto.randomUUID();
    const confirm = button(t("ניתוק המערכת", "Unlink system"), async () => {
      if (busy) return; busy = true; const guard = generation, id = selected.id;
      confirm.disabled = true; cancel.disabled = true; confirm.textContent = t("מנתקים…", "Unlinking…"); dialog.setAttribute("aria-busy", "true");
      try {
        const result = await request(`${BASE}/systems/${encodeURIComponent(id)}/remove`, "POST", { version: selected.version }, removalKey);
        if (closed || guard !== generation) return;
        if (result.system?.id !== id || result.system.status !== "removed") throw new Error("invalid-response");
        items = items.filter(system => system.id !== id); cancelDialog(); await load(t("המערכת נותקה מ־Pay.", "System unlinked from Pay."));
      } catch (error) { if (!closed && guard === generation && dialog.isConnected) alert.textContent = errorText(error); }
      finally { if (!closed && guard === generation) { busy = false; confirm.disabled = false; cancel.disabled = false; confirm.textContent = t("ניתוק המערכת", "Unlink system"); dialog.removeAttribute("aria-busy"); } }
    }, "danger");
    actions.append(cancel, confirm); dialog.append(title, el("strong", selected.name || ""), description, alert, actions);
    dialog.addEventListener("cancel", event => { event.preventDefault(); if (!busy) cancelDialog(); });
    activeDialog = dialog; root.append(dialog); activity.pause(true); dialog.showModal(); cancel.focus();
  }
  renderNavigation();
  readLocation();
  window.addEventListener("popstate", onHistory);
  window.addEventListener("beforeunload", beforeUnload);
  const ready = load();
  return { ready, refresh: load, close() { closed = true; ++generation; window.removeEventListener("popstate", onHistory); window.removeEventListener("beforeunload", beforeUnload); cancelDialog(); organizationPicker?.destroy(); activity.close(); delete document.body.dataset.organizationRole; root.replaceChildren(); } };
}
