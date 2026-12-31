import { changeYoutubeConnection, getYoutubeConnection } from "./api/index.js?v=20261222youtube1";

let googleLibrary;
function loadGoogle() {
  if (!googleLibrary) {
    googleLibrary = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      const failed = () => {
        script.remove();
        googleLibrary = undefined;
        reject(new Error("Google sign-in unavailable"));
      };
      script.onload = () => {
        const oauth = window.google?.accounts?.oauth2;
        if (oauth?.initCodeClient) resolve(oauth);
        else failed();
      };
      script.onerror = failed;
      document.head.append(script);
    });
  }
  return googleLibrary;
}

export function mountYoutubeConnection(container, user, copy, publishingEnabled = false, onState = () => {}, onChange = () => {}) {
  const section = document.createElement("section");
  const title = document.createElement("h2");
  const status = document.createElement("p");
  const actions = document.createElement("div");
  title.textContent = copy("חיבור ערוץ YouTube", "YouTube channel connection");
  status.setAttribute("role", "status");
  section.append(title, status, actions);
  container.replaceChildren(section);
  let current;
  let oauth;
  let busy = false;
  const active = () => section.isConnected;
  function button(label, click) {
    const item = document.createElement("button");
    item.type = "button";
    item.textContent = label;
    item.disabled = busy;
    item.addEventListener("click", click);
    actions.append(item);
  }
  function render(message) {
    if (!active()) return;
    onState(busy ? undefined : current?.status);
    actions.replaceChildren();
    status.textContent = message || (current?.status === "connected"
      ? (publishingEnabled ? copy("ערוץ @WIFIGATE מחובר.", "Channel @WIFIGATE is connected.") : copy("ערוץ @WIFIGATE מחובר. הפרסום כבוי.", "Channel @WIFIGATE is connected. Publishing is off."))
      : copy("נדרש אישור מבעל הערוץ @WIFIGATE.", "Consent from the owner of @WIFIGATE is required."));
    if (!current) {
      button(copy("טעינה מחדש", "Reload"), refresh);
    } else if (current.status === "connected") {
      if (current.tutorialsReady === false) {
        if (!message) status.textContent += copy(" נדרש אישור נוסף לניהול פלייליסטים.", " Playlist access needs additional consent.");
        if (oauth) button(copy("אישור גישה לפלייליסטים", "Authorize playlists"), requestConsent);
        else button(copy("טעינה מחדש", "Reload"), refresh);
      }
      button(copy("בדיקת החיבור", "Verify connection"), () => change("verify"));
      button(copy("ניתוק מהדשבורד", "Disconnect from dashboard"), () => change("disconnect"));
    } else if (oauth) {
      button(copy("חיבור עם Google", "Connect with Google"), requestConsent);
    } else {
      button(copy("טעינה מחדש", "Reload"), refresh);
    }
  }
  async function refresh() {
    busy = true;
    render(copy("בודק את החיבור…", "Checking connection…"));
    let message;
    try {
      current = await getYoutubeConnection(user);
      if (active() && (current.status !== "connected" || current.tutorialsReady === false)) {
        oauth = await loadGoogle().catch(() => undefined);
        if (!oauth) message = copy("טעינת Google נכשלה. נסו שוב.", "Google could not load. Try again.");
      }
    } catch {
      current = undefined;
      message = copy("טעינת החיבור נכשלה. אפשר לנסות שוב.", "Unable to load the connection. Try again.");
    } finally {
      busy = false;
      render(message);
    }
  }
  async function change(action, code) {
    if (!active()) return;
    busy = true;
    render(copy("מעדכן את החיבור…", "Updating connection…"));
    try {
      const result = await changeYoutubeConnection(user, action, current.version, code);
      if (!active()) return;
      current = { ...current, ...result };
      onChange();
      if ((current.status !== "connected" || current.tutorialsReady === false) && !oauth) oauth = await loadGoogle();
      busy = false;
      render();
    } catch (error) {
      busy = false;
      if (error.code === "SOCIAL_MEDIA_CONNECTION_CHANGED") return refresh();
      render(error.code === "YOUTUBE_WRONG_CHANNEL" ? copy("בחרו את ערוץ WIFIGATE עם חשבון הבעלים.", "Choose the WIFIGATE channel with its owner account.")
        : error.code === "YOUTUBE_CONSENT_REQUIRED" ? copy("נדרשת הסכמה לגישה לערוץ ולהעלאת סרטונים.", "Consent to channel access and video uploads is required.")
        : copy("עדכון החיבור נכשל. נסו שוב.", "Could not update the connection. Try again."));
    }
  }
  function requestConsent() {
    busy = true;
    render(copy("ממתין לאישור ב־Google…", "Waiting for Google consent…"));
    const cancelled = () => {
      busy = false;
      render(copy("החיבור דורש אישור בחלון Google.", "Complete consent in the Google window to connect."));
    };
    try {
      oauth.initCodeClient({
        client_id: current.clientId, scope: current.scopes.join(" "), ux_mode: "popup", select_account: true,
        include_granted_scopes: false,
        callback: (response) => response.code ? change("connect", response.code) : cancelled(),
        error_callback: cancelled,
      }).requestCode();
    } catch {
      cancelled();
    }
  }
  void refresh();
}
