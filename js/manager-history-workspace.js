import { workspaceText } from "./workspace-copy.js";
// Display codes follow WG_HistoryManager.hpp; transport and CSV rows stay intact.
import { createManagerSectionHeading } from "./manager-section-heading.js";
import { managerUiIcon } from "./manager-ui-icons.js";
const node = (tag, text, cls) => {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (cls) element.className = cls;
  return element;
};
const historyLocale = language => language === "en" ? "en-GB" : language;
export function managerHistoryRecord(row, language = "en") {
  const t = (h, e) => workspaceText(language, h, e);
  const events = [
    "", t("פתיחה", "Open"), t("הפעלה", "On"), t("כיבוי", "Off"), t("החזקה", "Hold"),
    t("שחרור", "Release"), t("פתוח קבוע", "Held open"), t("סגור קבוע", "Held closed"),
    t("מצב רגיל", "Normal mode"), t("הפעלה מחדש", "Restart"), t("ניקוי היסטוריה", "History cleared"),
  ];
  const sources = [
    t("מערכת", "System"), t("אפליקציית WIFIGATE", "WIFIGATE app"), "Auto Open",
    t("לחצן טכנאי", "Technician button"), t("לחצן פתיחה", "Open button"),
    t("שלט", "Remote control"), t("אירוע מתוזמן", "Scheduled event"),
    t("עקיפה", "Override"), t("שירות", "Service"), "WIFIGATE Manager",
  ];
  const timestamp = Number(row[1]), offset = Number(row[2]);
  let date = t("זמן לא זמין", "Time unavailable"), time = "";
  if (Number.isFinite(timestamp) && timestamp > 0 && Number.isFinite(offset)) {
    const value = new Date((timestamp + offset * 60) * 1000);
    if (Number.isFinite(value.getTime())) {
      date = new Intl.DateTimeFormat(historyLocale(language), { day:"numeric", month:"short", year:"numeric", timeZone:"UTC" }).format(value);
      time = value.toISOString().slice(11, 19);
    }
  }
  return {
    date, time,
    action: events[row[5]] || t("פעולה לא מזוהה", "Unrecognized action"),
    source: sources[row[6]] || t("מקור לא מזוהה", "Unrecognized source"),
    name: row[13] || (row[7] === 3 ? t("שם האורח לא נכלל בהזמנה", "Guest name was not included in the invitation") : t("לא תועד שם", "Name not recorded")), phone: row[14] || "",
    inviter: row[7] === 3 ? row[15] || "" : "",
    result: row[8] === 0 ? t("בוצע", "Completed") : row[8] === 1 ? t("סורב", "Refused") : t("תוצאה לא זמינה", "Result unavailable"),
    state: row[8] === 0 ? "done" : row[8] === 1 ? "refused" : "unknown",
  };
}
// A gate names its days 2026-10-27; 20261027 is read too.
function historyInstant(day) {
  const digits = /^(\d{4})(-?)(\d\d)\2(\d\d)$/.exec(String(day));
  if (!digits) return null;
  const iso = `${digits[1]}-${digits[3]}-${digits[4]}`, date = new Date(`${iso}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === iso ? date : null;
}
export function managerHistoryDay(day, language = "en") {
  const date = historyInstant(day);
  if (!date) return String(day);
  return new Intl.DateTimeFormat(historyLocale(language), {day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}).format(date);
}
function heading(language, guests, subtitle) {
  const t = (h, e) => workspaceText(language, h, e);
  return createManagerSectionHeading({
    title: guests ? t("פעילות אורחים", "Guest activity") : t("היסטוריית המערכת", "System history"),
    description: subtitle, icon: guests ? "account" : "history", level: "h4", className: "manager-history-header",
  });
}
export function renderManagerHistoryDays(content, { days, noClockDay, language, guests, more, createButton, onDay, moreButton, systemName }) {
  const t = (h,e) => workspaceText(language, h, e);
  let workspace = more ? content.querySelector(".manager-history-workspace") : null;
  if (!workspace) {
    workspace = node("section", undefined, "manager-history-workspace");
    workspace.append(heading(language, guests, guests ? t("בחרו יום לצפייה בפעילות האורחים שתועדה במערכת", "Choose a day to view guest activity recorded by the system") : t("בחרו יום לצפייה בפעולות שתועדו במערכת", "Choose a day to view recorded system activity")), node("div", undefined, "manager-history-days"));
    content.replaceChildren(workspace);
    if (systemName) workspace.prepend(node("p", systemName, "manager-history-system"));
  }
  workspace.querySelector(".manager-history-more-days")?.remove();
  const list = workspace.querySelector(".manager-history-days");
  for (const [day, count] of days) {
    const existing = [...list.children].find(item => item.dataset.historyDay === String(day));
    if (existing) continue;
    const button = createButton("", () => onDay(day));
    button.classList.add("manager-history-day");
    button.dataset.historyDay = day;
    const symbol = node("span", undefined, "manager-history-day-symbol");
    symbol.append(managerUiIcon("calendar"));
    button.append(symbol);
    // The gate's no-clock day file holds records written before its clock was
    // set (for example right after a restart): they carry no time, whatever
    // day they happened, so the file's date is not shown as their day.
    const noClock = noClockDay !== undefined && String(day) === String(noClockDay);
    if (noClock) button.dataset.noClock = "true";
    const date = managerHistoryDay(day, language);
    const countLabel = count === 1 ? t("רשומה אחת במערכת", "1 system record") :
      t("{count} רשומות במערכת", "{count} system records").replace("{count}", count);
    button.append(
      node("span", noClock ? t("ללא שעה", "No time") : t("יומן פעילות", "Activity log"), "manager-history-day-label"),
      node("strong", noClock ? t("לפני כיוון השעון", "Before the clock was set") : date),
      node("span", countLabel, "manager-history-day-count"),
      node("span", t("צפייה בפעילות ←", "View activity →"), "manager-history-day-link"),
    );
    const instant = historyInstant(day);
    if (!noClock && instant) {
      const short = new Intl.DateTimeFormat(historyLocale(language), { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
      const abbreviated = node("span", short.format(instant), "manager-history-day-short");
      abbreviated.hidden = true;
      button.append(abbreviated);
    }
    list.append(button);
  }
  if (!list.childElementCount) list.append(node("p", t("אין עדיין היסטוריה זמינה במערכת.", "No system history is available yet."), "manager-history-empty"));
  if (moreButton) { moreButton.classList.add("manager-history-more-days"); workspace.append(moreButton); }
}
export function renderManagerHistoryRecords(content, { rows, language, guests, day, noClock = false, backButton, moreButton, exportButton, undecryptable = 0, systemName }) {
  const t = (h,e) => workspaceText(language, h, e);
  const workspace = node("section", undefined, "manager-history-workspace");
  if (systemName) workspace.append(node("p", systemName, "manager-history-system"));
  const header = heading(language, guests, noClock ? t("לפני כיוון השעון: רשומות שנכתבו לפני שהמערכת קיבלה שעה, למשל מיד אחרי הפעלה מחדש", "Before the clock was set: records written before the system had the time, for example right after a restart") : managerHistoryDay(day, language));
  const tools = node("div", undefined, "manager-history-tools");
  exportButton.prepend(managerUiIcon("export"));
  tools.append(backButton, exportButton);
  exportButton.disabled = !rows.length;
  header.append(tools);
  workspace.append(header);
  // Keep the real day buttons and their authenticated actions available for
  // switching days. The back button still restores the complete day picker.
  const days = content.querySelector(".manager-history-days");
  if (days && days.childElementCount > 1) {
    days.classList.add("manager-history-strip");
    for (const entry of days.querySelectorAll("[data-history-day]")) {
      const current = entry.dataset.historyDay === String(day);
      entry.setAttribute("aria-pressed", String(current));
      const short = entry.querySelector(".manager-history-day-short");
      if (short) {
        short.hidden = false;
        short.setAttribute("aria-hidden", "true");
        entry.title = entry.querySelector("strong").textContent;
      }
    }
    workspace.append(days);
  }
  const summary = node("div", undefined, "manager-history-summary");
  summary.append(node("span", rows.length === 1 ? t("רשומה אחת נטענה", "1 record loaded") : t("{count} רשומות שנטענו", "{count} records loaded").replace("{count}", rows.length)), node("span", t("השעות מוצגות לפי שעון המערכת", "Times follow the system clock")));
  workspace.append(summary);
  if (rows.length) {
    const stats = node("dl", undefined, "manager-history-stats");
    stats.setAttribute("aria-label", t("סיכום הרשומות שנטענו", "Summary of loaded records"));
    for (const [label, count, state, icon] of [[t("רשומות שנטענו", "Loaded records"),rows.length,"all","history"],[t("בוצעו", "Completed"),rows.filter(row=>row[8]===0).length,"done","account"],[t("סורבו", "Refused"),rows.filter(row=>row[8]===1).length,"refused","admin"]]) {
      const card = node("div"); card.dataset.state = state;
      const term = node("dt"); term.append(managerUiIcon(icon),node("span",label));
      card.append(term,node("dd",new Intl.NumberFormat(language).format(count)));
      stats.append(card);
    }
    workspace.append(stats);
  }
  // The rows exist on the card but were written under a different key of this
  // system (for example before it was provisioned again); nothing was lost.
  if (undecryptable > 0) workspace.append(node("p", undecryptable === 1
    ? t("רשומה אחת ביום זה שמורה במערכת אך אינה ניתנת לפענוח במפתח הנוכחי של המערכת. היא נכתבה לפני שהמערכת קיבלה מפתח חדש, ולכן לא תוצג.", "1 record from this day is stored on the system but cannot be decrypted with its current key. It was written before the system received a new key, so it is not shown.")
    : t("{count} רשומות ביום זה שמורות במערכת אך אינן ניתנות לפענוח במפתח הנוכחי של המערכת. הן נכתבו לפני שהמערכת קיבלה מפתח חדש, ולכן לא יוצגו.", "{count} records from this day are stored on the system but cannot be decrypted with its current key. They were written before the system received a new key, so they are not shown.").replace("{count}", undecryptable),
    "manager-history-undecryptable"));
  if (!rows.length && !undecryptable) workspace.append(node("p", moreButton ? t("לא נמצאו רשומות תואמות בחלק שנסרק. טענו עוד כדי לבדוק את שאר היום.", "No matching records in the scanned portion. Load more to check the rest of the day.") : guests ? t("אין פעילות אורחים ברשומות שנטענו ליום זה במערכת הזו.", "No guest activity in the loaded records for this day on this system.") : t("אין רשומות שנטענו ליום זה.", "No records loaded for this day."), "manager-history-empty"));
  else if (rows.length) {
    const wrap = node("div", undefined, "manager-table-wrap");
    const table = node("table", undefined, "manager-table manager-history-table");
    table.setAttribute("aria-label", guests ? t("פעילות אורחים", "Guest activity") : t("היסטוריית המערכת", "System history"));
    const titles = [t("תאריך", "Date"), t("שעה", "Time"), t("פעולה", "Action"), t("מקור הפעולה", "Source"), t("פרטי משתמש", "Person"), t("טלפון", "Phone"), t("תוצאה", "Result")];
    const head = node("thead"), headRow = node("tr");
    for (const text of titles) { const cell=node("th",text); cell.scope="col"; headRow.append(cell); }
    head.append(headRow);
    const body = node("tbody");
    for (const raw of rows) {
      const data = managerHistoryRecord(raw, language), row = node("tr");
      const cells = titles.map(title => { const td=node("td"); td.dataset.label=title; return td; });
      cells[0].className = "manager-history-time";
      const time = node("bdi", data.date); time.dir="auto";
      cells[0].append(time);
      const clock = node("bdi", data.time || "—"); clock.dir="ltr"; cells[1].append(clock);
      cells[2].append(node("span",data.action,"manager-history-action"));
      const source = node("span",undefined,"manager-history-source");
      source.append(managerUiIcon(({1:"app",2:"gate",5:"signal",6:"calendar",9:"systems"})[raw[6]]||"history"),node("span",data.source));
      cells[3].append(source);
      cells[4].className = "manager-history-person";
      cells[4].append(node("strong",data.name));
      if (data.inviter) cells[4].append(node("small", t("הוזמן על ידי {inviter}", "Invited by {inviter}").replace("{inviter}", () => data.inviter)));
      const phone=node("bdi",data.phone || "—"); phone.dir="ltr"; cells[5].append(phone);
      if (raw[7] === 3) {
        cells[5].title = t("טלפון המזמין", "Inviter phone");
        cells[5].append(node("small",t("טלפון המזמין","Inviter phone"),"manager-history-phone-role"));
      }
      const result=node("span",data.result,"manager-history-result"); result.dataset.state=data.state;
      cells[6].append(result);
      row.append(...cells); body.append(row);
    }
    table.append(head,body); wrap.append(table); workspace.append(wrap);
  }
  if (moreButton) { const footer=node("footer",undefined,"manager-history-footer"); footer.append(node("p",t("רשומות נוספות עשויות להיות זמינות במערכת", "More records may be available on the system")),moreButton); workspace.append(footer); }
  content.replaceChildren(workspace);
}
