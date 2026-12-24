import { changeThreadsConnection, getThreadsConnection } from "./api/index.js?v=20261224threads1";

const redirect = "https://wifigate.io/dashboard/social-media/threads-callback/";
const scopes = ["threads_basic", "threads_content_publish"];
const handle = "@wifigate.io";

export function threadsDestination(destinations) {
  return destinations?.find(d => d.platform === "threads" && d.account === handle &&
    d.mediaTypes?.some(type => ["image/jpeg", "image/png", "video/mp4"].includes(type)));
}

function cap(value, max) {
  return Number.isSafeInteger(value) && value > 0 ? Math.min(value, max) : max;
}

export const threadsVideoSeconds = destination => cap(destination?.maxVideoSeconds, 300);

export function mountThreadsConnection(container, user, copy, publishingEnabled, onState) {
  const section = document.createElement("section");
  const title = document.createElement("h2");
  title.textContent = copy("חיבור חשבון Threads", "Threads account");
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  const actions = document.createElement("div");
  section.append(title, status, actions);
  container.replaceChildren(section);
  let current;
  let cancelConsent;

  function button(label, action) {
    const node = document.createElement("button");
    node.type = "button";
    node.textContent = label;
    node.addEventListener("click", action);
    actions.append(node);
  }
  function message(text, state) {
    actions.replaceChildren();
    status.textContent = text;
    onState(state);
  }
  function render(problem) {
    if (!section.isConnected) return;
    if (current?.account !== handle || !Number.isSafeInteger(current.version) || current.version < 0) {
      message(problem || copy("לא ניתן לאמת את חשבון Threads של WIFIGATE.", "Could not verify the WIFIGATE Threads account."));
      return button(copy("טעינה מחדש", "Reload"), refresh);
    }
    const connected = current.status === "connected";
    const renewal = current.status === "needs_reconnect";
    const label = connected
      ? (publishingEnabled
        ? copy("החשבון @wifigate.io מחובר. בחרו Threads כדי לפרסם בו.", "@wifigate.io is connected. Select Threads to publish to this account.")
        : copy("החשבון @wifigate.io מחובר. הפרסום ב־Threads כבוי.", "@wifigate.io is connected. Threads publishing is off."))
      : renewal
        ? copy("יש לחדש את ההרשאה לחשבון @wifigate.io.", "Renew authorization for @wifigate.io.")
        : copy("בחרו את החשבון @wifigate.io בחלון של Threads. נדרש אישור נפרד מחיבור Instagram.", "Choose @wifigate.io in Threads. This requires separate consent from Instagram.");
    message(problem || label, current.status);
    if (connected) button(copy("בדיקת חיבור Threads", "Verify Threads connection"), () => change("verify"));
    button(connected || renewal ? copy("חידוש הרשאות Threads", "Renew Threads permissions") : copy("חיבור עם Threads", "Connect with Threads"), authorize);
    if (connected || renewal) button(copy("ניתוק Threads מהדשבורד", "Disconnect Threads from dashboard"), () => change("disconnect"));
  }
  async function refresh() {
    message(copy("בודקים את החיבור ל־Threads…", "Checking Threads connection…"));
    try {
      current = await getThreadsConnection(user);
      render();
    } catch {
      current = undefined;
      render(copy("טעינת החיבור נכשלה.", "Could not load the connection."));
    }
  }
  function authorize() {
    const {clientId, redirectUri} = current;
    if (location.origin !== new URL(redirect).origin || redirectUri !== redirect ||
        typeof clientId !== "string" || !/^[1-9]\d{0,24}$/.test(clientId) ||
        !Array.isArray(current.scopes) || current.scopes.length !== scopes.length ||
        !scopes.every(scope => current.scopes.includes(scope))) {
      return render(copy("הגדרות החיבור ל־Threads אינן תקינות.", "Invalid Threads connection settings."));
    }
    const state = crypto.randomUUID();
    const url = new URL("https://threads.com/oauth/authorize");
    url.search = new URLSearchParams({client_id: clientId, response_type: "code", redirect_uri: redirect, scope: scopes.join(","), state});
    const popup = window.open("", "_blank", "popup,width=720,height=800");
    if (!popup) return render(copy("אפשרו חלונות קופצים ונסו שוב.", "Allow pop-ups and try again."));
    popup.opener = null;
    // A fresh same-origin channel isolates this attempt from Meta, other
    // founders and any prior consent. No OAuth values are persisted.
    const channel = new BroadcastChannel("wifigate-threads-" + state);
    const timeout = setTimeout(abandon, 5 * 60 * 1000);
    window.addEventListener("pagehide", abandon);
    cancelConsent = abandon;
    message(copy("ממתינים לאישור ב־Threads…", "Waiting for Threads consent…"));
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
      const result = await changeThreadsConnection(user, action, current.version, code);
      const {clientId, redirectUri, scopes} = current;
      current = {clientId, redirectUri, scopes, ...result};
      render();
    } catch (error) {
      if (!section.isConnected) return;
      if (error.code === "SOCIAL_MEDIA_CONNECTION_CHANGED") return refresh();
      if (error.code === "THREADS_CONSENT_REQUIRED" || error.code === "THREADS_WRONG_ACCOUNT") {
        current.status = "needs_reconnect";
        return render(error.code === "THREADS_WRONG_ACCOUNT"
          ? copy("נבחר חשבון אחר. בחרו את @wifigate.io בחלון של Threads.", "Wrong Threads account. Choose @wifigate.io in the consent window.")
          : copy("אשרו גישה לחשבון @wifigate.io ולפרסום בו.", "Authorize account access and publishing for @wifigate.io."));
      }
      current = undefined;
      render(error.code === "THREADS_RATE_LIMITED"
        ? copy("הגעתם למגבלת הבקשות של Threads. נסו שוב מאוחר יותר.", "Threads request limit reached. Try again later.")
        : copy("לא ניתן לאמת את החיבור כעת.", "Could not verify the connection right now."));
    }
  }
  void refresh();
  return () => {
    section.remove();
    cancelConsent?.();
  };
}
