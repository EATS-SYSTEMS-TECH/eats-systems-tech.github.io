import {
  DEFAULT_MAX_EVENTS, EVENT_MINUTE_STEP, MINUTES_PER_DAY, ONE_TIME_MAX_DAYS_AHEAD, absoluteRows,
  addedBlocks, applyDayEdit, blocksEqual, decodeEventWeek, formatDuration,
  formatMinutes, gateLocalDayMinute, insertBlock, moveBlock,
  replaceAll, resizeBlock, setBlockTimes, toWireRows, upcomingDates, weekdayOfEpochDay,
} from "./manager-events-model.js";
import { managerUiIcon } from "./manager-ui-icons.js";
import { workspaceDictionary } from "./workspace-copy.js";
import { localeDirection } from "./site-locale.js";

const COPY = {
  he: {
    title: "אירועים מתוזמנים", days: ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"],
    add: "הוספת אירוע", weeklyPlanner: "תכנון שבועי", previous: "השבוע הקודם", next: "השבוע הבא",
    all: "הגדרות לכל האירועים", clearHelp: "מחיקה מסירה את כל האירועים השמורים. נבקש אישור לפני ביצוע.",
    short: ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"], open: "שער פתוח", close: "שער סגור",
    help: "לוח שבועי: בשעות האירוע השער פתוח בירוק או סגור באדום. אירוע חד־פעמי של השבוע הקרוב מסומן במסגרת מקווקוות. הקו הכחול עם המשולש מציין את הזמן הנוכחי באזור הזמן של השער. בחרו יום לעריכה.",
    editHelp: "בחרו צבע ולחצו על הציר כדי להוסיף אירוע. גררו את האירוע להזזה או את קצותיו לשינוי השעות. כפתורי מינוס ופלוס מדייקים ב־10 דקות.",
    weekly: "כל שבוע", once: "חד־פעמי", edit: "עריכת יום", empty: "אין אירועים", start: "התחלה", end: "סיום",
    save: "שמירה", saveConfirm: "לשמור את האירועים ביום הזה בשער?", saving: "שומר אירועים בשער…", saved: "האירועים נשמרו בשער.", cancel: "ביטול", remove: "מחיקת האירוע",
    overlap: "אין אפשרות לחפיפה בין אירועים. שום דבר לא נשמר.", invalid: "בחרו שעות תקינות בצעדים של 10 דקות. שעת הסיום חייבת להיות אחרי שעת ההתחלה.",
    full: "הגעתם למספר האירועים המרבי בשער.", dates: "אפשר לקבוע אירוע חד־פעמי עד 90 יום קדימה.",
    copy: "הוספה לימים נוספים", copyHelp: "בשמירה, האירועים השבועיים שהוספתם או שיניתם יתווספו לימים שבחרתם. האירועים הקיימים בהם נשארים.",
    copyEmpty: "הוסיפו או שנו אירוע שבועי כדי להוסיף אותו לימים נוספים.",
    clear: "מחיקת כל האירועים", clearConfirm: "למחוק את כל האירועים בכל הימים מהשער?", discard: "לבטל את השינויים ביום הזה? השינויים לא יישמרו.",
    swap: "החלפת מגעי NO/NC", swapHelp: "לכל האירועים, לפי החיווט של השער.", loading: "טוען אירועים מהשער…", retry: "ניסיון נוסף",
    failed: "לא ניתן לטעון או לשמור את האירועים.", changed: "האירועים בשער השתנו בינתיים. הלוח רוענן. בדקו את המצב העדכני לפני עריכה נוספת.",
    clock: "תאריכים חד־פעמיים יהיו זמינים לאחר כיוון השעון בשער.", choose: "בחרו אירוע בציר כדי לערוך את השעות שלו.",
    earlier: "10 דקות מוקדם יותר", later: "10 דקות מאוחר יותר", now: "עכשיו", currentTime: "הזמן הנוכחי", count: "אירועים",
  },
  en: {
    title: "Scheduled events", days: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    add: "Add event", weeklyPlanner: "Weekly planner", previous: "Previous week", next: "Next week",
    all: "All-event settings", clearHelp: "Remove every saved event. Confirmation is required before deletion.",
    short: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], open: "Gate open", close: "Gate closed",
    help: "A weekly plan: during an event the gate is open in green or closed in red. A one-time event in the coming week has a dashed outline. The blue line and triangle mark the current time in the gate's time zone. Choose a day to edit it.",
    editHelp: "Pick a color and tap the timeline to add an event. Drag the event to move it or an edge to change its hours. Minus and plus fine-tune by 10 minutes.",
    weekly: "Every week", once: "One-time", edit: "Edit", empty: "No events", start: "Start", end: "End",
    save: "Save", saveConfirm: "Save this day's events on the gate?", saving: "Saving events on the gate…", saved: "Events saved on the gate.", cancel: "Cancel", remove: "Delete event",
    overlap: "Events cannot overlap. Nothing was saved.", invalid: "Choose valid times in 10-minute steps. The end must be after the start.",
    full: "The gate's event limit has been reached.", dates: "A one-time event can be up to 90 days ahead.",
    copy: "Add to other days", copyHelp: "On Save, weekly events added or changed here are also added to the days you choose. Their existing events stay.",
    copyEmpty: "Add or change a weekly event to add it to other days.",
    clear: "Delete all events", clearConfirm: "Delete every event on every day from the gate?", discard: "Discard changes to this day? They will not be saved.",
    swap: "Swap NO/NC contacts", swapHelp: "For every event, to match the gate's wiring.", loading: "Loading events from the gate…", retry: "Try again",
    failed: "Events could not be loaded or saved.", changed: "The gate's events changed meanwhile. The plan was refreshed. Review it before editing again.",
    clock: "One-time dates become available after the gate's clock is set.", choose: "Select an event on the timeline to edit its hours.",
    earlier: "10 minutes earlier", later: "10 minutes later", now: "Now", currentTime: "Current time", count: "events",
  },
};

function el(tag, text, className) {
  const result = document.createElement(tag);
  if (text !== undefined) result.textContent = text;
  if (className) result.className = className;
  return result;
}
function action(text, handler, className = "") {
  const result = el("button", text, `manager-event-button ${className}`.trim());
  result.type = "button";
  result.addEventListener("click", handler);
  return result;
}
const pct = (minutes) => `${minutes / MINUTES_PER_DAY * 100}%`;

/**
 * One renderer for physical encrypted ManagerConnection and the local example
 * transport. The caller guards command/session identity and disposes this view
 * on navigation. ADMIN_SET_EVENTS is atomic and always carries the table revision.
 */
export function createManagerEvents({
  root, language = "en", table: initialTable, command,
  maxEvents = DEFAULT_MAX_EVENTS, clock, confirm = async (message) => window.confirm(message),
  onTableChanged = () => {}, isCurrent = () => true, errorText,
}) {
  const copy = workspaceDictionary(language, COPY.he, COPY.en);
  const dateFormat = options => new Intl.DateTimeFormat(language, { timeZone:"UTC", ...options });
  const dayDate = day => new Date(day * 86_400_000);
  const weekFormat = dateFormat({ day:"numeric", month:"long", year:"numeric" });
  const compactDate = dateFormat({ day:"numeric", month:"short" });
  const weekday = dateFormat({ weekday:"long" });
  const hours = new Intl.NumberFormat(language, { style:"unit", unit:"hour" });
  const minutes = new Intl.NumberFormat(language, { style:"unit", unit:"minute" });
  const selectionLabel = block => {
    const length = block.end - block.start;
    const duration = language === "en" || language === "he" ? formatDuration(length, language) :
      [length >= 60 && hours.format(Math.floor(length / 60)), length % 60 && minutes.format(length % 60)].filter(Boolean).join(" ");
    return `${block.action === "OPEN" ? copy.open : copy.close} · ${duration}`;
  };
  // 1970-01-04 is Sunday, index zero in the controller's event protocol.
  const dayNames = language === "he" ? copy.days : Array.from({ length:7 }, (_, index) => weekday.format(dayDate(3 + index)));
  const limit = Number.isInteger(maxEvents) && maxEvents > 0 ? maxEvents : DEFAULT_MAX_EVENTS;
  const countLabel = (count) => `\u2066${count} / ${limit}\u2069 ${copy.count}`;
  let table = initialTable, busy = false, disposed = false, notice = "", noticeDanger = false, weekOffset = 0;
  let dialog, editor, returnFocus, pendingFocus, timer;
  const alive = () => !disposed && isCurrent();
  const section = el("section", undefined, "manager-events");
  section.dir = localeDirection(language);
  root.append(section);

  function rows() { return absoluteRows(table.items, table.today); }
  function validTable(candidate) {
    return candidate && Array.isArray(candidate.items) && Number.isInteger(candidate.today) && candidate.today >= 0 && Number.isInteger(candidate.revision);
  }
  function accept(candidate) {
    if (!alive()) return;
    if (!validTable(candidate)) throw new Error("INVALID_EVENT_TABLE");
    table = candidate;
    onTableChanged(candidate);
  }
  const now = () => clock?.set && Number.isInteger(clock.tz) ? gateLocalDayMinute(Date.now(), clock.tz) : undefined;
  const describe = (block) => `${block.action === "OPEN" ? copy.open : copy.close} ${formatMinutes(block.start)}–${formatMinutes(block.end)}${block.date ? ` (${compactDate.format(dayDate(block.date))})` : ""}`;
  const feedback = (text, danger = true) => {
    notice = text; noticeDanger = danger;
    if (editor) renderEditor(); else renderWeek();
  };
  function explanation(error) {
    const code = error?.code ?? error?.message;
    if (code === "STORAGE_FULL") return copy.full;
    if (code === "INVALID_EVENT" || code === "EVENTS_OVERLAP" || error?.key === "EVENTS_OVERLAP") return copy.overlap;
    if (code === "EVENT_DATE_OUT_OF_RANGE" || error?.key === "EVENT_DATE_OUT_OF_RANGE") return copy.dates;
    return errorText?.(error) || copy.failed;
  }
  async function readTable() {
    const response = await command("ADMIN_LIST_EVENTS", {});
    if (alive()) accept(response.data);
  }
  async function mutate(name, payload) {
    if (busy || !alive()) return false;
    busy = true; notice = "";
    if (editor) renderEditor(); else renderWeek();
    try {
      const response = await command(name, { ...payload, expectedRevision: table.revision });
      if (!alive()) return false;
      if (validTable(response.data)) accept(response.data);
      else await readTable();
      if (!alive()) return false;
      closeEditor();
      notice = copy.saved; noticeDanger = false;
      return true;
    } catch (error) {
      if (!alive()) return false;
      if ((error.code ?? error.message) === "CONFLICT") {
        try { await readTable(); } catch (readError) {
          notice = explanation(readError); noticeDanger = true;
          return false;
        }
        closeEditor();
        notice = copy.changed;
      } else notice = explanation(error);
      noticeDanger = true;
      return false;
    } finally {
      busy = false;
      if (alive()) { if (editor) renderEditor(); else renderWeek(); }
    }
  }
  function timeline(blocks, { editable = false, locked = [], selected, day } = {}) {
    const track = el("div", undefined, `manager-event-track${editable ? " is-editor" : ""}`);
    track.dir = "ltr";
    const paint = () => {
      track.replaceChildren();
      for (let hour = 3; hour < 24; hour += 3) {
        const grid = el("span", undefined, "manager-event-grid");
        grid.style.left = pct(hour * 60); track.append(grid);
      }
      const draw = (block, index, isLocked) => {
        const bit = el("span", undefined, `manager-event-block is-${block.action.toLowerCase()}${block.date ? " is-once" : ""}${isLocked ? " is-locked" : ""}${selected === index && !isLocked ? " is-selected" : ""}`);
        bit.style.left = pct(block.start); bit.style.width = pct(block.end - block.start);
        bit.title = describe(block);
        bit.dataset.eventIndex = String(index);
        if (editable && !isLocked) {
          bit.tabIndex = busy ? -1 : 0; bit.setAttribute("role", "button");
          bit.dataset.eventFocus = `block-${index}`;
          bit.setAttribute("aria-label", describe(block));
          bit.setAttribute("aria-pressed", String(selected === index));
          bit.addEventListener("keydown", (event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault(); editor.selected = index; renderEditor();
            }
          });
        }
        track.append(bit);
      };
      locked.forEach((block, index) => draw(block, index, true));
      blocks.forEach((block, index) => draw(block, index, false));
      const current = now();
      if (current?.day === day && (!editor?.mode || editor.mode === table.today)) {
        const mark = el("span", undefined, "manager-event-now");
        mark.style.left = pct(current.minute);
        mark.title = `${copy.currentTime} · ${formatMinutes(current.minute)}`;
        mark.setAttribute("role", "img");
        mark.setAttribute("aria-label", mark.title);
        track.append(mark);
      }
    };
    paint();
    if (!editable) return track;
    track.dataset.eventTimeline = "editor";
    let drag;
    track.addEventListener("pointerdown", (event) => {
      if (busy || event.button !== 0) return;
      const bounds = track.getBoundingClientRect();
      const minute = Math.max(0, Math.min(1439, (event.clientX - bounds.left) / bounds.width * 1440));
      const index = blocks.findIndex((block) => block.start <= minute && minute < block.end);
      if (index < 0) {
        if (!editor.color) return;
        const result = insertBlock(blocks, editor.color, minute, locked, editor.mode || undefined);
        if (typeof result === "string") { feedback(copy.overlap); return; }
        const candidate = candidateRows(result.blocks);
        if (replaceAll(candidate, table.today, limit).result === "Full") { feedback(copy.full); return; }
        setDraft(result.blocks); editor.selected = result.index; editor.color = undefined;
        notice = ""; renderEditor(); return;
      }
      event.preventDefault(); editor.selected = index;
      const block = blocks[index];
      const startX = bounds.left + block.start / 1440 * bounds.width;
      const endX = bounds.left + block.end / 1440 * bounds.width;
      const edge = Math.abs(event.clientX - startX) <= 10 ? "start" : Math.abs(event.clientX - endX) <= 10 ? "end" : "move";
      drag = { id: event.pointerId, x: event.clientX, initial: blocks.map((item) => ({ ...item })), index, edge };
      track.setPointerCapture(event.pointerId);
      selected = index; paint(); renderSelected();
    });
    track.addEventListener("pointermove", (event) => {
      if (!drag || drag.id !== event.pointerId || busy) return;
      const width = track.getBoundingClientRect().width;
      const delta = (event.clientX - drag.x) / width * 1440;
      const original = drag.initial[drag.index];
      const next = drag.edge === "move"
        ? moveBlock(drag.initial, drag.index, original.start + delta, locked)
        : resizeBlock(drag.initial, drag.index, drag.edge, original[drag.edge] + delta, locked);
      if (blocksEqual(blocks, next)) return;
      blocks = next;
      setDraft(blocks); notice = ""; paint(); updateSave();
      // Keep native selects in place during a drag. Rebuild their bounds on release.
      const block = blocks[drag.index];
      const panel = dialog.querySelector("[data-event-selected]");
      panel.querySelector("strong").textContent = selectionLabel(block);
      for (const input of panel.querySelectorAll(".manager-event-time")) {
        input.value = String(block[input.dataset.eventFocus]);
      }
    });
    const finish = (event) => {
      if (!drag || drag.id !== event.pointerId) return;
      if (track.hasPointerCapture(event.pointerId)) track.releasePointerCapture(event.pointerId);
      drag = undefined; renderEditor();
    };
    track.addEventListener("pointerup", finish);
    track.addEventListener("pointercancel", finish);
    return track;
  }
  function axis(hours = [0, 4, 8, 12, 16, 20, 24]) {
    const line = el("div", undefined, "manager-event-axis"); line.dir = "ltr";
    for (const hour of hours) {
      const label = el("span", String(hour).padStart(2, "0"));
      label.style.left = `${hour / 24 * 100}%`; line.append(label);
    }
    return line;
  }
  function renderNotice(target) {
    if (!notice && !busy) return;
    const status = el("p", busy ? copy.saving : notice, `manager-event-notice${noticeDanger && !busy ? " is-error" : ""}`);
    status.setAttribute("role", noticeDanger && !busy ? "alert" : "status");
    target.append(status);
  }
  function renderWeek() {
    if (!alive()) return;
    const focus = pendingFocus || (section.contains(document.activeElement) ? document.activeElement.dataset.eventFocus : undefined);
    pendingFocus = undefined;
    section.replaceChildren(); section.setAttribute("aria-busy", String(busy));
    if (!validTable(table)) {
      section.append(el("h3", copy.title), el("p", copy.failed, "manager-event-notice is-error"), action(copy.retry, refresh)); return;
    }
    const current = now();
    const weekStart = table.today ? table.today - weekdayOfEpochDay(table.today) + weekOffset : 0;
    const week = decodeEventWeek(rows().filter(row => row.length < 5 || (weekStart && row[4] >= weekStart && row[4] < weekStart + 7)));
    const top = el("header", undefined, "manager-event-header manager-event-title");
    const add = action(copy.add, () => openEditor(table.today && !weekOffset ? weekdayOfEpochDay(table.today) : 0), "is-primary");
    add.prepend(managerUiIcon("add"));
    add.disabled = busy;
    add.dataset.eventFocus = "add";
    top.append(el("h3", copy.title), add);
    section.append(top);
    const card = el("div", undefined, "manager-event-card");
    const head = el("div", undefined, "manager-event-header");
    const range = el("div", undefined, "manager-event-range");
    const title = weekStart ? weekFormat.formatRange(dayDate(weekStart), dayDate(weekStart + 6)) : copy.weeklyPlanner;
    range.append(el("h4", title));
    if (weekStart) {
      for (const delta of [-7, 7]) {
        const change = action("", () => { weekOffset += delta; renderWeek(); }, "manager-week-jump");
        change.dataset.eventFocus = delta < 0 ? "previous" : "next";
        change.setAttribute("aria-label", delta < 0 ? copy.previous : copy.next);
        change.append(managerUiIcon(delta < 0 ? "previous" : "next"));
        change.disabled = busy || weekOffset + delta < 0 || weekStart + delta > table.today + ONE_TIME_MAX_DAYS_AHEAD;
        range.append(change);
      }
    }
    const capacity = el("div", undefined, "manager-event-capacity");
    const meter = el("meter"); meter.min = 0; meter.max = limit; meter.value = table.items.length;
    meter.setAttribute("aria-label", countLabel(table.items.length));
    capacity.append(el("span", countLabel(table.items.length), "manager-event-count"), meter);
    range.append(capacity);
    const legend = el("div", undefined, "manager-event-legend");
    for (const [type, label] of [["open", copy.open], ["close", copy.close], ["once", copy.once]]) {
      legend.append(el("span", label, `is-${type}`));
    }
    head.append(range, legend);
    card.append(head);
    const chart = el("div", undefined, "manager-event-week");
    // Expand the daytime window for early, late and overnight schedules.
    const visible = week.flat();
    const minute = weekOffset ? undefined : current?.minute;
    const first = Math.floor(Math.min(360, minute ?? 360, ...visible.map(block => block.start)) / 120) * 120;
    const last = Math.ceil(Math.max(1200, minute ?? 1200, ...visible.map(block => block.end)) / 120) * 120;
    const position = value => `${100 * (value - first) / (last - first)}%`;
    chart.style.setProperty("--wm-calendar-rows", String((last - first) / 120));
    const scale = el("div", undefined, "manager-calendar-hours");
    scale.setAttribute("aria-hidden", "true");
    for (let tick = first; tick <= last; tick += 120) {
      if (minute !== undefined && Math.abs(tick - minute) < 45) continue;
      const label = el("div", formatMinutes(tick));
      label.style.top = position(tick);
      scale.append(label);
    }
    if (minute !== undefined) {
      const nowLine = el("span", formatMinutes(minute), "manager-calendar-current");
      nowLine.style.top = position(minute);
      nowLine.title = copy.currentTime;
      scale.append(nowLine);
    }
    chart.append(scale);
    week.forEach((blocks, day) => {
      const row = el("div", undefined, "manager-calendar-day");
      const date = weekStart ? weekStart + day : undefined;
      if (date && date === table.today) row.classList.add("is-today");
      const edit = action("", () => openEditor(day), "manager-event-edit");
      edit.append(el("span", dayNames[day]));
      if (date) edit.append(el("span", compactDate.format(dayDate(date))));
      edit.dataset.eventFocus = `day-edit-${day}`;
      edit.setAttribute("aria-label", `${copy.edit} ${dayNames[day]} ${date ? compactDate.format(dayDate(date)) : ""}`);
      edit.disabled = busy;
      const open = action("", event => {
        const target = event.target.closest("[data-week-block]");
        openEditor(day, target && blocks[Number(target.dataset.weekBlock)]);
      }, "manager-event-day-track");
      open.dataset.eventFocus = `day-track-${day}`;
      open.setAttribute("aria-label", `${copy.edit} ${dayNames[day]}${blocks.length ? ": " + blocks.map(describe).join(", ") : ". " + copy.empty}`);
      open.disabled = busy;
      for (const [index, block] of blocks.entries()) {
        const entry = el("span", undefined, `manager-calendar-entry is-${block.action.toLowerCase()}${block.date ? " is-once" : ""}`);
        entry.dataset.weekBlock = String(index);
        entry.title = describe(block);
        entry.style.top = position(block.start);
        entry.style.height = `${100 * (block.end - block.start) / (last - first)}%`;
        if (block.end - block.start < 100) entry.classList.add("is-compact");
        const duration = el("bdi", `${formatMinutes(block.start)}–${formatMinutes(block.end)}`);
        duration.dir = "ltr";
        entry.append(el("strong", block.action === "OPEN" ? copy.open : copy.close), duration);
        open.append(entry);
        open.append(el("wbr"));
      }
      if (!blocks.length) open.append(el("span", copy.empty, "manager-calendar-empty"));
      row.append(edit, open); chart.append(row);
    });
    card.append(chart, el("p", copy.help, "manager-event-help"));
    section.append(card);
    const controls = el("div", undefined, "manager-event-global-actions");
    controls.append(el("h4", copy.all));
    const clear = action(copy.clear, async () => {
      if (!busy && await confirm(copy.clearConfirm) && alive()) await mutate("ADMIN_CLEAR_EVENTS", {});
    }, "is-danger");
    clear.disabled = busy || table.items.length === 0;
    clear.dataset.eventFocus = "clear";
    const danger = el("div", undefined, "manager-event-clear-row");
    danger.append(el("p", copy.clearHelp, "manager-event-help"), clear);
    controls.append(danger); section.append(controls); renderNotice(section);
    if (focus) section.querySelector(`[data-event-focus='${focus}']`)?.focus();
  }

  function initialFor(mode) { return editor.initial.filter((block) => (block.date || 0) === mode); }
  function draftFor(mode) { return editor.drafts.get(mode) ?? initialFor(mode); }
  function setDraft(next) { editor.drafts.set(editor.mode, next); }
  function edits() {
    return [...editor.drafts.entries()].filter(([mode, blocks]) => !blocksEqual(blocks, initialFor(mode)))
      .map(([mode, blocks]) => ({ ...(mode ? { date: mode } : {}), blocks }));
  }
  function candidateRows(override) {
    const changes = edits();
    if (override) {
      const entry = { ...(editor.mode ? { date: editor.mode } : {}), blocks: override };
      const index = changes.findIndex((change) => (change.date || 0) === editor.mode);
      if (index >= 0) changes[index] = entry; else changes.push(entry);
    }
    return applyDayEdit(rows(), editor.day, changes, [...editor.copyDays]);
  }
  function dirty() { return edits().length > 0; }
  function lockedBlocks() {
    if (editor.mode) return draftFor(0);
    const keys = new Set([...editor.initial.map((block) => block.date).filter(Boolean), ...editor.drafts.keys()]);
    return [...keys].filter(Boolean).flatMap(draftFor);
  }
  function closeEditor() {
    if (editor) pendingFocus = returnFocus?.dataset.eventFocus;
    editor = undefined;
    if (dialog) { dialog.close(); dialog.remove(); dialog = undefined; }
    if (returnFocus?.isConnected) returnFocus.focus();
  }
  async function cancelEditor() {
    if (busy || !editor) return;
    if (!dirty() || await confirm(copy.discard)) { closeEditor(); renderWeek(); }
  }
  function openEditor(day, block) {
    if (busy || !alive()) return;
    notice = ""; returnFocus = document.activeElement;
    editor = { day, mode: 0, initial: decodeEventWeek(rows())[day], drafts: new Map(), selected: undefined, color: undefined, copyDays: new Set() };
    if (block) {
      editor.mode = block.date || 0;
      editor.selected = draftFor(editor.mode).findIndex(item => item.start === block.start);
    }
    dialog = el("dialog", undefined, "manager-events-dialog");
    dialog.dir = section.dir; dialog.setAttribute("aria-labelledby", "manager-event-editor-title");
    dialog.addEventListener("cancel", (event) => { event.preventDefault(); void cancelEditor(); });
    document.body.append(dialog); renderEditor(); dialog.showModal();
    dialog.querySelector("[data-event-mode][aria-pressed='true']")?.focus();
  }
  function updateSave() {
    if (!dialog || !editor) return;
    const check = replaceAll(candidateRows(), table.today, limit);
    const save = dialog.querySelector("[data-event-save]");
    if (save) save.disabled = busy || !dirty() || check.result === "Full";
    const count = dialog.querySelector("[data-event-count]");
    if (count) count.textContent = countLabel(candidateRows().length);
  }
  function renderSelected() {
    const panel = dialog?.querySelector("[data-event-selected]");
    if (!panel || !editor) return;
    panel.replaceChildren();
    const blocks = draftFor(editor.mode), block = blocks[editor.selected];
    for (const choice of dialog.querySelectorAll("[data-event-palette]")) {
      choice.setAttribute("aria-pressed", String(choice.dataset.eventPalette === (block?.action ?? editor.color)));
    }
    if (!block) { panel.append(el("p", copy.choose, "manager-event-help")); return; }
    panel.className = `manager-event-selected is-${block.action.toLowerCase()}`;
    const head = el("div", undefined, "manager-event-header");
    head.append(el("strong", selectionLabel(block)));
    const remove = action("", () => { setDraft(blocks.filter((_, index) => index !== editor.selected)); editor.selected = undefined; renderEditor(); }, "is-danger manager-event-trash");
    const trash = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    trash.setAttribute("viewBox", "0 0 24 24"); trash.setAttribute("width", "19"); trash.setAttribute("height", "19");
    trash.setAttribute("aria-hidden", "true"); trash.setAttribute("fill", "none"); trash.setAttribute("stroke", "currentColor");
    trash.setAttribute("stroke-width", "1.8"); trash.setAttribute("stroke-linecap", "round"); trash.setAttribute("stroke-linejoin", "round");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M3 6h18M9 6V4h6v2M5 6l1 14h12l1-14M10 10v6M14 10v6"); trash.append(path); remove.append(trash);
    remove.setAttribute("aria-label", copy.remove); remove.disabled = busy; head.append(remove); panel.append(head);
    for (const edge of ["start", "end"]) {
      const label = edge === "start" ? copy.start : copy.end;
      const line = el("div", undefined, "manager-event-stepper"); line.append(el("span", label));
      const group = el("div", undefined, "manager-event-stepper-controls"); group.dir = "ltr";
      for (const delta of [-EVENT_MINUTE_STEP, EVENT_MINUTE_STEP]) {
        if (delta > 0) {
          const time = el("select", undefined, "manager-event-time");
          time.setAttribute("aria-label", label);
          time.dataset.eventFocus = edge;
          time.disabled = busy;
          const earliest = edge === "start" ? 0 : block.start + EVENT_MINUTE_STEP;
          const latest = edge === "start" ? block.end - EVENT_MINUTE_STEP : MINUTES_PER_DAY;
          for (let minute = 0; minute <= MINUTES_PER_DAY; minute += EVENT_MINUTE_STEP) {
            const option = el("option", formatMinutes(minute));
            option.value = String(minute);
            option.disabled = option.hidden = minute < earliest || minute > latest;
            time.append(option);
          }
          time.value = String(block[edge]);
          time.addEventListener("change", () => {
            const minute = Number(time.value);
            const result = setBlockTimes(blocks, editor.selected, edge === "start" ? minute : block.start, edge === "end" ? minute : block.end, lockedBlocks());
            if (typeof result === "string") { feedback(result === "overlap" ? copy.overlap : copy.invalid); return; }
            setDraft(result); notice = ""; renderEditor();
          });
          group.append(time);
        }
        const next = setBlockTimes(blocks, editor.selected, edge === "start" ? block.start + delta : block.start, edge === "end" ? block.end + delta : block.end, lockedBlocks());
        const step = action(delta < 0 ? "−" : "+", () => {
          if (next === "overlap") { feedback(copy.overlap); return; }
          if (next !== "invalid") { setDraft(next); notice = ""; renderEditor(); }
        });
        step.dataset.eventFocus = `${edge}-${delta}`;
        step.setAttribute("aria-label", `${label}: ${delta < 0 ? copy.earlier : copy.later}`);
        step.disabled = busy || next === "invalid"; group.append(step);
      }
      line.append(group); panel.append(line);
    }
  }
  function renderEditor() {
    if (!editor || !dialog || !alive()) return;
    const focus = dialog.contains(document.activeElement) ? document.activeElement?.dataset.eventFocus : undefined;
    dialog.replaceChildren(); dialog.setAttribute("aria-busy", String(busy));
    const body = el("div", undefined, "manager-event-editor");
    const head = el("div", undefined, "manager-event-header");
    const title = el("h3", `${copy.edit} ${dayNames[editor.day]}`); title.id = "manager-event-editor-title";
    const count = el("span", "", "manager-event-count"); count.dataset.eventCount = "true";
    head.append(title, count);
    const form = el("div", undefined, "manager-day-form");
    const schedule = el("div", undefined, "manager-day-summary");
    body.append(head, form, schedule);
    const daySelect = el("select", undefined, "manager-event-picker");
    daySelect.dataset.eventFocus = "day-select";
    daySelect.setAttribute("aria-label", copy.edit);
    dayNames.forEach((day, index) => {
      const option = el("option", day);
      option.value = String(index);
      daySelect.append(option);
    });
    daySelect.value = String(editor.day);
    daySelect.disabled = busy;
    daySelect.addEventListener("change", async () => {
      const day = Number(daySelect.value);
      if (dirty() && !await confirm(copy.discard)) { daySelect.value = String(editor.day); return; }
      if (!alive() || !editor || busy) return;
      editor = { day, mode: 0, initial: decodeEventWeek(rows())[day], drafts: new Map(), copyDays: new Set() };
      notice = "";
      renderEditor();
    });
    form.append(daySelect);
    const modes = el("div", undefined, "manager-event-modes"); modes.setAttribute("role", "group"); modes.setAttribute("aria-label", `${copy.weekly} / ${copy.once}`);
    const dates = upcomingDates(editor.day, table.today);
    const targetDate = table.today - weekdayOfEpochDay(table.today) + weekOffset + editor.day;
    const chooseMode = mode => {
      editor.mode = mode; editor.selected = undefined; editor.color = undefined;
      notice = ""; renderEditor();
    };
    for (const mode of dates.length ? [0, dates[0]] : [0]) {
      const chip = action(mode ? copy.once : copy.weekly, () => chooseMode(mode ? (dates.includes(targetDate) ? targetDate : dates[0]) : 0));
      chip.dataset.eventFocus = `mode-${mode}`;
      chip.dataset.eventMode = String(mode); chip.setAttribute("aria-pressed", String(Boolean(editor.mode) === Boolean(mode)));
      chip.disabled = busy; modes.append(chip);
    }
    form.append(modes);
    if (dates.length) {
      const select = el("select", undefined, "manager-event-picker");
      select.hidden = !editor.mode;
      select.disabled = busy;
      select.dataset.eventFocus = "date";
      select.setAttribute("aria-label", copy.once);
      for (const [index, date] of dates.entries()) {
        const option = el("option", weekFormat.format(dayDate(date)));
        option.value = String(date);
        if (index) option.dataset.eventMode = String(date);
        select.append(option);
      }
      select.value = String(editor.mode || dates[0]);
      select.addEventListener("change", () => chooseMode(Number(select.value)));
      form.append(select);
    } else form.append(el("p", copy.clock, "manager-event-help"));
    const palette = el("div", undefined, "manager-event-palette");
    for (const type of ["OPEN", "CLOSE"]) {
      const pick = action(type === "OPEN" ? copy.open : copy.close, () => {
        editor.color = editor.color === type ? undefined : type;
        const blocks = draftFor(editor.mode);
        if (editor.selected !== undefined && blocks[editor.selected]) {
          setDraft(blocks.map((block, index) => index === editor.selected ? { ...block, action: type } : block));
        }
        renderEditor();
      }, `is-${type.toLowerCase()}`);
      pick.dataset.eventPalette = type; pick.setAttribute("aria-pressed", String(editor.color === type)); pick.disabled = busy; palette.append(pick);
      pick.dataset.eventFocus = `palette-${type}`;
    }
    form.append(palette);
    const selected = el("div", undefined, "manager-event-selected"); selected.dataset.eventSelected = "true"; form.append(selected);
    schedule.append(el("h4", dayNames[editor.day]), timeline(draftFor(editor.mode), { editable: true, locked: lockedBlocks(), selected: editor.selected, day: editor.day }), axis([0, 3, 6, 9, 12, 15, 18, 21, 24]), el("p", copy.editHelp, "manager-event-help"));
    const summary = el("div", undefined, "manager-day-entries");
    const activeDate = editor.mode || (dates.includes(targetDate) ? targetDate : dates[0]);
    const dailyBlocks = [...draftFor(0), ...(activeDate ? draftFor(activeDate) : [])].sort((a, b) => a.start - b.start);
    dailyBlocks.forEach(block => {
      const mode = block.date || 0;
      const index = draftFor(mode).findIndex(item => item.start === block.start);
      const entry = action("", () => {
        editor.mode = mode; editor.selected = index; editor.color = undefined;
        notice = ""; renderEditor();
      }, "manager-day-entry");
      entry.dataset.eventFocus = `entry-${mode}-${index}`;
      entry.disabled = busy;
      entry.setAttribute("aria-pressed", String(editor.mode === mode && editor.selected === index));
      const hours = el("bdi", `${formatMinutes(block.start)}–${formatMinutes(block.end)}`);
      hours.dir = "ltr";
      entry.append(hours, el("small", mode ? `${copy.once} · ${compactDate.format(dayDate(mode))}` : copy.weekly),
        el("strong", block.action === "OPEN" ? copy.open : copy.close, `is-${block.action.toLowerCase()}`));
      summary.append(entry);
    });
    schedule.append(summary);
    if (!editor.mode) {
      const copyCard = el("fieldset", undefined, "manager-event-copy"); copyCard.append(el("legend", copy.copy), el("p", copy.copyHelp, "manager-event-help"));
      const changed = addedBlocks(initialFor(0), draftFor(0)).length > 0;
      const choices = el("div", undefined, "manager-event-copy-days");
      dayNames.forEach((name, day) => {
        if (day === editor.day) return;
        const label = el("label"), input = el("input"); input.type = "checkbox"; input.value = String(day);
        input.dataset.eventCopyDay = String(day); input.checked = editor.copyDays.has(day); input.disabled = busy || !changed;
        input.dataset.eventFocus = `copy-${day}`;
        input.addEventListener("change", () => { if (input.checked) editor.copyDays.add(day); else editor.copyDays.delete(day); renderEditor(); });
        label.append(input, el("span", name)); choices.append(label);
      });
      copyCard.append(choices);
      if (!changed) copyCard.append(el("p", copy.copyEmpty, "manager-event-help"));
      schedule.append(copyCard);
    }
    renderNotice(form);
    const footer = el("div", undefined, "manager-event-footer");
    const save = action(busy ? copy.saving : copy.save, async () => {
      const check = replaceAll(candidateRows(), table.today, limit);
      if (check.result !== "Ok") { feedback(check.result === "Overlap" ? copy.overlap : check.result === "Full" ? copy.full : check.result === "DateOutOfRange" ? copy.dates : copy.invalid); return; }
      if (!await confirm(copy.saveConfirm) || !alive()) return;
      await mutate("ADMIN_SET_EVENTS", { today: table.today, items: toWireRows(check.table, table.today) });
    }, "is-primary");
    save.dataset.eventSave = "true";
    save.dataset.eventFocus = "save";
    const cancel = action(copy.cancel, cancelEditor); cancel.disabled = busy;
    cancel.dataset.eventFocus = "cancel";
    footer.append(save, cancel); form.append(footer); dialog.append(body);
    renderSelected(); updateSave();
    if (focus) dialog.querySelector(`[data-event-focus='${focus}']`)?.focus();
  }
  async function refresh() {
    if (busy || !alive()) return;
    busy = true; notice = copy.loading; noticeDanger = false;
    renderWeek();
    try { await readTable(); notice = ""; } catch (error) { notice = explanation(error); noticeDanger = true; }
    finally { busy = false; if (alive()) renderWeek(); }
  }
  renderWeek();
  timer = setInterval(() => { if (alive() && !editor && !busy) renderWeek(); }, 60_000);
  return {
    refresh,
    dispose() { if (disposed) return; disposed = true; clearInterval(timer); closeEditor(); section.remove(); },
  };
}
