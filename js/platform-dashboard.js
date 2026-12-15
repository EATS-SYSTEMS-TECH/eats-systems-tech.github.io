import { workspaceDictionary } from "./workspace-copy.js";
import {
  getPlatformProfile,
  getAccountDeletion,
  deleteAccount,
} from "./api/index.js";
import {
  initializeSiteAuth,
  reauthenticate,
  beginTotpEnrollment,
  finishTotpEnrollment,
  signOut,
} from "./site-auth.js";
import {
  parsePlatformIdentity,
  productIds,
  visibleProductIds,
  pageLanguage,
  loginPath,
  signInRefusal,
  canOpenProduct,
  entitledProductIds,
  productWorkspaceState,
  hasFactoryAccess,
  canOpenFactory,
} from "./platform-model.js";
import { platformText } from "./platform-copy.js";
import { profileDashboardCopy } from "./profile-dashboard-copy.js";
import { localeDirection, localePrefix, localeQuery } from "./site-locale.js";
import { loadWorkspaceCopy, workspaceText } from "./workspace-copy.js";
import { verifyManagerRecentIdentity } from "./manager-recent-identity.js";
import { managerRequest as verifyManagerRequest } from "./api/index.js";
import { watchSession } from "./platform-session.js";
import {
  clearProductSwitcher,
  renderProductSwitcher,
  productIconPaths,
  productLink,
} from "./product-switcher.js";
import { requestMfaChallenge } from "./host-mfa-challenge.js";
import { authErrorMessage } from "./host-auth-errors.js";
import qrcode from "./vendor/qrcode-generator.js";
import { createManagerDashboard } from "./manager-dashboard.js";
import { createPayDashboard } from "./pay-dashboard.js";
import { createManagerProfile } from "./manager-profile.js";
import { infoTip } from "./host-ui.js";
import { renderPlatformLanguage } from "./platform-language.js";
import { isPageHidden } from "./hidden-pages.js";
import { monthlyEstimate, monthlyTotal, revenueTotal, formatMoney, unavailableLabel } from "./profile-financials.js";
import { createPlatformAdminDirectory } from "./platform-admin-directory.js";
import { mountFactoryWorkstation } from "./factory-workstation.js";
import { workstationCopy } from "./factory-workstation-view.js";
import { factoryDesktopCopy, factoryDesktopRequest, mountFactoryDesktopAuth } from "./factory-desktop-auth.js";
import { renderFounderTag } from "./profile-roles.js";
import { planRoleName, organizationRoleName } from "./role-names.js";
import { createPlatformManagementGuide, mountRoleGuideButton, openRoleGuide } from "./role-guide.js";
import {
  createReservationsAdmin,
} from "./reservations-admin.js";

const $ = (selector) => document.querySelector(selector);
const language = pageLanguage();
const selectedProduct = document.body.dataset.product;
const profileDashboard = document.body.hasAttribute("data-profile-dashboard");
const [plansHeading, estimateNote, monthlyTotalLabel, refreshAccessLabel] =
  profileDashboardCopy[language] ?? profileDashboardCopy.en;
const startupLoading = selectedProduct === "manager" ? window.wifigateManagerLoading
  : !selectedProduct && !document.body.dataset.platformView ? window.wifigateDashboardLoading
  : undefined;
try {
  await loadWorkspaceCopy(language);
} catch (error) {
  startupLoading?.fail();
  throw error;
}
const pageText = (hebrew, english) => workspaceText(language, hebrew, english);
const copy = platformText(language);
const dashboardProductIds = visibleProductIds.filter(
  (id) => id !== "host" || !isPageHidden("wifigate-host"),
);
const managementPage = document.body.dataset.platformView === "management";
const payManagementPage = selectedProduct === "pay" && document.body.dataset.payView === "management";
// WIFIGATE Reservations: a Founder page of its own, apart from the
// Host | Pay | Manager products (For Business).
const reservationsPage = document.body.dataset.platformView === "reservations";
const factoryPage = document.body.dataset.platformView === "factory";
const desktopRequest = factoryPage ? factoryDesktopRequest(location.search) : undefined;
const desktopCopy = desktopRequest !== undefined ? factoryDesktopCopy(language) : undefined;
const factoryName = "WIFIGATE Factory";
const languageQuery = localeQuery(language);
const factoryPath = "/dashboard/factory/" + languageQuery;
const adminPage = managementPage || reservationsPage;
const managerTitle = enabled => enabled
  ? `${pageText("ניהול פלטפורמה", "Platform management")} · Manager | WIFIGATE`
  : "Manager | WIFIGATE";
if (selectedProduct === "manager") window.addEventListener("popstate", () => {
  const enabled = location.pathname === "/dashboard/manager/platform/";
  document.title = managerTitle(enabled);
  void managerDashboard?.setManagement(enabled);
});
const managerProfile = createManagerProfile({
  root: $("#manager-profile"),
  language,
  product: selectedProduct,
  locationLabel: selectedProduct === "manager" ? "WIFIGATE Manager"
    : !selectedProduct && !document.body.dataset.platformView ? pageText("הפרופיל שלי", "My profile")
    : undefined,
});
let currentUser;
let managerDashboard;
let payDashboard;
let platformDirectory;
let reservationsAdmin;
let factoryWorkstation;
let factoryDesktopAuth;
const directoryRoot = document.createElement("section");
directoryRoot.id = "platform-admin-management";
directoryRoot.className = "portal-panel platform-admin-management";
directoryRoot.hidden = true;
(selectedProduct ? $("#product-workspace") : $("#platform-account-panel") || $("#product-workspace")).before(directoryRoot);
const managementEntry = document.createElement("a");
managementEntry.id = "platform-management-entry";
managementEntry.className = "platform-management-entry";
managementEntry.href = "/dashboard/platform/" + languageQuery;
managementEntry.hidden = true;
const entryIcon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
entryIcon.setAttribute("viewBox", "0 0 24 24");
entryIcon.setAttribute("aria-hidden", "true");
const entryShape = document.createElementNS("http://www.w3.org/2000/svg", "path");
entryShape.setAttribute("d", "M12 3 20 6v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Zm-3 9 2 2 4-4");
entryIcon.append(entryShape);
const entryLabel = document.createElement("span");
entryLabel.textContent = pageText("ניהול פלטפורמה", "Platform management");
managementEntry.append(entryIcon, entryLabel);
const adminTools = document.createElement("nav");
adminTools.className = "platform-admin-tools";
adminTools.hidden = true;
adminTools.setAttribute("aria-labelledby", "platform-admin-tools-title");
const adminToolsTitle = document.createElement("h2");
adminToolsTitle.id = "platform-admin-tools-title";
adminToolsTitle.dir = "ltr";
adminToolsTitle.textContent = language === "he" ? "למייסדים בלבד" : "Founders only";
const reservationsLink = document.createElement("a");
reservationsLink.id = "platform-reservations-entry";
reservationsLink.className = "platform-management-entry";
reservationsLink.href = "/dashboard/reservations/" + languageQuery;
const reservationsIcon = entryIcon.cloneNode(true);
reservationsIcon.querySelector("path").setAttribute("d", "M8 3v4m8-4v4M4 10h16M5 5h14a1 1 0 0 1 1 1v14H4V6a1 1 0 0 1 1-1Zm3 9h3m-3 3h6");
const reservationsLabel = document.createElement("span");
reservationsLabel.dir = "ltr";
reservationsLabel.textContent = "WIFIGATE Reservations";
reservationsLink.append(reservationsIcon, reservationsLabel);
const adminToolsHeader = document.createElement("div");
adminToolsHeader.className = "platform-admin-tools-header";
const adminToolsToggle = document.createElement("button");
adminToolsToggle.type = "button";
adminToolsToggle.className = "platform-admin-tools-toggle";
adminToolsToggle.setAttribute("aria-controls", "platform-admin-tools-content");
const adminToolsContent = document.createElement("div");
adminToolsContent.id = "platform-admin-tools-content";
adminToolsContent.className = "platform-admin-tools-content";
adminToolsContent.append(reservationsLink, managementEntry);
const factoryFounderLink = document.createElement("a");
factoryFounderLink.id = "platform-factory-founder-entry";
factoryFounderLink.className = "platform-management-entry";
factoryFounderLink.href = factoryPath;
const factoryIcon = entryIcon.cloneNode(true);
factoryIcon.querySelector("path").setAttribute("d", "M7 7h10v10H7zM10 10h4v4h-4zM9 4v3m6-3v3m-6 10v3m6-3v3M4 9h3m-3 6h3m10-6h3m-3 6h3");
const factoryFounderLabel = document.createElement("span");
factoryFounderLabel.dir = "ltr";
factoryFounderLabel.textContent = factoryName;
factoryFounderLink.append(factoryIcon, factoryFounderLabel);
const factoryProfileCard = document.createElement("section");
factoryProfileCard.id = "profile-factory";
factoryProfileCard.className = "portal-panel platform-factory-card";
factoryProfileCard.setAttribute("aria-labelledby", "profile-factory-title");
const factoryProfileTitle = document.createElement("h2");
factoryProfileTitle.id = "profile-factory-title";
factoryProfileTitle.dir = "ltr";
factoryProfileTitle.textContent = factoryName;
const factoryProfileLink = document.createElement("a");
factoryProfileLink.className = "platform-button";
factoryProfileLink.href = factoryPath;
factoryProfileLink.textContent = language === "he" ? "פתיחת סביבת הצריבה" : "Open flashing workspace";
factoryProfileCard.append(factoryProfileTitle, factoryProfileLink);
const adminToolsPreference = "wifigate-admin-tools-collapsed";
function setAdminToolsCollapsed(collapsed) {
  adminTools.dataset.collapsed = String(collapsed);
  adminToolsContent.hidden = collapsed;
  adminToolsToggle.setAttribute("aria-expanded", String(!collapsed));
  adminToolsToggle.setAttribute("aria-label", language === "he"
    ? collapsed ? "פתיחת כלי ניהול WIFIGATE" : "מזעור כלי ניהול WIFIGATE"
    : collapsed ? "Expand Founder tools" : "Minimize Founder tools");
  adminToolsToggle.title = adminToolsToggle.getAttribute("aria-label");
  adminToolsToggle.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${collapsed ? "m6 15 6-6 6 6" : "M6 12h12"}"/></svg>`;
}
let adminToolsCollapsed = false;
try { adminToolsCollapsed = sessionStorage.getItem(adminToolsPreference) === "true"; } catch { /* Layout remains usable when storage is disabled. */ }
setAdminToolsCollapsed(adminToolsCollapsed);
adminToolsToggle.addEventListener("click", () => {
  const collapsed = adminTools.dataset.collapsed !== "true";
  setAdminToolsCollapsed(collapsed);
  try { sessionStorage.setItem(adminToolsPreference, String(collapsed)); } catch { /* Retain the current page preference in memory. */ }
});
adminToolsHeader.append(adminToolsTitle, adminToolsToggle);
adminTools.append(adminToolsHeader, adminToolsContent);
document.body.append(adminTools);
let identity;
let session;
let generation = 0;
let enrollmentSecret;
let actionBusy = false;
let accountDeleted = false;
let deletionKey;

document.documentElement.lang = language;
document.documentElement.dir = localeDirection(language);
document.title = selectedProduct === "manager" ? managerTitle(location.pathname === "/dashboard/manager/platform/") : `${copy.title} | WIFIGATE`;
$("#product-grid").setAttribute("aria-label", copy.products);
for (const node of document.querySelectorAll("[data-copy]"))
  node.textContent = copy[node.dataset.copy];
// Labels a screen reader speaks (and image text) follow the language too.
for (const node of document.querySelectorAll("[data-copy-label]"))
  node.setAttribute("aria-label", copy[node.dataset.copyLabel]);
for (const node of document.querySelectorAll("[data-copy-alt]"))
  node.setAttribute("alt", copy[node.dataset.copyAlt]);
for (const node of document.querySelectorAll("[data-profile-en]"))
  node.textContent = workspaceText(language, node.dataset.profileHe, node.dataset.profileEn);
if (profileDashboard) {
  $("#profile-subscriptions-title").textContent = plansHeading;
  $(".profile-subscriptions-note").textContent = estimateNote;
  $(".profile-subscription-total > span").textContent = monthlyTotalLabel;
  $("#platform-account-title").textContent = pageText("פרטים אישיים ואבטחה", "Account and security");
}
if (!selectedProduct) {
  const title = factoryPage
    ? pageText("הדשבורד", "Dashboard")
    : reservationsPage
    ? "WIFIGATE Reservations"
    : managementPage
    ? pageText("ניהול פלטפורמה", "Platform management")
    : pageText("הפרופיל שלי", "My profile");
  $("#platform-title").textContent = title;
  document.title = `${title} | WIFIGATE`;
  $(".platform-eyebrow").textContent = managementPage ? "WIFIGATE FOR BUSINESS" : adminPage ? "WIFIGATE ADMIN" : "MY WIFIGATE";
  $("[data-copy=intro]").textContent =
    reservationsPage
      ? language === "he" ? "הזמנות שנשלחו מחשבונות WIFIGATE, מהקבלה ועד המסירה." : "Reservations sent from WIFIGATE accounts, from receipt to delivery."
      : managementPage
      ? language === "he" ? "מבט על המשתמשים, ההרשאות והתוכניות שלכם." : "An overview of your people, access and plans."
      : language === "he"
      ? "פרטים אישיים, אבטחה, מנויים ותשלומים במקום אחד."
      : "Your personal details, security, subscriptions and payments in one place.";
  if (factoryPage) $("[data-copy=intro]").hidden = true;
}
if (adminPage) {
  document.body.classList.add("platform-management-page");
  const back = document.createElement("a");
  back.className = "platform-management-back";
  back.href = (reservationsPage ? "/dashboard/platform/" : "/dashboard/") + languageQuery;
  back.textContent = reservationsPage
    ? language === "he" ? "חזרה לניהול הפלטפורמה" : "Back to platform management"
    : language === "he" ? "חזרה לדשבורד" : "Back to dashboard";
  $(".platform-heading").before(back);
}
renderPlatformLanguage(
  $("#platform-language"),
  language,
  copy.interfaceLanguage,
);
const dashboardHome = selectedProduct
  ? productLink(selectedProduct, language)
  : "/dashboard/" + languageQuery;
$(".platform-header .brand").href = dashboardHome;
$(".platform-header .brand").setAttribute(
  "aria-label",
  language === "he" ? "דף הבית של הדשבורד" : "Dashboard home",
);
if (language !== "en") {
  const home = $("#account-deleted-home");
  if (home) home.href = localePrefix(language) + "/";
}
if (language === "he") {
  const translations = {
    scan: "סרקו את קוד ה־QR באפליקציית האימות, או הזינו את מפתח ההגדרה ידנית.",
    key: "מפתח הגדרה",
    code: "קוד אימות",
    finish: "אימות וסיום ההגדרה",
    cancel: "ביטול",
    recovery: "איבדתם את אמצעי האימות? פנו למנהל הפלטפורמה לאימות זהות ושחזור.",
    title: "אימות באמצעות אפליקציית האימות",
    description: "הזינו את הקוד העדכני מאפליקציית המאמת כדי להמשיך בבטחה.",
    factor: "אפליקציית אימות",
    verify: "אימות",
  };
  for (const node of document.querySelectorAll("[data-mfa-copy]"))
    node.textContent = translations[node.dataset.mfaCopy];
}

function clearSecret() {
  enrollmentSecret = undefined;
  $("#totp-secret").value = "";
  $("#totp-qr").removeAttribute("src");
  $("#enrollment-form").reset();
  $("#totp-setup").hidden = true;
}

function clearPrivate() {
  adminTools.hidden = true;
  managementEntry.hidden = true;
  factoryFounderLink.remove();
  factoryProfileCard.remove();
  delete adminTools.dataset.factoryVisible;
  if (factoryPage) {
    factoryDesktopAuth?.close();
    factoryDesktopAuth = undefined;
    factoryWorkstation?.close();
    factoryWorkstation = undefined;
    document.body.classList.remove("factory-workstation-active");
    const title = $("#platform-title");
    title.textContent = pageText("הדשבורד", "Dashboard");
    title.removeAttribute("dir");
    document.title = title.textContent + " | WIFIGATE";
    $("#product-workspace").replaceChildren();
  }
  platformDirectory?.close();
  platformDirectory = undefined;
  reservationsAdmin?.close();
  reservationsAdmin = undefined;
  managerProfile?.clear();
  managerDashboard?.close();
  managerDashboard = undefined;
  payDashboard?.close();
  payDashboard = undefined;
  document.querySelectorAll(".pay-management-back").forEach(node => node.remove());
  ++generation;
  identity = undefined;
  renderFounderTag();
  clearSecret();
  setActionBusy(false);
  $("#enrollment-status").textContent = "";
  $("#product-grid").replaceChildren();
  $("#product-grid").hidden = true;
  $("#product-workspace").hidden = true;
  clearProductSwitcher($("#product-switcher"));
  $("#platform-security").hidden = true;
  $("#platform-account").textContent = "";
  const avatar = $("#platform-avatar");
  if (avatar) avatar.textContent = "";
  const panel = $("#platform-account-panel");
  if (panel) panel.hidden = true;
  const management = $(".profile-account-management");
  if (management) management.hidden = true;
  $("#profile-details")?.replaceChildren();
  if ($("#profile-subscriptions")) $("#profile-subscriptions").hidden = true;
  $("#profile-subscription-total")?.replaceChildren();
  for (const selector of ["#account-name", "#account-email", "#account-avatar"])
    $(selector)?.replaceChildren();
}

function actionButton(label, action) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "platform-button";
  button.textContent = label;
  button.addEventListener("click", action);
  return button;
}

function link(label, href, secondary = false) {
  const anchor = document.createElement("a");
  anchor.textContent = label;
  anchor.href = href;
  if (secondary) anchor.className = "secondary";
  return anchor;
}

function showSecurity() {
  if (!identity) return;
  $("#platform-security").hidden = false;
  const required = (hasFactoryAccess(identity) && !identity.mfa.verified) || productIds.some(
    (id) => identity.products[id].state === "mfa-required",
  );
  $("#security-description").textContent = required
    ? copy.requiredSecurity
    : copy.optionalSecurity;
  $("#start-enrollment").hidden = identity.mfa.enrolled;
  $("#verify-session").hidden = !identity.mfa.enrolled || identity.mfa.verified;
  updateSecurityStep(
    enrollmentSecret ? "pair" : identity.mfa.enrolled ? "continue" : "identity",
  );
}

function updateSecurityStep(step) {
  $("#platform-security").dataset.step = step;
  for (const item of document.querySelectorAll("[data-security-step]")) {
    if (item.dataset.securityStep === step)
      item.setAttribute("aria-current", "step");
    else item.removeAttribute("aria-current");
  }
}

function setActionBusy(busy) {
  actionBusy = busy;
  $("#platform-security").setAttribute("aria-busy", String(busy));
  for (const button of document.querySelectorAll(
    "#start-enrollment, #verify-session, #product-grid .platform-button, #enrollment-form button, #cancel-enrollment",
  ))
    button.disabled = busy;
}

function productIcon(id) {
  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("aria-hidden", "true");
  const shape = document.createElementNS("http://www.w3.org/2000/svg", "path");
  shape.setAttribute("d", productIconPaths[id]);
  icon.append(shape);
  const frame = document.createElement("div");
  frame.className = "product-icon";
  frame.append(icon);
  return frame;
}

function renderProducts() {
  const profile = $("#profile-subscriptions");
  const plans = profile ? entitledProductIds(identity) : dashboardProductIds;
  const tiles = plans.map((id) => {
    const workspaceAvailable = visibleProductIds.includes(id);
    const state = productWorkspaceState(identity, id);
    const tile = document.createElement("article");
    tile.className = "product-tile";
    tile.dataset.product = id;
    tile.dataset.state = state;
    const icon = productIcon(id);
    // The product name keeps its Latin order inside Hebrew; the heading
    // itself aligns with the rest of the tile.
    const title = document.createElement(profile ? "h3" : "h2");
    const name = document.createElement("bdi");
    name.dir = "ltr";
    const productLabel = id[0].toUpperCase() + id.slice(1);
    name.textContent = `WIFIGATE ${productLabel}`;
    title.append(name);
    const description = document.createElement("p");
    description.className = "product-description";
    description.textContent = copy[id];
    // Host opens while an invitation is pending: the join-organization view
    // is where it is accepted.
    const invited = ["host", "manager"].includes(id) && state === "pending";
    const status = document.createElement("span");
    status.className = "product-state";
    status.textContent = invited ? copy[`${id}Pending`] : copy[state];
    const actions = document.createElement("div");
    actions.className = "product-actions";
    const guidance = document.createElement("p");
    guidance.className = "product-guidance";
    guidance.textContent = {
      active: copy.readyDetail,
      "no-plan": copy.planDetail,
      pending: invited ? copy[`${id}PendingDetail`] : copy.pendingDetail,
      blocked: copy.blockedDetail,
      "mfa-required": identity.mfa.enrolled ? copy.verifyDetail : copy.setupDetail,
      unavailable: workspaceAvailable ? copy.unavailableDetail : copy.workspaceUnavailable,
    }[state] ?? "";
    const open = canOpenProduct(identity, id)
      ? link(copy.open, productLink(id, language))
      : Object.assign(document.createElement("button"), {
          type: "button",
          className: "product-open",
          textContent: copy.open,
          disabled: true,
          title: guidance.textContent,
        });
    const informationUrl = id === "host" ? "/automation/" : `/contact-us/?product=${id}`;
    const prefix = localePrefix(language);
    actions.append(open);
    if (id !== "host" || !isPageHidden("wifigate-host"))
      actions.append(link(copy.learn, prefix + informationUrl, true));
    actions.append(link(language === "he" ? "צור קשר" : copy.contact, "https://wifigate.io/#get-in-touch", true));
    const recovery = document.createElement("div");
    recovery.className = "product-recovery";
    if (state === "unavailable" && workspaceAvailable)
      recovery.append(actionButton(copy.retry, () => void refresh()));
    if (state === "mfa-required") {
      recovery.append(
        actionButton(identity.mfa.enrolled ? copy.verify : copy.enroll, () => {
          showSecurity();
          $("#platform-security").scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
          $(
            identity.mfa.enrolled ? "#verify-session" : "#start-enrollment",
          ).focus();
          void securityAction(identity.mfa.enrolled ? "verify" : "enroll");
        }),
      );
    }
    const role = document.createElement("p");
    role.className = "profile-product-role";
    const accessRole = identity.products[id].role;
    if (accessRole) {
      role.textContent = ["admin", "user"].includes(accessRole) ? planRoleName(accessRole, language) : organizationRoleName(accessRole, language);
      role.dir = "auto";
    }
    if (profile) {
      const header = document.createElement("header");
      header.className = "profile-product-header";
      const productIdentity = document.createElement("div");
      productIdentity.className = "profile-product-identity";
      productIdentity.append(icon, title);
      header.append(productIdentity, status);
      const overview = document.createElement("div");
      overview.className = "profile-plan-overview";
      const pricing = document.createElement("div");
      pricing.className = "profile-plan-pricing";
      guidance.hidden = state === "active";
      overview.append(header, description, role, guidance, recovery, actions);
      tile.append(overview, pricing);
    } else tile.append(icon, title, description, status, role, guidance, recovery, actions);
    return tile;
  });
  $("#product-grid").replaceChildren(...tiles);
  $("#product-grid").hidden = tiles.length === 0;
  if (profile) {
    renderSubscriptionPreview(plans);
    profile.hidden = tiles.length === 0;
  }
  $("#platform-retry").hidden = false;
  $("#platform-retry").textContent = profileDashboard ? refreshAccessLabel : copy.refresh;
  if (
    identity.user.emailVerified &&
    (!identity.mfa.enrolled ||
      (hasFactoryAccess(identity) && !identity.mfa.verified) ||
      productIds.some((id) => identity.products[id].state === "mfa-required"))
  )
    showSecurity();
  const panel = $("#platform-account-panel");
  if (panel) panel.hidden = false;
  const management = $(".profile-account-management");
  if (management) management.hidden = false;
}

async function refresh() {
  if (!currentUser || actionBusy || enrollmentSecret || deletion?.open) return;
  clearPrivate();
  const requestGeneration = generation;
  const user = currentUser;
  const loadingTicket = startupLoading?.begin();
  let revealWorkspace = true, loadingFailed = false;
  $("#platform-status").textContent = copy.checking;
  $("#platform-status").dataset.state = "loading";
  $("#platform-retry").hidden = true;
  try {
    const result = await getPlatformProfile(user);
    if (requestGeneration !== generation || currentUser !== user) return;
    identity = parsePlatformIdentity(result, user.uid);
    startupLoading?.advance(loadingTicket, 2);
    renderFounderTag(identity.platformRole, identity.user.emailVerified);
    const refusal = signInRefusal(identity);
    if (refusal) {
      revealWorkspace = false;
      void session?.endSession(refusal);
      return;
    }
    showIdentity();
    if (!factoryPage) mountRoleGuideButton({ language, productOptions: dashboardProductIds, context: () => {
      const requested = selectedProduct || new URLSearchParams(location.search).get("product");
      const product = dashboardProductIds.includes(requested) ? requested : dashboardProductIds[0];
      const role = identity?.products?.[product]?.role;
      return { product, plan: identity?.platformRole === "admin" ? "admin" : ["admin", "user"].includes(role) ? role : null, organizationRole: document.body.dataset.organizationRole };
    } });
    $("#platform-status").textContent = identity.user.emailVerified
      ? ""
      : copy.unverified;
    $("#platform-status").dataset.state = "ready";
    renderProductSwitcher(
      $("#product-switcher"),
      identity,
      selectedProduct || "",
      language,
      adminPage ? "management" : "",
    );
    if (factoryPage) {
      if (!hasFactoryAccess(identity)) {
        $("#platform-status").textContent = language === "he" ? "אין לחשבון הזה הרשאה לפתוח את המסך." : "This account does not have access to this page.";
        return;
      }
      if (!canOpenFactory(identity)) {
        showSecurity();
        return;
      }
      const signIn = identity.platformRole === "admin"
        ? await user.getIdTokenResult().catch(() => null)
        : null;
      if (requestGeneration !== generation || currentUser !== user) return;
      const showWfbTable = signIn?.claims?.firebase?.sign_in_provider === "google.com";
      if ((desktopRequest || location.hash === "#wfb-table") && !showWfbTable) {
        $("#platform-status").textContent = desktopRequest ? desktopCopy.denied : workstationCopy(language).wfbDenied;
        return;
      }
      const title = $("#platform-title");
      title.textContent = factoryName;
      title.dir = "ltr";
      document.title = factoryName + " | WIFIGATE";
      const workspace = $("#product-workspace");
      if (desktopRequest) {
        factoryDesktopAuth = mountFactoryDesktopAuth({ root: workspace, request: desktopRequest, user, copy: desktopCopy });
        workspace.hidden = false;
        return;
      }
      factoryWorkstation = mountFactoryWorkstation({
        root: workspace,
        identity,
        user,
        language,
        showWfbTable,
        signOut: () => void session?.endSession(),
      });
      document.body.classList.add("factory-workstation-active");
      workspace.hidden = false;
    } else if (adminPage) {
      if (identity.platformRole !== "admin") {
        $("#platform-status").textContent = language === "he" ? "המסך זמין למייסדי WIFIGATE בלבד." : "This page is available to Founders only.";
        return;
      }
      if (!identity.mfa.verified) {
        showSecurity();
        return;
      }
      if (reservationsPage) {
        reservationsAdmin = createReservationsAdmin({ root: directoryRoot, user, language });
        return;
      }
      if (!document.querySelector(".role-guide-management"))
        directoryRoot.before(createPlatformManagementGuide({ language, onOpenRoles: () => openRoleGuide({ product: new URLSearchParams(location.search).get("product") ?? "host", language, current: {} }) }));
      platformDirectory = createPlatformAdminDirectory({ root: directoryRoot, user, language, standalone: true,
        ensureRecent: async () => {
          const token = await user.getIdTokenResult();
          const age = Date.now() / 1000 - Number(token.claims.auth_time ?? 0);
          if (!Number.isFinite(age) || age < 0 || age > 240) {
            await reauthenticate(user, requestMfaChallenge);
            await user.getIdToken(true);
          }
          if (currentUser !== user || requestGeneration !== generation) throw new Error("session-changed");
        },
      });
    } else if (selectedProduct) {
      if (!canOpenProduct(identity, selectedProduct)) {
        revealWorkspace = false;
        location.replace(
          "/dashboard/" + languageQuery,
        );
        return;
      }
      $("#product-title").textContent =
        `WIFIGATE ${selectedProduct[0].toUpperCase() + selectedProduct.slice(1)}`;
      $("#platform-title").textContent = $("#product-title").textContent;
      $("#product-workspace").hidden = false;
      if (selectedProduct === "pay") {
        const suffix = languageQuery;
        if (payManagementPage) {
          $("#product-workspace").hidden = true;
          if (identity.platformRole !== "admin" || !identity.mfa.verified) {
            $("#platform-status").textContent = language === "he" ? "המסך זמין למייסדי WIFIGATE לאחר אימות אבטחה." : "This page requires a verified Founder.";
            if (identity.platformRole === "admin") showSecurity();
            return;
          }
          const back = document.createElement("a"); back.className = "pay-management-back";
          back.href = "/dashboard/pay/" + suffix;
          back.textContent = language === "he" ? "חזרה לסביבת העבודה" : "Back to workspace";
          directoryRoot.before(back);
          platformDirectory = createPlatformAdminDirectory({ root: directoryRoot, user, language, product: "pay" });
        } else {
          payDashboard = createPayDashboard({ root: $("#pay-root"), user, language,
            onProfile: profile => managerProfile?.update({ ...profile, role: profile.personalRole ?? null, roles: [], platformRole: identity.platformRole }, user),
          });

        }
      }
      if (selectedProduct === "manager") {
        managerDashboard = createManagerDashboard({
          root: $("#manager-root"),
          user,
          language,
          management: location.pathname === "/dashboard/manager/platform/",
          onManagementChange: enabled => {
            const next = "/dashboard/manager/" + (enabled ? "platform/" : "") + languageQuery;
            if (location.pathname + location.search !== next) history.pushState({}, "", next);
            document.title = managerTitle(enabled);
          },
          onProfile: (profile) => managerProfile?.update({ ...profile, platformRole: "platformRole" in profile ? profile.platformRole : identity.platformRole }, user),
          ensureRecent: options => verifyManagerRecentIdentity({ user,
            reauthenticate: () => reauthenticate(user, requestMfaChallenge),
            isCurrent: () => currentUser === user && requestGeneration === generation,
            verifySensitive: () => verifyManagerRequest(user,"/api/v1/manager/verification","POST",{}),
          }, options),
        });
        await managerDashboard.ready;
        if (requestGeneration !== generation) return;
        startupLoading?.advance(loadingTicket, 3);
      }
    } else {
      renderProducts();
      startupLoading?.advance(loadingTicket, 3);
      const factoryAvailable = canOpenFactory(identity);
      if (factoryAvailable) {
        $("#profile-subscriptions").after(factoryProfileCard);
      }
      if (identity.platformRole === "admin" && identity.mfa.verified) {
        adminTools.hidden = false;
        managementEntry.hidden = false;
        if (factoryAvailable) {
          adminToolsContent.append(factoryFounderLink);
          adminTools.dataset.factoryVisible = "true";
        }
        if (profileDashboard) {
          const toolsAnchor = factoryAvailable ? factoryProfileCard : $("#profile-subscriptions");
          toolsAnchor.after(adminTools);
        }
      }
    }
  } catch (error) {
    if (requestGeneration !== generation) return;
    loadingFailed = true;
    $("#platform-status").dataset.state = "error";
    $("#platform-status").textContent =
      error.status === 401
        ? authErrorMessage(error, language)
        : copy.accessUnavailable;
    $("#platform-retry").hidden = false;
    $("#platform-retry").textContent = copy.retry;
  } finally {
    if (revealWorkspace && requestGeneration === generation)
      await startupLoading?.finish(loadingTicket, loadingFailed);
  }
}

async function securityAction(action) {
  if (actionBusy || !currentUser || !identity) return;
  if (enrollmentSecret) {
    $("#enrollment-form input").focus();
    return;
  }
  const user = currentUser;
  const requestGeneration = generation;
  setActionBusy(true);
  $("#enrollment-status").textContent = copy.confirm;
  try {
    await reauthenticate(user, requestMfaChallenge);
    await user.getIdToken(true);
    if (requestGeneration !== generation) return;
    const fresh = parsePlatformIdentity(
      await getPlatformProfile(user),
      user.uid,
    );
    if (requestGeneration !== generation) return;
    identity = fresh;
    if (
      action === "enroll" &&
      fresh.user.emailVerified &&
      !fresh.mfa.enrolled
    ) {
      const secret = await beginTotpEnrollment(user);
      if (requestGeneration !== generation) return;
      enrollmentSecret = secret;
      const qr = qrcode(0, "M");
      qr.addData(secret.generateQrCodeUrl(user.email, "WIFIGATE"));
      qr.make();
      $("#totp-qr").src = qr.createDataURL(5, 20);
      $("#totp-secret").value = secret.secretKey;
      $("#totp-setup").hidden = false;
      $("#start-enrollment").hidden = true;
      updateSecurityStep("pair");
      $("#enrollment-status").textContent = copy.setupCode;
      $("#enrollment-form input").focus();
    }
  } catch (error) {
    if (requestGeneration === generation)
      $("#enrollment-status").textContent = authErrorMessage(error, language);
    return;
  } finally {
    if (requestGeneration === generation) setActionBusy(false);
  }
  if (!enrollmentSecret) await refresh();
}

function initial(text) {
  return (Array.from(text.trim())[0] || "W").toLocaleUpperCase(language);
}

function showIdentity() {
  const product = identity.products[selectedProduct];
  managerProfile?.update(
    { role: selectedProduct === "pay" ? null : product?.role, roles: selectedProduct === "pay" ? [] : product?.roles, platformRole: identity.platformRole },
    { ...identity.user, photoURL: currentUser?.photoURL },
  );
  const name = identity.user.displayName || identity.user.email || "WIFIGATE";
  $("#platform-account").textContent = name;
  if (!$("#platform-account-panel")) return;
  $("#account-avatar").textContent = initial(name);
  $("#account-name").textContent = name;
  $("#account-email").textContent = identity.user.email || "";
  renderProfileDetails();
}

function renderProfileDetails() {
  const details = $("#profile-details");
  if (!details) return;
  details.replaceChildren();
  const activeSubscriptions = entitledProductIds(identity).map((id) => id[0].toUpperCase() + id.slice(1));
  const accountDate = (value) => {
    const timestamp = typeof value === "string" ? Date.parse(value) : NaN;
    return Number.isFinite(timestamp)
      ? new Intl.DateTimeFormat(language === "he" ? "he-IL" : "en-GB", {
          dateStyle: "long",
        }).format(timestamp)
      : language === "he"
        ? "לא זמין כרגע"
        : "Not available";
  };
  for (const [label, value] of [
    [
      language === "he" ? "תפקיד בחשבון WIFIGATE" : "WIFIGATE account role",
      identity.platformRole === "admin" ? planRoleName("admin", language) :
        visibleProductIds.some(id => identity.products[id].state === "active" && identity.products[id].role === "user") ? planRoleName("user", language) :
        visibleProductIds.some(id => identity.products[id].organizations > 0 || ["organization-user", "organization-admin"].includes(identity.products[id].role)) ? (language === "he" ? "משתמש ארגון" : "Organization user") :
        (language === "he" ? "חשבון ללא מנוי פעיל" : "Account without an active subscription"),
    ],
    [
      language === "he" ? "כתובת אימייל" : "Email address",
      identity.user.email || unavailableLabel(language),
    ],
    [
      language === "he" ? "אימות אימייל" : "Email verification",
      identity.user.emailVerified
        ? language === "he"
          ? "מאומת"
          : "Verified"
        : language === "he"
          ? "ממתין לאימות"
          : "Not verified",
    ],
    [
      language === "he" ? "תאריך הצטרפות" : "Joined on",
      accountDate(currentUser?.metadata?.creationTime),
    ],
    [
      language === "he" ? "התחברות אחרונה" : "Last sign-in",
      accountDate(currentUser?.metadata?.lastSignInTime),
    ],
    [
      language === "he" ? "אפליקציית אימות" : "Authenticator",
      identity.mfa.enrolled
        ? language === "he"
          ? "מוגדרת"
          : "Set up"
        : language === "he"
          ? "טרם הוגדרה"
          : "Not set up",
    ],
    [
      language === "he"
        ? "אימות ההתחברות הנוכחית"
        : "Current sign-in verification",
      identity.mfa.verified
        ? language === "he"
          ? "אומת באפליקציית האימות"
          : "Verified with authenticator"
        : language === "he"
          ? "טרם אומת באפליקציית האימות"
          : "Not verified with authenticator",
    ],
    [
      language === "he" ? "גישה פעילה למוצרים" : "Active product access",
      activeSubscriptions.length
        ? activeSubscriptions.join(", ")
        : dashboardProductIds.some((id) => identity.products[id].state === "unavailable")
          ? unavailableLabel(language)
          : language === "he" ? "אין גישה פעילה למוצרים המוצגים" : "No active access to listed products",
    ],
  ]) {
    const row = document.createElement("div");
    const term = document.createElement("dt");
    const description = document.createElement("dd");
    term.textContent = label;
    description.textContent = value;
    description.dir = "auto";
    row.append(term, description);
    details.append(row);
  }
}

function pricingExplanation(product, category) {
  if (identity.platformRole === "admin") return language === "he"
    ? "חשבונות מייסד פטורים מדמי מנוי, כולל דמי מינימום ותוספות ארגונים."
    : "Founder accounts have no subscription fees, including minimums and organization surcharges.";
  const text = {
    he: {
      host: {
        gates: "שערים פיזיים בבעלותך שאינם נכללים בזוג מזוהה, כולל רכיבי קבוצות. המחיר מדרגה על מדרגה: שערים 1–14 עולים $6 כל אחד לחודש, שערים 15–49 עולים $5, ומהשער ה־50 $4. המינימום לחשבון הוא $6 לחודש, גם בלי שערים.",
        dualControls: "Dual Control כולל שני שערים פיזיים, וכל אחד מהם מחושב במדרגה שלו אחרי השערים הבודדים: $6, $5 או $4 לשער. זוגות שבתוך קבוצות נכללים כאן; שער שמופיע בכמה מקומות מחושב פעם אחת.",
        rollerShutters: "תריס חשמלי כולל שני שערים פיזיים ומחושב כמו Dual Control: כל שער במדרגה שלו אחרי השערים הבודדים, $6, $5 או $4 לשער. תריסים שבתוך קבוצות נכללים כאן; שער שמופיע בכמה מקומות מחושב פעם אחת.",
        organizations: "אין תוספת חודשית עבור ארגונים ב־WIFIGATE Host. העלות נקבעת לפי השערים הפיזיים הייחודיים בחשבון.",
      },
      manager: {
        gates: "$1.90 לחודש לכל Gate, כולל שערים בתוך קבוצות. אותו שער שמופיע בכמה קבוצות או גם בנפרד נספר פעם אחת. סנכרון חוזר אינו מוסיף עלות. המינימום לחשבון הוא $1.90 לחודש, גם בלי מערכת מקושרת.",
        dualControls: "$1.90 לחודש לכל Dual Control, כולל זוגות בתוך קבוצות. זוג הוא רכיב אחד גם כשיש בו שני שערים פיזיים; אותו זוג נספר פעם אחת.",
        rollerShutters: "$1.90 לחודש לכל תריס חשמלי, כמו Dual Control, כולל תריסים בתוך קבוצות. תריס הוא רכיב אחד גם כשיש בו שני שערים פיזיים; אותו תריס נספר פעם אחת.",
        groups: "לקבוצה אין תעריף נפרד. הרכיבים שבתוכה מחושבים לפי $1.90 לחודש לכל Gate, Dual Control או תריס חשמלי.",
        organizations: "שלושת הארגונים הפעילים הראשונים בבעלות החשבון כלולים. כל ארגון פעיל נוסף מוסיף $1 לחודש. מנהלי ארגון ללא חשבון לקוח אינם משלמים.",
      },
    },
    en: {
      host: {
        gates: "Owned physical gates outside recognized pairs, including group components. Priced band by band: gates 1–14 cost $6 each per month, gates 15–49 $5, and from gate 50 $4. The account minimum is $6/month, even with no gates.",
        dualControls: "A Dual Control contains two physical gates, each priced in its band after the standalone gates: $6, $5 or $4 per gate. Pairs inside groups are included here; overlapping physical gates are counted once.",
        rollerShutters: "A Roller Shutter contains two physical gates and is priced like a Dual Control: each gate in its band after the standalone gates, $6, $5 or $4 per gate. Roller Shutters inside groups are included here; overlapping physical gates are counted once.",
        organizations: "WIFIGATE Host has no monthly organization surcharge. Cost depends on the account's unique physical gates.",
      },
      manager: {
        gates: "$1.90/month per Gate, including Gates inside groups. The same Gate is counted once across groups and standalone exports. Syncing adds no cost. The account minimum is $1.90/month, even with no linked system.",
        dualControls: "$1.90/month per Dual Control, including pairs inside groups. A pair is one object despite its two physical gates; the same pair is counted once.",
        rollerShutters: "$1.90/month per Roller Shutter, like a Dual Control, including Roller Shutters inside groups. It is one object despite its two physical gates; the same Roller Shutter is counted once.",
        groups: "Groups have no separate fee. Their contents count at $1.90/month per Gate, Dual Control or Roller Shutter.",
        organizations: "The first three active account-owned organizations are included. Each additional organization adds $1/month. Organization administrators without a customer account do not pay.",
      },
    },
  };
  const detail = workspaceDictionary(language, text.he, text.en)[product][category];
  const explanation = language === "he"
    ? detail.replace(/\$\d+(?:\.\d+)?|\d+–\d+/g, value => `\u2066${value}\u2069`)
    : detail;
  return explanation + (language === "he"
    ? " אומדן לחודש מלא בדולר, לפני מס; ללא גבייה כאן."
    : " Full-month estimate in USD before tax; no payment is collected here.");
}

function renderSubscriptionPreview(plans) {
  // Server estimates use owned, deduplicated physical gates; Pay is revenue only.
  for (const id of plans) {
    const card = $(`#product-grid [data-product="${id}"]`);
    const pricing = card.querySelector(".profile-plan-pricing");
    card.dataset.subscription = id;
    const exempt = identity.platformRole === "admin";
    const estimate = monthlyEstimate({ ...identity.products[id], billingExempt: exempt });
    const list = document.createElement("dl");
    list.className = "profile-product-billing";
    const row = document.createElement("div");
    const term = document.createElement("dt");
    const description = document.createElement("dd");
    description.dir = "auto";
    if (id === "pay") {
      term.textContent = pageText("סה״כ הכנסות", "Total revenue");
      description.textContent = revenueTotal(identity.products[id], language);
      description.dataset.subscriptionValue = "revenue";
    } else {
      term.textContent = pageText("אומדן חודשי", "Monthly estimate");
      description.textContent = exempt
        ? pageText("ללא עלות · מייסד", "Free · Founder")
        : formatMoney(estimate?.monthlyCents, estimate?.currency, language);
      description.dataset.subscriptionValue = "monthly";
    }
    row.append(term, description);
    list.append(row);
    pricing.append(list);
    if (id !== "pay") {
      const totals = document.createElement("div");
      totals.className = "profile-product-totals";
      const counts = document.createElement("table");
      counts.setAttribute("aria-label", language === "he" ? "כמויות ועלויות חודשיות משוערות" : "Quantities and estimated monthly costs");
      const head = counts.createTHead().insertRow();
      const infoHeading = document.createElement("th");
      infoHeading.scope = "col";
      infoHeading.className = "profile-cost-info";
      const infoTitle = document.createElement("span");
      infoTitle.className = "visually-hidden";
      infoTitle.textContent = language === "he" ? "מידע על התעריף" : "Pricing information";
      infoHeading.append(infoTitle);
      head.append(infoHeading);
      for (const label of language === "he" ? ["סוג", "כמות", "עלות חודשית"] : ["Type", "Quantity", "Monthly cost"]) {
        const cell = document.createElement("th");
        cell.scope = "col";
        cell.textContent = label;
        head.append(cell);
      }
      const body = counts.createTBody();
      for (const [key, he, en] of [
        ["gates", "שערים", "Gates"],
        ["dualControls", "Dual Controls", "Dual Controls"],
        ["rollerShutters", "תריסים חשמליים", "Roller Shutters"],
        ["organizations", "ארגונים", "Organizations"],
      ]) {
        // An estimate from before Roller Shutters had their own line has no such row.
        if (key === "rollerShutters" && estimate && !estimate.lines.rollerShutters) continue;
        const row = body.insertRow();
        const term = document.createElement("th");
        term.scope = "row";
        term.textContent = language === "he" ? he : en;
        const infoCell = document.createElement("td");
        infoCell.className = "profile-cost-info";
        const tip = infoTip(pricingExplanation(id, key));
        tip.dataset.costInfo = key;
        const infoButton = tip.querySelector("button");
        infoButton.setAttribute("aria-label", language === "he" ? `תעריף ${he}` : `${en} pricing`);
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("viewBox", "0 0 16 16");
        svg.setAttribute("aria-hidden", "true");
        svg.setAttribute("focusable", "false");
        for (const [tag, attrs] of [["circle", {cx:8,cy:8,r:6}], ["path", {d:"M8 7.2v3.4M8 5.2h.01"}]]) {
          const part = document.createElementNS("http://www.w3.org/2000/svg", tag);
          for (const [attribute, value] of Object.entries(attrs)) part.setAttribute(attribute, value);
          svg.append(part);
        }
        infoButton.replaceChildren(svg);
        infoCell.append(tip);
        const value = document.createElement("td");
        value.dataset.personalCount = key;
        const quantity = estimate?.lines[key]?.quantity;
        value.textContent = Number.isSafeInteger(quantity) && quantity >= 0
          ? new Intl.NumberFormat(language === "he" ? "he-IL" : "en-GB").format(quantity)
          : unavailableLabel(language);
        if (value.textContent === unavailableLabel(language)) value.setAttribute("aria-label", language === "he" ? "לא זמין כרגע" : "Not available");
        const cost = document.createElement("td");
        cost.dataset.personalCost = key;
        cost.dir = "auto";
        const amount = estimate ? estimate.lines[key].amountCents + (id === "host" && key === "gates" ? estimate.lines.groups.amountCents : 0) : undefined;
        cost.textContent = formatMoney(amount, estimate?.currency, language);
        row.append(infoCell, term, value, cost);
      }
      totals.append(counts);
      pricing.append(totals);
      const note = document.createElement("p");
      note.className = "profile-cost-basis";
      note.textContent = exempt
        ? pageText("הכמויות מוצגות לצורכי ניהול בלבד.", "Quantities are shown for management only.")
        : pageText("הפירוט כולל רכיבים בבעלותך.", "The breakdown covers components you own.");
      pricing.append(note);
    }
    if (id === "pay" && description.textContent === unavailableLabel(language)) {
      const note = document.createElement("p");
      note.className = "profile-cost-basis";
      note.textContent = language === "he" ? "נתוני הכנסות מאומתים עדיין אינם זמינים." : "Verified revenue data is not available yet.";
      pricing.append(note);
    }
  }
  const total = $("#profile-subscription-total");
  total.parentElement.hidden = plans.filter((id) => id !== "pay").length < 2;
  total.textContent = identity.platformRole === "admin"
    ? (language === "he" ? "ללא עלות · מייסד" : "Free · Founder")
    : monthlyTotal(identity.products, language, plans);
}

// Account deletion: a preview of what is cancelled and closed, the account
// email typed as confirmation, and a recent sign-in (plus the authenticator
// when one is enrolled) on the server. One idempotency key per attempt, so a
// retry after re-authentication or an incomplete deletion reuses it.
const deletion = $("#account-delete");
const productName = (id) => `WIFIGATE ${id[0].toUpperCase() + id.slice(1)}`;

function deletionStatus(text, tone) {
  const status = deletion.querySelector("[role=status]");
  status.textContent = text;
  if (tone) status.dataset.tone = tone;
  else delete status.dataset.tone;
}

function deletionList(title, items) {
  const block = document.createElement("div");
  block.className = "account-delete__group";
  const heading = document.createElement("strong");
  heading.textContent = title;
  const list = document.createElement("ul");
  list.append(
    ...items.map((text) => {
      const item = document.createElement("li");
      item.textContent = text;
      return item;
    }),
  );
  block.append(heading, list);
  return block;
}

// "1 system" or "{n} systems": how many My systems a deletion removes.
const systemCount = (count) =>
  count === 1
    ? copy.deleteMySystemsOne
    : copy.deleteMySystemsMany.replace("{n}", count);
const countOf = (value) =>
  Number.isSafeInteger(value) && value > 0 ? value : 0;

function deletionMessage(error) {
  return (
    {
      PLATFORM_ADMIN_DELETION_FORBIDDEN: copy.deleteAdmin,
      ACCOUNT_DELETION_REVIEW_REQUIRED: copy.deleteReview,
      ACCOUNT_DELETION_INCOMPLETE: copy.deleteIncomplete,
      CONFIRMATION_REQUIRED: copy.deleteConfirmMismatch,
    }[error?.code] ??
    (error?.code?.startsWith?.("auth/")
      ? authErrorMessage(error, language)
      : copy.deleteFailed)
  );
}

function setDeletionBusy(busy) {
  setActionBusy(busy);
  for (const control of deletion.querySelectorAll("button, input"))
    control.disabled = busy;
}

async function openDeletion() {
  if (!deletion || actionBusy || !currentUser || !identity) return;
  const user = currentUser;
  const requestGeneration = generation;
  deletionKey = crypto.randomUUID();
  deletion.querySelector("form").reset();
  $("#account-delete-plan").replaceChildren();
  deletion.querySelector(".account-delete__confirm").disabled = true;
  deletionStatus(copy.deleteChecking);
  deletion.showModal();
  try {
    const plan = await getAccountDeletion(user);
    if (requestGeneration !== generation || !deletion.open) return;
    const groups = [];
    if (plan.subscriptions.length)
      groups.push(
        deletionList(
          copy.deleteCancels,
          plan.subscriptions.map(
            (entry) => `${entry.organization} · ${productName(entry.product)}`,
          ),
        ),
      );
    if (plan.closingOrganizations.length)
      groups.push(
        deletionList(
          copy.deleteCloses,
          plan.closingOrganizations.map((entry) =>
            entry.otherMembers
              ? `${entry.organization} · ${copy.deleteMembers.replace("{n}", entry.otherMembers)}`
              : entry.organization,
          ),
        ),
      );
    // A Host plan holder's own systems go with the account; a system linked
    // to an organization stays in it.
    const mySystems = countOf(plan.mySystems);
    if (mySystems)
      groups.push(
        deletionList(copy.deleteMySystems, [
          systemCount(mySystems),
          copy.deleteMySystemsLinked,
        ]),
      );
    if (!groups.length) {
      const none = document.createElement("p");
      none.textContent = copy.deleteNone;
      groups.push(none);
    }
    $("#account-delete-plan").replaceChildren(...groups);
    deletionStatus("");
    deletion.querySelector(".account-delete__confirm").disabled = false;
    deletion.querySelector("input[name=confirmEmail]").focus();
  } catch (error) {
    if (requestGeneration === generation)
      deletionStatus(deletionMessage(error), "error");
  }
}

function finishDeletion(result) {
  accountDeleted = true;
  session?.stop();
  deletion.close();
  clearPrivate();
  currentUser = undefined;
  for (const node of document.querySelectorAll(
    ".platform-heading, #platform-status, #platform-retry, .platform-header .account-menu",
  ))
    node.hidden = true;
  const cancelled = result.cancelledSubscriptions.map(
    (entry) => `${entry.organization} · ${productName(entry.product)}`,
  );
  const list = $("#account-deleted-list");
  list.querySelector("ul").replaceChildren(
    ...cancelled.map((text) => {
      const item = document.createElement("li");
      item.textContent = text;
      return item;
    }),
  );
  list.hidden = !cancelled.length;
  const removed = countOf(result.removedMySystems);
  const systems = $("#account-deleted-systems");
  const line = document.createElement("li");
  line.textContent = systemCount(removed);
  systems.querySelector("ul").replaceChildren(...(removed ? [line] : []));
  systems.hidden = !removed;
  $("#account-deleted").hidden = false;
  $("#account-deleted-home").focus();
  // The Firebase user no longer exists; clear this tab's stored session.
  void signOut().catch(() => {});
}

async function confirmDeletion(event) {
  event.preventDefault();
  if (actionBusy || !currentUser || !identity) return;
  const typed = deletion
    .querySelector("input[name=confirmEmail]")
    .value.trim()
    .toLowerCase();
  if (!typed || typed !== (identity.user.email ?? "").toLowerCase()) {
    deletionStatus(copy.deleteConfirmMismatch, "error");
    deletion.querySelector("input[name=confirmEmail]").focus();
    return;
  }
  const user = currentUser;
  setDeletionBusy(true);
  deletionStatus(copy.deleting);
  try {
    let result;
    try {
      result = await deleteAccount(user, typed, deletionKey);
    } catch (error) {
      if (
        ![
          "RECENT_REAUTH_REQUIRED",
          "RECENT_AUTH_REQUIRED",
          "RECENT_TOTP_REQUIRED",
        ].includes(error?.code)
      )
        throw error;
      deletionStatus(copy.confirm);
      await reauthenticate(user, requestMfaChallenge);
      await user.getIdToken(true);
      deletionStatus(copy.deleting);
      result = await deleteAccount(user, typed, deletionKey);
    }
    setDeletionBusy(false);
    finishDeletion(result);
  } catch (error) {
    setDeletionBusy(false);
    deletionStatus(deletionMessage(error), "error");
  }
}

if (deletion) {
  $("#delete-account").addEventListener("click", () => void openDeletion());
  deletion.querySelector("form").addEventListener("submit", confirmDeletion);
  deletion.querySelector("[data-cancel]").addEventListener("click", () => {
    if (!actionBusy) deletion.close();
  });
  deletion.addEventListener("cancel", (event) => {
    if (actionBusy) event.preventDefault();
  });
}

$("#start-enrollment").addEventListener(
  "click",
  () => void securityAction("enroll"),
);
$("#verify-session").addEventListener(
  "click",
  () => void securityAction("verify"),
);
$("#cancel-enrollment").addEventListener("click", () => {
  if (actionBusy) return;
  clearSecret();
  void refresh();
});
$("#enrollment-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (actionBusy || !enrollmentSecret) return;
  const requestGeneration = generation;
  const code = event.currentTarget.elements.namedItem("code").value.trim();
  setActionBusy(true);
  $("#enrollment-status").textContent = copy.verifySetup;
  let completed = false;
  try {
    await finishTotpEnrollment(currentUser, enrollmentSecret, code);
    if (requestGeneration !== generation) return;
    completed = true;
    clearSecret();
  } catch (error) {
    if (requestGeneration === generation)
      $("#enrollment-status").textContent = authErrorMessage(error, language);
  } finally {
    if (requestGeneration === generation) setActionBusy(false);
  }
  if (completed && requestGeneration === generation) {
    await refresh();
    $("#enrollment-status").textContent = copy.setupDone;
  }
});
$("#platform-retry").addEventListener("click", () => void refresh());
$("#platform-sign-out").addEventListener(
  "click",
  () => void session?.endSession(),
);
window.addEventListener("platform:refresh", () => void refresh());
window.addEventListener("pagehide", clearPrivate);
window.addEventListener("pageshow", (event) => {
  if (event.persisted) void refresh();
});

if (desktopRequest === null || (desktopRequest && window.top !== window)) {
  $("#platform-status").dataset.state = "error";
  $("#platform-status").textContent = desktopCopy.invalid;
} else initializeSiteAuth((user) => {
  if (!user) {
    if (accountDeleted) return;
    currentUser = undefined;
    clearPrivate();
    session?.stop();
    if (session?.ended) return;
    location.replace(
      loginPath(location.pathname + location.search + location.hash, language),
    );
    return;
  }
  if (currentUser?.uid !== user.uid) clearPrivate();
  currentUser = user;
  session?.stop();
  session = watchSession({ clear: clearPrivate });
  $("#platform-sign-out").disabled = false;
  void refresh();
}).catch((error) => {
  $("#platform-status").textContent = authErrorMessage(error, language);
  startupLoading?.fail();
});
