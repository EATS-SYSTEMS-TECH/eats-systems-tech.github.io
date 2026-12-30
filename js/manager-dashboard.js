import { mountSystemPages, showSystemPageFor } from "./system-pages.js";
import { createPageReader, readWorkspacePages } from "./workspace-pages.js";
import { workspaceFormat, workspaceText } from "./workspace-copy.js";
import { localeDirection, localeQuery } from "./site-locale.js";
import {
  addManagerMore, addManagerSummaries, managerBreadcrumb, managerSettingsLinks,
  gateAdministrationTabs, presentManagerExamples, presentManagerSystems, tabIcons, technicalTabs,
} from "./manager-presentation.js";
import { managerUiIcon } from "./manager-ui-icons.js";
import { createManagerSectionHeading } from "./manager-section-heading.js";
import { createManagerAssignmentGuide } from "./manager-assignment-guide.js";
import { createManagerOrganizationGuide } from "./manager-organization-guide.js";
import { renderManagerOrganization } from "./manager-organization.js";
import { planRoleName, organizationRoleName } from "./role-names.js";
import { createManagerOrganizationPicker } from "./manager-organization-picker.js";
import { organizeManagerPeople } from "./manager-people-workspace.js";
import { renderManagerHistoryDays, renderManagerHistoryRecords } from "./manager-history-workspace.js";
import { createManagerAutoStatus, createManagerAutoPerson } from "./manager-auto-workspace.js";
import { createManagerSetupGuide } from "./manager-setup-guide.js";
import { createManagerOrganizationCard } from "./manager-organization-card.js";
import { createPersonalOrganizationPage } from "./manager-organization-list.js";
import {
  systemsEmptyCopy,
  organizationsEmptyCopy,
} from "./systems-empty-copy.js";
import { attachPopover } from "./popover.js";
import { accessNoteContent } from "./manager-access-note.js";
import { createSystemIcon } from "./wifigate-system-icons.js";
import { isRollerShutter, rollerShutterAppOnlyText, rollerShutterSides } from "./wifigate-objects.js";
import { createManagerDialog } from "./manager-dialog.js";
import { createManagerGateActionDialog } from "./manager-gate-action-dialog.js";
import { placeManagerActions } from "./manager-action-layout.js";
import { encodeManagerCsv, managerColumns } from "./manager-csv.js";
import { createManagerCsvDialog } from "./manager-csv-dialog.js";
import { renderManagerSettings } from "./manager-settings.js";
import { renderManagerSystemClock } from "./manager-system-clock.js";
import { renderManagerDeviceControls } from "./manager-device-controls.js";
import { renderManagerHistorySwitch } from "./manager-history-switch.js";
import { createManagerFirmwareSource } from "./manager-firmware-source.js";
import { createManagerQrSource } from "./manager-qr-source.js";
import { createManagerEvents } from "./manager-events.js";
import { formatManagerBytes, managerRfDetails, managerSdDetails, managerMaximumUsers, managerReportedLimit, managerHardwareType } from "./manager-device-details.js";
import { managerRequest } from "./api/index.js";
import { ManagerConnection } from "./manager-connection.js";
import { createManagerExamples } from "./manager-examples.js";
import { managerExampleSystems } from "./manager-example-data.js";
import { createManagerSystemCard } from "./manager-system-card.js";
import { createMySystemsRows } from "./my-systems-rows.js";
import { createManagerActivity } from "./manager-activity.js";
import { createManagerConnectionDialog } from "./manager-connection-dialog.js";
import { createManagerConnectionNotifications } from "./manager-connection-notifications.js";
import { managerConnectionError } from "./manager-connection-errors.js";
import { managerRequestedTiming } from "./manager-connection-timing.js";
import { renderManagerGuestInvite } from "./manager-guest-invite.js";
import { managerGuestsToday } from "./manager-guests-today.js";
import { createManagerControlHeader, createManagerGatePicker, setManagerControlState, updateManagerSelectedGate, renderManagerControlOverview } from "./manager-control-workspace.js";

const BASE = "/api/v1/manager";
const node = (tag, text, cls) => {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (cls) el.className = cls;
  return el;
};
const tables = {
  users: ["ADMIN_LIST_USERS", "items"],
  admins: ["ADMIN_LIST_ADMINS", "items"],
  events: ["ADMIN_LIST_EVENTS", "items"],
  history: ["ADMIN_LIST_HISTORY", "items"],
  rf: ["ADMIN_RF_GET", null],
  auto: ["ADMIN_GET_AUTO_OPEN_CONFIG", null],
  settings: ["ADMIN_GET_GATE_CONFIG", null],
  system: ["ADMIN_GET_STORAGE_HEALTH", null],
};
export function createManagerDashboard({
  root,
  user,
  language = "en",
  ensureRecent: verifyRecent = async () => {},
  api: customApi,
  Connection = ManagerConnection,
  onProfile = () => {},
  management = false,
  onManagementChange = () => {},
}) {
  const he = language === "he",
    t = (h, e) => (workspaceText(language, h, e));
  const request =
    customApi ??
    ((path, method = "GET", body) =>
      managerRequest(user, BASE + path, method, body));
  const dialogs = createManagerDialog({ language });
  // The guide lives inside the shell, where its shared styles apply.
  let guideDialog;
  // One listener closes an open system-actions menu on any click outside it.
  document.addEventListener("click", (event) => {
    if (!root.isConnected) return;
    for (const menu of root.querySelectorAll("details.manager-system-menu[open]"))
      if (!menu.contains(event.target)) menu.open = false;
  });
  const confirmAction = (message, options) =>
    dialogs.confirm(
      view.dataset.simulation === "true"
        ? `${t("סימולציה בלבד · מערכת לדוגמה", "Simulation only · example system")}\n${message}`
        : message, options,
    );
  let organizationPicker;
  let exampleOrganizationId = null;
  const organizationIdentities = new Map();
  let managementMode = management;
  let initializing = true;
  let successfulWrites = 0;
  let generation = 0,
    closed = false,
    profile,
    scope = null,
    organizationDetail = null,
    systems = [],
    connection,
    currentSystem,
    exampleBack,
    currentGate,
    currentTab = "overview",
    currentRows = [],
    currentUndecryptable = 0,
    historyNoClockDay,
    currentData,
    cursor = null,
    currentView = "",
    countsPopover;
  let cancellationBarrier, interruptedConnection, workspaceReturn, workspaceConnectionTimer;
  let workspacePanel, workspacePanelContext, tabGeneration = 0, systemOverview;
  let systemsView;
  let connectionFailureVersion = 0;
  const shell = node("div", undefined, "manager-shell"),
    nav = node("nav", undefined, "manager-nav"),
    main = node("div", undefined, "manager-main");
  nav.setAttribute("aria-label", t("ניווט Manager", "Manager navigation"));
  const title = node("p", t("סביבת עבודה אישית", "Personal workspace"), "manager-nav-title"),
    status = node("p", "", "manager-status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  const retry = node(
    "button",
    t("טעינה מחדש", "Reload data"),
    "manager-button manager-retry",
  );
  retry.type = "button";
  retry.hidden = true;
  retry.addEventListener(
    "click",
    () =>
      void task(async () => {
        retry.hidden = true;
        if (!profile) {
          await refreshProfile();
          return changeManagement(managementMode, false);
        }
        if (currentView === "overview") return showOverview();
        if (currentView === "admin") return showDirectory("admin");
        if (currentView === "user") return showAccounts();
        if (
          currentView === "organizations" ||
          currentView === "my-organizations"
        )
          return showOrganizations(currentView === "my-organizations");
        if (currentView === "invitations") return showInvitations();
        if (currentView === "examples") return showExamples();
        return showSystems(scope);
      }, retry),
  );
  const view = node("section", undefined, "manager-view");
  const platformHeader = node("section", undefined, "manager-platform-header");
  platformHeader.hidden = true;
  main.append(status, retry, platformHeader, view);
  nav.append(title);
  shell.append(nav, main);
  root.replaceChildren(shell);
  guideDialog = createManagerDialog({ language, host: shell });
  const activity = createManagerActivity({ main, view, language });
  const connectionNotifications = createManagerConnectionNotifications({ language });
  const connectionDialog = createManagerConnectionDialog({
    language,
    notifications: connectionNotifications,
    onClose: () => activity.pause(false),
  });
  const gateActionDialog = createManagerGateActionDialog({ language });
  const requestLabel = (path, method) =>
    method !== "GET"
      ? t("מעדכן את הנתונים…", "Updating data…")
      : path === "/me"
        ? t("טוען את סביבת העבודה…", "Loading your workspace…")
        : path.includes("overview")
          ? t("טוען את תמונת המצב…", "Loading the overview…")
          : path.includes("systems")
            ? t("טוען מערכות…", "Loading systems…")
            : path.includes("members") ||
                path.includes("directory") ||
                path.includes("accounts")
              ? t("טוען משתמשים והרשאות…", "Loading people and access…")
              : path.includes("organizations")
                ? t("טוען ארגונים…", "Loading organizations…")
                : path.includes("invitations")
                  ? t("טוען הזמנות…", "Loading invitations…")
                  : t("מתקשר עם המערכת…", "Communicating with the system…");
  const api = (path, method = "GET", body) => {
    const epoch = generation;
    return activity.track(requestLabel(path, method), async () => {
      try {
        const result = await request(path, method, body);
        // A cancelled creator still needs its requestId to cancel server-side
        // demand. ManagerConnection fences the response before any relay use.
        if ((closed || epoch !== generation) && !(path === "/connection-requests" && method === "POST")) throw new Error("CANCELLED");
        if (
          method !== "GET" &&
          /^\/(admin\/)?(accounts|access|organizations|systems|invitations)(\/|$)/.test(
            path,
          )
        )
          successfulWrites++;
        return result;
      } catch (error) {
        if (closed || epoch !== generation) throw new Error("CANCELLED");
        throw error;
      }
    });
  };
  const platformEntry = node(
    "a",
    undefined,
    "platform-management-entry manager-platform-entry",
  );
  platformEntry.href = "/dashboard/manager/platform/" + localeQuery(language);
  platformEntry.title = t("ניהול פלטפורמה", "Platform management");
  platformEntry.append(
    overviewIcon("admins"),
    node("span", t("ניהול פלטפורמה", "Platform management")),
  );
  platformEntry.hidden = true;
  platformEntry.addEventListener("click", (event) => {
    if (
      event.button ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    void task(() => changeManagement(true));
  });
  // Global platform management is available from the main WIFIGATE dashboard.
  const examples = createManagerExamples({
    language,
    dialogs,
    onOpen: (system) => task(() => openExample(system)),
    onOpenOrganization: openExampleOrganization,
    renderSystemActions: system => systemActions(system,null,false,openExample),
  });
  const say = (text, error = false, state = "info") => {
    status.textContent = text;
    status.dataset.state = error ? "error" : state;
    status.setAttribute("role", error ? "alert" : "status");
    retry.hidden =
      !error || Boolean(connection) || currentView === "platform-systems";
  };
  const errorText = (error) => {
    const explanation = managerConnectionError(error, language);
    if (explanation) return [explanation.message, ...explanation.steps].join(" ");
    return ({
      "mfa-cancelled":t("אימות הזהות בוטל. הפעולה לא נשלחה למערכת.","Identity verification was cancelled. The action was not sent to the system."),
      INVALID_FIRMWARE_PACKAGE:t("לא ניתן לאמת עדכון מתאים למערכת. לא יבוצע שינוי בבקר; נסו לבדוק שוב.","A compatible update could not be verified. The controller will not be changed; check again."),
      FIRMWARE_NOT_NEWER:t("החבילה אינה חדשה יותר מהקושחה במערכת.","This package is not newer than the installed firmware."),
      FIRMWARE_NOT_PUBLISHED:t("עדיין לא פורסמה גרסת עדכון לדגם זה.","No update release has been published for this model yet."),
      FIRMWARE_SOURCE_UNAVAILABLE:t("שירות העדכונים אינו זמין כרגע. נסו שוב בהמשך.","The update service is unavailable. Try again later."),
      FIRMWARE_RELEASE_INVALID:t("לא ניתן לאמת את חבילת העדכון. לא יבוצע שינוי בבקר.","The update package could not be validated. The controller will not be changed."),
      FIRMWARE_RELEASE_CHANGED:t("גרסת העדכון השתנתה. בדקו שוב לפני העדכון.","The update release changed. Check again before updating."),
      TOTP_REQUIRED:t("יש להשלים אימות באמצעות אפליקציית האימות לפני הפעולה.","Complete authenticator verification before this action."),
      RECENT_REAUTH_REQUIRED:t("נדרש אימות חשבון חדש לפני הפעולה. נסו שוב והשלימו את האימות.","A new account verification is required. Try again and complete verification."),
      DUPLICATE_USER_PHONE:t("כבר קיים משתמש עם מספר הטלפון הזה. כדי לשנות את פרטיו, בחרו ״עריכה״ ליד שמו ברשימה. לא נשמר דבר.","A user with this phone number already exists. To change their details, choose Edit next to their name. Nothing was saved."),
      DUPLICATE_ADMIN_PHONE:t("כבר קיים מנהל עם מספר הטלפון הזה. כדי לשנות את פרטיו, בחרו ״עריכה״ ליד שמו ברשימה. לא נשמר דבר.","An administrator with this phone number already exists. To change their details, choose Edit next to their name. Nothing was saved."),
      // Account re-verification opens a Google window; say what stopped it.
      "auth/popup-blocked":t("הדפדפן חסם את חלון האימות. אפשרו חלונות קופצים לאתר ולחצו שוב.","The browser blocked the verification window. Allow pop-ups for this site and try again."),
      "auth/popup-closed-by-user":t("חלון האימות נסגר לפני שהאימות הושלם. לא בוצע שינוי.","The verification window closed before verification finished. Nothing was changed."),
      "auth/cancelled-popup-request":t("חלון האימות נסגר לפני שהאימות הושלם. לא בוצע שינוי.","The verification window closed before verification finished. Nothing was changed."),
      "auth/network-request-failed":t("אין חיבור לאינטרנט לאימות החשבון. בדקו את החיבור ונסו שוב.","There is no connection for account verification. Check the connection and try again."),
      QR_LABEL_UNAVAILABLE:t("לא ניתן להכין כרגע את מדבקת WIFIGATE. נסו שוב בעוד רגע.","The WIFIGATE label cannot be prepared right now. Try again shortly."),
      FOTA_REBOOT_NOT_VERIFIED:t("לא אומתה הגרסה החדשה לאחר האתחול. התחברו שוב ובדקו את גרסת המערכת לפני ניסיון נוסף.","The new version was not verified after restart. Reconnect and check the installed version before retrying."),
      // History may use internal LittleFS on BETA boards or SD on newer hardware.
      STORAGE_IO: /^ADMIN_IMPORT_(BEGIN|VALIDATE|STATUS)$/.test(error.command ?? "")
        ? t("המערכת לא הצליחה להכין ולאמת את הייבוא. הרשומות הקיימות לא הוחלפו. בדקו את לשונית האחסון ונסו שוב.", "The system could not prepare and validate the import. Existing records were not replaced. Check the Storage tab and retry.")
        : error.command === "ADMIN_IMPORT_COMMIT"
        ? t("לא התקבל אישור שהייבוא נשמר. התחברו שוב ובדקו את הרשומות לפני ניסיון נוסף.", "Import completion was not confirmed. Reconnect and check the records before retrying.")
        : ["history", "guests"].includes(currentTab)
        ? t("לא ניתן לקרוא כעת את אחסון ההיסטוריה במערכת. בדקו את המצב בלשונית אחסון ופתחו שוב את ההיסטוריה.", "The system's history storage is unavailable. Check the Storage tab, then reopen History to retry.")
        : /^ADMIN_LIST_(USERS|ADMINS)$/.test(error.command ?? "")
          ? t("הבקר לא הצליח לקרוא את הרשימה מהאחסון שלו. נסו לפתוח את הלשונית שוב; אם זה חוזר, יש לבדוק את הבקר.", "The controller could not read this list from its storage. Reopen the tab; if this continues, the controller needs checking.")
          : ["users", "admins"].includes(currentTab)
          ? t("הבקר לא הצליח לשמור את הרשומה ולכן לא נשמר דבר. בדקו שקידומת המדינה ומספר הטלפון תקינים ונסו שוב.", "The controller could not store the record, so nothing was saved. Check the country code and phone number, then try again.")
          : t("הבקר לא הצליח לשמור את השינוי באחסון שלו. נסו שוב; אם זה חוזר, בדקו את המצב בלשונית אחסון.", "The controller could not store the change. Try again; if this continues, check the Storage tab."),
      STORAGE_FULL: t("הרשימה בבקר מלאה. מחקו רשומה קיימת לפני הוספת רשומה חדשה.", "The controller's list is full. Delete an existing record before adding a new one."),
      // The gate itself refuses to be administered in a staff session (grant V2).
      FORBIDDEN: error.firmwareRefusal !== true ? undefined
        : /^ADMIN_FOTA_/.test(error.command ?? "")
        ? t("הבקר דחה את ההתקנה. רק בעל הארגון ומנהלי הארגון יכולים להתקין גרסה ישנה מזו שבבקר.", "The controller refused the installation. Only the organization's owner and admins can install a version older than the one on the controller.")
        : t("הבקר דחה את הפעולה. רק בעל הארגון ומנהלי הארגון יכולים לנהל את הבקר עצמו.", "The controller refused this action. Only the organization's owner and admins can administer the controller itself."),
      INVALID_ARGUMENT: t("הבקר דחה את הפרטים שנשלחו. בדקו את השדות ונסו שוב.", "The controller rejected the submitted details. Check the fields and try again."),
      GUEST_PASS_ISSUER_MISMATCH: t("הקישור לא נחתם בשם המנהל שעליו נשענת הרשאת הניהול. חברו את המערכת מחדש ל־Manager מהאפליקציה ונסו שוב.", "The pass was not signed as the administrator behind management access. Reconnect the system to Manager from the app and try again."),
      INVALID_ACCESS_WINDOW: t("טווח הזמן אינו תקין: הגישה צריכה להסתיים בעתיד ולהימשך עד 31 יום.", "The time window is invalid: access must end in the future and last at most 31 days."),
      STORAGE_RECOVERY_REQUIRED: t("ההיסטוריה מושהית כדי לשמור על נתוני התאוששות קיימים. נדרש שחזור מאומת לפני המשך הקריאה.", "History is paused to preserve existing recovery data. Verified recovery is required before reading can resume."),
      ORGANIZATION_HAS_SYSTEMS: t(
        "יש לנתק את המערכות מהארגון לפני המחיקה.",
        "Unlink the systems from the organization before deleting it.",
      ),
      SYSTEM_REFERENCED: t(
        "הבקר מופיע גם במערכות אחרות. יש להסיר את הייצוגים הנוספים לפני שינוי השיוך שלו.",
        "This controller is also included in other systems. Remove those additional representations before changing its assignment.",
      ),
      SHARED_CLAIM_IN_USE: t(
        "למערכת יש שיוך משותף לארגון שמונע את הניתוק. יש לשחרר את השיוך המשותף לפני ניסיון נוסף.",
        "This system has a shared organization claim that prevents unlinking. Release the shared claim before trying again.",
      ),
      ORGANIZATION_HAS_MEMBERS: t(
        "יש להסיר את האנשים מהארגון לפני המחיקה.",
        "Remove the people in the organization before deleting it.",
      ),
      MANAGER_ROLE_PROTECTED: t(
        "רק בעל הארגון ומנהלי הארגון יכולים לשנות את התפקיד הזה.",
        "Only the organization's owner and admins can change this role.",
      ),
      SELF_CHANGE_FORBIDDEN: t(
        "לא ניתן לבטל את הרשאת המנהל של עצמכם.",
        "You cannot revoke your own administrator access.",
      ),
      CONFLICT: t(
        "הנתונים השתנו או שהחשבון מחזיק בתפקיד אחר. רעננו ובדקו לפני ניסיון נוסף.",
        "Data changed or the account holds another role. Refresh and review before retrying.",
      ),
      INVALID_ORGANIZATION_LOGO: t(
        "לא ניתן לעבד את הלוגו. בחרו תמונת PNG, JPG או WebP בגודל של עד 5 MB.",
        "This logo could not be processed. Choose a PNG, JPG or WebP image up to 5 MB.",
      ),
      EXAMPLE_CONFLICT: t(
        "הנתונים בסימולציה השתנו. טענו את הלשונית מחדש.",
        "Simulation data changed. Reload this tab.",
      ),
      EXAMPLE_DELEGATION_ADMIN: t(
        "לא ניתן להסיר את המנהל שעליו נשענת הרשאת הניהול.",
        "The administrator backing management access cannot be removed.",
      ),
      EXAMPLE_CAPACITY: t(
        "הפעולה חורגת מקיבולת המערכת.",
        "This exceeds the system capacity.",
      ),
      EXAMPLE_OFFLINE: t(
        "מערכת הדוגמה אינה זמינה.",
        "The example system is offline.",
      ),
      EXAMPLE_HELD_CLOSED: t(
        "המערכת במצב סגור קבוע.",
        "The system is held closed.",
      ),
      LIST_LIMIT: t(
        "הרשימה אינה זמינה במלואה. רעננו או בחרו ארגון כדי לצמצם את התוצאות.",
        "The full list is unavailable. Refresh or choose an organization to narrow the results.",
      ),
    })[error.code ?? error.message] ??
    t(
      "לא ניתן להשלים את הפעולה. בדקו את החיבור וההרשאות.",
      "Unable to complete this action. Check connection and permissions.",
    );
  };
  const button = (label, action, primary = false) => {
    const b = node(
      "button",
      label,
      "manager-button" + (primary ? " primary" : ""),
    );
    b.type = "button";
    b.addEventListener("click", () => void task(action, b));
    return b;
  };
  const csvDialog = createManagerCsvDialog({ language, errorText });
  async function task(action, b) {
    if (b?.disabled) return;
    const restoreFocus = b && document.activeElement === b;
    if (b) {
      b.disabled = true;
      b.setAttribute("aria-busy", "true");
      b.classList.add("is-loading");
    }
    const writesBefore = successfulWrites;
    const failureBefore = connectionFailureVersion;
    try {
      await action();
      if (!closed && failureBefore === connectionFailureVersion && successfulWrites > writesBefore && !status.textContent)
        say(
          t("השינויים נשמרו בהצלחה.", "Changes saved successfully."),
          false,
          "success",
        );
    } catch (error) {
      if (!closed && error.message !== "CANCELLED" && failureBefore === connectionFailureVersion)
        say(
          successfulWrites > writesBefore
            ? t(
                "הפעולה נשמרה, אבל רענון התצוגה נכשל. טענו את הנתונים מחדש.",
                "The change was saved, but the view could not refresh. Reload the data.",
              )
            : errorText(error),
          true,
        );
    } finally {
      if (b) {
        b.disabled = false;
        b.removeAttribute("aria-busy");
        b.classList.remove("is-loading");
        if (restoreFocus && b.isConnected && !document.querySelector("dialog[open]") &&
          [document.body, b].includes(document.activeElement)) b.focus({ preventScroll: true });
      }
    }
  }
  async function ensureRecent(options) {
    if (examples.isSystem(currentSystem) && view.dataset.simulation === "true")
      return;
    const epoch = generation;
    const context = workspacePanelContext, system = currentSystem, gate = currentGate;
    await activity.track(
      t("מאמת את הזהות…", "Verifying your identity…"),
      () => verifyRecent(options),
    );
    // Waiting for TOTP can outlast a controller session. An authenticated,
    // transparent renewal updates this exact panel context; it must not undo
    // successful identity verification. Navigation/another gate/closed sessions
    // still fence the action, and no command is replayed here.
    const renewedSamePanel = context && context === workspacePanelContext &&
      context.source === connection && context.epoch === generation &&
      context.panel === tabGeneration && connection?.session &&
      currentSystem === system && currentGate === gate;
    if (closed || (epoch !== generation && !renewedSamePanel)) throw new Error("CANCELLED");
  }
  function form(fields, label, submit) {
    const f = node("form", undefined, "manager-form"),
      inputs = {};
    for (const [key, title, type = "text"] of fields) {
      const l = node("label", title),
        input = node(type === "textarea" ? "textarea" : "input");
      if (type !== "textarea") input.type = type;
      input.name = key;
      input.setAttribute("aria-label", title);
      input.required = true;
      input.maxLength =
        type === "textarea" ? 50000 : type === "email" ? 254 : 100;
      l.append(input);
      f.append(l);
      inputs[key] = input;
    }
    const b = node("button", label, "manager-button primary");
    b.type = "submit";
    f.append(b);
    f.addEventListener("submit", (event) => {
      event.preventDefault();
      if (b.disabled) return;
      const values = Object.fromEntries(new FormData(f));
      void task(async () => {
        const fields = [...f.querySelectorAll("input,select,textarea")].map(
          (field) => [field, field.disabled],
        );
        fields.forEach(([field]) => {
          field.disabled = true;
        });
        f.setAttribute("aria-busy", "true");
        try {
          await submit(values, f);
        } finally {
          fields.forEach(([field, disabled]) => {
            field.disabled = disabled;
          });
          f.removeAttribute("aria-busy");
        }
      }, b);
    });
    return f;
  }
  function stop() {
    connectionNotifications.cancel();
    clearTimeout(workspaceConnectionTimer);
    interruptedConnection = undefined;
    gateActionDialog.cancel();
    workspacePanel?.dispose();
    workspacePanel = undefined;
    workspacePanelContext = undefined;
    csvDialog.cancel();
    systemOverview = undefined;
    systemsView = undefined;
    tabGeneration++;
    connectionDialog.close();
    activity.reset();
    countsPopover?.close();
    countsPopover = null;
    dialogs.cancel();
    guideDialog.cancel();
    examples.closeView();
    view.classList.remove("manager-example-workspace", "manager-control-workspace");
    delete view.dataset.systemType;
    delete view.dataset.workspaceReady;
    if (status.parentNode !== main) main.insertBefore(status, retry);
    delete view.dataset.simulation;
    generation++;
    say("");
    if (connection) cancellationBarrier = Promise.resolve(connection.close()).catch(() => {});
    connection = null;
    currentRows = [];
    currentData = undefined;
    cursor = null;
  }
  let organizationSection = "systems";
  function selectOrganizationSection(key) {
    const restoreNavigationFocus = nav.contains(document.activeElement);
    organizationSection = key;
    for (const panel of view.querySelectorAll("[data-organization-section]")) {
      panel.hidden = panel.dataset.organizationSection !== key;
      if (panel.tagName === "DETAILS" && !panel.hidden) panel.open = true;
    }
    renderNav();
    if (restoreNavigationFocus) nav.querySelector(`[data-organization-view="${key}"]`)?.focus();
  }
  function renderNav() {
    nav.classList.remove("wm-expanded");
    organizationPicker?.destroy();
    organizationPicker = undefined;
    root.dataset.management = String(managementMode);
    shell.dataset.mode = managementMode ? "management" : "workspace";
    nav.hidden = managementMode;
    platformEntry.hidden = true;
    nav.replaceChildren();
    const exampleOrganization = ["example-organization", "example-system"].includes(currentView)
      ? examples.organization(exampleOrganizationId)
      : null;
    const navigationOrganizations = (profile.organizations ?? []).map(org => ({ ...org, ...organizationIdentities.get(org.id), role: org.role }));
    if (exampleOrganization) navigationOrganizations.push({ ...exampleOrganization, role: "owner", simulation: true });
    const personalNavigation = node("section", undefined, "manager-personal-navigation");
    personalNavigation.setAttribute("aria-label", t("סביבת עבודה אישית", "Personal workspace"));
    personalNavigation.append(title);
    nav.append(personalNavigation);
    const roleList = node("div", undefined, "manager-sidebar-roles");
    for (const role of new Set(
      profile.roles?.length ? profile.roles : [profile.role],
    )) {
      if (!["organization-admin", "organization-user", "organization-staff", "organization-viewer"].includes(role)) continue;
      const label = node("span", roleName(role));
      label.dir = "auto";
      roleList.append(label);
    }
    if (roleList.childElementCount) personalNavigation.append(roleList);

    platformHeader.replaceChildren();
    platformHeader.hidden = true;
    const customer = profile.account || profile.role === "admin";
    if (customer || sharedOrganizations().length) {
      const b = button(t("המערכות שלי", "My systems"), () => showSystems(null));
      if (!scope && !exampleOrganization && currentView === "systems")
        b.setAttribute("aria-current", "page");
      b.prepend(managerUiIcon("systems"));
      personalNavigation.append(b);
    }
    const myOrganizations = button(t("הארגונים שלי", "My organizations"), () =>
      showOrganizations(true),
    );
    if (
      currentView === "my-organizations"
    )
      myOrganizations.setAttribute("aria-current", "page");
    myOrganizations.prepend(managerUiIcon("organizations"));
    personalNavigation.append(myOrganizations);
    if (navigationOrganizations.length) {
      const organizationArea = node("section", undefined, "manager-organization-area");
      organizationArea.setAttribute("aria-label", t("סביבת הארגון", "Organization workspace"));
      organizationArea.append(node("p", t("סביבת הארגון", "Organization workspace"), "manager-nav-title"));
      nav.append(organizationArea);
      organizationPicker = createManagerOrganizationPicker({
        organizations: navigationOrganizations,
        selectedId: exampleOrganization?.id ?? scope,
        language,
        onSelect: id => task(() => exampleOrganization?.id === id ? openExampleOrganization(id) : showSystems(id)),
      });
      organizationArea.append(organizationPicker.root);
      if (exampleOrganization || (scope && profile.organizations.some(org => org.id === scope))) {
        for (const [key, label] of [
          ["systems", t("מערכות הארגון", "Organization systems")],
          ["people", t("אנשי הארגון", "Organization people")],
          ["settings", t("הגדרות הארגון", "Organization settings")],
        ]) {
          const item = button(label, () => {
            if (exampleOrganization) {
              if (currentView !== "example-organization") return openExampleOrganization(exampleOrganization.id, key);
              selectOrganizationSection(key);
              view.scrollIntoView({ block: "start" });
              return;
            }
            return currentView === "systems" ? selectOrganizationSection(key) : showSystems(scope, null, key);
          });
          item.prepend(managerUiIcon(key === "people" ? "people" : key));
          item.dataset.organizationView = key;
          if ((currentView === "systems" || exampleOrganization) && organizationSection === key) item.setAttribute("aria-current", "page");
          organizationArea.append(item);
        }
      }
    }
    if (profile.role !== "admin") {
      const invitations = button(t("הזמנות", "Invitations"), showInvitations);
      invitations.prepend(managerUiIcon("inbox"));
      if (currentView === "invitations") invitations.setAttribute("aria-current", "page");
      personalNavigation.append(invitations);
    }
    if (customer) {
      const samples = button(t("מערכות לדוגמה", "Example systems"), showExamples);
      samples.classList.add("wm-samples");
      samples.prepend(managerUiIcon("play"));
      if (!exampleOrganization && ["examples", "example-system"].includes(currentView))
        samples.setAttribute("aria-current", "page");
      const simulator = node("section", undefined, "manager-simulator-navigation");
      simulator.setAttribute("aria-label", t("סימולטור", "Simulator"));
      simulator.append(node("p", t("סימולטור", "Simulator"), "manager-nav-title"), samples);
      nav.append(simulator);
    }
    const help = node("section", undefined, "manager-help-navigation");
    help.setAttribute("aria-label", t("הסבר", "Help"));
    help.append(node("p", t("הסבר", "Help"), "manager-nav-title"));
    for (const [label, icon, open] of [
      // Systems are added from the app to an account of one's own.
      ...(customer ? [[t("איך מוסיפים מערכת?", "How do I add a system?"), "add", openSetupGuide]] : []),
      ...(customer || sharedOrganizations().length ? [[t("איך משייכים לארגון?", "How do I assign a system to an organization?"), "organizations", openAssignmentGuide]] : []),
      [t("למה צריך ארגון?", "Why use an organization?"), "info", openOrganizationGuide],
    ]) {
      const guide = button(label, open);
      guide.setAttribute("aria-haspopup", "dialog");
      guide.prepend(managerUiIcon(icon));
      help.append(guide);
    }
    nav.append(help);
    addManagerMore(nav, language);
    if (profile.role === "admin") {
      const platformViews = [
        "overview",
        "admin",
        "user",
        "organizations",
        "platform-systems",
      ];
      if (managementMode && platformViews.includes(currentView)) {
        platformHeader.hidden = false;
        const back = node(
          "a",
          t("חזרה לסביבת העבודה", "Back to workspace"),
          "manager-workspace-back",
        );
        back.href = "/dashboard/manager/" + localeQuery(language);
        back.addEventListener("click", (event) => {
          if (
            event.button ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
          )
            return;
          event.preventDefault();
          void task(() => changeManagement(false));
        });
        const home = node("a", undefined, "manager-platform-home");
        home.href = "/dashboard/manager/platform/" + localeQuery(language);
        home.setAttribute("aria-label", t("ניהול פלטפורמה", "Platform management"));
        home.title = t("מעבר לסקירה הכללית", "Open the platform overview");
        if (currentView === "overview") home.setAttribute("aria-current", "page");
        const homeIcon = node("span", undefined, "manager-platform-home-icon");
        homeIcon.append(overviewIcon("overview"));
        const homeText = node("div", undefined, "manager-platform-home-text");
        homeText.append(
          node("h2", t("ניהול פלטפורמה", "Platform management"), "manager-platform-title"),
          node("span", currentView === "overview" ? t("סקירה כללית", "Platform overview") : t("חזרה לסקירה הכללית", "Back to platform overview"), "manager-platform-home-caption"),
        );
        home.append(homeIcon, homeText);
        home.addEventListener("click", event => {
          if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          void task(showOverview);
        });
        platformHeader.append(
          back,
          node("span", roleName("admin"), "manager-role-badge"),
          home,
          node(
            "p",
            t(
              "משתמשים, הרשאות וארגונים של WIFIGATE Manager.",
              "People, access and organizations in WIFIGATE Manager.",
            ),
            "manager-platform-description",
          ),
        );
        const tabs = node("nav", undefined, "manager-platform-tabs");
        tabs.setAttribute(
          "aria-label",
          t("ניווט ניהול פלטפורמה", "Platform management navigation"),
        );
        for (const [key, label, action] of [
          ["admin", directoryLabel("admin"), () => showDirectory("admin")],
          ["user", directoryLabel("user"), () => showAccounts()],
          ["organizations", t("ארגונים", "Organizations"), showOrganizations],
        ]) {
          const b = button(label, action);
          const icon = node("span", undefined, "manager-platform-section-icon");
          icon.append(overviewIcon(key === "admin" ? "admins" : key === "user" ? "users" : "organizations"));
          b.replaceChildren(icon, node("span", label));
          if (
            currentView === key ||
            (currentView === "platform-systems" && key === (scope ? "organizations" : "user"))
          )
            b.setAttribute("aria-current", "page");
          tabs.append(b);
        }
        platformHeader.append(tabs);
        requestAnimationFrame(() => {
          if (!tabs.isConnected) return;
          const selected = tabs.querySelector('[aria-current="page"]');
          if (!selected) return;
          const bar = tabs.getBoundingClientRect(),
            item = selected.getBoundingClientRect();
          if (item.left < bar.left)
            tabs.scrollBy({ left: item.left - bar.left - 6 });
          else if (item.right > bar.right)
            tabs.scrollBy({ left: item.right - bar.right + 6 });
        });
      }
    }
  }
  async function changeManagement(enabled, notify = true) {
    managementMode = enabled;
    if (notify) onManagementChange(enabled);
    if (enabled) {
      if (profile.role !== "admin") {
        beginView("restricted");
        view.append(
          node(
            "h3",
            t(
              "המסך זמין למנהלי Manager בלבד",
              "This page is for Manager administrators",
            ),
          ),
        );
        const back = node(
          "a",
          t("חזרה לסביבת העבודה", "Back to workspace"),
          "manager-workspace-back",
        );
        back.href = "/dashboard/manager/" + localeQuery(language);
        back.addEventListener("click", (event) => {
          event.preventDefault();
          void task(() => changeManagement(false));
        });
        view.append(back);
        return;
      }
      await showOverview();
    } else if (profile.role === "admin" || profile.account)
      await showSystems(null);
    else if (profile.organizations.length) await showOrganizations(true);
    else await showInvitations();
  }
  function showExamples() {
    beginView("examples");
    presentManagerExamples({ view, section: examples.renderCards(view), language });
  }
  function openSetupGuide() {
    void guideDialog.info({
      title: t("איך מוסיפים מערכת?", "How do I add a system?"),
      className: "manager-guide-dialog",
      content: createManagerSetupGuide(language, { onDone: () => void task(() => showSystems(null)) }),
    });
  }
  function openAssignmentGuide() {
    void guideDialog.info({
      title: t("איך משייכים לארגון?", "How do I assign a system to an organization?"),
      className: "manager-guide-dialog",
      content: createManagerAssignmentGuide(language, { onDone: () => void task(() => showSystems(null)) }),
    });
  }
  // A window of its own: a session renewal reports only changes left unsent.
  function openSystemDetails(facts) {
    const content = node("div", undefined, "manager-system-details");
    renderFacts(content, facts);
    void guideDialog.info({
      title: t("פרטי המערכת", "System details"),
      className: "manager-guide-dialog",
      content,
    });
  }
  function openOrganizationGuide() {
    void guideDialog.info({
      title: t("למה צריך ארגון?", "Why use an organization?"),
      className: "manager-guide-dialog",
      content: createManagerOrganizationGuide(language),
    });
  }
  async function openExample(system) {
    if (!examples.isSystem(system)) throw new Error("EXAMPLE_SYSTEM_NOT_FOUND");
    const fromOrganization = currentView === "example-organization";
    const originOrganization = fromOrganization ? exampleOrganizationId : null;
    const originSection = organizationSection;
    exampleBack = fromOrganization
      ? () => openExampleOrganization(originOrganization, originSection)
      : showExamples;
    if (!fromOrganization) exampleOrganizationId = null;
    scope = null;
    currentView = "example-system";
    renderNav();
    await openSystem(system);
  }
  async function openExampleOrganization(organizationId = exampleOrganizationId, sectionName = "systems") {
    const selected = examples.organization(organizationId ?? examples.organizations()[0].id);
    if (!selected) throw new Error("EXAMPLE_SYSTEM_NOT_FOUND");
    stop();
    scope = null;
    exampleOrganizationId = selected.id;
    organizationSection = sectionName;
    currentView = "example-organization";
    renderNav();
    say("");
    await examples.renderOrganization(view, {
      organizationId: selected.id,
      onBack: () => void task(() => showOrganizations(true)),
      onRefresh: () => openExampleOrganization(selected.id, organizationSection),
      onSectionChange: selectOrganizationSection,
    });
    if (!closed && currentView === "example-organization" && exampleOrganizationId === selected.id) {
      selectOrganizationSection(organizationSection);
      view.scrollIntoView({ block: "start" });
    }
  }
  function directoryLabel(role) {
    return {
      admin: t("מייסדים", "Founders"),
      user: t("לקוחות", "Customers"),
      "organization-admin": t("מנהלי ארגונים", "Organization admins"),
    }[role];
  }
  function overviewIcon(key) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    for (const [attribute, value] of Object.entries({
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.7",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true",
    }))
      svg.setAttribute(attribute, value);
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute(
      "d",
      {
        overview: "M3 10 12 3l9 7M5 9v12h14V9M9 21v-7h6v7",
        admins: "M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6l-8-3Zm-4 9 3 3 5-6",
        users: "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a8 8 0 0 1 16 0v2",
        organizationAdmins:
          "M15 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM6 21v-2a6 6 0 0 1 12 0v2M18 5a3 3 0 0 1 0 6M21 20v-2a5 5 0 0 0-3-4M6 5a3 3 0 0 0 0 6M3 20v-2a5 5 0 0 1 3-4",
        organizations:
          "M5 21V3h14v18M2 21h20M9 7h1m4 0h1M9 11h1m4 0h1M9 15h1m4 0h1M10 21v-3h4v3",
      }[key],
    );
    svg.append(path);
    return svg;
  }
  function roleName(role) {
    const label = ["admin", "user"].includes(role) ? planRoleName(role, language) : organizationRoleName(role, language);
    return label ? t(label, label) : t("ממתין להרשאה", "Access pending");
  }
  function beginView(key) {
    stop();
    scope = null;
    delete document.body.dataset.organizationRole;
    currentView = key;
    renderNav();
    say("");
    view.replaceChildren();
    focusView();
  }
  function focusView() {
    // Keep the initial page load neutral; move focus only on later view changes.
    if (initializing) return;
    const epoch = generation;
    requestAnimationFrame(() => {
      if (
        closed ||
        epoch !== generation ||
        document.activeElement !== document.body
      )
        return;
      const heading = view.querySelector("h3");
      if (heading) {
        heading.tabIndex = -1;
        heading.focus();
      }
    });
  }
  async function pagedView(path, container, render, { onEmpty, onPage, loadPage = api } = {}) {
    const epoch = generation;
    let next = null;
    const more = button(t("הצגת עוד", "Show more"), load);
    const append = createPageReader({ repeated: "LIST_LIMIT" });
    async function load() {
      const result = await loadPage(
        path +
          (path.includes("?") ? "&" : "?") +
          "limit=25" +
          (next ? "&cursor=" + encodeURIComponent(next) : ""),
      );
      if (closed || epoch !== generation) return;
      const items = [];
      next = append(result, items);
      more.remove();
      for (const row of items) container.append(render(row));
      onPage?.();
      if (next) view.append(more);
      if (!container.childElementCount && !next) {
        if (onEmpty) onEmpty();
        else say(t("אין רשומות להצגה.", "No records to display."));
      }
    }
    await load();
  }
  async function showOverview() {
    beginView("overview");
    const epoch = generation;
    const heading = node("div", undefined, "manager-overview-heading");
    const info = node("button", "i", "manager-count-info");
    info.type = "button";
    info.setAttribute("aria-label", t("הסבר על הספירות", "About these counts"));
    info.setAttribute("aria-describedby", "manager-counts-help");
    const help = node(
      "p",
      t(
        "תמונת מצב של מייסדים, לקוחות וארגונים פעילים ב־Manager.",
        "Active platform administrators, customers and organizations in Manager.",
      ),
      "manager-count-help",
    );
    help.id = "manager-counts-help";
    help.setAttribute("role", "tooltip");
    help.tabIndex = -1;
    heading.append(node("h3", t("תמונת מצב", "At a glance")), info, help);
    view.append(heading);
    countsPopover = attachPopover(info, help, { align: "end" });
    const totals = await api("/admin/overview");
    if (closed || epoch !== generation) return;
    const grid = node("div", undefined, "manager-overview-grid");
    for (const [key, label, cta, action] of [
      [
        "admins",
        directoryLabel("admin"),
        t("ניהול מייסדים", "Manage founders"),
        () => showDirectory("admin"),
      ],
      [
        "users",
        directoryLabel("user"),
        t("ניהול לקוחות", "Manage customers"),
        () => showAccounts(),
      ],
      [
        "organizations",
        t("ארגונים", "Organizations"),
        t("ניהול ארגונים", "Manage organizations"),
        showOrganizations,
      ],
    ]) {
      const card = button(label, action);
      card.classList.add("manager-card", "manager-overview-card");
      const icon = node("span", undefined, "manager-overview-icon");
      icon.append(overviewIcon(key));
      card.replaceChildren(
        icon,
        node("span", label, "manager-overview-label"),
        node(
          "strong",
          Number.isSafeInteger(totals[key]) && totals[key] >= 0 ? String(totals[key]) : t("לא זמין", "Unavailable"),
        ),
        node("span", cta + (he ? " ←" : " →"), "manager-overview-cta"),
      );
      grid.append(card);
    }
    view.append(grid);
  }
  async function showDirectory(role, status = "active") {
    beginView(role);
    const epoch = generation;
    view.append(
      node("h3", directoryLabel(role)),
      node("p", roleName(role), "manager-view-description"),
    );
    const filters = node("div", undefined, "manager-toolbar");
    for (const state of ["active", "blocked"])
      filters.append(
        button(
          state === "active"
            ? t("פעילים", "Active")
            : t("גישה שבוטלה", "Revoked access"),
          () => showDirectory(role, state),
        ),
      );
    view.append(filters);
    const rows = node("div", undefined, "manager-directory");
    view.append(rows);
    await pagedView(
      `/admin/directory?role=${role}&status=${status}`,
      rows,
      (row) => {
        const card = node(
          "article",
          undefined,
          "manager-card manager-directory-row",
        );
        const identity = node("div");
        identity.append(
          node("strong", row.email),
          node("span", roleName(row.role), "manager-muted"),
        );
        if (row.organization)
          identity.append(
            node(
              "span",
              `${t("ארגון", "Organization")}: ${row.organization.name} · ${row.organization.status}`,
              "manager-muted",
            ),
          );
        card.append(identity);
        if (role === "organization-admin")
          card.append(
            button(t("ניהול המינוי", "Manage appointment"), () => {
              scope = row.organization.id;
              renderNav();
              return showMembers();
            }),
          );
        else if (row.uid !== user.uid)
          card.append(
            button(
              status === "active"
                ? t("ביטול גישה", "Revoke access")
                : t("הפעלת גישה", "Enable access"),
              async () => {
                if (
                  !(await confirmAction(
                    workspaceFormat(language, `לעדכן את הגישה של ${row.email}?`, "Change access for {0}?", row.email),
                  ))
                )
                  return;
                await ensureRecent();
                await api("/admin/access", "POST", {
                  email: row.email,
                  role: "admin",
                  status: status === "active" ? "blocked" : "active",
                });
                await showDirectory(role, status);
              },
            ),
          );
        return card;
      },
    );
    if (closed || epoch !== generation) return;
    if (role === "admin") {
      const create = button(
        t("הוספת מייסד", "Add Manager admin"),
        async () => {
          const created = await dialogs.form({
            title: t("הוספת מייסד", "Add Manager admin"),
            message: t(
              "הזינו כתובת אימייל מאומתת של החשבון שיקבל הרשאת ניהול ב־WIFIGATE Manager.",
              "Enter the verified email address of the account receiving administrator access to WIFIGATE Manager.",
            ),
            fields: [
              [
                "email",
                t("אימייל מנהל מאומת", "Verified administrator email"),
                "email",
              ],
            ],
            submitLabel: t("הוספת מייסד", "Add Manager admin"),
            errorText,
            onSubmit: async (values) => {
              await ensureRecent();
              await api("/admin/access", "POST", {
                ...values,
                role: "admin",
                status: "active",
              });
            },
          });
          if (created && !closed && epoch === generation)
            await showDirectory(role);
        },
        true,
      );
      const heading = view.querySelector("h3");
      const bar = node("div", undefined, "manager-toolbar");
      heading.replaceWith(bar);
      bar.append(heading, create);
    } else
      view.append(
        button(
          t(
            "הוספת מנהל ארגון דרך ארגון",
            "Add an administrator through an organization",
          ),
          showOrganizations,
        ),
      );
    placeManagerActions(view, language);
  }
  async function refreshProfile() {
    profile = await api("/me");
    if (closed) return;
    onProfile(profile);
    renderNav();
  }
  async function listAll(path) {
    const epoch = generation;
    return readWorkspacePages(
      (cursor) => api(
        path +
          (path.includes("?") ? "&" : "?") +
          "limit=100" +
          (cursor ? "&cursor=" + encodeURIComponent(cursor) : ""),
      ),
      () => !closed && epoch === generation,
      {
        key: path.endsWith("/systems") ? (system) => system.id : undefined,
        repeated: "LIST_LIMIT",
        cancelled: "CANCELLED",
      },
    );
  }
  // My systems: the systems of my own account, and those of other owners'
  // organizations where I manage systems. The server lists each on its own.
  async function listMySystems() {
    const rows = profile.account ? await listAll("/systems") : [];
    const waiting = sharedOrganizations();
    const shared = [];
    let index = 0;
    await Promise.all(Array.from({ length: Math.min(3, waiting.length) }, async () => {
      while (index < waiting.length) {
        const i = index++;
        try {
          shared[i] = await listAll(`/organizations/${encodeURIComponent(waiting[i].id)}/systems`);
        } catch (error) {
          // My role there ended since the profile was read.
          if (![403, 404].includes(error.status)) throw error;
          shared[i] = [];
        }
      }
    }));
    // Network completion order must not change the displayed system order.
    const known = new Set(rows.map((row) => row.id));
    for (const group of shared) for (const row of group) {
      if (known.has(row.id)) continue;
      known.add(row.id);
      rows.push(row);
    }
    return rows;
  }
  async function showSystems(orgId, operatorAccount = null, sectionName = "systems") {
    organizationSection = sectionName;
    stop();
    currentView = operatorAccount ? "platform-systems" : "systems";
    scope = orgId;
    organizationDetail = null;
    renderNav();
    view.replaceChildren();
    const epoch = generation;
    const rows =
      !operatorAccount && !scope
        ? await listMySystems()
        : await listAll(
            operatorAccount
              ? operatorAccount.orgId
                ? `/admin/organizations/${encodeURIComponent(operatorAccount.orgId)}/systems`
                : `/admin/accounts/${encodeURIComponent(operatorAccount.id)}/systems`
              : `/organizations/${encodeURIComponent(scope)}/systems`,
          );
    if (closed || epoch !== generation) return;
    systems = rows.filter((s) => s.status === "active");
    view.replaceChildren();
    if (scope) {
      const path =
        (operatorAccount?.orgId ? "/admin" : "") +
        "/organizations/" +
        encodeURIComponent(scope);
      organizationDetail = await renderManagerOrganization({
        root: view,
        path,
        api,
        language,
        user,
        dialogs,
        ensureRecent,
        run: task,
        onRefresh: () => showSystems(orgId, operatorAccount, organizationSection),
        onSectionChange: selectOrganizationSection,
        partitioned: !operatorAccount,
        onBack: () => showOrganizations(!operatorAccount),
        errorText,
        isCurrent: () => !closed && epoch === generation,
      });
      if (closed || epoch !== generation) return;
      if (organizationDetail?.organization && !operatorAccount) {
        organizationIdentities.set(scope, organizationDetail.organization);
        renderNav();
      }
    }

    const bar = node("div", undefined, "manager-toolbar");
    if (scope) bar.dataset.organizationSection = "systems";
    bar.append(
      node(
        "h3",
        operatorAccount
          ? operatorAccount.email
          : scope
            ? t("מערכות הארגון", "Organization systems")
            : t("המערכות שלי", "My systems"),
      ),
      button(t("רענון", "Refresh"), () => showSystems(scope, operatorAccount)),
    );
    view.append(bar);
    if(scope&&!operatorAccount&&organizationDetail?.permissions.openWorkspace===false) {
      const notice=node("p",t("צפייה בלבד. הפעלת המערכות וניהולן מרחוק זמינים לבעל הארגון, למנהלי הארגון ולצוות הארגון.","View only. The organization's owner, admins and staff can operate and manage its systems remotely."),"manager-note");
      notice.dataset.organizationSection="systems";view.append(notice);
    }
    focusView();
    if (!systems.length) {
      const empty = node(
        "section",
        undefined,
        "manager-empty manager-empty-systems",
      );
      const copy = systemsEmptyCopy(language);
      empty.append(node("h4", copy.title));
      if (!scope && !operatorAccount && !onlyMember()) empty.append(node("p", copy.description));
      if (scope) empty.dataset.organizationSection = "systems";
      view.append(empty);
    }
    if (!scope && !operatorAccount) {
      // My systems in rows: one per organization of mine (an organization
      // without systems yet too), then the systems linked to no organization.
      for (const row of mySystemsRows(systems)) view.append(row);
    } else {
      const grid = node("div", undefined, "manager-grid");
      const { controls } = mountSystemPages(grid, systems, (system) => createManagerSystemCard({
        system, language, actions: systemActions(system, operatorAccount),
      }), language);
      if (scope) {
        grid.dataset.organizationSection = "systems";
        controls.dataset.organizationSection = "systems";
      }
      view.append(grid);
      if (!controls.hidden) view.append(controls);
    }
    if (scope && !operatorAccount) selectOrganizationSection(organizationSection);
    if (!scope && !operatorAccount) {
      systemsView = presentManagerSystems({
        view, bar, onGuide: onlyMember() ? undefined : openSetupGuide,
        count: systems.length, organizations: profile.organizations?.length ?? 0, language,
      });
    }
    say("");
  }
  function mySystemsRows(list) {
    // Shared with Host: one row per organization, then no organization.
    return createMySystemsRows({
      systems: list,
      organizations: profile.organizations ?? [],
      organizationOf: (s) => s.orgId ?? null,
      renderCard: (s) => {
        const card = createManagerSystemCard({ system: s, language, actions: systemActions(s) });
        card.dataset.systemId = s.id;
        return card;
      },
      onOpenOrganization: (org) => {
        organizationIdentities.set(org.id, org);
        return showSystems(org.id);
      },
      canDeleteOrganization: (org) => ownsOrganization(org.id),
      onDeleteOrganization: (org, trigger) =>
        task(() => deleteOrganization(org, () => showSystems(null)), trigger),
      canMoveTo,
      onMoveSystem: (s, org, card) => task(() => moveInMySystems(s, org?.id ?? null, card)),
      closedRowText: () => t("המערכות של הארגון הזה שייכות לבעלים שלו. כדי לראות אותן, בחרו ״כניסה לארגון״.", "This organization's systems belong to its owner. To see them, select “Open organization”."),
      emptyRowText: (org) =>
        org
          ? ownsOrganization(org.id)
            ? undefined
            : t("לכאן אפשר לגרור רק מערכות של בעל הארגון הזה.", "Only systems of this organization's owner can be dragged here.")
          : onlyMember()
            ? t("גררו לכאן מערכת כדי לנתק אותה מהארגון שלה. היא תחזור לבעל הארגון ולא תופיע יותר ברשימה שלכם.", "Drag a system here to unlink it from its organization. It returns to the organization's owner and leaves your list.")
            : undefined,
      language,
    });
  }
  function ownsOrganization(id) {
    return (profile.organizations ?? []).some(
      (org) => org.id === id && (org.role === "owner" || (profile.account && !org.role)),
    );
  }
  // What a person may do in an organization is the server's answer, checked
  // again on every request. A server from before the role permissions of
  // 2026-12-25 does not say who manages systems: there only the owner does.
  const permissionsIn = (id) => profile.organizations?.find((org) => org.id === id)?.permissions;
  function managesSystemsOf(id) {
    return permissionsIn(id)?.manageSystems ?? ownsOrganization(id);
  }
  // Other owners' organizations whose systems I manage.
  function sharedOrganizations() {
    return (profile.organizations ?? []).filter((org) => managesSystemsOf(org.id) && !ownsOrganization(org.id));
  }
  // Someone with no account of their own, only roles in other people's
  // organizations. WIFIGATE's own administrators see the customer's screens.
  const onlyMember = () => !profile.account && profile.role !== "admin";
  const isMySystem = (s) => Boolean(profile.account) && (s.accountId ?? profile.account.id) === profile.account.id;
  const managesSystem = (s) => isMySystem(s) || managesSystemsOf(s.orgId);
  // A system stays with its owner: it moves between that owner's organizations.
  // Taken out of them, it returns to the owner.
  function canMoveTo(org, s) {
    return !org || (managesSystemsOf(org.id) && (!s || !org.accountId || s.accountId === org.accountId));
  }
  // The server refuses the QR label and the gate refuses the rest, if its
  // software knows grant V2. An older gate takes every command, so the page
  // does not offer these to whoever may not use them.
  const administersGates = (s) => isMySystem(s) || permissionsIn(s.orgId)?.administerGates !== false;
  const offersTab = (id) => !gateAdministrationTabs.includes(id) || administersGates(currentSystem);
  // One way to delete, from My systems and from the organization cards. The
  // server deletes only an organization with no systems and no people besides
  // its owner, so what is in the way is said before asking. It checks the
  // person and the organization again.
  async function deleteOrganization(org, refresh, operatorAccount = null) {
    const path = `${operatorAccount ? "/admin" : ""}/organizations/${encodeURIComponent(org.id)}`;
    let name = org.name, missing;
    try {
      const { organization, counts } = await api(path);
      name = organization.name;
      const people = counts.administrators - 1 + counts.users;
      if (counts.systems || people) {
        await explainOrganizationInUse(organization, counts.systems, people, operatorAccount);
        return;
      }
      if (!(await dialogs.confirm(
        [
          t("הארגון, הלוגו שלו וסביבת העבודה שלו יוסרו מ־Manager. הזמנות פתוחות לארגון יפסיקו לפעול.", "The organization, its logo and its workspace will be removed from Manager. Open invitations to it will stop working."),
          t("שום מערכת לא נמחקת, וההיסטוריה של הארגון נשמרת ב־WIFIGATE.", "No system is deleted, and WIFIGATE keeps the organization's history."),
          t("אי אפשר לבטל את המחיקה.", "This cannot be undone."),
        ].join("\n"),
        {
          danger: true,
          title: workspaceFormat(language, `למחוק את הארגון ״${name}״?`, "Delete the organization “{0}”?", name),
          confirmLabel: t("מחיקת ארגון", "Delete organization"),
        },
      ))) return;
      await ensureRecent();
      await api(path + "/archive", "POST", { name, expectedVersion: organization.version });
    } catch (error) {
      // Gone already, for example in another tab: only this list is old.
      if (error.status !== 404) throw error;
      missing = error;
    }
    await refreshProfile();
    if (missing && ownsOrganization(org.id)) throw missing;
    await refresh();
    say(workspaceFormat(language, `הארגון ״${name}״ נמחק.`, "The organization “{0}” was deleted.", name), false, "success");
  }
  async function explainOrganizationInUse(organization, linkedSystems, people, operatorAccount) {
    const reasons = node("ul", undefined, "manager-organization-in-use");
    if (linkedSystems)
      reasons.append(node("li", workspaceFormat(language, `מערכות בארגון: ${linkedSystems}. אפשר לנתק אותן במסך ״מערכות הארגון״. הניתוק לא מוחק אותן.`, "Systems in the organization: {0}. Unlink them in “{1}”; this does not delete them.", linkedSystems, t("מערכות הארגון", "Organization systems"))));
    if (people)
      reasons.append(node("li", workspaceFormat(language, `אנשים מלבד הבעלים: ${people}. אפשר להסיר אותם במסך ״אנשי הארגון״.`, "People besides the owner: {0}. Remove them in “{1}”.", people, t("אנשי הארגון", "Organization people"))));
    if (await dialogs.confirm(
      t("אפשר למחוק רק ארגון שאין בו מערכות, ושאין בו אנשים מלבד הבעלים.", "Only an organization with no systems, and no people besides its owner, can be deleted."),
      {
        title: workspaceFormat(language, `עדיין אי אפשר למחוק את ״${organization.name}״`, "“{0}” cannot be deleted yet", organization.name),
        content: reasons,
        confirmLabel: t("כניסה לארגון", "Open organization"),
        dismissLabel: t("סגירה", "Close"),
      },
    )) await showSystems(organization.id, operatorAccount, linkedSystems ? "systems" : "people");
  }
  function accessNoteButton(s) {
    return button(t("פרטי גישה", "Access Note"), () =>
      dialogs.info({
        title: t("פרטי גישה", "Access Note") + " · " + s.name,
        content: accessNoteContent(s.accessNote, language),
      }),
    );
  }
  function systemActions(s, operatorAccount = null, workspace = false, onOpen = openSystem) {
    const actions = node("div", undefined, "manager-system-actions");
    const secondary = node("div", undefined, "manager-system-options");
    if (
      scope &&
      organizationDetail?.permissions.openWorkspace === false &&
      !operatorAccount
    ) {
      if (s.accessNote)
        actions.append(
          button(t("פרטי גישה", "Access Note"), () =>
            dialogs.info({
              title: t("פרטי גישה", "Access Note") + " · " + s.name,
              content: accessNoteContent(s.accessNote, language),
            }),
          ),
        );
      else
        actions.append(
          node("span", t("צפייה בלבד", "View only"), "manager-muted"),
        );
      return actions;
    }

    // In the workspace the note sits under the connection badge instead.
    if (s.accessNote && !workspace)
      secondary.append(accessNoteButton(s));

    if (!operatorAccount && !workspace) {
      const open = button(t("פתיחת סביבת ניהול", "Open workspace"), () => onOpen(s), true);
      open.classList.add("manager-system-open");
      open.append(managerUiIcon("next"));
      actions.append(open);
    }
    const exampleOrganizationId = examples.isSystem(s) && currentView === "example-organization"
      ? examples.assignment(s)
      : null;
    if (!operatorAccount && !workspace && (
      exampleOrganizationId || (scope && managesSystemsHere() && s.orgId === scope)
    )) {
      const unlinkButton = button(t("ניתוק מהארגון", "Unlink from organization"), () =>
        unlinkSystem(s, exampleOrganizationId),
      );
      unlinkButton.classList.add("manager-system-unlink");
      unlinkButton.setAttribute("aria-label", t("ניתוק מהארגון: ", "Unlink from organization: ") + s.name);
      actions.append(unlinkButton);
    }
    if ((managesSystem(s) || examples.isSystem(s)) && !operatorAccount)
      secondary.append(
        button(t("שיוך לארגון", "Assign organization"), () => assignSystem(s)),
      );
    // The example catalogue stays available; removal belongs to real systems.
    if ((managesSystem(s) || operatorAccount) && !examples.isSystem(s)) {
      const removeButton = button(workspace || operatorAccount ? t("ניתוק מ־Manager", "Disconnect from Manager") : t("הסרת מערכת", "Remove system"), async () => {
            if (
              !(await confirmAction(
                !operatorAccount && !isMySystem(s)
                  ? workspaceFormat(language, `להסיר את ${s.name} מ־Manager? המערכת תוסר גם אצל בעל הארגון וגם אצל כל אנשי הארגון. בבדיקה הבאה הבקר ימחק את רשתות ה־Wi-Fi השמורות בו ויכבה את ה־Wi-Fi; כדי לחבר את המערכת שוב צריך לייצא אותה מהאפליקציה ולהגדיר Wi-Fi ליד הבקר. הניהול המקומי ב־Bluetooth יישאר פעיל.`, "Remove {0} from Manager? It is removed for the organization's owner and for everyone in the organization. On its next check the controller deletes its saved Wi-Fi networks and turns Wi-Fi off; reconnecting needs an export from the app and setting Wi-Fi again near the controller. Local Bluetooth management stays available.", s.name)
                  : workspaceFormat(language, `להסיר את ${s.name} מ־Manager? המערכת תוסר מחישוב העלות, אך מנוי פעיל בתשלום נשאר עם מינימום של $2.49 לחודש גם ללא מערכות. רכיבים שמופיעים גם במערכות אחרות ותוספות ארגון ימשיכו להיות מחושבים בנפרד. בבדיקה הבאה הבקר ימחק את רשתות ה־Wi-Fi השמורות בו ויכבה את ה־Wi-Fi; כדי לחבר את המערכת שוב צריך לייצא אותה מהאפליקציה ולהגדיר Wi-Fi ליד הבקר. הניהול המקומי ב־Bluetooth יישאר פעיל.`, "Remove {0} from Manager? The system will be excluded from the cost estimate, but an active paid subscription keeps its $2.49 monthly minimum even with no systems. Components still represented in other systems and organization extras remain counted separately. On its next check the controller deletes its saved Wi-Fi networks and turns Wi-Fi off; reconnecting needs an export from the app and setting Wi-Fi again near the controller. Local Bluetooth management stays available.", s.name),
              ))
            )
              return;
            await ensureRecent();
            const result = await api(`/systems/${s.id}/remove`, "POST", {
              expectedVersion: s.version,
            });
            await showSystems(scope, operatorAccount);
            const messages = [
              result.networkStopPending?.length
                ? t(
                    "בקשת הניתוק נשמרה. הבקר יכבה Wi-Fi בבדיקה הבאה כשיש תקשורת; הניהול המקומי נשאר פעיל.",
                    "Disconnect request saved. The controller will switch Wi-Fi off on its next reachable poll; local management stays available.",
                  )
                : t(
                    "המערכת נותקה. הניהול המקומי נשאר פעיל.",
                    "System disconnected. Local management stays available.",
                  ),
            ];
            if (result.retainedSharedGates?.length)
              messages.push(
                t(
                  "בקרים משותפים ממשיכים לפעול במערכות האחרות.",
                  "Shared controllers remain available through other systems.",
                ),
              );
            say(messages.join(" "));
});
      removeButton.classList.add("manager-button-danger");
      if(workspace || operatorAccount)secondary.append(removeButton);
      else if (!scope && currentView !== "example-organization") {
        removeButton.classList.add("manager-system-remove");
        removeButton.prepend(managerUiIcon("remove"));
        removeButton.setAttribute("aria-label", t("הסרת מערכת: ", "Remove system: ") + s.name);
        secondary.append(removeButton);
      }
    }
    // A new gate needs an organization before the app can authorize Wi-Fi.
    // Keep assignment reachable on its card, before any remote connection.
    if ((workspace || operatorAccount || (!scope && currentView !== "example-organization")) && secondary.childElementCount) {
      const menu = node("details", undefined, "manager-system-menu");
      menu.name = "manager-system-options";
      const trigger = node("summary");
      trigger.setAttribute(
        "aria-label",
        t("פעולות מערכת", "System actions") + " · " + s.name,
      );
      trigger.title = t("פעולות מערכת", "System actions");
      trigger.innerHTML =
        '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';
      secondary.addEventListener("click", (event) => {
        if (event.target.closest("button")) menu.open = false;
      });
      menu.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          menu.open = false;
          trigger.focus();
        }
      });
      menu.append(trigger, secondary);
      actions.append(menu);
    }
    return actions;
  }
  // The open organization was read just now, so its answer is newer than the profile's.
  const managesSystemsHere = () => organizationDetail?.permissions.manageSystems ?? organizationDetail?.role === "owner";
  async function unlinkSystem(system, exampleOrganizationId = null) {
    const orgId = exampleOrganizationId || scope;
    if (!orgId || (!exampleOrganizationId && !managesSystemsHere())) return;
    if (!exampleOrganizationId) return moveSystem(system, null, () => showSystems(orgId));
    if (!(await confirmAction(
      workspaceFormat(language, `לנתק את ${system.name} מהארגון לדוגמה? השינוי יישמר בסימולציה בלבד.`, "Unlink {0} from the example organization? This only changes the simulation.", system.name),
    ))) return;
    examples.assign(system, null);
    await openExampleOrganization(orgId);
    say(t("המערכת נותקה מהארגון לדוגמה בלבד.", "System unlinked from the example organization only."));
  }
  // The one way to change a system's organization: its card is dragged, its
  // menu is used, or it is unlinked inside its organization. The window says
  // where the system is and where it goes. The server keeps one organization
  // per system, and checks the person, the system and the organization again.
  async function moveSystem(system, orgId, refresh) {
    const from = system.orgId ?? null;
    if (orgId === from) return;
    // Someone else's system leaves my list together with its organization.
    const returned = !orgId && !isMySystem(system);
    const place = (id) => !id
      ? t("ללא ארגון", "No organization")
      : profile.organizations.find((org) => org.id === id)?.name ?? t("ארגון אחר", "Another organization");
    const label = orgId ? t("שיוך לארגון", "Assign organization") : t("ניתוק מהארגון", "Unlink from organization");
    const route = node("dl", undefined, "manager-move-route");
    for (const [title, id] of [[t("עכשיו", "Now"), from], [t("אחרי ההעברה", "After the move"), orgId]]) {
      const stop = node("div"), name = node("dd");
      name.append(node("bdi", place(id)));
      stop.append(node("dt", title), name);
      route.append(stop);
    }
    route.firstElementChild.after(managerUiIcon("arrow"));
    // The gate's network permission is bound to its organization: leaving one
    // makes it delete its saved Wi-Fi networks on its next check. Without an
    // organization it has no such permission, so there is nothing to lose.
    if (!(await confirmAction(
      returned
        ? workspaceFormat(language, `לנתק את ${system.name} מהארגון? המערכת תחזור לבעל הארגון ולא תופיע יותר ברשימה שלכם. בבדיקה הבאה הבקר ימחק את רשתות ה־Wi-Fi השמורות בו ויתנתק מ־Manager. לחיבור מחדש יש להגדיר Wi-Fi באפליקציה ליד הבקר.`, "Unlink {0} from the organization? It returns to the organization's owner and leaves your list. On its next check the controller deletes its saved Wi-Fi networks and disconnects from Manager. To reconnect, set Wi-Fi again in the app near the controller.", system.name)
        : !orgId
          ? workspaceFormat(language, `לנתק את ${system.name} מהארגון? המערכת תישאר ב״המערכות שלי״ והמנוי שלה יישאר פעיל. בבדיקה הבאה הבקר ימחק את רשתות ה־Wi-Fi השמורות בו ויתנתק מ־Manager. לחיבור מחדש יש להגדיר Wi-Fi באפליקציה ליד הבקר.`, "Unlink {0} from the organization? It will remain in My systems and its subscription will stay active. On its next check the controller deletes its saved Wi-Fi networks and disconnects from Manager. To reconnect, set Wi-Fi again in the app near the controller.", system.name)
          : from
            ? workspaceFormat(language, `לשנות את הארגון של ${system.name}? בבדיקה הבאה הבקר ימחק את רשתות ה־Wi-Fi השמורות בו ויתנתק מ־Manager. כדי לחבר אותו שוב צריך להגדיר Wi-Fi מחדש באפליקציה, ליד הבקר.`, "Change the organization of {0}? On its next check the controller deletes its saved Wi-Fi networks and disconnects from Manager. To reconnect it, set Wi-Fi again in the app, near the controller.", system.name)
            : workspaceFormat(language, `לשייך את ${system.name} לארגון? אנשי הארגון יקבלו גישה אליה לפי התפקיד שלהם.`, "Assign {0} to the organization? People in the organization get access to it according to their role.", system.name),
      { title: label, confirmLabel: label, danger: Boolean(from), content: route },
    ))) return;
    await ensureRecent();
    say(t("שומר את השינויים…", "Saving changes…"));
    await api(`/systems/${encodeURIComponent(system.id)}/assign`, "POST", {
      orgId,
      expectedVersion: system.version,
    });
    await refresh();
    say(
      returned
        ? workspaceFormat(language, `המערכת ${system.name} יצאה מהארגון וחזרה לבעלים שלו. לחיבור מרחוק מחדש, הגדירו Wi-Fi באפליקציה ליד הבקר.`, "{0} left the organization and returned to its owner. To reconnect remotely, set Wi-Fi again in the app near the controller.", system.name)
        : !orgId
          ? t("המערכת נותקה מהארגון ונשארה ב״המערכות שלי״. לחיבור מרחוק מחדש, הגדירו Wi-Fi באפליקציה ליד הבקר.",
            "System unlinked from the organization and kept in My systems. To reconnect remotely, set Wi-Fi again in the app near the controller.")
          : from
            ? workspaceFormat(language, `המערכת ${system.name} נמצאת עכשיו בארגון ״${place(orgId)}״. לחיבור מרחוק מחדש, הגדירו Wi-Fi באפליקציה ליד הבקר.`, "{0} is now in “{1}”. To reconnect remotely, set Wi-Fi again in the app near the controller.", system.name, place(orgId))
            : workspaceFormat(language, `המערכת ${system.name} נמצאת עכשיו בארגון ״${place(orgId)}״. אם עדיין לא הוגדר לבקר Wi-Fi, הגדירו אותו באפליקציה, ליד הבקר.`, "{0} is now in “{1}”. If the controller has no Wi-Fi yet, set it up in the app, near the controller.", system.name, place(orgId)),
      false,
      "success",
    );
  }
  // In My systems only the rows change: the page stays where it is, and what
  // happened is said in the row, next to the card.
  async function moveInMySystems(system, orgId, card) {
    const epoch = generation;
    const tellIn = (row) => row.querySelector(".manager-systems-row-head").after(status);
    const reload = async () => {
      const rows = await listMySystems();
      if (closed || epoch !== generation) throw new Error("CANCELLED");
      systems = rows.filter((s) => s.status === "active");
      const old = view.querySelectorAll(":scope > :is(.manager-systems-hint,.manager-systems-row)");
      for (const row of mySystemsRows(systems)) old[0].before(row);
      main.insertBefore(status, retry);
      for (const row of old) row.remove();
      systemsView.refreshRows();
      showSystemPageFor(view, system.id);
      const moved = view.querySelector(`[data-system-id="${CSS.escape(system.id)}"]`);
      // A system that returned to its owner is told about in the row it left.
      const told = moved?.closest(".manager-systems-row") ?? view.querySelector(`[data-row="org-${CSS.escape(system.orgId ?? "")}"]`);
      if (told) tellIn(told);
      if (!moved) return;
      moved.dataset.moved = "";
      moved.scrollIntoView({ block: "nearest" });
      moved.querySelector("summary")?.focus({ preventScroll: true });
    };
    say("");
    tellIn(card.closest(".manager-systems-row"));
    activity.pause(true);
    card.dataset.moving = "";
    try {
      await moveSystem(system, orgId, reload);
    } catch (error) {
      // Someone changed the system meanwhile, so the next try needs its latest state.
      if (error.code === "CONFLICT") await reload().catch(() => {});
      throw error;
    } finally {
      delete card.dataset.moving;
      if (epoch === generation) activity.pause(false);
    }
  }
  // The same move without dragging, from a card's or a workspace's menu.
  async function assignSystem(system) {
    const simulated = examples.isSystem(system);
    const current = (simulated ? examples.assignment(system) : system.orgId) ?? null;
    const organizations = simulated ? examples.organizations() : (profile.organizations ?? []).filter((org) => canMoveTo(org, system));
    const places = node("div", undefined, "manager-places");
    let target;
    for (const org of [...organizations, null]) {
      const id = org?.id ?? null;
      const place = node("button", undefined, "manager-place");
      place.type = "button";
      const name = node("span");
      name.append(node("bdi", org ? org.name : t("ללא ארגון", "No organization")));
      place.append(managerUiIcon(org ? "organizations" : "systems"), name);
      place.disabled = id === current;
      if (place.disabled) place.append(node("small", t("עכשיו", "Now")));
      place.addEventListener("click", () => {
        target = id;
        dialogs.cancel();
      });
      places.append(place);
    }
    await dialogs.form({
      title: t("שיוך לארגון", "Assign organization"),
      message: system.name,
      content: places,
    });
    if (target === undefined) return;
    if (simulated) {
      examples.assign(system, target);
      if (currentView === "examples") showExamples();
      else if (currentView === "example-organization") await openExampleOrganization(exampleOrganizationId, organizationSection);
      else await openSystem(system);
      say(t("השיוך נשמר בסימולציה בלבד.", "Assignment saved in the simulation only."));
      return;
    }
    showSystemPageFor(view, system.id);
    const card = view.querySelector(`[data-system-id="${CSS.escape(system.id)}"]`);
    if (card) await moveInMySystems(system, target, card);
    else await moveSystem(system, target, () => showSystems(scope));
  }
  async function showOrganizations(personal = false) {
    beginView(
      personal || profile.role !== "admin"
        ? "my-organizations"
        : "organizations",
    );
    const epoch = generation;
    if (personal || profile.role !== "admin") await refreshProfile();
    if (closed || epoch !== generation) return;
    view.append(
      node(
        "h3",
        personal || profile.role !== "admin"
          ? t("הארגונים שלי", "My organizations")
          : t("ניהול ארגונים", "Organization management"),
      ),
    );
    const columns = node("div", undefined, "manager-org-columns");
    view.append(columns);
    const operator = profile.role === "admin" && !personal;
    await pagedView(
      operator ? "/admin/organizations" : "/organizations",
      columns,
      (org) => {
        if (!operator) organizationIdentities.set(org.id, org);
        const actions = node("div", undefined, "manager-org-actions");
        const operatorAccount = operator
          ? { id: org.owner?.id, email: org.name, orgId: org.id }
          : null;
        actions.append(
          button(t("כניסה לארגון", "Open organization"), () =>
            showSystems(org.id, operatorAccount),
          ),
        );
        if (operator || ownsOrganization(org.id))
          actions.append(
            button(t("מחיקת ארגון", "Delete organization"), () =>
              deleteOrganization(org, () => showOrganizations(personal), operatorAccount),
            ),
          );
        return createManagerOrganizationCard({
          organization: { ...org, role: profile.organizations.find(o => o.id === org.id)?.role ?? org.role },
          language, actions,
          onPeople: operator ? null : event => task(() => showSystems(org.id, null, "people"), event.currentTarget),
        });
      },
      {
        onPage: renderNav,
        loadPage: operator ? api : createPersonalOrganizationPage({
          request: api,
          organizations: profile.organizations,
          hasAccount: Boolean(profile.account),
          isCurrent: () => !closed && epoch === generation,
        }),
        onEmpty: () => {
          const copy = organizationsEmptyCopy(language);
          const empty = node(
            "section",
            undefined,
            "manager-empty manager-empty-systems manager-empty-organizations",
          );
          empty.append(node("h4", copy.title));
          if (!operator) empty.append(node("p", copy.description));
          columns.append(empty);
        },
      },
    );
    if (closed || epoch !== generation) return;
    if (profile.account || profile.role === "admin") {
      const createForCustomer = operator || !profile.account;
      const create = button(
        t("יצירת ארגון חדש", "Create new organization"),
        async () => {
          const requestId = crypto.randomUUID();
          const created = await dialogs.form({
            title: t("ארגון חדש", "New organization"),
            message: t(
              "שלושת הארגונים הראשונים חינם. מהארגון הרביעי, כל ארגון נוסף עולה $1 לחודש. התעריף מחושב לפי הארגונים שבבעלות הלקוח.",
              "Your first 3 organizations are free. From the fourth, each additional organization costs $1 per month. Pricing is based on the organizations owned by the customer.",
            ),
            fields: [
              ["name", t("שם ארגון חדש", "New organization name")],
              ...(createForCustomer
                ? [
                    [
                      "email",
                      t(
                        "אימייל בעל הארגון · Manager User",
                        "Organization owner email · Manager User",
                      ),
                      "email",
                    ],
                  ]
                : []),
            ],
            submitLabel: t("יצירת ארגון", "Create organization"),
            errorText,
            onSubmit: async (values) => {
              await ensureRecent();
              await api(
                createForCustomer ? "/admin/organizations" : "/organizations",
                "POST",
                { ...values, name: values.name.trim(), requestId },
              );
            },
          });
          if (created && !closed && epoch === generation) {
            await refreshProfile();
            await showOrganizations(personal);
          }
        },
        true,
      );
      const heading = view.querySelector("h3");
      const bar = node("div", undefined, "manager-toolbar");
      heading.replaceWith(bar);
      bar.append(heading, create);
    }
    placeManagerActions(view, language);
  }
  async function showInvitations() {
    beginView("invitations");
    const epoch = generation;
    view.replaceChildren(
      node("h3", t("הזמנות לארגונים", "Organization invitations")),
    );
    const rows = await listAll("/invitations");
    if (closed || generation !== epoch) return;
    if (!rows.length)
      view.append(
        node(
          "div",
          t("אין הזמנות ממתינות.", "No pending invitations."),
          "manager-empty",
        ),
      );
    for (const inv of rows) {
      const row = node("div", undefined, "manager-card manager-row manager-inbox-card");
      const body = node("div");
      if (inv.organization?.name) body.append(node("h4", inv.organization.name));
      row.append(body);
      body.append(
        node("span", inv.email),
        button(
          t("קבלת הזמנה", "Accept invitation"),
          async () => {
            await ensureRecent();
            await api(`/invitations/${inv.id}/accept`, "POST", {});
            await refreshProfile();
            await showSystems(inv.orgId);
          },
          true,
        ),
      );
      view.append(row);
    }
  }
  async function showMembers() {
    if (!scope) return;
    return showSystems(
      scope,
      managementMode && profile.role === "admin"
        ? {
            orgId: scope,
            email:
              profile.organizations.find((o) => o.id === scope)?.name ??
              t("ארגון", "Organization"),
          }
        : null,
    );
  }
  async function showAccounts(status = "active") {
    beginView("user");
    const epoch = generation;
    view.replaceChildren(
      node("h3", directoryLabel("user")),
      node("p", roleName("user"), "manager-view-description"),
    );
    const filters = node("div", undefined, "manager-row");
    filters.append(
      button(t("לקוחות פעילים", "Active customers"), () =>
        showAccounts("active"),
      ),
      button(t("לקוחות חסומים", "Blocked customers"), () =>
        showAccounts("blocked"),
      ),
    );
    view.append(filters);
    const accounts = await listAll(`/admin/accounts?status=${status}`);
    if (closed || epoch !== generation) return;
    for (const account of accounts) {
      const card = node("article", undefined, "manager-card manager-row");
      card.append(
        node("h4", account.email),
        button(t("מערכות הלקוח", "Customer systems"), () =>
          showSystems(null, account),
        ),
      );
      card.append(
        node("span", roleName("user"), "manager-role-badge"),
        button(
          status === "active"
            ? t("ביטול גישה", "Revoke access")
            : t("הפעלת גישה", "Enable access"),
          async () => {
            if (
              !(await confirmAction(
                workspaceFormat(language, `לעדכן את הגישה של ${account.email}?`, "Change access for {0}?", account.email),
              ))
            )
              return;
            await ensureRecent();
            await api("/admin/accounts", "POST", {
              email: account.email,
              status: status === "active" ? "blocked" : "active",
            });
            await showAccounts(status);
          },
        ),
      );
      view.append(card);
    }
    if (!accounts.length)
      view.append(
        node(
          "p",
          t(
            "אין לקוחות להצגה במצב הזה.",
            "There are no customers with this status.",
          ),
          "manager-muted",
        ),
      );
    const create = button(
      t("הוספת לקוח", "Add customer"),
      async () => {
        const created = await dialogs.form({
          title: t("הוספת לקוח", "Add customer"),
          message: t(
            "הזינו כתובת אימייל מאומתת להפעלת חשבון משתמש. אין דרישת תשלום או כרטיס בשלב זה.",
            "Enter a verified email address to enable a User account. No payment or card is required in this phase.",
          ),
          fields: [
            [
              "email",
              t("אימייל לקוח מאומת", "Verified customer email"),
              "email",
            ],
          ],
          submitLabel: t("הוספת לקוח", "Add customer"),
          errorText,
          onSubmit: async (values) => {
            await ensureRecent();
            await api("/admin/accounts", "POST", {
              ...values,
              status: "active",
            });
          },
        });
        if (created && !closed && epoch === generation) {
          await showAccounts(status);
          say(t("חשבון הלקוח הופעל.", "Customer account enabled."));
        }
      },
      true,
    );
    const heading = view.querySelector("h3");
    const bar = node("div", undefined, "manager-toolbar");
    heading.replaceWith(bar);
    bar.append(heading, create);
    placeManagerActions(view, language);
  }
  function appendSimulationNote() {
    view.dataset.simulation = "true";
    const note = node(
      "section",
      undefined,
      "manager-note manager-simulation-note",
    );
    note.setAttribute("role", "note");
    const explanation = node("details", undefined, "manager-simulation-explanation");
    explanation.append(
      node("summary", t("איך הסימולציה עובדת?", "How does the simulation work?")),
      node("p", t(
        "זהו מסך הניהול האמיתי של מערכת, עם נתוני דוגמה. כל הפעולות והשינויים מתבצעים בסימולציה בזיכרון בלבד, ללא חיבור למערכת פיזית. הנתונים מתאפסים בסגירת הדשבורד.",
        "This is the real system workspace with sample data. All actions and changes run in memory only, without a physical connection. Sample data resets when the dashboard closes.",
      )),
    );
    note.append(
      node(
        "strong",
        t("סימולציה · מערכת לדוגמה", "Simulation · example system"),
      ),
      node(
        "p",
        t(
          "אפשר להתנסות בכלי הניהול. הפעולות כאן אינן מפעילות מערכת אמיתית.",
          "Explore the management tools. Actions here do not operate a real system.",
        ),
      ),
      explanation,
    );
    view.prepend(note);
  }
  async function openSystem(system) {
    const simulated = examples.isSystem(system);
    const originScope = scope;
    const returnToOrigin = simulated && exampleBack
      ? exampleBack
      : () => showSystems(originScope);
    stop();
    workspaceReturn = returnToOrigin;
    currentSystem = system;
    const epoch = generation;
    view.replaceChildren();
    view.classList.add("manager-control-workspace");
    view.dataset.workspaceReady = "false";
    view.dataset.systemType = system.type;
    if (simulated) appendSimulationNote();
    const head = createManagerControlHeader({ system, language,
      returnButton: button(t("סיום וחזרה", "End and return"), returnToOrigin),
      actions: systemActions(system, null, true),
    });
    if (system.accessNote) {
      const note = accessNoteButton(system);
      note.classList.add("manager-workspace-access-note");
      note.prepend(managerUiIcon("key"));
      head.querySelector(".manager-workspace-status").after(note);
    }
    if (offersTab("qr")) {
      const qrLabel = button(t("מדבקת QR Code", "QR Code label"), () => showTab("qr"));
      qrLabel.classList.add("manager-workspace-access-note");
      (head.querySelector(".manager-workspace-access-note") || head.querySelector(".manager-workspace-status")).after(qrLabel);
    }
    // Action results span the header instead of crowding the system's name.
    head.querySelector(".manager-workspace-progress").before(status);
    const workspaceTitle = createManagerSectionHeading({ title: t("סביבת ניהול", "Management workspace"), description: t("השליטה, האנשים וההגדרות של המערכת — במקום אחד.", "Control, people and system settings, together in one place."), level: "h2", className: "manager-workspace-title" });
    const hero = node("section", undefined, "manager-workspace-hero");
    hero.append(workspaceTitle, head);
    view.prepend(hero);
    focusView();
    if (system.systemIds.length > 1) {
      view.append(createManagerGatePicker({ system, language,
        onChange: gate => void task(() => openGate(gate)),
      }));
    }
    const tabs = node("div", undefined, "manager-tabs"),
      content = node("div");
    tabs.id = "manager-tabs";
    content.id = "manager-content";
    content.setAttribute("role", "tabpanel");
    content.tabIndex = 0;
    view.append(tabs, content);
    await ensureRecent();
    if (epoch === generation) await openGate(system.systemIds[0]);
  }
  async function openGate(gate, preserveView = false, attempt = 0, deadline = Date.now() + 150000) {
    clearTimeout(workspaceConnectionTimer);
    interruptedConnection = undefined;
    gateActionDialog.cancel();
    // A renewal cancels an open confirmation; its change was never sent.
    const unsentChange = preserveView && dialogs.open;
    dialogs.cancel();
    csvDialog.cancel();
    const previous = connection;
    const epoch = ++generation;
    activity.reset();
    say("");
    const returnFocus = view.querySelector(".manager-workspace-head h3");
    if (returnFocus) returnFocus.tabIndex = -1;
    const returnToOrigin = workspaceReturn;
    const returnFromConnection = () => {
      if (!closed && epoch === generation) void task(returnToOrigin);
    };
    const openConnectionDialog = () => {
      connectionDialog.open({
        systemName: currentSystem.name,
        gate,
        established: workspaceReady || preserveView,
        startedAt: workspaceReady ? Date.now() : deadline - 150000,
        simulation: examples.isSystem(currentSystem),
        returnFocus,
        onCancel: returnFromConnection,
        onDismiss: returnFromConnection,
        onRetry: () => {
          if (epoch === generation) void task(() => openGate(gate, preserveView));
        },
      });
      activity.pause(true);
    };
    let failureShown = false, workspaceReady = false, candidate;
    if (examples.isSystem(currentSystem)) connectionNotifications.cancel();
    else connectionNotifications.start(currentSystem.name);
    const canRefreshDiscovery = () => attempt === 0 && !workspaceReady &&
      !candidate?.session && candidate?.demandTiming?.timingVersion === 1 && Date.now() < deadline;
    const failConnection = (error) => {
      if (closed || epoch !== generation || failureShown) return;
      clearTimeout(workspaceConnectionTimer);
      failureShown = true;
      connectionNotifications.finish(false);
      connectionFailureVersion++;
      currentRows = [];
      currentData = undefined;
      showConnectionRecovery(gate);
      view.querySelector("#manager-tabs")?.replaceChildren();
      say("");
      if (gateActionDialog.active) {
        connectionDialog.close();
        setManagerControlState(view, "error", language);
        return;
      }
      // Established sessions can fail after the success dialog has closed.
      // Reopen the same connection UI, while reporting each attempt only once.
      if (!connectionDialog.active || connectionDialog.state === "complete") {
        connectionDialog.close();
        openConnectionDialog();
        connectionDialog.setStage(workspaceReady ? "loading" : "connecting");
      }
      showConnectionState("error", managerConnectionError(error, language, true));
    };
    openConnectionDialog();
    showConnectionState("waiting");
    // One budget covers demand discovery, authentication, initial data and
    // the read-only recovery attempt. A manual retry starts a new budget.
    const expireAttempt = () => {
      if (closed || epoch !== generation || failureShown || workspaceReady) return;
      failConnection(new Error("WORKSPACE_CONNECTION_TIMEOUT"));
      candidate?.close();
    };
    workspaceConnectionTimer = setTimeout(expireAttempt, Math.max(0, deadline - Date.now()));
    const existingContent = view.querySelector("#manager-content");
    const existingTabs = view.querySelector("#manager-tabs");
    if (preserveView) {
      if (existingContent) existingContent.inert = true;
      if (existingTabs) existingTabs.inert = true;
    }
    // Wait for the old demand to be cancelled before claiming the gate again.
    try {
      await previous?.close();
      await cancellationBarrier;
    } catch (error) {
      failConnection(error);
      return;
    }
    if (closed || epoch !== generation || failureShown) return;
    if (Date.now() >= deadline) { expireAttempt(); return; }
    currentGate = gate;
    updateManagerSelectedGate(view, gate, null, language);
    if (!preserveView) {
      currentRows = [];
      cursor = null;
    }
    const options = {
      api,
      user,
      timingVersion: managerRequestedTiming(profile),
      onTiming: timing => {
        if (closed || epoch !== generation || failureShown) return;
        connectionDialog.setTiming(timing);
      },
      onPresence: () => {
        if (closed || epoch !== generation || failureShown) return;
        connectionDialog.setOffline();
      },
      onState: (state) => {
        if (closed || epoch !== generation || failureShown) return;
        if (["waiting", "connecting", "active"].includes(state)) {
          showConnectionState(state);
        } else if (state === "NO_COMMUNICATION" && canRefreshDiscovery()) {
          // open() rejects after disposing the expired legacy demand; its
          // catch below starts the replacement within the original budget.
          return;
        } else if (state === "SECURE_SESSION_EXPIRED") {
          const readOnly =
            /^(ADMIN_(GET_|LIST_).+|ADMIN_PING|ADMIN_RF_GET)$/.test(
              candidate.pendingCommand ?? "",
            );
          const uncertain = candidate.transfer || (candidate.busy && !readOnly);
          // Let fail() close the old socket first. Never replay an in-flight
          // operation whose outcome may be unknown.
          queueMicrotask(() => {
            if (closed || epoch !== generation || failureShown) return;
            if (!uncertain) {
              showConnectionState("connecting");
              void openGate(gate, true);
            } else {
              failConnection(new Error(state));
            }
          });
        } else {
          failConnection(new Error(state));
        }
      },
    };
    candidate = examples.isSystem(currentSystem)
      ? examples.createConnection({
          system: currentSystem,
          onState: options.onState,
        })
      : new Connection(options);
    connection = candidate;
    let pendingOperations = 0;
    for (const method of ["command", "exportCollection", "importCollection", "updateFirmware"]) {
      if (typeof candidate[method] !== "function") continue;
      const run = candidate[method].bind(candidate);
      candidate[method] = (...args) =>
        method === "command" && (args[0] === "ADMIN_PING" || args[3]?.background)
          ? run(...args)
          : activity.track(
          method === "exportCollection"
            ? t("מייצא נתונים מהמערכת…", "Exporting system data…")
            : method === "updateFirmware" ? t("מעביר ומאמת עדכון קושחה…","Transferring and verifying firmware…")
            : method === "importCollection"
              ? t("מייבא ומאמת נתונים…", "Importing and verifying data…")
              : /^(ADMIN_(GET_|LIST_).+|ADMIN_PING|ADMIN_RF_GET)$/.test(args[0])
                ? t("טוען נתונים מהמערכת…", "Loading system data…")
                : t(
                    "שולח פעולה וממתין לאישור המערכת…",
                    "Sending the action and waiting for system confirmation…",
                  ),
          async () => {
            pendingOperations++;
            const contents = [
              view.querySelector("#manager-content"),
              view.querySelector("#manager-tabs"),
            ];
            contents.forEach((element) => {
              if (element) element.inert = true;
            });
            try {
              const result = await run(...args);
              if (closed || epoch !== generation || connection !== candidate || failureShown)
                throw new Error("CANCELLED");
              return result;
            } catch (error) {
              if (closed || epoch !== generation || connection !== candidate)
                throw new Error("CANCELLED");
              throw error;
            } finally {
              pendingOperations--;
              if (epoch === generation && connection === candidate)
                contents.forEach((element) => {
                  if (element) element.inert = pendingOperations > 0;
                });
            }
          },
        );
    }
    try {
      await activity.track(
        t(
          "מתחבר למערכת… אפשר לסיים ולחזור בכל רגע.",
          "Connecting to the system… You can end and return at any time.",
        ),
        () => candidate.open(gate),
      );
      if (Date.now() >= deadline) expireAttempt();
      if (epoch !== generation || failureShown) {
        candidate.close();
        return;
      }
      // Read-only channel renewal keeps the current draft, but every new
      // operation must use the replacement authenticated transport. Pending
      // confirmations were cancelled above; uncertain writes are never retried.
      if (preserveView && workspacePanelContext) {
        workspacePanelContext.source = candidate;
        workspacePanelContext.epoch = epoch;
      }
      renderTabs();
      if (!preserveView) await showTab("overview");
      else if (!existingContent?.childElementCount || existingContent.querySelector(".manager-connection-recovery")) await showTab(currentTab);
      else if (currentTab === "auto") await showTab("auto");
      await window.wifigateManagerLoading?.whenStyled(view);
      if (Date.now() >= deadline) expireAttempt();
      if (
        epoch === generation &&
        !failureShown &&
        connection === candidate &&
        candidate.session
      ) {
        workspaceReady = true;
        connectionNotifications.finish(true);
        clearTimeout(workspaceConnectionTimer);
        view.dataset.workspaceReady = "true";
        connectionDialog.complete();
        setManagerControlState(view, examples.isSystem(currentSystem) ? "simulation" : "connected", language);
        say(unsentChange
          ? t("החיבור המאובטח חודש לפני שאישרתם, ולכן השינוי לא נשמר. בדקו את הערכים ושמרו שוב.",
            "The secure connection renewed before you confirmed, so the change was not saved. Check the values and save again.")
          : "");
      }
    } catch (error) {
      if (epoch === generation && !failureShown) {
        connection?.close();
        // A gate that dropped after its poll (for example while rebooting)
        // leaves the relay without an answer before any secure session or
        // command exists. One fresh demand recovers it; later failures show.
        if (!closed && ((attempt === 0 && !candidate.session && error?.message === "RESPONSE_TIMEOUT") ||
            (error?.message === "NO_COMMUNICATION" && canRefreshDiscovery()))) {
          void task(() => openGate(gate, preserveView, 1, deadline));
          return;
        }
        failConnection(error);
      }
    } finally {
      if (epoch === generation) {
        if (existingContent) existingContent.inert = false;
        if (existingTabs) existingTabs.inert = false;
      }
    }
  }
  function showConnectionState(state, detail) {
    setManagerControlState(view, state === "active" ? "loading" : state, language);
    if (state === "error") connectionDialog.fail(detail);
    else connectionDialog.setStage(state === "active" ? "loading" : state);
  }
  function showConnectionRecovery(gate) {
    view.dataset.workspaceReady = "true";
    const content = view.querySelector("#manager-content");
    if (content) {
      delete content.dataset.loading;
      content.setAttribute("aria-busy", "false");
      content.style.removeProperty("min-height");
    }
    workspacePanel?.dispose();
    workspacePanel = undefined;
    workspacePanelContext = undefined;
    csvDialog.cancel();
    dialogs.cancel();
    const card = node("section", undefined, "manager-connection-recovery");
    card.append(
      button(
        t("חיבור מחדש לבקר", "Reconnect to controller"),
        () => openGate(gate),
        true,
      ),
    );
    view.querySelector("#manager-content")?.replaceChildren(card);
  }
  const tabNames = {
    overview: ["סקירה ופתיחה", "Overview & open"],
    users: ["משתמשים", "Users"],
    admins: ["מנהלים", "Administrators"],
    guests: ["אורחים", "Guests"],
    settings: ["הגדרות", "Settings"],
    override: ["עקיפה ידנית", "Manual override"],
    sensor: ["חיישן", "Sensor"],
    rf: ["שלט", "Remote control"],
    auto: ["Auto Open", "Auto Open"],
    events: ["אירועים", "Events"],
    history: ["היסטוריה", "History"],
    firmware: ["עדכון קושחה", "Firmware update"],
    system: ["אחסון", "Storage"],
    qr: ["מדבקת QR Code", "QR Code label"],
    reset: ["איפוס להגדרות יצרן", "Factory reset"],
  };
  let settingsOpen = true;
  function renderTabs() {
    const tabs = view.querySelector("#manager-tabs");
    if (!tabs) return;
    tabs.replaceChildren();
    tabs.classList.remove("wm-expanded");
    const list = node("div", undefined, "wm-tab-list");
    const selected = node("div", undefined, "wm-selected-system");
    const name = node("div");
    name.append(node("bdi", currentSystem.name));
    const organization = profile.organizations?.find(item => item.id === (scope ?? currentSystem.orgId));
    if (organization) name.append(node("small", organization.name));
    selected.append(managerUiIcon(currentSystem.type === "group" ? "systems" : "gate"), name);
    tabs.append(selected);
    list.setAttribute("role", "tablist");
    list.setAttribute("aria-orientation", "vertical");
    tabs.append(list);
    const previousTrail = view.querySelector(".wm-trail");
    const trail = managerBreadcrumb(t("המערכות שלי", "My systems"), currentSystem.name, currentTab === "overview" ? "" : t(...tabNames[currentTab]));
    if (previousTrail) previousTrail.replaceWith(trail);
    else view.querySelector(".manager-workspace-head")?.prepend(trail);
    const sections = {
      overview: t("ניהול המערכת", "System management"),
      users: t("אנשים והרשאות", "People & permissions"),
      events: t("תפעול", "Operations"),
    };
    for (const id of ["overview", "users", "admins", "guests", "auto", "events", "history", "settings", ...technicalTabs].filter(offersTab)) {
      const label = tabNames[id];
      if (sections[id]) list.append(node("span", sections[id], "wm-tab-group"));
      const b = button(t(...label), async () => {
        // A message belongs to the tab it came from.
        if (id !== currentTab) say("");
        await showTab(id);
        const active = view.querySelector(`#manager-tab-${id}`);
        if (currentTab === id && active && !active.inert && active.getClientRects().length) {
          active.focus({ preventScroll: true });
          active.scrollIntoView({ block: "nearest", inline: "nearest" });
        }
        if (currentTab === id && view.isConnected && !active?.getClientRects().length)
          view.querySelector("#manager-content")?.focus();
      });
      b.id = `manager-tab-${id}`;
      if (id === "auto") {
        const icon = node("img", undefined, "manager-auto-open-icon");
        icon.src = "/assets/wifigate_features/auto_open.svg";
        icon.alt = "";
        icon.setAttribute("aria-hidden", "true");
        icon.width = 24;
        icon.height = 20;
        b.prepend(icon);
      } else b.prepend(managerUiIcon(tabIcons[id]));
      if (technicalTabs.includes(id)) b.classList.add("wm-technical");
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", String(id === currentTab));
      b.setAttribute("aria-controls", "manager-content");
      b.tabIndex = id === currentTab ? 0 : -1;
      b.dataset.tab = id;
      b.addEventListener("keydown", event => {
        if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        const entries = [...tabs.querySelectorAll('[role="tab"]')].filter(entry => entry.getClientRects().length);
        const index = entries.indexOf(b);
        const direction = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 :
          (event.key === "ArrowRight" ? 1 : -1) * (localeDirection(language) === "rtl" ? -1 : 1);
        const next = event.key === "Home" ? entries[0] : event.key === "End" ? entries.at(-1) : entries[(index + direction + entries.length) % entries.length];
        entries.forEach(entry => entry.tabIndex = entry === next ? 0 : -1);
        next.focus({ preventScroll: true });
        next.scrollIntoView({ block: "nearest", inline: "nearest" });
      });
      if (id === "settings") {
        // The arrow opens and closes what belongs to Settings. The open tab stays.
        const row = node("div", undefined, "wm-settings-row"), toggle = node("button", undefined, "wm-settings-toggle");
        row.setAttribute("role", "presentation");
        toggle.type = "button";
        toggle.setAttribute("aria-label", t(...label));
        toggle.append(managerUiIcon("chevron"));
        const show = () => {
          toggle.setAttribute("aria-expanded", String(settingsOpen));
          list.classList.toggle("wm-settings-closed", !settingsOpen);
        };
        toggle.addEventListener("click", () => { settingsOpen = !settingsOpen; show(); });
        show();
        row.append(b, toggle);
        list.append(row);
      } else list.append(b);
    }
    addManagerMore(tabs, language);
    view.querySelector("#manager-content")?.setAttribute("aria-labelledby", `manager-tab-${currentTab}`);
  }
  async function showTab(tab, more = false) {
    if (!offersTab(tab)) return;
    const content = view.querySelector("#manager-content");
    if (!content) return renderTab(tab, more);
    if (tab !== currentTab && !more && view.getBoundingClientRect().top < 0) {
      view.querySelector(".manager-workspace-head")?.scrollIntoView({ block: "start" });
    }
    const source = connection, epoch = generation;
    return activity.track(t("טוען נתונים מהמערכת…", "Loading system data…"), async () => {
      content.style.minHeight = `${Math.max(content.getBoundingClientRect().height, 360)}px`;
      content.dataset.loading = "true";
      content.setAttribute("aria-busy", "true");
      const pending = renderTab(tab, more);
      const panelEpoch = tabGeneration;
      try {
        await pending;
      } finally {
        if (!closed && generation === epoch && connection === source && tabGeneration === panelEpoch && content.isConnected) {
          delete content.dataset.loading;
          content.setAttribute("aria-busy", "false");
          content.style.removeProperty("min-height");
        }
      }
    });
  }
  async function renderTab(tab, more = false) {
    if (!connection?.session) throw new Error("DISCONNECTED");
    workspacePanel?.dispose();
    workspacePanel = undefined;
    workspacePanelContext = undefined;
    csvDialog.cancel();
    const panelEpoch = ++tabGeneration;
    currentTab = tab;
    renderTabs();
    const content = view.querySelector("#manager-content");
    if (!content) return;
    content.replaceChildren();
    if (tab === "overview") {
      const source = connection,
        epoch = generation;
      const r = await source.command("ADMIN_GET_OVERVIEW");
      if (
        connection !== source ||
        generation !== epoch ||
        tabGeneration !== panelEpoch ||
        currentTab !== tab ||
        !source.session
      )
        throw new Error("CANCELLED");
      currentData = r.data;
      systemOverview = r.data;
      const maximum = managerMaximumUsers(source.capabilities?.data, r.data);
      updateManagerSelectedGate(view, currentGate, r.data?.systemName, language);
      const overview = renderManagerControlOverview({ content, system: currentSystem, overview: r.data, language,
        limits: {
          users: maximum,
          admins: managerReportedLimit(source.capabilities?.data, "maxAdmins"),
          events: managerReportedLimit(source.capabilities?.data, "maxEvents"),
        },
        appOnly: rollerShutterGate(currentGate),
        openButton: button(t("פתיחה", "Open now"), openGateAction, true),
        detailsButton: button(t("פרטי המערכת", "System details"), () => openSystemDetails({ ...r.data, ...(maximum !== null && maximum !== undefined ? { maxUsers: maximum } : {}) })),
      });
      const current = () => connection === source && generation === epoch && tabGeneration === panelEpoch && Boolean(source.session);
      addManagerSummaries({
        content, language, button, current,
        read: async (cmd, payload) => {
          if (!current()) throw new Error("CANCELLED");
          const result = await source.command(cmd, payload);
          if (!current()) throw new Error("CANCELLED");
          return result.data;
        },
        navigate: showTab, historyAvailable: r.data?.health?.historyAvailable,
      });
      // A held gate ignores normal opening: say so on the overview, as the app
      // shows it on the Settings row. A failed read changes nothing here.
      if (source.capabilities?.data?.features?.includes("GATE_OVERRIDE")) {
        try {
          const held = (await source.command("ADMIN_GET_GATE_OVERRIDE")).data?.override?.mode;
          if (connection === source && generation === epoch && tabGeneration === panelEpoch && currentTab === tab && (held === "FORCE_NO" || held === "FORCE_NC")) {
            const notice = node("div", undefined, "manager-override-notice");
            notice.setAttribute("role", "status");
            notice.dataset.override = held;
            notice.append(node("p", held === "FORCE_NO"
              ? t("המערכת במצב פתוח קבוע. היא תישאר פתוחה עד שתחזירו אותה למצב רגיל.", "The system is held open. It stays open until you return it to normal.")
              : t("המערכת במצב סגור קבוע. פתיחה רגילה לא תפעל עד שתחזירו אותה למצב רגיל.", "The system is held closed. Normal opening will not work until you return it to normal.")));
            notice.append(button(t("לשינוי המצב", "Change the mode"), () => showTab("override")));
            content.prepend(notice);
          }
        } catch {
          // The overview stays as read.
        }
      }
      // Read last and in the background, so opening the gate never waits for it.
      if (r.data?.health?.historyAvailable === true && current())
        void managerGuestsToday({
          clock: r.data.clock ?? source.lastClock,
          read: async (payload) => {
            if (!current()) throw new Error("CANCELLED");
            return (await source.command("ADMIN_LIST_HISTORY", payload, undefined, { background: true })).data;
          },
        }).catch(() => null).then((guests) => { if (current()) overview.showGuests(guests); });
      return;
    }
    if (tab === "guests") {
      renderGuestInvite(content);
      // History replaces what it renders into; the invitation stays above it.
      const activity = node("div", undefined, "manager-guest-activity");
      content.append(activity);
      activity.append(
        node(
          "p",
          t(
            "פעילות האורחים נקראת מהיסטוריית הבקר.",
            "Guest activity is read from the controller's history.",
          ),
          "manager-note",
        ),
      );
      await showRead(
        activity,
        "ADMIN_LIST_HISTORY",
        { dayKey: null, page: { limit: 20, cursor: null } },
        "items",
        false,
      );
      return;
    }
    if (["override", "sensor", "firmware", "reset", "qr"].includes(tab)) {
      const context = { source: connection, epoch: generation, panel: tabGeneration };
      workspacePanelContext = context;
      const current = () => !closed && context === workspacePanelContext && context.source === connection &&
        context.epoch === generation && context.panel === tabGeneration && Boolean(context.source.session);
      // Resolve the active transport at action time, including after a secure
      // session renewal. The panel's unsent values remain on screen.
      const transport = {get session(){return context.source.session;},get capabilities(){return context.source.capabilities;},command:(...args)=>context.source.command(...args)};
      const panel = await renderManagerDeviceControls({ root: content, kind: tab, language, connection: transport,
        confirm: confirmAction, ensureRecent, isCurrent: current, errorText, onRefresh: () => showTab(tab),
        firmwareSource: examples.isSystem(currentSystem) ? null : createManagerFirmwareSource({request:api,gateId:currentGate,isCurrent:current}),
        qrSource: examples.isSystem(currentSystem) ? null : createManagerQrSource({request:api,gateId:currentGate,isCurrent:current}),
        onFactoryReset: async ({ acknowledged }) => {
          if (closed || context.source !== connection || context.epoch !== generation) return;
          stop();
          const title = node("h3", t("הגישה לבקר לאחר איפוס", "Controller access after reset"));
          title.tabIndex = -1;
          const notice = node("p", acknowledged
            ? t("הבקר אישר את בקשת האיפוס. נתוני ה־Wi-Fi, המנהלים וגישת Manager יימחקו. לא ניתן להתחבר אליו מחדש מרחוק עד לרישום מנהל, ייצוא ל־Manager והגדרת Wi-Fi מחדש ליד הבקר.", "The controller accepted reset. Its Wi-Fi networks, administrators and Manager authorization will be erased. Remote reconnection requires local administrator enrollment, export to Manager and Wi-Fi setup near the controller.")
            : t("לא ניתן לוודא אם בקשת האיפוס בוצעה. לא ננסה לשלוח אותה שוב או להתחבר אוטומטית. אם בוצעה, רשתות ה־Wi-Fi, המנהלים וגישת Manager נמחקו; נדרשת בדיקה והגדרה מחדש ליד הבקר.", "Reset outcome could not be verified. The request will not be resent and automatic reconnection is stopped. If applied, Wi-Fi networks, administrators and Manager access were erased; check and set up the controller locally."));
          notice.setAttribute("role", "status");
          view.replaceChildren(title, notice);
          title.focus();
        },
        onFirmwareUpdate: async (prepared,progress) => {
          // Renew an ageing channel before BEGIN; preserve this panel and draft.
          const source = await freshPeopleTransferConnection();
          if (!current()) throw new Error("CANCELLED");
          const gate=currentGate,version=prepared.beginPayload.version,system=currentSystem,epoch=generation;
          if(typeof source.updateFirmware!=="function")throw new Error("UNSUPPORTED");
          const transferStartedAt=performance.now();
          const result=await source.updateFirmware(prepared,progress);
          const transferFinishedAt=performance.now();
          const ownerCurrent=()=>!closed&&currentGate===gate&&currentSystem===system;
          if(!ownerCurrent()||generation!==epoch)throw new Error("CANCELLED");
          const delay=Math.max(4000,Math.min(30000,(Number(result.data?.rebootInMs)||0)+2500));
          await new Promise(resolve=>setTimeout(resolve,delay));
          if(!ownerCurrent()||generation!==epoch)throw new Error("CANCELLED");
          await openGate(gate,true);
          const verificationEpoch=generation,deadline=Date.now()+90000;
          let status;
          do {
            if(!ownerCurrent()||generation!==verificationEpoch||!connection?.session)throw new Error("CANCELLED");
            status=(await connection.command("ADMIN_FOTA_GET_STATUS")).data;
            if(!ownerCurrent()||generation!==verificationEpoch)throw new Error("CANCELLED");
            if(status.firmwareVersion!==version||status.rolledBackVersion===version)throw new Error("FOTA_REBOOT_NOT_VERIFIED");
            if(typeof status.pendingVerify!=="boolean" || (status.rebootPending!==undefined && typeof status.rebootPending!=="boolean"))throw new Error("INVALID_RESPONSE");
            if(status.pendingVerify===false && !status.rebootPending)break;
            await new Promise(resolve=>setTimeout(resolve,1500));
          }while(Date.now()<deadline);
          if(status.pendingVerify || status.rebootPending)throw new Error("FOTA_REBOOT_NOT_VERIFIED");
          const verifiedAt=performance.now();
          const timing={version,downloadMs:Math.round((prepared.managerTiming?.downloadedAt??transferStartedAt)-(prepared.managerTiming?.startedAt??transferStartedAt)),transferMs:Math.round(transferFinishedAt-transferStartedAt),reconnectAndVerifyMs:Math.round(verifiedAt-transferFinishedAt),totalMs:Math.round(verifiedAt-(prepared.managerTiming?.startedAt??transferStartedAt))};
          console.info("Manager FOTA verified",JSON.stringify(timing));
          await showTab("firmware");
          const seconds=Math.ceil(timing.totalMs/1000);
          say(workspaceFormat(language, `העדכון הושלם בתוך ${seconds} שניות. גרסה ${version} אומתה לאחר האתחול.`, "Update complete in {0} seconds. Version {1} verified after restart.", seconds, version));
        } });
      if (current()) workspacePanel = panel; else panel.dispose();
      return;
    }
    if (tab === "history" && !more) {
      // The master switch stays above the days; History replaces only what it renders into.
      const source = connection, epoch = generation, panelEpoch = tabGeneration;
      const current = () => !closed && connection === source && generation === epoch &&
        tabGeneration === panelEpoch && currentTab === "history" && Boolean(source.session);
      await renderManagerHistorySwitch({ root: content, connection: source, language, confirm: confirmAction, isCurrent: current, errorText });
      if (!current()) throw new Error("CANCELLED");
      const records = node("div", undefined, "manager-history-records");
      content.append(records);
      await showRead(records, "ADMIN_LIST_HISTORY", { dayKey: null, page: { limit: 20, cursor: null } }, "items", false);
      placeManagerActions(content, language);
      return;
    }
    const [cmd, items] = tables[tab];
    let payload = {};
    if (["users", "admins", "history"].includes(tab))
      payload = {
        page: { limit: 20, cursor: more ? cursor : null },
        ...(tab === "history" ? { dayKey: null } : { query: "" }),
      };
    await showRead(content, cmd, payload, items, more);
    if (tab === "users" || tab === "admins") {
      renderPeopleActions(content, tab);
      return;
    }
    if (tab === "settings") {
      renderSettings(content);
      return;
    }
    if (tab === "events") renderEventActions(content);
    if (tab === "auto") {
      const area = renderAutoActions(content);
      await renderAutoUsers(area);
      return;
    }
    placeManagerActions(content, language);
  }
  // The gate signs the pass for the administrator behind the Manager
  // delegation; the Manager API seals it into the link the app opens. A sample
  // workspace makes an example link that the app never opens.
  function renderGuestInvite(content) {
    const source = connection, epoch = generation, system = currentSystem, gate = currentGate;
    const current = () => !closed && connection === source && generation === epoch && currentSystem === system && currentGate === gate;
    const simulation = examples.isSystem(system);
    renderManagerGuestInvite(content, {
      language,
      gateName: system?.name || gate,
      supported: Boolean(source.capabilities?.data?.features?.includes("GUEST_PASS_ISSUE")),
      issue: async ({ name, phone, nb, na }) => {
        try {
          const signed = await source.command("ADMIN_ISSUE_GUEST_PASS", { name, nb, na });
          if (!current()) throw new Error("CANCELLED");
          const issuerName = signed.data?.issuerName || undefined;
          if (simulation)
            return { url: `https://wifigate.io/wifigate-link/?ep=v1.demo_${encodeURIComponent(signed.data.gp)}`, name, notBefore: nb, notAfter: na, issuerName };
          const link = await api(`/systems/${encodeURIComponent(gate)}/guest-links`, "POST", {
            gp: signed.data.gp,
            gateName: system.name,
            ...(issuerName ? { inviterName: issuerName } : {}),
            ...(phone ? { phone } : {}),
          });
          if (!current()) throw new Error("CANCELLED");
          return { ...link, issuerName };
        } catch (error) {
          if (error?.message !== "CANCELLED" && error?.message !== "DISCONNECTED") error.guestMessage = errorText(error);
          throw error;
        }
      },
    });
  }
  async function showRead(content, cmd, payload, key, more) {
    const source = connection,
      epoch = generation,
      panelEpoch = tabGeneration,
      tab = currentTab;
    const r = await source.command(cmd, payload);
    if (
      connection !== source ||
      generation !== epoch ||
      tabGeneration !== panelEpoch ||
      currentTab !== tab ||
      !source.session
    )
      throw new Error("CANCELLED");
    currentData = r.data;
    if (cmd === "ADMIN_GET_GATE_CONFIG") return;
    if (cmd === "ADMIN_GET_AUTO_OPEN_CONFIG") {
      return;
    }
    if (cmd === "ADMIN_GET_STORAGE_HEALTH") {
      renderStorageDetails(content, r.data);
      return;
    }
    if (cmd === "ADMIN_RF_GET") {
      renderRemoteDetails(content, r.data);
      return;
    }
    if (cmd === "ADMIN_LIST_EVENTS") {
      return;
    }
    if (cmd === "ADMIN_LIST_HISTORY" && Array.isArray(r.data.days)) {
      if (typeof r.data.noClockDay === "string") historyNoClockDay = r.data.noClockDay;
      renderManagerHistoryDays(content, {
        days: r.data.days, noClockDay: typeof r.data.noClockDay === "string" ? r.data.noClockDay : undefined,
        language, guests: tab === "guests", more, createButton: button,
        systemName: currentSystem?.name || currentGate,
        onDay: day => showRead(content, cmd, { dayKey: day, page: { limit: 20, cursor: null }, ...(tab === "guests" ? { filter: { pr: [3] } } : {}) }, "items", false),
        moreButton: r.data.page?.nextCursor ? button(t("ימים נוספים", "More days"), () =>
          showRead(content, cmd, { dayKey: null, page: { limit: 20, cursor: r.data.page.nextCursor } }, "items", true)) : undefined,
      });
      return;
    }
    const rows = key ? r.data?.[key] : null;
    if (Array.isArray(rows)) {
      currentRows = more ? [...currentRows, ...rows] : rows;
      cursor = r.data.page?.nextCursor ?? r.data.page?.cursor ?? null;
      if (cmd === "ADMIN_LIST_HISTORY") {
        // Intact records the gate's current key cannot read (firmware 10.26.54+).
        const refused = Number(r.data.page?.undecryptable) || 0;
        currentUndecryptable = (more ? currentUndecryptable : 0) + refused;
        const visibleRows = currentRows.filter(row => tab !== "guests" || row[7] === 3);
        renderManagerHistoryRecords(content, {
          rows: visibleRows, language, guests: tab === "guests", day: payload.dayKey,
          noClock: historyNoClockDay !== undefined && String(payload.dayKey) === String(historyNoClockDay),
          systemName: currentSystem?.name || currentGate,
          undecryptable: currentUndecryptable,
          backButton: button(t("חזרה לימים", "Back to days"), () => showTab(tab)),
          exportButton: button(t("ייצוא הנתונים המוצגים", "Export displayed data"), () => exportRows(visibleRows)),
          moreButton: cursor ? button(t("טעינת עוד רשומות", "Load more"), () =>
            showRead(content, cmd, { ...payload, page: { ...payload.page, cursor } }, key, true)) : undefined,
        });
        return;
      } else renderTable(content, currentRows);
      if (cursor) {
        const loadMore = button(t("טעינת עוד רשומות", "Load more"), () =>
            cmd === "ADMIN_LIST_HISTORY"
              ? showRead(
                  content,
                  cmd,
                  { ...payload, page: { ...payload.page, cursor } },
                  key,
                  true,
                )
              : showTab(currentTab, true),
          );
        loadMore.dataset.peopleAction = "more";
        content.append(loadMore);
      }
      const displayed = button(t("ייצוא הנתונים המוצגים", "Export displayed data"), () =>
          exportRows(currentRows),
        );
      displayed.dataset.peopleAction = "displayed";
      content.append(displayed);
    } else {
      currentRows = [];
      renderFacts(content, r.data);
    }
    placeManagerActions(content, language);
  }
  function renderFacts(content, value) {
    const grid = node("dl", undefined, "manager-facts");
    const names = {
      systemName: t("שם מערכת", "System name"),
      firmwareVersion: t("גרסת קושחה", "Firmware version"),
      hardwareType: t("סוג חומרה", "HW Type"),
      maxUsers: t("מספר משתמשים מרבי", "Maximum users"),
      uptimeSec: t("זמן פעילות (שניות)", "Uptime (seconds)"),
      counts: t("כמויות", "Counts"),
      health: t("תקינות", "Health"),
      historyAvailable: t("היסטוריה זמינה", "History available"),
      historyEnabled: t("שמירת היסטוריה", "Keep history"),
      events: t("אירועים", "Events"),
      clock: t("שעון מערכת", "System clock"),
      credentialReplicasHealthy: t(
        "תקינות עותקי הרשאות",
        "Credential replicas healthy",
      ),
      littleFs: t("אחסון פנימי", "Internal storage"),
      sd: t("כרטיס זיכרון", "Memory card"),
      history: t("היסטוריה", "History"),
      mounted: t("מחובר", "Mounted"),
      supported: t("נתמך", "Supported"),
      writable: t("ניתן לכתיבה", "Writable"),
      totalBytes: t("נפח כולל", "Total capacity"),
      usedBytes: t("נפח בשימוש", "Used capacity"),
      freeBytes: t("נפח פנוי", "Free capacity"),
      users: t("משתמשים", "Users"),
      admins: t("מנהלים", "Administrators"),
      firmware: t("קושחה", "Firmware"),
      systemId: t("מזהה מערכת", "System ID"),
      freeHeap: t("זיכרון פנוי", "Free memory"),
      command: t("אופן פתיחה", "Opening method"),
      enabled: t("פעיל", "Enabled"),
      state: t("מצב", "State"),
      revision: t("גרסה", "Revision"),
      ssid: t("רשת אלחוטית", "Wi-Fi network"),
      available: t("זמין", "Available"),
      capacityBytes: t("נפח הכרטיס", "Card capacity"),
      formatCompatible: t("פורמט תואם", "Compatible format"),
      recoveryRequired: t("נדרש שחזור", "Recovery required"),
      count: t("רשומות", "Records"),
      days: t("ימים שמורים", "Days stored"),
      bytes: t("נפח ההיסטוריה", "History size"),
      retentionDays: t("מגבלת ימים (0 = ללא מגבלת ימים)", "Day limit (0 = no day limit)"),
      retentionRecords: t("תקרת רשומות שמורות", "Stored record limit"),
      backend: t("אמצעי אחסון", "Storage backend"),
      dropped: t("רשומות שאבדו מאז האתחול", "Records lost since boot"),
      autoOpenKeys: t("מפתחות Auto Open", "Auto Open keys"),
      rebootCount: t("מספר אתחולים", "Reboot count"),
      memory: t("זיכרון", "Memory"),
      minFreeHeap: t("מינימום זיכרון פנוי מאז האתחול", "Minimum free memory since boot"),
      largestFreeBlock: t("הבלוק הפנוי הגדול ביותר", "Largest free block"),
      failedAllocations: t("כשלי הקצאה", "Allocation failures"),
      resetReason: t("קוד סיבת אתחול", "Reset reason code"),
      coreDumpPresent: t("צילום קריסה שמור", "Saved crash snapshot"),
      taskSnapshotComplete: t("צילום משימות זמין", "Task snapshot available"),
      taskCount: t("משימות פעילות", "Running tasks"),
      taskStacks: t("משימות עם הכי מעט זיכרון מחסנית", "Tasks with the least free stack"),
    };
    const byteKeys = new Set(["bytes", "freeHeap", "minFreeHeap", "largestFreeBlock"]);
    function add(o, prefix = "") {
      const entries = Object.entries(o ?? {});
      const ordered = o?.firmwareVersion !== undefined
        ? [["hardwareType", managerHardwareType(o) ?? "—"], ["firmwareVersion", o.firmwareVersion], ...entries.filter(([key]) => !["hardwareType", "firmwareVersion"].includes(key))]
        : entries;
      for (const [key, v] of ordered) {
        if (/secret|credential|private|password|passphrase|flashVariantMb|boardMb|targetChip|cpuModel|processorModel/i.test(key))
          continue;
        if (v && typeof v === "object" && !Array.isArray(v)) {
          add(v, prefix + (names[key] ?? key) + " · ");
          continue;
        }
        grid.append(
          node("dt", prefix + (names[key] ?? key)),
          node(
            "dd",
            (/Bytes$/.test(key) || byteKeys.has(key)) && typeof v === "number"
              ? formatManagerBytes(v, language)
              : key === "taskStacks" && Array.isArray(v)
              ? v.map((task) => `${task?.name ?? "?"}: ${formatManagerBytes(Number(task?.freeStackBytes) || 0, language)}`).join(", ") || t("אין", "None")
              : typeof v === "boolean"
              ? v
                ? t("כן", "Yes")
                : t("לא", "No")
              : Array.isArray(v)
                ? v.length
                : String(v ?? t("לא זמין", "Unavailable")),
          ),
        );
      }
    }
    add(value);
    content.append(grid);
  }
  function renderTable(content, rows) {
    if (!rows.length) {
      content.append(
        node("p", t("אין רשומות.", "No records."), "manager-empty"),
      );
      return;
    }
    const columns = [
      ...new Set(rows.flatMap((row) => Object.keys(row))),
    ].filter(
      (k) => !["secret", "key", "credentialNonce", "credential"].includes(k),
    );
    const wrap = node("div", undefined, "manager-table-wrap"),
      table = node("table", undefined, "manager-table"),
      head = node("tr");
    const names = {
      name: t("שם", "Name"),
      email: t("אימייל", "Email"),
      countryCode: t("קידומת", "Country code"),
      localNumber: t("טלפון", "Phone"),
      floorNumber: t("קומה", "Floor"),
      apartmentNumber: t("דירה", "Apartment"),
      parkingNumber: t("חניה", "Parking"),
    };
    for (const k of columns) head.append(node("th", names[k] ?? k));
    const thead = node("thead");
    thead.append(head);
    const tbody = node("tbody");
    const people = currentTab === "users" || currentTab === "admins";
    if (people) head.append(node("th", t("פעולות", "Actions")));
    for (const r of rows) {
      const tr = node("tr");
      for (const k of columns)
        tr.append(
          node(
            "td",
            typeof r[k] === "object"
              ? JSON.stringify(r[k])
              : String(r[k] ?? ""),
          ),
        );
      if (people) {
        const actions = node("td");
        actions.append(
          button(t("עריכה", "Edit"), () => {
            const f = content.querySelector("[data-people-form]");
            // The phone is the record's key on the gate: editing keeps it, as
            // in the app, so a changed phone never leaves a second record.
            f.dataset.editingPhone = `${r.countryCode}|${r.localNumber}`;
            f.elements.countryCode.readOnly = true;
            f.elements.localNumber.readOnly = true;
            for (const key of [
              "countryCode",
              "localNumber",
              "name",
              "email",
              "floorNumber",
              "apartmentNumber",
              "parkingNumber",
            ])
              f.elements[key].value =
                r[key] ??
                (key.endsWith("Number") && key !== "localNumber" ? 0 : "");
            f.closest(".manager-people-editor")?.openEditor(currentTab === "users"
              ? t("עריכת משתמש", "Edit user") : t("עריכת מנהל", "Edit administrator"), true);
          }),
          button(t("מחיקה", "Delete"), async () => {
            if (
              !(await confirmAction(
                workspaceFormat(language, `למחוק את ${r.name} מהבקר?`, "Delete {0} from the controller?", r.name),
              ))
            )
              return;
            await connection.command(
              currentTab === "users"
                ? "ADMIN_DELETE_USER"
                : "ADMIN_DELETE_ADMIN",
              {
                countryCode: r.countryCode,
                localNumber: r.localNumber,
                expectedRevision: currentData.revision,
              },
            );
            await showTab(currentTab);
          }),
        );
        tr.append(actions);
      }
      tbody.append(tr);
    }
    table.append(thead, tbody);
    wrap.append(table);
    content.append(wrap);
  }
  function downloadCsv(csv) {
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const a = node("a");
    a.href = url;
    a.download = `WIFIGATE-${currentGate}-${currentTab}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function exportRows(rows) {
    if (["users", "admins"].includes(currentTab)) {
      downloadCsv(encodeManagerCsv(rows));
      return;
    }
    const columns = [
      "slot",
      "utc",
      "tz",
      "uptime",
      "boot",
      "event",
      "source",
      "principal",
      "result",
      "reason",
      "gateCommand",
      "dualRole",
      "detail",
      "name",
      "phone",
      "issuer",
    ];
    const cell = (value) =>
      '"' +
      String(value ?? "")
        .replace(/^[=+\-@\t\r]/, "'$&")
        .replaceAll('"', '""') +
      '"';
    downloadCsv(
      "\ufeff" +
        [
          columns.map(cell).join(","),
          ...rows.map((row) => row.map(cell).join(",")),
        ].join("\r\n"),
    );
  }
  // A Roller Shutter, or one of its two sides inside a Gate or a Group, runs
  // only in the app (Safety and a finger hold): no remote Open from here. The
  // rest of the remote workspace (history, settings, network) stays.
  function rollerShutterGate(gate) {
    return isRollerShutter(currentSystem) ||
      [currentSystem, ...systems, ...managerExampleSystems].some((system) =>
        rollerShutterSides(system).includes(gate));
  }
  async function openGateAction() {
    if (rollerShutterGate(currentGate)) {
      say(t(rollerShutterAppOnlyText("he"), rollerShutterAppOnlyText("en")));
      return;
    }
    if (!connection?.session || gateActionDialog.active) return;
    const source = connection, epoch = generation, system = currentSystem, gate = currentGate;
    const current = () => !closed && connection === source && generation === epoch && currentSystem === system && currentGate === gate;
    const simulation = examples.isSystem(system);
    const operation = gateActionDialog.open({ systemName: system.name, system, gate, simulation });
    let sent = false;
    try {
      const result = await source.command("ADMIN_GET_GATE_CONFIG");
      if (!current() || !operation.active) return;
      const expected = result?.data?.config?.command;
      if (!(typeof expected === "string" && expected.length) && !Number.isInteger(expected)) throw new Error("RESPONSE_MISMATCH");
      const choice = await operation.confirm({ toggle: expected === "TOGGLE" || expected === 3 });
      if (!choice || !current() || !operation.active) return;
      operation.wait();
      sent = true;
      // This resolves only after the authenticated, sequence-matched firmware
      // response is decoded and its command and OK status are checked.
      await source.command("ADMIN_REMOTE_OPEN", {
        mode: "METHOD",
        ...(choice.state ? { state: choice.state } : {}),
        expectedGateCommand: expected,
      });
      if (!current() || !operation.active) return;
      operation.success();
      say(simulation
        ? t("הפעולה בוצעה בסימולציה. לא הופעלה מערכת אמיתית.", "Action completed in the simulation. No real system was activated.")
        : t("הבקר אישר את הפעולה.", "The controller confirmed the action."), false, "success");
    } catch (error) {
      if (!current() || !operation.active) return;
      const refusals = {
        OVERRIDE_FORCE_NC: t("המערכת במצב סגור קבוע ואינה מאפשרת פתיחה מרחוק.", "The system is held closed and does not allow remote opening."),
        OVERRIDE_FORCE_NO: t("המערכת במצב פתוח קבוע ואינה מאפשרת את הפעולה.", "The system is held open and does not allow this action."),
        EVENT_ACTIVE: t("אירוע מתוזמן פעיל כרגע ומונע את הפעולה.", "An active scheduled event prevents this action."),
        SENSOR_INACTIVE: t("מצב החיישן אינו מאפשר את הפעולה כרגע.", "The sensor state does not allow this action right now."),
        REMOTE_OPEN_RATE_LIMITED: t("נשלחו בקשות פתיחה בתדירות גבוהה מדי. המתינו לפני ניסיון נוסף.", "Opening requests were sent too frequently. Wait before trying again."),
      };
      // The gate sends the refusal as a gate message number; older firmware
      // sent its text. 100 is a busy gate (also too many remote openings).
      const byNumber = { 100: t("הבקר עסוק כרגע או שנשלחו יותר מדי בקשות פתיחה. המתינו רגע ונסו שוב.", "The controller is busy or too many opening requests were sent. Wait a moment and try again."), 102: refusals.OVERRIDE_FORCE_NC, 103: refusals.OVERRIDE_FORCE_NO, 1215: refusals.SENSOR_INACTIVE, 1301: refusals.EVENT_ACTIVE };
      const refusal = Object.hasOwn(refusals, error.reason) ? refusals[error.reason]
        : error.firmwareRefusal && Object.hasOwn(byNumber, error.reasonCode) ? byNumber[error.reasonCode] : null;
      operation.fail({
        sent,
        uncertain: sent && !simulation && !error.firmwareRefusal && error.message !== "BUSY",
        message: refusal || errorText(error),
      });
    } finally {
      if (!current()) operation.close();
    }
  }
  async function freshPeopleTransferConnection() {
    const source = connection, gate = currentGate, tab = currentTab, system = currentSystem;
    // A full collection may take minutes. Renew before BEGIN while no data
    // transfer or confirmation exists; keep the existing hard session limit.
    if (typeof source?.remainingSessionMs === "function" && source.remainingSessionMs() < 240000) {
      if (source.transfer || (source.busy && source.pendingCommand !== "ADMIN_PING")) throw new Error("BUSY");
      await openGate(gate, true);
      if (closed || connection === source || connection?.closed || !connection?.session ||
          currentGate !== gate || currentTab !== tab || currentSystem !== system) throw new Error("CANCELLED");
    }
    return connection;
  }
  function renderPeopleActions(content, tab) {
    const collection = tab === "users" ? "USERS" : "ADMINS";
    if (cursor) {
      const loadAll = button(tab === "users" ? t("טעינת כל המשתמשים", "Load all users") : t("טעינת כל המנהלים", "Load all administrators"), async () => {
        const source = await freshPeopleTransferConnection(), epoch = generation, panel = tabGeneration;
        const rows = await source.exportCollection(collection);
        if (closed || connection !== source || generation !== epoch || tabGeneration !== panel || !source.session) return;
        // Bulk export returns canonical seven-column import tuples; paged
        // fallback returns profile objects. The table and edit actions use
        // named fields in both cases.
        currentRows = rows.map(row => {
          if (!Array.isArray(row)) return row;
          if (row.length !== managerColumns.length) throw new Error("INVALID_EXPORT");
          return Object.fromEntries(managerColumns.map((key, index) => [key, row[index]]));
        });
        cursor = null;
        content.replaceChildren();
        renderTable(content, currentRows);
        const displayed = button(t("ייצוא הנתונים המוצגים", "Export displayed data"), () => exportRows(currentRows));
        displayed.dataset.peopleAction = "displayed";
        content.append(displayed);
        renderPeopleActions(content, tab);
      });
      loadAll.dataset.peopleAction = "load-all";
      content.append(loadAll);
    }
    content.append(
      button(t("ייצוא כל הרשומות", "Export all records"), async () => {
        const source = await freshPeopleTransferConnection();
        const rows = await source.exportCollection(collection, (bytes) =>
          say(workspaceFormat(language, `התקבלו ${bytes} בתים…`, "Received {0} bytes…", bytes)),
        );
        downloadCsv(encodeManagerCsv(rows));
        say(rows.paged
          ? workspaceFormat(language, `יוצאו ${rows.length} רשומות מהרשימה בבקר.`, "Exported {0} records from the controller's list.", rows.length)
          : t("הייצוא אומת מול הבקר.", "Export verified against the controller."));
      }),
    );
    content.lastElementChild.dataset.peopleAction = "all";
    content.append(button(t("ייבוא CSV", "Import CSV"), async () => {
      const source = await freshPeopleTransferConnection(), epoch = generation, panel = tabGeneration;
      const alive = () => source === connection && epoch === generation && panel === tabGeneration && source.session && !closed;
      const result = await csvDialog.open({
        collection,
        capacity: source.capabilities?.data?.limits?.[tab === "users" ? "maxUsers" : "maxAdmins"],
        systemName: currentSystem.name,
        onImport: async ({ mode, rows, confirmCommit, onProgress }) => {
          if (!alive()) throw new Error("CANCELLED");
          const revision = (await source.command(tab === "users" ? "ADMIN_LIST_USERS" : "ADMIN_LIST_ADMINS", { page: { cursor: null, limit: 1 }, query: "" })).data.revision;
          if (!alive()) throw new Error("CANCELLED");
          return source.importCollection(collection, mode, rows, revision,
            value => alive() ? confirmCommit(value) : false, onProgress);
        },
      });
      if (!alive()) return;
      if (!result.cancelled) await showTab(tab);
    }));
    content.lastElementChild.dataset.peopleAction = "import";
    content.append(
      form(
        [
          ["countryCode", t("קידומת מדינה", "Country code")],
          ["localNumber", t("מספר מקומי", "Local number")],
          ["name", t("שם", "Name")],
          ["email", t("אימייל", "Email"), "email"],
          ["floorNumber", t("קומה", "Floor"), "number"],
          ["apartmentNumber", t("דירה", "Apartment"), "number"],
          ["parkingNumber", t("חניה", "Parking"), "number"],
        ],
        t("הוספה / עדכון", "Add / update"),
        async (v) => {
          // The gate saves by phone number: adding a phone that already exists
          // would silently replace that person. Adding checks the gate first.
          const editingPhone = content.querySelector("[data-people-form]")?.dataset.editingPhone;
          if (!editingPhone) {
            // An exact read by phone (the gate normalizes leading zeros the
            // same way it saves): only NOT_FOUND lets a new person through.
            let exists = true;
            try {
              await connection.command(tab === "users" ? "ADMIN_GET_USER" : "ADMIN_GET_ADMIN", {
                countryCode: String(v.countryCode ?? "").trim(),
                localNumber: String(v.localNumber ?? "").trim(),
              });
            } catch (error) {
              if ((error?.code ?? error?.message) !== "NOT_FOUND") throw error;
              exists = false;
            }
            if (exists) throw new Error(tab === "users" ? "DUPLICATE_USER_PHONE" : "DUPLICATE_ADMIN_PHONE");
          }
          if (!(await confirmAction(t("לשמור בבקר?", "Save on the controller?"))))
            return;
          await connection.command(
            tab === "users" ? "ADMIN_UPSERT_USER" : "ADMIN_UPSERT_ADMIN",
            {
              ...v,
              floorNumber: Number(v.floorNumber),
              apartmentNumber: Number(v.apartmentNumber),
              parkingNumber: Number(v.parkingNumber),
              expectedRevision: currentData.revision,
            },
          );
          await showTab(tab);
        },
      ),
    );
    const editor = content.querySelector("form");
    editor.dataset.peopleForm = "true";
    editor.elements.email.required = true;
    for (const key of ["floorNumber", "apartmentNumber", "parkingNumber"]) {
      // A new person starts with blank cells. An omitted location is sent
      // as the existing numeric zero. Editing still displays stored values.
      editor.elements[key].required = false;
      editor.elements[key].dir = "ltr";
      editor.elements[key].min = key === "floorNumber" ? "-32768" : "0";
      editor.elements[key].max =
        key === "parkingNumber" ? "4294967295" : "65535";
    }
    for (const key of ["countryCode", "localNumber"]) {
      editor.elements[key].type = "tel";
      editor.elements[key].inputMode = "numeric";
      editor.elements[key].dir = "ltr";
    }
    // The gate stores names of 1..20 characters.
    editor.elements.name.maxLength = 20;
    // E.164: calling codes never start with 0, and the whole number has at most 15 digits.
    editor.elements.countryCode.pattern = "[1-9][0-9]{0,2}";
    editor.elements.countryCode.maxLength = 3;
    editor.elements.localNumber.pattern = "[0-9]{4,15}";
    editor.elements.localNumber.maxLength = 15;
    for (const [key, message] of [
      ["countryCode", t("קידומת מדינה: 1–3 ספרות שאינן מתחילות ב־0, למשל 972.", "Country code: 1–3 digits not starting with 0, for example 972.")],
      ["localNumber", t("מספר מקומי: 4–15 ספרות, בלי קידומת המדינה.", "Local number: 4–15 digits, without the country code.")],
    ]) {
      const input = editor.elements[key];
      input.title = message;
      input.addEventListener("input", () => input.setCustomValidity(""));
      input.addEventListener("invalid", () => input.setCustomValidity(input.validity.patternMismatch ? message : ""));
    }
    editor.elements.countryCode.placeholder = "972";
    editor.elements.localNumber.placeholder = "501234567";
    editor.elements.email.dir = "ltr";
    organizeManagerPeople(content, {
      language, tab, rows: currentRows, editor, status,
      count: systemOverview?.counts?.[tab],
      capacity: connection.capabilities?.data?.limits?.[tab === "users" ? "maxUsers" : "maxAdmins"],
      gateName: systemOverview?.systemName || currentSystem.name,
    });
  }
  function renderSettings(content) {
    const context = { source: connection, epoch: generation, panel: tabGeneration };
    workspacePanelContext = context;
    const alive = () => context === workspacePanelContext && context.source === connection && context.epoch === generation && context.panel === tabGeneration && context.source.session && !closed;
    workspacePanel = renderManagerSettings({
      root: content, language, config: currentData.config, revision: currentData.revision,
      commandLocked: currentSystem.type === "dual-control", rollerShutter: isRollerShutter(currentSystem), confirm: confirmAction, errorText, isCurrent: alive,
      onSave: async payload => {
        if (!alive()) throw new Error("CANCELLED");
        const source = context.source;
        await source.command("ADMIN_SET_GATE_CONFIG", payload);
        if (alive() && source === context.source) { await showTab("settings"); say(t("ההגדרות נשמרו בבקר.", "Settings saved on the controller."), false, "success"); }
      },
    });
    // System clock: the last card of Settings, as in the app.
    renderManagerSystemClock({ root: content, language, connection: context.source, confirm: confirmAction, errorText, isCurrent: alive });
    managerSettingsLinks({ content, tabNames, t, button, navigate: showTab, offers: offersTab });
  }
  function renderEventActions(content) {
    const context = { source: connection, epoch: generation, panel: tabGeneration };
    workspacePanelContext = context;
    const alive = () => context === workspacePanelContext && context.source === connection && context.epoch === generation && context.panel === tabGeneration && context.source.session && !closed;
    workspacePanel = createManagerEvents({
      root: content, language, table: currentData, maxEvents: connection.capabilities?.data?.limits?.maxEvents,
      clock: systemOverview?.clock, confirm: confirmAction, errorText, isCurrent: alive,
      command: async (name, payload) => {
        if (!alive()) throw new Error("CANCELLED");
        const source = context.source;
        const result = await source.command(name, payload);
        if (!alive() || source !== context.source) throw new Error("CANCELLED");
        return result;
      },
      onTableChanged: table => { if (alive()) currentData = table; },
    });
  }
  function detailCard(title, description, facts) {
    const card = node("section", undefined, "manager-device-card");
    card.append(node("h3", title));
    if (description) card.append(node("p", description, "manager-supporting-copy"));
    const list = node("dl", undefined, "manager-device-facts");
    for (const [label, value] of facts) {
      const term = node("dd", value ?? t("לא דווח על ידי המערכת", "Not reported by the system"));
      if (typeof value === "string" && /^(?:0x|[\d.,]+ (?:B|KB|MB|GB|TB)$)/.test(value)) term.dir = "ltr";
      list.append(node("dt", label), term);
    }
    card.append(list); return card;
  }
  function renderRemoteDetails(content, data) {
    content.append(createManagerSectionHeading({title:t("שלט", "Remote control"),description:t("פרטי השלט שנלמד ונשמר במערכת.", "Details of the remote learned and saved on the system."),icon:"remote"}));
    const remote = managerRfDetails(data);
    const card = node("section", undefined, "manager-device-card manager-remote-card");
    card.dataset.remoteState = remote.present === true ? "saved" : remote.present === false ? "empty" : "unknown";
    const illustration = node("div", undefined, "manager-remote-illustration");
    const icon = node("img"); icon.src = "/assets/wifigate_features/digital_rf_remote_learning.svg";
    icon.alt = ""; icon.width = 128; icon.height = 128;
    illustration.setAttribute("aria-hidden", "true"); illustration.append(icon);
    const body = node("div", undefined, "manager-remote-body");
    body.append(node("h3", t("השלט השמור במערכת", "Saved remote")));
    const facts = node("dl", undefined, "manager-remote-facts");
    facts.append(node("dt", t("מצב השלט", "Remote status")), node("dd",
      remote.present === true ? t("קיים שלט שמור", "Remote saved") : remote.present === false ? t("לא נשמר שלט", "No remote saved") : t("המצב אינו זמין", "Status unavailable"), "manager-remote-status"));
    if (remote.present === true) {
      const code = node("dd", undefined, "manager-remote-code");
      if (remote.code) {
        const value = node("code", remote.code); value.dir = "ltr"; code.append(value);
      } else code.append(node("span", t("לא דווח על ידי המערכת", "Not reported by the system")));
      facts.append(node("dt", t("הקוד שנלמד", "Learned code")), code);
    }
    body.append(facts);
    card.append(illustration, body); content.append(card);
    content.dataset.remoteReadOnly = "true";
  }
  function renderStorageDetails(content, data) {
    content.append(createManagerSectionHeading({title:t("המערכת והאחסון", "System & storage"),description:t("מצב האחסון ופרטי המערכת כפי שדווחו על ידה.", "Storage status and details reported by the system."),icon:"app"}));
    // Internal storage and the limits the system reports, in one place.
    const limits = connection?.capabilities?.data?.limits ?? {};
    const littleFs = data?.littleFs ?? {};
    const history = data?.history ?? {};
    const count = (value) => (Number.isFinite(Number(value)) && value !== null && value !== "" ? Number(value).toLocaleString(language) : null);
    const cards = node("div", undefined, "manager-storage-cards");
    content.append(cards);
    const internalFacts = [
      [t("אמצעי אחסון", "Storage"), history.backend ? String(history.backend).replace(/^LITTLEFS$/i, "LittleFS") : littleFs.mounted === true ? "LittleFS" : null],
      [t("נפח פנימי", "Internal capacity"), count(littleFs.totalBytes) === null ? null : formatManagerBytes(littleFs.totalBytes, language)],
      [t("בשימוש", "Used"), count(littleFs.usedBytes) === null ? null : formatManagerBytes(littleFs.usedBytes, language)],
      [t("תקרת רשומות היסטוריה", "History record limit"), count(history.retentionRecords)],
      [t("משתמשים לכל היותר", "Maximum users"), count(limits.maxUsers)],
      [t("מנהלים לכל היותר", "Maximum administrators"), count(limits.maxAdmins)],
      [t("אירועים לכל היותר", "Maximum events"), count(limits.maxEvents)],
    ].filter(([, value]) => value !== null && value !== undefined && value !== "");
    if (internalFacts.length)
      cards.append(detailCard(t("אחסון פנימי ומגבלות", "Internal storage and limits"), t("הנפח והמגבלות כפי שהמערכת מדווחת עליהם.", "Capacity and limits as reported by the system."), internalFacts));
    if (Number(littleFs.totalBytes) > 0 && littleFs.usedBytes != null && Number(littleFs.usedBytes) >= 0 && Number(littleFs.usedBytes) <= Number(littleFs.totalBytes)) {
      const pct = Math.round(100 * littleFs.usedBytes / littleFs.totalBytes);
      const ring = node("strong", `${pct}%`, "manager-storage-gauge");
      ring.style.setProperty("--wm-usage", `${pct}%`);
      cards.firstElementChild?.querySelector("dl")?.before(ring);
    }
    const sd = managerSdDetails(data, language);
    const state = sd.supported === false ? t("כרטיס SD אינו נתמך במערכת זו", "SD cards are not supported by this system")
      : sd.mounted === true ? t("כרטיס מחובר וזמין", "Card mounted and available")
      : sd.mounted === false ? t("כרטיס SD אינו זמין", "SD card unavailable") : t("מצב הכרטיס לא דווח", "Card status not reported");
    const facts = [[t("מצב הכרטיס", "Card status"), state]];
    if (sd.supported !== false) facts.push(
      [t("תקינות הפורמט", "Format compatibility"), sd.format === "compatible" ? t("פורמט תואם למערכת", "Compatible with the system") : sd.format === "incompatible" ? t("פורמט אינו תואם", "Incompatible format") : t("לא ניתן לאמת את הפורמט", "Format could not be verified")],
      [t("נפח כרטיס SD", "SD card capacity"), sd.capacity],
      [t("נפח כולל לקבצים", "Filesystem capacity"), sd.total],
      [t("בשימוש", "Used"), sd.used], [t("פנוי", "Free space"), sd.free]);
    const sdCard = detailCard("SD Card", t("נתוני הכרטיס נפרדים מהאחסון הפנימי של המערכת.", "Card information is separate from the system's internal storage."), facts);
    sdCard.dataset.storage = "sd";
    cards.append(sdCard);
    const { sd: ignored, ...internal } = data ?? {};
    const other = node("details", undefined, "manager-storage-more");
    other.append(node("summary", t("נתוני מערכת נוספים", "More system information")));
    renderFacts(other, internal); content.append(other);
  }
  async function renderAutoUsers(content) {
    const source = connection, epoch = generation, panel = tabGeneration;
    const alive = () => source === connection && epoch === generation && panel === tabGeneration && source.session && !closed;
    const section = node("section", undefined, "manager-device-card manager-auto-users");
    section.append(node("h3", t("משתמשי Auto Open", "Auto Open users")));
    content.append(section);
    if (!source.capabilities?.data?.features?.includes("AUTO_OPEN_USERS")) {
      section.append(node("p", t("הצגת המשתמשים הרשומים דורשת קושחה שתומכת ברשימת Auto Open. הרשאות רגילות אינן מעידות על רישום ל־Auto Open.", "Displaying enrolled users requires firmware with Auto Open list support. Regular access does not imply Auto Open enrollment."), "manager-supporting-copy"));
      return;
    }
    section.append(node("p", t("משתמשים שנרשמו בפועל לפתיחה אוטומטית במערכת זו.", "Users actually enrolled for automatic opening on this system."), "manager-supporting-copy"));
    const filter = node("div", undefined, "manager-auto-filter");
    const label = node("label", t("חיפוש במשתמשים שנטענו", "Search loaded users"));
    const search = node("input"); search.type = "search"; search.placeholder = t("שם או טלפון", "Name or phone"); search.autocomplete = "off";
    label.append(search);
    const count = node("p", "", "manager-auto-count"); count.setAttribute("role", "status");
    filter.append(label, count);
    const list = node("div", undefined, "manager-auto-user-list"), state = node("p", "", "manager-supporting-copy manager-auto-load-state");
    state.setAttribute("role", "status");
    const empty = node("p", t("אין התאמות במשתמשים שנטענו. נסו שם או טלפון אחר.", "No matches in the loaded users. Try another name or phone."), "manager-auto-no-matches"); empty.hidden = true;
    const seen = new Set(), identities = new Set(); let next = null, loaded = 0;
    const more = button(t("משתמשים נוספים", "More users"), () => load(next));
    const all = button(t("טעינת כל משתמשי Auto Open", "Load all Auto Open users"), async () => {
      all.disabled = true;
      try { while (alive() && next) { if (!(await load(next))) break; } }
      finally { all.disabled = false; }
    });
    more.classList.add("manager-auto-more");
    section.append(filter, state, list, empty, more, all); more.hidden = all.hidden = true;
    function filterUsers() {
      const query = search.value.trim().toLocaleLowerCase(); let visible = 0;
      for (const row of list.children) { row.hidden = !row.dataset.search.includes(query); if (!row.hidden) visible++; }
      count.textContent = query ? workspaceFormat(language, `${visible} מתוך ${loaded} משתמשים שנטענו`, "{0} of {1} loaded users", visible, loaded) : loaded === 1 ? t("משתמש אחד נטען", "1 user loaded") : workspaceFormat(language, `${loaded} משתמשים שנטענו`, "{0} users loaded", loaded);
      empty.hidden = !query || visible > 0;
    }
    search.addEventListener("input", filterUsers);
    async function load(after) {
      if (!alive()) return;
      state.textContent = t("טוען משתמשי Auto Open…", "Loading Auto Open users…");
      state.setAttribute("role", "status");
      more.disabled = true;
      try {
        const result = await source.command("ADMIN_LIST_AUTO_OPEN_USERS", { page: { cursor: after, limit: 10 } });
        if (!alive()) return;
        if (!Array.isArray(result.data?.items)) throw new Error("INVALID_RESPONSE");
        for (const person of result.data.items) {
          const identity = person.countryCode && person.localNumber ? `${person.countryCode}:${person.localNumber}` : null;
          if (identity && identities.has(identity)) continue;
          if (identity) identities.add(identity);
          list.append(createManagerAutoPerson(person, language)); loaded++;
        }
        next = result.data.page?.nextCursor ?? null;
        if (next && seen.has(next)) throw new Error("LIST_LIMIT");
        if (next) seen.add(next);
        more.hidden = all.hidden = !next;
        more.textContent = t("משתמשים נוספים", "More users");
        filterUsers();
        state.textContent = loaded ? "" : next ? t("אפשר להמשיך לטעון את הרשימה.", "Continue loading the list.") : t("אין משתמשים הרשומים ל־Auto Open במערכת זו.", "No users are enrolled for Auto Open on this system.");
        return true;
      } catch (error) {
        if (!alive()) return;
        if ((error.code ?? error.message) === "STALE_CURSOR") {
          list.replaceChildren(); loaded = 0; next = null; seen.clear(); identities.clear(); filterUsers();
          state.textContent = t("רשימת Auto Open השתנתה במערכת. טענו אותה מחדש.", "Auto Open enrollment changed on the system. Reload the list.");
        } else state.textContent = errorText(error);
        state.setAttribute("role", "alert");
        more.hidden = false; more.textContent = t("ניסיון נוסף", "Try again");
      } finally { more.disabled = false; }
    }
    await load(null);
  }
  function renderAutoActions(content) {
    const data = currentData;
    const area = node("section", undefined, "manager-auto-workspace");
    const enabled = data?.config?.enabled;
    const action = typeof enabled === "boolean" ? button(enabled ? t("כיבוי Auto Open", "Disable Auto Open") : t("הפעלת Auto Open", "Enable Auto Open"), async () => {
      if (!(await confirmAction(enabled ? t("לכבות את Auto Open בבקר?", "Turn off Auto Open on the controller?") : t("להפעיל את Auto Open בבקר?", "Turn on Auto Open on the controller?")))) return;
      await connection.command("ADMIN_SET_AUTO_OPEN_CONFIG", { ...data.config, enabled: !enabled, expectedRevision: data.revision });
      await showTab("auto");
    }, !enabled) : undefined;
    area.append(createManagerAutoStatus({ config: data?.config, language, action }));
    content.append(area);
    return area;
  }
  function pauseForBackground() {
    if (closed || !currentSystem || !view.querySelector("#manager-content")) return;
    const system = currentSystem;
    const gate = system.systemIds.includes(currentGate) ? currentGate : system.systemIds[0];
    stop();
    view.querySelector("#manager-tabs")?.replaceChildren();
    showConnectionRecovery(gate);
    interruptedConnection = { system, gate, epoch: generation };
  }
  function resumeFromBackground() {
    if (document.hidden || closed || !interruptedConnection) return;
    const interruption = interruptedConnection;
    interruptedConnection = undefined;
    if (interruption.epoch !== generation || interruption.system !== currentSystem || !view.querySelector("#manager-content")) return;
    const returnFromInterruption = () => {
      if (!closed && interruption.epoch === generation) void task(workspaceReturn);
    };
    connectionDialog.open({
      systemName: currentSystem.name,
      gate: interruption.gate,
      returnFocus: view.querySelector(".manager-workspace-head h3"),
      onCancel: returnFromInterruption,
      onDismiss: returnFromInterruption,
      onRetry: () => { if (!closed && interruption.epoch === generation) void task(() => openGate(interruption.gate)); },
    });
    activity.pause(true);
    connectionDialog.fail(managerConnectionError("CONNECTION_PAUSED", language, true));
  }
  const visibilityChanged = () => { if (!document.hidden) resumeFromBackground(); };
  document.addEventListener("visibilitychange", visibilityChanged);
  window.addEventListener("pagehide", pauseForBackground);
  window.addEventListener("pageshow", resumeFromBackground);
  const ready = task(async () => {
    try {
      await refreshProfile();
      if (closed) return;
      await changeManagement(managementMode, false);
    } finally {
      initializing = false;
    }
  });
  return {
    ready,
    setManagement: (enabled) => {
      if (!profile) {
        managementMode = enabled;
        return Promise.resolve();
      }
      return task(() => changeManagement(enabled, false));
    },
    close() {
      closed = true;
      connectionNotifications.destroy();
      document.removeEventListener("visibilitychange", visibilityChanged);
      window.removeEventListener("pagehide", pauseForBackground);
      window.removeEventListener("pageshow", resumeFromBackground);
      organizationPicker?.destroy();
      organizationIdentities.clear();
      stop();
      activity.close();
      examples.close();
      root.replaceChildren();
    },
  };
}
