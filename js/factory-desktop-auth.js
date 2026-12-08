import { authorizeFactoryDesktop } from "../api/factory.js";

const handoffValue = /^[A-Za-z0-9_-]{43}$/;

export function factoryDesktopRequest(search) {
  const params = new URLSearchParams(search);
  if (!params.has("desktop_wfb")) return undefined;
  if ([...params.keys()].some((key) => !["desktop_wfb", "state", "challenge", "lang"].includes(key))) return null;
  if (["desktop_wfb", "state", "challenge"].some((key) => params.getAll(key).length !== 1)) return null;
  const port = params.get("desktop_wfb");
  const state = params.get("state");
  const challenge = params.get("challenge");
  if (!/^[1-9][0-9]{3,4}$/.test(port) || Number(port) < 1024 || Number(port) > 65535 ||
      !handoffValue.test(state) || !handoffValue.test(challenge)) return null;
  return { port, state, challenge };
}

export function factoryDesktopCopy(language) {
  return language === "he" ? {
    title: "חיבור ל־Flasher",
    description: "אשרו את החיבור אם התחלתם את ההתחברות מחלון ה־Flasher.",
    connect: "חיבור ל־Flasher",
    connecting: "מחבר ל־Flasher…",
    invalid: "בקשת החיבור אינה תקינה. התחילו שוב מלשונית WFB Table ב־Flasher.",
    unavailable: "החיבור לא הושלם. נסו שוב מחלון ה־Flasher.",
    denied: "החיבור דורש חשבון Google מאומת עם הרשאת Founder.",
  } : {
    title: "Connect WIFIGATE Factory Flasher",
    description: "Confirm the connection if you started signing in from the Flasher window.",
    connect: "Connect to Flasher",
    connecting: "Connecting to Flasher…",
    invalid: "This connection request is invalid. Start again from the WFB Table tab in Flasher.",
    unavailable: "The connection did not complete. Try again from the Flasher window.",
    denied: "Connecting requires a verified Google account with Founder access.",
  };
}

export function mountFactoryDesktopAuth({ root, request, user, copy }) {
  const lifetime = new AbortController();
  const heading = document.createElement("h2");
  heading.textContent = copy.title;
  const details = document.createElement("p");
  details.textContent = copy.description;
  const account = document.createElement("p");
  account.dir = "auto";
  account.textContent = user.email || "";
  account.hidden = !account.textContent;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "platform-button";
  button.textContent = copy.connect;
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  root.replaceChildren(heading, details, account, button, status);

  button.addEventListener("click", async () => {
    if (button.disabled || lifetime.signal.aborted) return;
    button.disabled = true;
    status.textContent = copy.connecting;
    try {
      const reply = await authorizeFactoryDesktop(user, request.challenge, lifetime.signal);
      if (lifetime.signal.aborted) return;
      if (reply.denied) {
        status.textContent = copy.denied;
        button.disabled = false;
        return;
      }
      if (typeof reply?.code !== "string" || !handoffValue.test(reply.code)) {
        throw new Error("Invalid Flasher authorization response");
      }
      const target = new URL("http://127.0.0.1/desktop/admin/callback");
      target.port = request.port;
      target.searchParams.set("code", reply.code);
      target.searchParams.set("state", request.state);
      location.replace(target.href);
    } catch {
      if (lifetime.signal.aborted) return;
      status.textContent = copy.unavailable;
      button.disabled = false;
    }
  });

  return { close: () => lifetime.abort() };
}
