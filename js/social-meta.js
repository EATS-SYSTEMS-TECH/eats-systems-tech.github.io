import { getMetaConnection, changeMetaConnection } from "./api/index.js?v=20261222meta1";

let library;
async function loadFacebook() {
  if (!library) {
    library = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://connect.facebook.net/en_US/sdk.js";
      function failed() {
        library = undefined;
        script.remove();
        reject(new Error("Meta SDK unavailable"));
      }
      // The bootstrap exposes a temporary FB object before the full SDK is ready.
      window.fbAsyncInit = () => window.FB?.login ? resolve(window.FB) : failed();
      script.onerror = failed;
      document.head.append(script);
    });
  }
  let timeout;
  try {
    return await Promise.race([library, new Promise((_, reject) => {
      timeout = setTimeout(() => reject(new Error("Meta SDK timed out")), 15000);
    })]);
  } finally {
    clearTimeout(timeout);
  }
}

export function mountMetaConnection(container, user, copy, onState, publishingEnabled = false) {
  const section = document.createElement("section");
  const heading = document.createElement("h2");
  const status = document.createElement("p");
  const actions = document.createElement("div");
  heading.textContent = copy("חיבור Facebook ו־Instagram", "Facebook and Instagram connection");
  status.setAttribute("role", "status");
  section.append(heading, status, actions);
  container.replaceChildren(section);
  let current, sdk;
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
    } else if (!sdk) button(copy("חיבור עם Meta", "Connect with Meta"), prepare);
    else button(copy("המשך ל־Meta", "Continue to Meta"), authorize);
  }
  async function refresh() {
    message(copy("בודק את חיבור Meta…", "Checking Meta connection…"));
    try { current = await getMetaConnection(user); render(); }
    catch { current = undefined; render(copy("טעינת החיבור נכשלה.", "Could not load the connection.")); }
  }
  async function prepare() {
    message(copy("טוען את חלון ההסכמה…", "Loading consent…"));
    try {
      const fb = await loadFacebook();
      if (!section.isConnected) return;
      fb.init({ appId: current.appId, version: current.graphVersion, cookie: false, xfbml: false, autoLogAppEvents: false });
      sdk = fb;
      render();
    } catch { render(copy("טעינת Meta נכשלה. נסו שוב.", "Could not load Meta. Try again.")); }
  }
  function authorize() {
    message(copy("ממתין לאישור ב־Meta…", "Waiting for Meta consent…"));
    const cancel = () => render(copy("ההרשאה לא הושלמה.", "Consent was not completed."));
    try {
      sdk.login(response => {
        if (!section.isConnected) return;
        if (response?.authResponse?.code) void change("connect", response.authResponse.code);
        else cancel();
      }, { config_id: current.configId, response_type: "code", override_default_response_type: true });
    } catch { cancel(); }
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
