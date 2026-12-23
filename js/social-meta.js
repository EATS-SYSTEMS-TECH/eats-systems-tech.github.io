import { getMetaConnection, changeMetaConnection } from "./api/index.js?v=20261222meta1";

const callbackUrl = "https://wifigate.io/dashboard/social-media/meta-callback/";

export function mountMetaConnection(container, user, copy, onState, publishingEnabled = false) {
  const section = document.createElement("section");
  const heading = document.createElement("h2");
  const status = document.createElement("p");
  const actions = document.createElement("div");
  heading.textContent = copy("חיבור Facebook ו־Instagram", "Facebook and Instagram connection");
  status.setAttribute("role", "status");
  section.append(heading, status, actions);
  container.replaceChildren(section);
  let current;
  function button(label, click) {
    const el = document.createElement("button");
    el.type = "button";
    el.textContent = label;
    el.addEventListener("click", click);
    actions.append(el);
  }
  function message(text) {
    actions.replaceChildren();
    status.textContent = text;
  }
  function render(problem) {
    if (!section.isConnected) return;
    onState(current?.status);
    message(problem || (current?.status === "connected"
      ? (publishingEnabled ? copy("דף WIFIGATE וחשבון @wifigate.io מחוברים. זמינות הפרסום מוצגת ליד כל יעד.", "WIFIGATE and @wifigate.io are connected. See publishing availability for each destination.") : copy("דף WIFIGATE וחשבון @wifigate.io מחוברים. הפרסום כבוי.", "WIFIGATE and @wifigate.io are connected. Publishing is off."))
      : copy("כדי לחבר את דף WIFIGATE ואת @wifigate.io, בחרו את שני הנכסים בחלון של Meta.", "Select the WIFIGATE Page and @wifigate.io in the Meta window.")));
    if (!current) button(copy("טעינה מחדש", "Reload"), refresh);
    else if (current.status === "connected") {
      button(copy("בדיקת חיבור Meta", "Verify Meta connection"), () => change("verify"));
      button(copy("ניתוק Meta מהדשבורד", "Disconnect Meta from dashboard"), () => change("disconnect"));
    } else button(copy("חיבור עם Meta", "Connect with Meta"), authorize);
  }
  async function refresh() {
    message(copy("בודק את חיבור Meta…", "Checking Meta connection…"));
    try { current = await getMetaConnection(user); render(); }
    catch { current = undefined; render(copy("טעינת החיבור נכשלה.", "Could not load the connection.")); }
  }
  function authorize() {
    const cancel = () => render(copy("ההרשאה לא הושלמה.", "Consent was not completed."));
    const { appId, configId, graphVersion } = current;
    if (location.origin !== new URL(callbackUrl).origin ||
        !/^v[1-9]\d{0,2}\.0$/.test(graphVersion) ||
        ![appId, configId].every(id => /^[1-9]\d{0,24}$/.test(id))) return cancel();

    const state = crypto.randomUUID();
    const url = new URL(`https://www.facebook.com/${graphVersion}/dialog/oauth`);
    url.search = new URLSearchParams({
      client_id: appId, config_id: configId, response_type: "code",
      redirect_uri: callbackUrl, state, display: "popup",
    });
    const popup = window.open("", "_blank", "popup,width=720,height=800");
    if (!popup) return render(copy("אפשרו חלונות קופצים ונסו שוב.", "Allow pop-ups and try again."));
    // Meta may detach its popup via COOP, making popup.closed unreliable.
    // The callback returns through a same-origin, one-use channel instead.
    popup.opener = null;
    const channel = new BroadcastChannel("wifigate-meta-" + state);
    message(copy("ממתין לאישור ב־Meta…", "Waiting for Meta consent…"));
    button(copy("ביטול החיבור", "Cancel connection"), () => finish());
    const timeout = setTimeout(() => finish(), 5 * 60 * 1000);
    window.addEventListener("pagehide", abandon);
    function abandon() { finish(); }
    function finish(code) {
      clearTimeout(timeout);
      window.removeEventListener("pagehide", abandon);
      channel.close();
      if (!code) popup.close();
      if (!section.isConnected) return;
      if (typeof code === "string" && code.trim() && code.length <= 4096) void change("connect", code);
      else cancel();
    }
    channel.onmessage = event => {
      if (event.origin === location.origin && event.data?.state === state) finish(event.data.code);
    };
    popup.location.replace(url.href);
  }
  async function change(action, code) {
    message(copy("מעדכן את החיבור…", "Updating connection…"));
    try {
      current = { ...current, ...await changeMetaConnection(user, action, current.version, code) };
      render();
    } catch (error) {
      if (!section.isConnected) return;
      if (error.code === "SOCIAL_MEDIA_CONNECTION_CHANGED") return refresh();
      render(error.code === "META_WRONG_ASSETS" ? copy("בחרו את דף WIFIGATE ואת חשבון האינסטגרם @wifigate.io המקושר אליו.", "Choose the WIFIGATE Page and its linked @wifigate.io account.")
        : error.code === "META_CONSENT_REQUIRED" ? copy("נדרש אישור לכל הרשאות התוכן המבוקשות.", "Grant the requested content permissions.")
        : copy("העדכון נכשל. נסו שוב.", "Could not update the connection. Try again."));
    }
  }
  void refresh();
}
