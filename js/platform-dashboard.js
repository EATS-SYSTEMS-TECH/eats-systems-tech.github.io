import { workspaceDictionary } from "./workspace-copy.js";
import {
  getPlatformProfile,
  socialMediaAvailability,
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
import { createDashboardHome } from "./dashboard-home.js";
import { updateHomeBars } from "./dashboard-home-bars.js";
import { profileDashboardCopy, profilePlanOpenLabels } from "./profile-dashboard-copy.js";
import {
  canPreviewDashboard,
  clearFounderPreview,
  mountFounderPreview,
  previewCopy,
  previewIdentity,
  previewLink,
  previewPage,
  readFounderPreview,
} from "./founder-preview.js";
import { mountHostPreview } from "./founder-preview-host.js";
import { mountManagerPreview, mountPayPreview } from "./founder-preview-workspaces.js";
import { localeDirection, localePrefix, localeQuery } from "./site-locale.js";
import { loadDashboardCopy, loadFounderCopy, loadManagerCopy, loadWorkspaceCopy, workspaceText } from "./workspace-copy.js";
import { prepareFounderWorkspace } from "./founder-workspace.js";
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
import { authErrorMessage as authMessage } from "./host-auth-errors.js";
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
const managementPage = document.body.dataset.platformView === "management";
const reservationsPage = document.body.dataset.platformView === "reservations";
const adminPage = managementPage || reservationsPage;
const [plansHeading, estimateNote, monthlyTotalLabel, refreshAccessLabel] =
  profileDashboardCopy[language] ?? profileDashboardCopy.en;
const startupLoading = selectedProduct === "manager" ? window.wifigateManagerLoading
  : !selectedProduct && !document.body.dataset.platformView ? window.wifigateDashboardLoading
  : undefined;
try {
  if (profileDashboard) await loadDashboardCopy(language);
  else if (adminPage) await loadFounderCopy(language);
  else await Promise.all([loadWorkspaceCopy(language), selectedProduct === "manager" && loadManagerCopy(language)]);
} catch (error) {
  startupLoading?.fail();
  throw error;
}
const pageText = (hebrew, english) => workspaceText(language, hebrew, english);
const authErrorMessage = (error, locale) => {
  const message = authMessage(error, locale);
  return adminPage ? pageText(message, message) : message;
};
const copy = platformText(language);
const dashboardProductIds = visibleProductIds.filter(
  (id) => id !== "host" || !isPageHidden("wifigate-host"),
);
const payManagementPage = selectedProduct === "pay" && document.body.dataset.payView === "management";
const factoryPage = document.body.dataset.platformView === "factory";
const desktopRequest = factoryPage ? factoryDesktopRequest(location.search) : undefined;
const desktopCopy = desktopRequest !== undefined ? factoryDesktopCopy(language) : undefined;
const factoryName = "WIFIGATE Factory";
const languageQuery = localeQuery(language);
const factoryPath = "/dashboard/factory/" + languageQuery;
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
adminToolsTitle.textContent = pageText("למייסדים בלבד", "Founders only");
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
const socialMediaEntry = document.createElement("a");
socialMediaEntry.id = "platform-social-media-entry";
socialMediaEntry.className = "platform-management-entry";
socialMediaEntry.href = "/dashboard/social-media/" + languageQuery;
socialMediaEntry.append(entryIcon.cloneNode(true), pageText("מדיה חברתית", "Social Media"));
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
  if (profileDashboard) return;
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
  if (profileDashboard) {
    if (adminTools.hidden || activeFounderPreview) return;
    setAdminToolsCollapsed(false);
    home.founders.showModal();
    return;
  }
  const collapsed = adminTools.dataset.collapsed !== "true";
  setAdminToolsCollapsed(collapsed);
  try { sessionStorage.setItem(adminToolsPreference, String(collapsed)); } catch { /* Retain the current page preference in memory. */ }
});
adminToolsHeader.append(adminToolsTitle, adminToolsToggle);
adminTools.append(adminToolsHeader, adminToolsContent);
document.body.append(adminTools);
let identity;
let activeFounderPreview;
let disposeFounderPreview;
let previewWorkspace;
let renderedPreviewPage;
let previewStyles = [];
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
    ? pageText("הזמנות מוצרים", "Product reservations")
    : managementPage
    ? pageText("ניהול הפלטפורמה", "Platform management")
    : pageText("הפרופיל שלי", "My profile");
  $("#platform-title").textContent = title;
  document.title = `${title} | WIFIGATE`;
  $(".platform-eyebrow").textContent = managementPage ? "WIFIGATE FOR BUSINESS" : adminPage ? "WIFIGATE ADMIN" : "MY WIFIGATE";
  $("[data-copy=intro]").textContent =
    reservationsPage
      ? pageText("הזמנות חדשות", "New reservations")
      : managementPage
      ? pageText("חשבונות, מסלולים והרשאות בארגונים", "Accounts, plans and organization permissions")
      : language === "he"
      ? "פרטים אישיים, אבטחה, מנויים ותשלומים במקום אחד."
      : "Your personal details, security, subscriptions and payments in one place.";
  if (factoryPage) $("[data-copy=intro]").hidden = true;
}
const founders = adminPage ? prepareFounderWorkspace({ reservationsPage, directoryRoot, language }) : null;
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
  pageText("דף הבית של הדשבורד", "Dashboard home"),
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
} else if (profileDashboard || adminPage) {
  for (const node of document.querySelectorAll("[data-mfa-copy]")) {
    const key = node.textContent.trim().replace(/\s+/g, " ");
    node.textContent = pageText(key, key);
  }
}

const home = profileDashboard ? createDashboardHome({
  language, avatar: managerProfile.avatar, factory: factoryProfileCard, tools: adminTools,
  toolButton: adminToolsToggle, toolContent: adminToolsContent, refreshLabel: refreshAccessLabel,
}) : null;
if (home) {
  setAdminToolsCollapsed(true);
  for (const action of [reservationsLink, managementEntry, factoryFounderLink]) action.append(home.icon("arrow"));
  adminToolsToggle.replaceChildren(home.t("founderTools"), home.icon("arrow"));
  home.founders.addEventListener("close", () => setAdminToolsCollapsed(true));
  home.clear();
}

function clearSecret() {
  enrollmentSecret = undefined;
  $("#totp-secret").value = "";
  $("#totp-qr").removeAttribute("src");
  $("#enrollment-form").reset();
  $("#totp-setup").hidden = true;
}

function clearPrivate() {
  if (deletion) {
    if (deletion.open) deletion.close();
    deletion.querySelector("form").reset();
    $("#account-delete-plan").replaceChildren();
    deletionStatus("");
    deletionKey = undefined;
  }
  home?.clear();
  founders?.clear();
  disposeFounderPreview?.();
  disposeFounderPreview = undefined;
  if (activeFounderPreview) {
    closePreviewWorkspace();
    activeFounderPreview = undefined;
    delete document.body.dataset.dashboardPreviewPage;
    const profilePath = "/dashboard/" + languageQuery;
    const profileTitle = pageText("הפרופיל שלי", "My profile");
    $(".platform-header .brand").href = profilePath;
    $(".dashboard-profile-identity").href = profilePath;
    $("#platform-title").textContent = profileTitle;
    $(".dashboard-profile-location__value").textContent = profileTitle;
  }
  adminTools.hidden = true;
  managementEntry.hidden = true;
  socialMediaEntry.remove();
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
  if (home) updateHomeBars();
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

function renderProducts(displayIdentity = identity, preview = false) {
  const profile = $("#profile-subscriptions");
  const plans = profile ? entitledProductIds(displayIdentity) : dashboardProductIds;
  const secondaryLink = (label, href) => {
    const anchor = link(label, href, true);
    if (preview) {
      anchor.removeAttribute("href");
      anchor.setAttribute("aria-disabled", "true");
    }
    return anchor;
  };
  const openLabel = (profileDashboard ? profilePlanOpenLabels[language] : undefined) ?? copy.open;
  const tiles = plans.map((id) => {
    const managerPlan = profileDashboard && id === "manager";
    const workspaceAvailable = visibleProductIds.includes(id);
    const state = productWorkspaceState(displayIdentity, id);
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
      "mfa-required": displayIdentity.mfa.enrolled ? copy.verifyDetail : copy.setupDetail,
      unavailable: workspaceAvailable ? copy.unavailableDetail : copy.workspaceUnavailable,
    }[state] ?? "";
    const open = canOpenProduct(displayIdentity, id)
      ? link(openLabel, preview ? previewLink(id, language) : productLink(id, language))
      : Object.assign(document.createElement("button"), {
          type: "button",
          className: "product-open",
          textContent: openLabel,
          disabled: true,
          title: guidance.textContent,
        });
    const informationUrl = managerPlan ? "/wifigate-manager/"
      : id === "host" ? "/automation/" : `/contact-us/?product=${id}`;
    const prefix = localePrefix(language);
    if (!profileDashboard) actions.append(open);
    if (id !== "host" || !isPageHidden("wifigate-host"))
      actions.append(secondaryLink(copy.learn, prefix + informationUrl));
    actions.append(secondaryLink(language === "he" ? "צור קשר" : copy.contact, "https://wifigate.io/#get-in-touch"));
    const recovery = document.createElement("div");
    recovery.className = "product-recovery";
    if (!preview && state === "unavailable" && workspaceAvailable)
      recovery.append(actionButton(copy.retry, () => void refresh()));
    if (!preview && state === "mfa-required") {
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
    const accessRole = displayIdentity.products[id].role;
    if (accessRole) {
      if (["admin", "user"].includes(accessRole)) {
        role.textContent = home ? home.t(accessRole === "admin" ? "founder" : "user") : planRoleName(accessRole, language);
      } else {
        role.textContent = pageText(organizationRoleName(accessRole, "he"), organizationRoleName(accessRole, "en"));
      }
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
      if (profileDashboard) {
        const footer = document.createElement("footer");
        footer.className = "product-actions profile-plan-footer";
        footer.append(open);
        tile.append(footer);
      }
    } else tile.append(icon, title, description, status, role, guidance, recovery, actions);
    return tile;
  });
  $("#product-grid").replaceChildren(...tiles);
  $("#product-grid").hidden = tiles.length === 0;
  if (profile) {
    renderSubscriptionPreview(plans, displayIdentity);
    home?.updateProducts(plans, preview);
    profile.hidden = tiles.length === 0;
  }
  if (preview) {
    $("#platform-account-panel").hidden = false;
    return;
  }
  $("#platform-retry").hidden = false;
  if (!profileDashboard) $("#platform-retry").textContent = copy.refresh;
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

const previewWorkspaceStyles = {
  manager: ["/css/manager-dashboard.css?v=20261125ovr1", "/css/manager-site-theme.css?v=20261213header1"],
  host: ["/css/manager-dashboard.css?v=20261125ovr1", "/css/host-dashboard.css?v=20261207a11y", "/css/host-manager-theme.css?v=20261119a11y1"],
  pay: ["/css/manager-dashboard.css?v=20261125ovr1", "/css/pay-dashboard.css?v=20261030workspace2"],
};
const previewMounts = { manager: mountManagerPreview, host: mountHostPreview, pay: mountPayPreview };

function mountDashboardRoleGuide() {
  if (factoryPage) return;
  mountRoleGuideButton({ language, productOptions: dashboardProductIds, context: () => {
    if (activeFounderPreview) {
      const products = activeFounderPreview.products;
      const page = previewPage(activeFounderPreview);
      return {
        product: page === "profile" ? products[0] : page,
        plan: products.length ? "user" : null,
        productOptions: products.length ? products : dashboardProductIds,
      };
    }
    const requested = selectedProduct || new URLSearchParams(location.search).get("product");
    const product = dashboardProductIds.includes(requested) ? requested : dashboardProductIds[0];
    const role = identity?.products?.[product]?.role;
    return { product, plan: identity?.platformRole === "admin" ? "admin" : ["admin", "user"].includes(role) ? role : null, organizationRole: document.body.dataset.organizationRole };
  } });
}

function closePreviewWorkspace() {
  previewWorkspace?.close();
  previewWorkspace = undefined;
  renderedPreviewPage = undefined;
  for (const stylesheet of previewStyles) stylesheet.remove();
  previewStyles = [];
  $("#product-workspace").replaceChildren();
}

function renderFounderUserPreview() {
  const page = previewPage(activeFounderPreview);
  const sample = previewIdentity(activeFounderPreview.products, language);
  const text = previewCopy(language);
  const profile = page === "profile";
  document.body.classList.toggle("dashboard-home-page", profile);
  const title = profile ? pageText("הפרופיל שלי", "My profile") : productName(page);
  document.body.dataset.dashboardPreviewPage = page;
  $("#platform-title").textContent = title;
  document.title = `${title} | WIFIGATE`;
  $(".dashboard-profile-location__value").textContent = title;
  $("#platform-status").dataset.state = "ready";
  $("#platform-status").textContent = text.active;
  $("#platform-sign-out").disabled = true;
  $(".dashboard-profile-identity").href = previewLink("profile", language);
  $(".platform-header .brand").href = previewLink("profile", language);
  showIdentity(sample, {});
  mountDashboardRoleGuide();
  renderProductSwitcher($("#product-switcher"), sample, profile ? "" : page, language, "", {
    profileHref: previewLink("profile", language),
    productHref: previewLink,
  });

  if (renderedPreviewPage !== page) {
    closePreviewWorkspace();
    renderedPreviewPage = page;
    if (!profile) {
      previewStyles = previewWorkspaceStyles[page].map(href => {
        const stylesheet = document.createElement("link");
        stylesheet.rel = "stylesheet";
        stylesheet.href = href;
        document.head.append(stylesheet);
        return stylesheet;
      });
      if (page === "pay") {
        const note = document.createElement("p");
        note.className = "founder-preview__page-note";
        note.textContent = text.pay;
        $("#product-workspace").append(note);
      }
      const root = document.createElement("div");
      root.id = `${page}-root`;
      $("#product-workspace").append(root);
      previewWorkspace = previewMounts[page]({ root, language });
    }
  }

  $("#product-workspace").hidden = profile;
  $("#platform-account-panel").hidden = !profile;
  if (profile) {
    renderProducts(sample, true);
    if (!activeFounderPreview.products.length) $("#platform-status").textContent = text.choose;
  } else {
    $("#profile-subscriptions").hidden = true;
    $("#product-grid").replaceChildren();
  }
  return previewWorkspace?.ready;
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
    const refusal = signInRefusal(identity);
    if (refusal) {
      revealWorkspace = false;
      void session?.endSession(refusal);
      return;
    }
    const previewRequest = profileDashboard && new URLSearchParams(location.search).has("preview");
    activeFounderPreview = previewRequest ? readFounderPreview(identity) : undefined;
    if (previewRequest && !activeFounderPreview) {
      const url = new URL(location.href);
      url.searchParams.delete("preview");
      history.replaceState(history.state, "", url);
    }
    if (!canPreviewDashboard(identity)) clearFounderPreview();
    disposeFounderPreview = mountFounderPreview({
      identity, language, product: selectedProduct, state: activeFounderPreview,
      onChange: renderFounderUserPreview,
    });
    if (activeFounderPreview) {
      await renderFounderUserPreview();
      startupLoading?.advance(loadingTicket, 3);
      return;
    }
    renderFounderTag(identity.platformRole, identity.user.emailVerified);
    showIdentity();
    mountDashboardRoleGuide();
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
        operatorPortrait: managerProfile.avatar.art,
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
        $("#platform-status").textContent = pageText("המסך זמין למייסדי WIFIGATE בלבד.", "This page is for WIFIGATE Founders only.");
        return;
      }
      if (!identity.mfa.verified) {
        showSecurity();
        return;
      }
      founders.show(identity.user);
      if (reservationsPage) {
        reservationsAdmin = createReservationsAdmin({ root: directoryRoot, user, language });
        return;
      }
      founders.addGuide(createPlatformManagementGuide({ language, onOpenRoles: () => openRoleGuide({ product: new URLSearchParams(location.search).get("product") ?? "host", language, current: {} }) }));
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
        if (profileDashboard) {
          socialMediaAvailability(user).then((access) => {
            if (requestGeneration === generation && access.stagingEnabled) {
              adminToolsContent.append(socialMediaEntry);
              home.showSocialMedia(socialMediaEntry.href, profilePlanOpenLabels[language] ?? copy.open);
            }
          }).catch(() => { /* Keep the entry hidden when access is unavailable. */ });
        }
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
    $("#platform-retry").removeAttribute("aria-label");
    $("#platform-retry").removeAttribute("title");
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

function showIdentity(displayIdentity = identity, account = currentUser) {
  const product = displayIdentity.products[selectedProduct];
  managerProfile?.update(
    { role: selectedProduct === "pay" ? null : product?.role, roles: selectedProduct === "pay" ? [] : product?.roles, platformRole: displayIdentity.platformRole },
    displayIdentity.user,
  );
  const name = displayIdentity.user.displayName || displayIdentity.user.email || "WIFIGATE";
  $("#platform-account").textContent = name;
  if (home) updateHomeBars();
  else managerProfile?.avatar.bind(account);
  if (!$("#platform-account-panel")) return;
  $("#account-avatar").textContent = initial(name);
  $("#account-name").textContent = name;
  $("#account-email").textContent = displayIdentity.user.email || "";
  if (home) home.updateAccount(displayIdentity, activeFounderPreview ? null : account, activeFounderPreview);
  else renderProfileDetails(displayIdentity, account?.metadata);
}

function renderProfileDetails(displayIdentity, metadata) {
  const details = $("#profile-details");
  if (!details) return;
  details.replaceChildren();
  const activeSubscriptions = entitledProductIds(displayIdentity).map((id) => id[0].toUpperCase() + id.slice(1));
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
      displayIdentity.platformRole === "admin" ? planRoleName("admin", language) :
        visibleProductIds.some(id => displayIdentity.products[id].state === "active" && displayIdentity.products[id].role === "user") ? planRoleName("user", language) :
        visibleProductIds.some(id => displayIdentity.products[id].organizations > 0 || ["organization-user", "organization-admin"].includes(displayIdentity.products[id].role)) ? (language === "he" ? "משתמש ארגון" : "Organization user") :
        (language === "he" ? "חשבון ללא מנוי פעיל" : "Account without an active subscription"),
    ],
    [
      language === "he" ? "כתובת אימייל" : "Email address",
      displayIdentity.user.email || unavailableLabel(language),
    ],
    [
      language === "he" ? "אימות אימייל" : "Email verification",
      displayIdentity.user.emailVerified
        ? language === "he"
          ? "מאומת"
          : "Verified"
        : language === "he"
          ? "ממתין לאימות"
          : "Not verified",
    ],
    [
      language === "he" ? "תאריך הצטרפות" : "Joined on",
      accountDate(metadata?.creationTime),
    ],
    [
      language === "he" ? "התחברות אחרונה" : "Last sign-in",
      accountDate(metadata?.lastSignInTime),
    ],
    [
      language === "he" ? "אפליקציית אימות" : "Authenticator",
      displayIdentity.mfa.enrolled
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
      displayIdentity.mfa.verified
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
        : dashboardProductIds.some((id) => displayIdentity.products[id].state === "unavailable")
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

function pricingExplanation(product, category, exempt) {
  if (exempt) return pageText("חשבונות מייסד פטורים מדמי מנוי, כולל דמי מינימום ותוספות ארגונים.",
    "Founder accounts have no subscription fees, including minimums and organization surcharges.");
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
    : " " + pageText("", "Full-month estimate in USD before tax; no payment is collected here."));
}

function renderSubscriptionPreview(plans, displayIdentity) {
  // Server estimates use owned, deduplicated physical gates; Pay is revenue only.
  for (const id of plans) {
    const card = $(`#product-grid [data-product="${id}"]`);
    const pricing = card.querySelector(".profile-plan-pricing");
    card.dataset.subscription = id;
    const exempt = displayIdentity.platformRole === "admin";
    const estimate = monthlyEstimate({ ...displayIdentity.products[id], billingExempt: exempt });
    const list = document.createElement("dl");
    list.className = "profile-product-billing";
    const row = document.createElement("div");
    const term = document.createElement("dt");
    const description = document.createElement("dd");
    description.dir = "auto";
    if (id === "pay") {
      term.textContent = home?.t("revenue") ?? pageText("סה״כ הכנסות", "Total revenue");
      description.textContent = revenueTotal(displayIdentity.products[id], language);
      description.dataset.subscriptionValue = "revenue";
    } else {
      term.textContent = home?.t("monthly") ?? pageText("אומדן חודשי", "Monthly estimate");
      description.textContent = exempt
        ? home?.t("free") ?? pageText("ללא עלות · מייסד", "Free · Founder")
        : formatMoney(estimate?.monthlyCents, estimate?.currency, language);
      description.dataset.subscriptionValue = "monthly";
    }
    if (home && description.textContent === unavailableLabel(language)) description.textContent = home.t("unavailable");
    row.append(term, description);
    list.append(row);
    pricing.append(list);
    if (id !== "pay") {
      const totals = document.createElement("div");
      totals.className = "profile-product-totals";
      const counts = document.createElement("table");
      counts.setAttribute("aria-label", pageText("כמויות ועלויות חודשיות משוערות", "Quantities and estimated monthly costs"));
      const head = counts.createTHead().insertRow();
      const infoHeading = document.createElement("th");
      infoHeading.scope = "col";
      infoHeading.className = "profile-cost-info";
      const infoTitle = document.createElement("span");
      infoTitle.className = "visually-hidden";
      infoTitle.textContent = home?.t("costInfo") ?? pageText("מידע על התעריף", "Pricing information");
      infoHeading.append(infoTitle);
      head.append(infoHeading);
      for (const label of home ? [home.t("type"), home.t("quantity"), pageText("עלות חודשית", "Monthly cost")] : language === "he" ? ["סוג", "כמות", "עלות חודשית"] : ["Type", "Quantity", "Monthly cost"]) {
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
        term.textContent = home?.t(key) ?? pageText(he, en);
        const infoCell = document.createElement("td");
        infoCell.className = "profile-cost-info";
        const tip = infoTip(pricingExplanation(id, key, exempt));
        tip.dataset.costInfo = key;
        const infoButton = tip.querySelector("button");
        infoButton.setAttribute("aria-label", home ? `${home.t("costInfo")} · ${term.textContent}` : language === "he" ? `תעריף ${he}` : `${en} pricing`);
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
          ? new Intl.NumberFormat(language).format(quantity)
          : unavailableLabel(language);
        if (value.textContent === unavailableLabel(language)) value.setAttribute("aria-label", language === "he" ? "לא זמין כרגע" : "Not available");
        const cost = document.createElement("td");
        cost.dataset.personalCost = key;
        cost.dir = "auto";
        const amount = estimate ? estimate.lines[key].amountCents + (id === "host" && key === "gates" ? estimate.lines.groups.amountCents : 0) : undefined;
        cost.textContent = formatMoney(amount, estimate?.currency, language);
        if (home) {
          for (const cell of [cost, value]) if (cell.textContent === unavailableLabel(language)) {
            cell.textContent = home.t("unavailable");
            cell.removeAttribute("aria-label");
          }
        }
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
    if (id === "pay" && description.textContent === (home?.t("unavailable") ?? unavailableLabel(language))) {
      const note = document.createElement("p");
      note.className = "profile-cost-basis";
      note.textContent = pageText("נתוני הכנסות מאומתים עדיין אינם זמינים.", "Verified revenue data is not available yet.");
      pricing.append(note);
    }
  }
  const total = $("#profile-subscription-total");
  total.parentElement.hidden = plans.filter((id) => id !== "pay").length < 2;
  total.textContent = displayIdentity.platformRole === "admin"
    ? (home ? formatMoney(0, "USD", language) : pageText("ללא עלות · מייסד", "Free · Founder"))
    : monthlyTotal(displayIdentity.products, language, plans);
  if (home && total.textContent === unavailableLabel(language)) total.textContent = home.t("unavailable");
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
      PRIMARY_FOUNDER_DELETION_FORBIDDEN: pageText("החשבון הזה מוגן מפני מחיקה.", "This account is protected from deletion."),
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
  if (!deletion || activeFounderPreview || actionBusy || !currentUser || !identity) return;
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
  if (activeFounderPreview || !deletion?.open || actionBusy || !currentUser || !identity) return;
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
  () => {
    if (!activeFounderPreview) void session?.endSession();
  },
);
window.addEventListener("platform:refresh", () => void refresh());
window.addEventListener("focus", () => {
  if (activeFounderPreview) void refresh();
});
window.addEventListener("pagehide", clearPrivate);
window.addEventListener("pageshow", (event) => {
  if (event.persisted) void refresh();
});

if (desktopRequest === null || (desktopRequest && window.top !== window)) {
  $("#platform-status").dataset.state = "error";
  $("#platform-status").textContent = desktopCopy.invalid;
} else initializeSiteAuth((user) => {
  if (!user) {
    clearFounderPreview();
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
  if (currentUser && currentUser.uid !== user.uid) clearFounderPreview();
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
