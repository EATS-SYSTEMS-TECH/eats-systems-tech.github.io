import { changeTiktokConnection, getTiktokConnection } from "./api/index.js?v=20261231social2";

const redirect = "https://wifigate.io/dashboard/social-media/tiktok-callback/";
const scopes = ["user.info.basic", "user.info.profile", "video.upload"];
const handle = "@wifigate.io";

export function tiktokDestination(destinations) {
  return destinations?.find(d => d.platform === "tiktok" && d.account === handle &&
    d.mediaTypes?.includes("video/mp4"));
}

export function mountTiktokConnection(container, user, copy, publishingEnabled, onState) {
  const section = document.createElement("section");
  const title = document.createElement("h2");
  title.textContent = copy("חיבור חשבון TikTok", "TikTok account");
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
      message(problem || copy("לא ניתן לאמת את חשבון TikTok של WIFIGATE.", "Could not verify the WIFIGATE TikTok account."));
      return button(copy("טעינה מחדש", "Reload"), refresh);
    }
    const connected = current.status === "connected";
    const renewal = current.status === "needs_reconnect";
    const label = connected
      ? (publishingEnabled
        ? copy("החשבון @wifigate.io מחובר. בחרו TikTok כדי לשלוח טיוטה. את הפרסום משלימים באפליקציית TikTok.", "@wifigate.io is connected. Select TikTok to send a draft, then finish and publish it in the TikTok app.")
        : copy("החשבון @wifigate.io מחובר. שליחת הטיוטות ל־TikTok כבויה.", "@wifigate.io is connected. TikTok drafts are off."))
      : renewal
        ? copy("יש לחדש את ההרשאה לחשבון @wifigate.io.", "Renew authorization for @wifigate.io.")
        : copy("התחברו ל־TikTok עם החשבון @wifigate.io ואשרו העלאת סרטונים. הסרטונים נשלחים כטיוטות בלבד.", "Sign in to TikTok as @wifigate.io and allow video uploads. Videos are sent as drafts only.");
    message(problem || label, current.status);
    if (connected) button(copy("בדיקת חיבור TikTok", "Verify TikTok connection"), () => change("verify"));
    button(connected || renewal ? copy("חידוש הרשאות TikTok", "Renew TikTok permissions") : copy("חיבור עם TikTok", "Connect with TikTok"), authorize);
    if (connected || renewal) button(copy("ניתוק TikTok מהדשבורד", "Disconnect TikTok from dashboard"), () => change("disconnect"));
  }
  async function refresh() {
    message(copy("בודקים את החיבור ל־TikTok…", "Checking TikTok connection…"));
    try {
      current = await getTiktokConnection(user);
      render();
    } catch {
      current = undefined;
      render(copy("טעינת החיבור נכשלה.", "Could not load the connection."));
    }
  }
  function authorize() {
    const {clientId, redirectUri} = current;
    if (location.origin !== new URL(redirect).origin || redirectUri !== redirect ||
        typeof clientId !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(clientId) ||
        !Array.isArray(current.scopes) || current.scopes.length !== scopes.length ||
        !scopes.every(scope => current.scopes.includes(scope))) {
      return render(copy("הגדרות החיבור ל־TikTok אינן תקינות.", "Invalid TikTok connection settings."));
    }
    const state = crypto.randomUUID();
    const url = new URL("https://www.tiktok.com/v2/auth/authorize/");
    url.search = new URLSearchParams({client_key: clientId, response_type: "code", redirect_uri: redirect, scope: scopes.join(","), state});
    const popup = window.open("", "_blank", "popup,width=720,height=800");
    if (!popup) return render(copy("אפשרו חלונות קופצים ונסו שוב.", "Allow pop-ups and try again."));
    popup.opener = null;
    // A fresh same-origin channel isolates this attempt from Meta, other
    // founders and any prior consent. No OAuth values are persisted.
    const channel = new BroadcastChannel("wifigate-tiktok-" + state);
    const timeout = setTimeout(abandon, 5 * 60 * 1000);
    window.addEventListener("pagehide", abandon);
    cancelConsent = abandon;
    message(copy("ממתינים לאישור ב־TikTok…", "Waiting for TikTok consent…"));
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
      const result = await changeTiktokConnection(user, action, current.version, code);
      const {clientId, redirectUri, scopes} = current;
      current = {clientId, redirectUri, scopes, ...result};
      render();
    } catch (error) {
      if (!section.isConnected) return;
      if (error.code === "SOCIAL_MEDIA_CONNECTION_CHANGED") return refresh();
      if (error.code === "TIKTOK_CONSENT_REQUIRED" || error.code === "TIKTOK_WRONG_ACCOUNT") {
        current.status = "needs_reconnect";
        return render(error.code === "TIKTOK_WRONG_ACCOUNT"
          ? copy("נבחר חשבון אחר. בחרו את @wifigate.io בחלון של TikTok.", "Wrong TikTok account. Choose @wifigate.io in the consent window.")
          : copy("אשרו את כל ההרשאות שמוצגות בחלון של TikTok.", "Allow every permission shown in the TikTok window."));
      }
      current = undefined;
      render(error.code === "TIKTOK_RATE_LIMITED"
        ? copy("הגעתם למגבלת הבקשות של TikTok. נסו שוב מאוחר יותר.", "TikTok request limit reached. Try again later.")
        : copy("לא ניתן לאמת את החיבור כעת.", "Could not verify the connection right now."));
    }
  }
  void refresh();
  return () => {
    section.remove();
    cancelConsent?.();
  };
}
