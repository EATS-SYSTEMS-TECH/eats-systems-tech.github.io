import { getLinkedInConnection, changeLinkedInConnection } from "./api/index.js?v=20261224linkedin1";

const callbackUrl = "https://wifigate.io/dashboard/social-media/linkedin-callback/";
const organizationScopes = ["w_organization_social", "r_organization_social", "rw_organization_admin"];

export function mountLinkedInConnection(container, user, copy, publishingEnabled, onState) {
  const section = document.createElement("section");
  const title = document.createElement("h2");
  title.textContent = copy("עמוד החברה ב־LinkedIn", "LinkedIn company Page");
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  const actions = document.createElement("div");
  section.append(title, status, actions);
  container.replaceChildren(section);
  let current;
  let cancelConsent;

  function button(label, action) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", action);
    actions.append(button);
  }
  function message(label, state) {
    actions.replaceChildren();
    status.textContent = label;
    onState(state);
  }
  function render(problem) {
    if (!section.isConnected) return;
    if (current?.account !== "WIFIGATE" || !Number.isSafeInteger(current.version)) {
      message(problem || copy("לא ניתן לאמת את עמוד החברה WIFIGATE.", "Could not verify the WIFIGATE company Page."));
      return button(copy("טעינה מחדש", "Reload"), refresh);
    }
    const connected = current.status === "connected";
    const expired = current.status === "needs_reconnect";
    const label = connected
      ? (publishingEnabled
        ? copy("עמוד WIFIGATE מחובר. הפרסום בעמוד ציבורי.", "WIFIGATE is connected. Posts on this Page are public.")
        : copy("עמוד WIFIGATE מחובר. הפרסום כבוי.", "The WIFIGATE Page is connected. Publishing is off."))
      : expired
        ? copy("יש לחדש את ההרשאה לעמוד WIFIGATE.", "Renew authorization for the WIFIGATE Page.")
        : copy("התחברו כמנהלי עמוד WIFIGATE. הפרסום מיועד לעמוד החברה בלבד.", "Sign in as a WIFIGATE Page admin. Posts go only to the company Page.");
    message(problem || label, current.status);
    if (connected) button(copy("בדיקת חיבור LinkedIn", "Verify LinkedIn connection"), () => change("verify"));
    button(connected || expired ? copy("חידוש הרשאות LinkedIn", "Renew LinkedIn permissions") : copy("חיבור עם LinkedIn", "Connect with LinkedIn"), authorize);
    if (connected || expired) button(copy("ניתוק LinkedIn מהדשבורד", "Disconnect LinkedIn from dashboard"), () => change("disconnect"));
  }
  async function refresh() {
    message(copy("בודקים את החיבור לעמוד…", "Checking Page connection…"));
    try {
      current = await getLinkedInConnection(user);
      render();
    } catch {
      current = undefined;
      render(copy("טעינת החיבור נכשלה.", "Could not load the connection."));
    }
  }
  function authorize() {
    const {clientId, redirectUri, scopes} = current;
    if (location.origin !== new URL(callbackUrl).origin || redirectUri !== callbackUrl ||
        typeof clientId !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(clientId) ||
        !Array.isArray(scopes) || !organizationScopes.every(scope => scopes.includes(scope)) ||
        !scopes.every(scope => organizationScopes.includes(scope))) {
      return render(copy("הגדרות החיבור לעמוד אינן תקינות.", "Invalid LinkedIn Page connection settings."));
    }
    const state = crypto.randomUUID();
    const url = new URL("https://www.linkedin.com/oauth/v2/authorization");
    url.search = new URLSearchParams({client_id: clientId, response_type: "code", redirect_uri: callbackUrl, scope: scopes.join(" "), state});
    const popup = window.open("", "_blank", "popup,width=720,height=800");
    if (!popup) return render(copy("אפשרו חלונות קופצים ונסו שוב.", "Allow pop-ups and try again."));
    popup.opener = null;
    // LinkedIn can sever its opener. Only this signed-in page listens to this
    // one-use, same-origin channel. Never put a code or state into storage.
    const channel = new BroadcastChannel("wifigate-linkedin-" + state);
    const timeout = setTimeout(abandon, 5 * 60 * 1000);
    window.addEventListener("pagehide", abandon);
    cancelConsent = abandon;
    message(copy("ממתינים לאישור ב־LinkedIn…", "Waiting for LinkedIn consent…"));
    button(copy("ביטול החיבור", "Cancel connection"), abandon);
    function abandon() { finish(); }
    function finish(code) {
      if (cancelConsent !== abandon) return;
      cancelConsent = undefined;
      clearTimeout(timeout);
      window.removeEventListener("pagehide", abandon);
      channel.close();
      if (!code) popup.close();
      if (!section.isConnected) return;
      if (typeof code === "string" && code.trim() && code.length <= 4096) void change("connect", code);
      else render(copy("ההרשאה לא הושלמה.", "Consent was not completed."));
    }
    channel.onmessage = event => {
      if (event.origin === location.origin && event.data?.state === state) finish(event.data.code);
    };
    popup.location.replace(url.href);
  }
  async function change(action, code) {
    message(copy("מעדכנים את החיבור…", "Updating connection…"));
    try {
      const result = await changeLinkedInConnection(user, action, current.version, code);
      current = {...current, ...result};
      render();
    } catch (error) {
      if (!section.isConnected) return;
      if (error.code === "SOCIAL_MEDIA_CONNECTION_CHANGED") return refresh();
      if (error.code === "LINKEDIN_CONSENT_REQUIRED") {
        current.status = "needs_reconnect";
        return render(copy("נדרש אישור ממנהל עמוד WIFIGATE לפרסום בעמוד החברה.", "A WIFIGATE Page admin must authorize company Page publishing."));
      }
      current = undefined;
      render(error.code === "LINKEDIN_RATE_LIMITED"
        ? copy("הגעתם למגבלת הבקשות של LinkedIn. נסו שוב מאוחר יותר.", "LinkedIn request limit reached. Try again later.")
        : copy("לא ניתן לאמת את החיבור כעת.", "Could not verify the connection right now."));
    }
  }
  void refresh();
  return () => {
    section.remove();
    cancelConsent?.();
  };
}
