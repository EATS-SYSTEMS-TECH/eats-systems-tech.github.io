import { AuthProviders, AuthErrors } from "./host-constants.js";
import { resolveTotp } from "./site-auth.js?v=20261119remember1";
import { authErrorMessage } from "./host-auth-errors.js?v=20261225copy1";
import { workspaceText } from "./workspace-copy.js";

const CODE_LENGTH = 6;

function icon(pathData) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const path = document.createElementNS(svg.namespaceURI, "path");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  path.setAttribute("d", pathData);
  svg.append(path);
  return svg;
}

function styleChallenge(dialog, code) {
  if (!dialog.classList.contains("mfa-dialog")) return () => {};

  const title = dialog.querySelector(".mfa-dialog__title");
  if (title && !title.closest(".mfa-dialog__heading")) {
    const heading = document.createElement("div");
    heading.className = "mfa-dialog__heading";
    const mark = document.createElement("span");
    mark.className = "mfa-dialog__icon";
    mark.append(icon("M12 22s7-3.5 7-10V5l-7-3-7 3v7c0 6.5 7 10 7 10Z M8.5 12l2 2 4.5-4.5"));
    const copy = document.createElement("div");
    const instruction = dialog.querySelector(".mfa-dialog__text");
    title.before(heading);
    heading.append(mark, copy);
    copy.append(title);
    if (instruction) copy.append(instruction);
  }

  let entry = code.closest(".mfa-dialog__entry");
  const label = code.closest("label");
  if (!entry) {
    entry = document.createElement("span");
    entry.className = "mfa-dialog__entry";
    const cells = document.createElement("span");
    cells.className = "mfa-dialog__cells";
    cells.dir = "ltr";
    cells.setAttribute("aria-hidden", "true");
    for (let index = 0; index < CODE_LENGTH; index++) cells.append(document.createElement("span"));
    const caption = label?.querySelector(":scope > span");
    if (caption) {
      const row = document.createElement("span");
      row.className = "mfa-dialog__caption";
      const count = document.createElement("bdi");
      count.className = "mfa-dialog__count";
      count.dir = "ltr";
      count.setAttribute("aria-hidden", "true");
      caption.before(row);
      row.append(caption, count);
    }
    code.before(entry);
    entry.append(code, cells);
  }
  const cells = entry.querySelector(".mfa-dialog__cells").children;
  const count = label?.querySelector(".mfa-dialog__count");
  return () => {
    const value = code.value;
    for (let index = 0; index < cells.length; index++) {
      const digit = value[index] ?? "";
      const cell = cells[index];
      cell.textContent = digit || "·";
      cell.toggleAttribute("data-filled", Boolean(digit));
      cell.toggleAttribute("data-next", !code.disabled && index === value.length);
    }
    if (count) count.textContent = `${value.length} / ${CODE_LENGTH}`;
  };
}

// The sign-in page passes its own wording in `text`; the dashboards read the
// workspace dictionary of the page language.
export function requestMfaChallenge(resolver, text = {}, { timeoutMs = 120000 } = {}) {
  const dialog = document.querySelector("#mfa-challenge");
  const form = dialog.querySelector("form");
  const factors = resolver.hints.filter((factor) => factor.factorId === AuthProviders.TOTP);
  if (!factors.length) {
    throw new Error(AuthErrors.MFA_UNSUPPORTED);
  }
  const select = form.elements.namedItem("factor");
  select.replaceChildren(
    ...factors.map((factor, index) => {
      const option = document.createElement("option");
      option.value = factor.uid;
      option.textContent =
        factor.displayName ||
        (text.authenticatorN ?? "Authenticator {n}").replace("{n}", index + 1);
      return option;
    })
  );
  const code = form.elements.namedItem("code");
  const updateCodeDisplay = styleChallenge(dialog, code);
  const status = dialog.querySelector("[role=status]");
  const submit = form.querySelector("button[type=submit]");
  const styledDialog = dialog.classList.contains("mfa-dialog");
  const submitLabel = submit.textContent;
  const language = document.documentElement.lang;
  const t = (hebrew, english) => workspaceText(language, hebrew, english);
  const restartLabel = text.restart ?? t("התחלת אימות חדש", "Start new verification");
  const inputWindow = Math.max(1000, Math.min(120000, Number(timeoutMs) || 120000));
  const startedAt = Date.now(), monotonicStart = performance.now();
  let timerElement = dialog.querySelector(".mfa-challenge-countdown");
  if (!timerElement) {
    timerElement = document.createElement("p");
    timerElement.className = "mfa-challenge-countdown";
    timerElement.setAttribute("role", "timer");
    timerElement.setAttribute("aria-live", "off");
    status.before(timerElement);
  }
  const timerValue = document.createElement("bdi");
  timerValue.dir = "ltr";
  const clock = icon("M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z M12 6v6l4 2");
  timerElement.replaceChildren(clock, document.createTextNode((text.timer ?? t("זמן להזנת הקוד:", "Enter the code within:")) + " "), timerValue);
  code.disabled = false;
  status.textContent = "";
  delete status.dataset.tone;
  delete status.dataset.errorCode;
  code.value = "";
  updateCodeDisplay();
  dialog.showModal();
  code.focus();
  return new Promise((resolve, reject) => {
    let verifying = false, expired = false;
    const expiredCodes = new Set(["auth/totp-challenge-timeout", "auth/code-expired", "auth/session-expired", "auth/invalid-multi-factor-session"]);
    const remaining = () => Math.max(0, inputWindow - Math.max(0, Date.now()-startedAt, performance.now()-monotonicStart));
    function syncCode() {
      updateCodeDisplay();
      if (styledDialog) submit.disabled = verifying || (!expired && code.value.length !== CODE_LENGTH);
    }
    syncCode();
    function expire() {
      expired = true;
      code.value = "";
      code.disabled = true;
      syncCode();
      submit.textContent = restartLabel;
      timerValue.textContent = "00:00";
      status.dataset.tone = "error";
      status.textContent = verifying
        ? (text.waiting ?? t("ממתינים לתוצאת האימות שנשלח…", "Waiting for the submitted verification result…"))
        : (text.expired ?? t("פג תוקף ניסיון האימות. התחילו אימות חדש כדי לקבל זמן חדש להזנת הקוד.", "This verification attempt expired. Start a new verification to enter the code with a fresh time window."));
    }
    function tick() {
      if (expired) return;
      const seconds = Math.ceil(remaining()/1000);
      timerValue.textContent = String(Math.floor(seconds/60)).padStart(2,"0") + ":" + String(seconds%60).padStart(2,"0");
      if (!seconds) expire();
    }
    tick();
    const countdown = setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    // A pasted "123 456" or "123-456" becomes the six digits the field expects.
    function digitsOnly() {
      const digits = code.value.replace(/\D/g, "").slice(0, CODE_LENGTH);
      if (digits !== code.value) code.value = digits;
      syncCode();
    }
    function pasteCode(event) {
      const value = event.clipboardData?.getData("text");
      if (!value) return;
      // Normalize before the browser's maxlength can truncate a spaced code.
      event.preventDefault();
      code.value = value.replace(/\D/g, "").slice(0, CODE_LENGTH);
      code.dispatchEvent(new Event("input", { bubbles: true }));
    }
    function clean() {
      clearInterval(countdown);
      document.removeEventListener("visibilitychange", tick);
      form.removeEventListener("submit", verify);
      code.removeEventListener("input", digitsOnly);
      code.removeEventListener("paste", pasteCode);
      dialog.removeEventListener("cancel", cancel);
      dialog.querySelector("[data-cancel]").removeEventListener("click", cancel);
      dialog.close();
      code.value = "";
      code.disabled = false;
      updateCodeDisplay();
      submit.textContent = submitLabel;
      submit.disabled = false;
    }
    function cancel(event) {
      event.preventDefault();
      if (verifying) {
        return;
      }
      clean();
      reject(new Error(AuthErrors.MFA_CANCELLED));
    }
    async function verify(event) {
      event.preventDefault();
      if (verifying) {
        return;
      }
      if (expired) {
        clean();
        reject(Object.assign(new Error("mfa-restart-required"), {code:"mfa-restart-required"}));
        return;
      }
      if (!remaining()) { expire(); return; }
      verifying = true;
      submit.disabled = true;
      status.dataset.tone = "info";
      status.textContent =
        text.verifying ?? t("מאמתים...", "Verifying...");
      try {
        const result = await resolveTotp(
          resolver,
          select.value,
          code.value.trim()
        );
        clean();
        resolve(result);
      } catch (error) {
        // Diagnostics contain enum/type only, never the entered OTP, resolver or token.
        const diagnostic = /^auth\/[a-z-]{1,70}$/.test(error?.code || "") ? error.code :
          ["TypeError","ReferenceError","RangeError"].includes(error?.name) ? error.name : "MFA_ERROR";
        console.warn("WIFIGATE MFA verification refused",diagnostic);
        status.dataset.errorCode=diagnostic;
        status.dataset.tone = "error";
        code.value = "";
        updateCodeDisplay();
        if (expired || expiredCodes.has(error?.code)) {
          verifying = false;
          expire();
        } else {
          const message = text.errorMessage?.(error) ?? authErrorMessage(error);
          status.textContent = text.errorMessage ? message : t(message, message);
          code.focus();
        }
      } finally {
        verifying = false;
        submit.disabled = false;
        if (dialog.open) syncCode();
      }
    }
    form.addEventListener("submit", verify);
    code.addEventListener("input", digitsOnly);
    code.addEventListener("paste", pasteCode);
    dialog.addEventListener("cancel", cancel);
    dialog.querySelector("[data-cancel]").addEventListener("click", cancel);
  });
}
