import { workspaceText } from "./workspace-copy.js";
// Guest invitation from a Manager workspace. The gate signs the pass for the
// administrator behind the Manager delegation (ADMIN_ISSUE_GUEST_PASS) and the
// Manager API seals it into the link the WIFIGATE app opens. The browser holds
// no issuer key; nothing about the guest is stored on the gate.
import { createManagerSectionHeading } from "./manager-section-heading.js";
import { localeDirection } from "./site-locale.js";
import { managerUiIcon } from "./manager-ui-icons.js";

export const MANAGER_GUEST_MAX_DAYS = 31;
const DAY_MS = 86_400_000;
const PHONE = /^\+[1-9]\d{6,14}$/;

const pad = (value) => String(value).padStart(2, "0");
// The value of a datetime-local input for a local moment, to the minute.
export function managerGuestLocalInput(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// The checked invitation, or the reason it cannot be issued.
export function managerGuestWindow({ name, phone, from, until, now = Date.now() }) {
  const trimmed = String(name ?? "").trim();
  const start = Date.parse(from), end = Date.parse(until);
  if (!trimmed) return { error: "name" };
  if (new TextEncoder().encode(trimmed).length > 32) return { error: "nameLength" };
  if (phone && !PHONE.test(phone)) return { error: "phone" };
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return { error: "order" };
  if (end <= now) return { error: "past" };
  if (end - start > MANAGER_GUEST_MAX_DAYS * DAY_MS) return { error: "length" };
  return {
    name: trimmed,
    phone: phone || undefined,
    nb: Math.floor(start / 1000),
    na: Math.floor(end / 1000),
  };
}

// The text of the e-mail and share sheet, in the app's guest-link style.
export function managerGuestMessage({ language, gateName, guestName, notBefore, notAfter, url }) {
  const t = (h, e) => workspaceText(language, h, e);
  const format = new Intl.DateTimeFormat(language === "en" ? "en-GB" : language, { dateStyle: "short", timeStyle: "short" });
  return [
    t("WIFIGATE · גישת אורח", "WIFIGATE · Guest access"),
    `${t("שם", "Name")}: ${gateName}`,
    `${t("אורח", "Guest")}: ${guestName}`,
    `${t("מ־", "From")}: ${format.format(notBefore * 1000)}`,
    `${t("עד", "Until")}: ${format.format(notAfter * 1000)}`,
    t("הקישו כדי לפתוח באפליקציית WIFIGATE:", "Tap to open in the WIFIGATE app:"),
    url,
  ].join("\n");
}

export function renderManagerGuestInvite(content, { language, gateName, supported, issue, now = () => Date.now() }) {
  const t = (h, e) => workspaceText(language, h, e);
  const format = new Intl.DateTimeFormat(language === "en" ? "en-GB" : language, { dateStyle: "short", timeStyle: "short" });
  const el = (tag, text, cls) => {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    if (cls) element.className = cls;
    return element;
  };
  const section = el("section", undefined, "manager-guest-invite");
  const header = createManagerSectionHeading({
    title: t("הזמנת אורח", "Invite a guest"),
    description: t(
      "קישור אישי לפתיחה באפליקציית WIFIGATE רק בטווח הזמן שתבחרו. הבקר חותם עליו בשם מנהל המערכת.",
      "A personal link for opening in the WIFIGATE app only within the time you choose. The controller signs it as the system administrator.",
    ),
    icon: "account", level: "h4", className: "manager-people-header",
  });
  const open = el("button", t("הזמנת אורח", "Invite a guest"), "manager-button primary");
  open.prepend(managerUiIcon("key"));
  open.type = "button";
  open.disabled = !supported;
  const tools = el("div", undefined, "manager-people-tools");
  tools.append(open);
  header.append(tools);
  section.append(header);
  if (!supported) section.append(el("p", t(
    "הזמנת אורח מ־Manager דורשת קושחה W.11.26.3 ומעלה בבקר.",
    "Inviting a guest from Manager requires firmware W.11.26.3 or later on the controller.",
  ), "manager-note"));

  const dialog = el("dialog", undefined, "manager-people-dialog manager-guest-dialog");
  dialog.dir = localeDirection(language);
  dialog.id = "manager-guest-dialog";
  dialog.setAttribute("aria-labelledby", "manager-guest-dialog-title");
  dialog.setAttribute("aria-describedby", "manager-guest-dialog-note");
  const head = el("header", undefined, "manager-people-dialog-head");
  const badge = el("span", undefined, "manager-people-dialog-icon");
  badge.setAttribute("aria-hidden", "true");
  badge.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>';
  const titles = el("div");
  const title = el("h2", t("הזמנת אורח", "Invite a guest"));
  title.id = "manager-guest-dialog-title";
  const note = el("p", t(
    "האורח יוכל לפתוח את {gate} באפליקציית WIFIGATE רק בטווח הזמן שתבחרו, עד {days} יום.",
    "The guest can open {gate} in the WIFIGATE app only within the time you choose, up to {days} days.",
  ).replace("{days}", MANAGER_GUEST_MAX_DAYS).replace("{gate}", () => gateName));
  note.id = "manager-guest-dialog-note";
  titles.append(title, note);
  const close = el("button", undefined, "manager-people-dialog-close");
  close.type = "button";
  close.setAttribute("aria-label", t("סגירה", "Close"));
  close.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  head.append(badge, titles, close);

  const form = el("form", undefined, "manager-form manager-guest-form");
  form.noValidate = true;
  const field = (name, label, type, attributes = {}) => {
    const wrapper = el("label", label);
    const input = el("input");
    input.name = name;
    input.type = type;
    Object.assign(input, attributes);
    wrapper.append(input);
    return wrapper;
  };
  const who = el("fieldset");
  who.append(el("legend", t("פרטי האורח", "Guest details")),
    field("name", t("שם האורח", "Guest name"), "text", { required: true, maxLength: 32, autocomplete: "off", placeholder: t("למשל: טכנאי מעלית", "e.g. Lift technician") }),
    field("phone", t("טלפון האורח (לא חובה)", "Guest phone (optional)"), "tel", { autocomplete: "off", placeholder: "+972501234567", dir: "ltr" }));
  const when = el("fieldset");
  when.append(el("legend", t("מתי", "When")),
    field("from", t("מ־", "From"), "datetime-local", { required: true }),
    field("until", t("עד", "Until"), "datetime-local", { required: true }));
  const failure = el("p", "", "manager-people-dialog-error");
  failure.setAttribute("role", "alert");
  failure.hidden = true;
  const actions = el("div", undefined, "manager-people-dialog-actions");
  const cancel = el("button", t("ביטול", "Cancel"), "manager-button");
  cancel.type = "button";
  const submit = el("button", t("יצירת קישור", "Create link"), "manager-button primary");
  submit.type = "submit";
  actions.append(cancel, submit);
  form.append(who, when, failure, actions);

  const result = el("div", undefined, "manager-guest-result");
  result.hidden = true;
  const summary = el("p", "", "manager-guest-summary");
  const linkLabel = el("label", t("קישור האורח", "Guest link"));
  const link = el("input");
  link.readOnly = true;
  link.dir = "ltr";
  link.className = "manager-guest-link";
  linkLabel.append(link);
  const signedBy = el("p", "", "manager-note");
  const copied = el("p", "", "manager-guest-copied");
  copied.setAttribute("role", "status");
  const resultActions = el("div", undefined, "manager-people-dialog-actions");
  const copy = el("button", t("העתקת קישור", "Copy link"), "manager-button");
  copy.type = "button";
  const mail = el("button", t("שליחה באימייל", "Send by e-mail"), "manager-button");
  mail.type = "button";
  const share = el("button", t("שיתוף", "Share"), "manager-button");
  share.type = "button";
  share.hidden = typeof navigator.share !== "function";
  const done = el("button", t("סיום", "Done"), "manager-button primary");
  done.type = "button";
  resultActions.append(copy, mail, share, done);
  result.append(summary, linkLabel, signedBy, copied, resultActions);
  const preview = el("aside", undefined, "manager-guest-preview");
  preview.setAttribute("aria-hidden", "true");
  const ticket = el("div", undefined, "manager-guest-ticket");
  const artwork = el("img");
  artwork.src = "/assets/img/manager/barrier.svg";
  artwork.alt = "";
  const guest = el("bdi");
  const windowStart = el("time");
  const windowEnd = el("time");
  const dates = el("div", undefined, "manager-ticket-dates");
  for (const [label, time] of [[t("מ־", "From"), windowStart], [t("עד", "Until"), windowEnd]]) {
    const detail = el("div");
    detail.append(el("span", label), time);
    dates.append(detail);
  }
  ticket.append(el("strong", "WIFIGATE"), artwork, guest, el("bdi", gateName), dates);
  preview.append(ticket);
  const updatePreview = () => {
    guest.textContent = form.elements.name.value.trim() || t("אורח", "Guest");
    for (const [value, time] of [[form.elements.from.value, windowStart], [form.elements.until.value, windowEnd]]) {
      const date = Date.parse(value);
      time.textContent = Number.isFinite(date) ? format.format(date) : "—";
    }
  };
  form.addEventListener("input", updatePreview);
  dialog.append(head, form, result, preview);
  section.append(dialog);

  const errors = {
    name: t("נא להזין את שם האורח.", "Enter the guest's name."),
    nameLength: t("שם האורח ארוך מדי (עד 32 בתים).", "The guest's name is too long (up to 32 bytes)."),
    phone: t("טלפון בפורמט בינלאומי, למשל ‎+972501234567.", "Use an international phone number, e.g. +972501234567."),
    order: t("שעת הסיום צריכה להיות אחרי שעת ההתחלה.", "The end must be after the start."),
    past: t("שעת הסיום כבר עברה.", "The end has already passed."),
    length: t("הגישה יכולה להימשך עד {days} יום.", "Access can last up to {days} days.").replace("{days}", MANAGER_GUEST_MAX_DAYS),
  };
  const say = (text) => { failure.textContent = text; failure.hidden = !text; };
  let message = "";
  let returnFocus = open;
  open.addEventListener("click", () => {
    returnFocus = open;
    form.reset();
    const start = Math.floor(now() / 60000) * 60000;
    form.elements.from.value = managerGuestLocalInput(start);
    form.elements.until.value = managerGuestLocalInput(start + DAY_MS);
    updatePreview();
    form.hidden = false;
    result.hidden = true;
    title.textContent = t("הזמנת אורח", "Invite a guest");
    say("");
    dialog.showModal();
    form.elements.name.focus();
  });
  for (const button of [cancel, close, done]) button.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => { if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true }); });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const checked = managerGuestWindow({
      name: form.elements.name.value,
      phone: form.elements.phone.value.trim(),
      from: form.elements.from.value,
      until: form.elements.until.value,
      now: now(),
    });
    if (checked.error) {
      say(errors[checked.error]);
      return;
    }
    say("");
    submit.disabled = cancel.disabled = true;
    submit.textContent = t("הבקר חותם…", "The controller is signing…");
    try {
      const issued = await issue(checked);
      message = managerGuestMessage({ language, gateName, guestName: issued.name, notBefore: issued.notBefore, notAfter: issued.notAfter, url: issued.url });
      link.value = issued.url;
      guest.textContent = issued.name;
      windowStart.textContent = format.format(issued.notBefore * 1000);
      windowEnd.textContent = format.format(issued.notAfter * 1000);
      // The window reads left to right in both languages.
      const range = el("span", `${format.format(issued.notBefore * 1000)} – ${format.format(issued.notAfter * 1000)}`);
      range.dir = "ltr";
      summary.replaceChildren(el("strong", issued.name), range);
      signedBy.textContent = issued.issuerName
        ? t("נחתם בבקר בשם {issuer}. שום פרט של האורח לא נשמר בבקר.", "Signed on the controller as {issuer}. Nothing about the guest is stored on the controller.").replace("{issuer}", () => issued.issuerName)
        : t("נחתם בבקר. שום פרט של האורח לא נשמר בבקר.", "Signed on the controller. Nothing about the guest is stored on the controller.");
      const subject = `${t("גישת אורח", "Guest access")} · ${gateName}`;
      mail.dataset.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
      copied.textContent = "";
      title.textContent = t("קישור האורח מוכן", "The guest link is ready");
      form.hidden = true;
      result.hidden = false;
      link.focus();
      link.select();
    } catch (error) {
      say(error?.guestMessage || t("לא ניתן ליצור את הקישור כרגע. נסו שוב.", "The link could not be created right now. Try again."));
    } finally {
      submit.disabled = cancel.disabled = false;
      submit.textContent = t("יצירת קישור", "Create link");
    }
  });
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(link.value);
      copied.textContent = t("הקישור הועתק.", "Link copied.");
    } catch {
      link.select();
      copied.textContent = t("סמנו את הקישור והעתיקו אותו.", "Select the link and copy it.");
    }
  });
  mail.addEventListener("click", () => { window.location.href = mail.dataset.href; });
  share.addEventListener("click", () => {
    navigator.share?.({ title: t("גישת אורח", "Guest access"), text: message }).catch(() => {});
  });
  content.append(section);
  return section;
}
