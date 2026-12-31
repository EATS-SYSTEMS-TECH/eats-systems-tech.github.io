import { cancelSocialSchedule, scheduleSocialPost, socialSchedules } from "./api/index.js?v=20261231social2";

export const defaultZone = "Asia/Jerusalem";
const formatters = new Map();
function wallFormat(zone) {
  if (!formatters.has(zone)) formatters.set(zone, new Intl.DateTimeFormat("en-CA", {
    timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }));
  return formatters.get(zone);
}
function wall(instant, zone) {
  const {year, month, day, hour, minute} = Object.fromEntries(wallFormat(zone).formatToParts(new Date(instant)).map(p => [p.type, p.value]));
  return { date: [year, month, day].join("-"), time: hour + ":" + minute };
}

// The instants for a wall time under the zone's offsets on either side of a
// possible clock change.
function candidates(requested, zone) {
  return [requested - 86400000, requested + 86400000].map(sample => {
    const parts = wall(sample, zone);
    return requested - (Date.parse(parts.date + "T" + parts.time + ":00Z") - sample);
  });
}

// Exactly one round trip must match the chosen minute; a gap or fold needs a new time.
export function scheduleInstant(date, time, zone = defaultZone) {
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || !/^\d\d:\d\d$/.test(time)) return;
  const requested = Date.parse(date + "T" + time + ":00Z");
  if (!Number.isFinite(requested)) return;
  const matches = new Set(candidates(requested, zone).filter(instant => {
    const check = wall(instant, zone);
    return check.date === date && check.time === time;
  }));
  if (matches.size === 1) return new Date([...matches][0]).toISOString();
}

// Some zones change their clocks at midnight, so a calendar range takes the
// wider side instead of requiring an exact 00:00.
export function calendarRange(from, to, zone = defaultZone) {
  const midnight = date => candidates(Date.parse(date + "T00:00:00Z"), zone);
  return [Math.min(...midnight(from)), Math.max(...midnight(to))].map(instant => new Date(instant).toISOString());
}

// The browser's own zone joins a short list; Israel stays first and default.
export function scheduleZones(copy, browserZone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const zones = new Map([
    [defaultZone, copy("שעון ישראל", "Israel time")],
    ["Europe/London", copy("לונדון", "London")],
    ["Europe/Berlin", copy("ברלין", "Berlin")],
    ["America/New_York", copy("ניו יורק", "New York")],
    ["America/Los_Angeles", copy("לוס אנג׳לס", "Los Angeles")],
    ["Asia/Dubai", copy("דובאי", "Dubai")],
    ["Asia/Tokyo", copy("טוקיו", "Tokyo")],
    ["UTC", copy("זמן אוניברסלי", "Universal time")],
  ]);
  if (browserZone && /^[a-zA-Z][a-zA-Z0-9_+\-/]{0,95}$/.test(browserZone) && !zones.has(browserZone)) {
    zones.set(browserZone, copy("שעון המכשיר", "This device"));
  }
  return new Map([...zones].map(([id, name]) => [id, name + " · " + id]));
}

export function scheduleIssue(reason, copy) {
  return {
    late: copy("השליחה לא התחילה בזמן ולכן נעצרה. הפוסט לא נשלח לשום יעד.", "Sending did not start on time, so it was stopped. The post was not sent anywhere."),
    access: copy("הרשאת המייסד לא אומתה במועד השליחה. הפוסט לא נשלח לשום יעד.", "Founder access could not be confirmed at the scheduled time. The post was not sent anywhere."),
    destination: copy("אחד היעדים לא היה מוכן במועד השליחה. בדקו את החיבורים. הפוסט לא נשלח לשום יעד.", "A destination was not ready at the scheduled time. Check the connections. The post was not sent anywhere."),
  }[reason] ?? copy("יעד אחד או יותר דורש בדיקה. הפרטים נמצאים בהיסטוריה.", "One or more destinations need a check. See the post history for details.");
}

// A row in progress or stopped holds every other post that includes Instagram.
export const rowPending = copy => copy(
  "שורה באינסטגרם עדיין בטיפול או נעצרה, ולכן הפוסט לא נשלח לשום יעד. השלימו או בטלו את השורה, ואז פרסמו מההיסטוריה.",
  "An Instagram row is in progress or stopped, so this post was not sent anywhere. Finish or cancel the row, then publish from history.",
);

function problem(date, time, copy, zone) {
  if (!date || !time) return copy("בחרו תאריך ושעה.", "Choose a date and time.");
  const iso = scheduleInstant(date, time, zone);
  if (!iso) return copy("השעה חסרה או חוזרת במעבר לשעון קיץ או חורף. בחרו שעה אחרת.", "This time is skipped or repeated during a clock change. Choose another time.");
  if (Date.parse(iso) <= Date.now()) return copy("בחרו מועד עתידי לפי אזור הזמן שנבחר.", "Choose a future time in the selected time zone.");
  return "";
}

const names = { facebook: "Facebook", instagram: "Instagram", youtube: "YouTube", linkedin: "LinkedIn", threads: "Threads", tiktok: "TikTok" };
const byId = id => document.getElementById(id);
const element = (tag, text) => {
  const item = document.createElement(tag);
  if (text !== undefined) item.textContent = text;
  return item;
};
function button(text, action) {
  const node = element("button", text);
  node.type = "button";
  node.addEventListener("click", action);
  return node;
}

export function mountSocialCalendar(user, language, copy, updateForm, refreshHistory) {
  const root = byId("social-agenda");
  const field = byId("social-time");
  const later = field.querySelector('[value="later"]');
  const saveOnly = field.querySelector('[value="save"]');
  const date = byId("schedule-day");
  const time = byId("schedule-hour");
  const warning = byId("schedule-warning");
  const dateLabel = copy("תאריך", "Date"), timeLabel = copy("שעה", "Time");
  const zones = scheduleZones(copy);
  let zone = defaultZone;
  const today = () => wall(Date.now(), zone).date;
  // Calendar days are plain dates held at noon UTC, whatever the chosen zone.
  const fmt = options => new Intl.DateTimeFormat(language, { timeZone: "UTC", calendar: "gregory", ...options });
  const monthName = fmt({ month: "long", year: "numeric" });
  const dayName = fmt({ weekday: "long", day: "numeric", month: "long" });
  const weekday = fmt({ weekday: "short" });
  const readable = instant => fmt({ timeZone: zone, dateStyle: "medium", timeStyle: "short" }).format(new Date(instant));
  const selected = () => scheduleInstant(date.value, time.value, zone);
  byId("social-time-label").textContent = copy("מועד הפרסום", "Publication time");
  byId("social-now").textContent = copy("עכשיו", "Now");
  byId("social-later").textContent = copy("תזמון", "Schedule");
  byId("social-save").textContent = copy("שמירה בלי שליחה", "Save without sending");
  byId("schedule-day-label").textContent = dateLabel;
  byId("schedule-hour-label").textContent = timeLabel;
  const zoneNote = byId("schedule-zone");
  const zonePickers = [];
  function zonePicker() {
    const label = element("label"), select = element("select");
    label.append(element("span", copy("אזור זמן", "Time zone")), select);
    for (const [id, name] of zones) {
      const option = element("option", name);
      option.value = id;
      select.append(option);
    }
    select.value = zone;
    select.addEventListener("change", () => setZone(select.value));
    zonePickers.push(select);
    return label;
  }
  const formZone = zonePicker();
  zoneNote.before(formZone);
  // The inputs keep it as their description; the picker shows the same text.
  zoneNote.hidden = true;
  zoneNote.textContent = zones.get(zone);
  field.hidden = root.hidden = false;
  date.min = today();
  function change() {
    if (later.checked && !date.value) date.value = today();
    updateForm(false);
    if (later.checked && date.value && date.value !== active) void open(date.value);
  }
  field.addEventListener("change", change);
  function setZone(next) {
    if (disposed || saving || !zones.has(next)) {
      for (const select of zonePickers) select.value = zone;
      return;
    }
    const wasToday = active === today();
    zone = next;
    for (const select of zonePickers) select.value = zone;
    zoneNote.textContent = zones.get(zone);
    date.min = today();
    updateForm(false);
    void open(wasToday ? today() : active);
  }
  function sync(live, busy) {
    // If permissions change, keep the user's scheduled intent and block submit.
    // Never fall back to immediate delivery.
    field.disabled = busy;
    later.disabled = !live && !later.checked;
    use.hidden = !live || busy || active < today();
    byId("publish-at").hidden = !later.checked;
    const unavailable = copy("תזמון זמין רק ליעדים שמוכנים לפרסום.", "Scheduling requires destinations that are ready to publish.");
    warning.textContent = !live ? unavailable : later.checked ? problem(date.value, time.value, copy, zone) : "";
    warning.hidden = !warning.textContent;
    if (live && saveOnly.checked) {
      byId("approve-label").textContent = copy("אישור ושמירת הפוסט", "Approve and save post");
      byId("social-mode").textContent = copy("הפוסט יישמר בהיסטוריה ולא יישלח. משם אפשר לפרסם או לתזמן אותו, או לצרף אותו לשורה באינסטגרם.",
        "The post is saved in history and not sent. From there you can publish or schedule it, or use it in an Instagram row.");
    }
    if (!later.checked) return;
    byId("approve-label").textContent = copy("אישור ותזמון הפוסט", "Approve and schedule post");
    const instant = !warning.textContent && selected();
    byId("social-mode").textContent = instant
      ? copy("הפרסום מתוכנן ל־", "Scheduled publication · ") + readable(instant) + " · " + zone
      : copy("הפוסט יישלח במועד שתבחרו.", "The post will be sent at the time you choose.");
    return instant || null;
  }

  const heading = element("h2", copy("לוח פרסומים", "Publishing calendar"));
  heading.id = "agenda-title";
  const layout = element("div"), grid = element("div"), panel = element("div"), side = element("div");
  const toolbar = element("div"), month = element("strong"), dayTitle = element("h3"), details = element("div");
  const notice = element("p");
  layout.className = "agenda-layout";
  grid.className = "agenda-grid";
  toolbar.className = "agenda-toolbar";
  side.className = "agenda-day";
  notice.setAttribute("role","status");
  month.setAttribute("aria-live","polite");
  const prev = button("‹", () => shift(-1)), next = button("›", () => shift(1));
  prev.setAttribute("aria-label", copy("החודש הקודם", "Previous month"));
  next.setAttribute("aria-label", copy("החודש הבא", "Next month"));
  toolbar.append(prev, month, next);
  panel.append(toolbar, grid);
  const use = button(copy("בחירת היום לפוסט חדש","Use this date for a new post"), () => {
    if (field.disabled || later.disabled) return;
    later.checked = true;
    date.value = active;
    change();
    time.focus();
  });
  use.className = "use-date";
  const zoneField = element("div");
  zoneField.className = "date-fields";
  zoneField.append(zonePicker());
  side.append(dayTitle, zoneField, notice, details, use);
  layout.append(panel, side);
  root.replaceChildren(heading, layout);

  const states = {
    scheduled: copy("מתוזמן", "Scheduled"),
    dispatching: copy("בשליחה", "Sending"),
    completed: copy("הטיפול הסתיים", "Completed"),
    needs_attention: copy("נדרשת בדיקה", "Needs review"),
  };
  const tiktokSending = copy("נשלח או בשליחה. את הטיוטה ב־TikTok משלימים באפליקציה.", "Sent or sending. A TikTok draft is finished in the app.");
  let active = today(), posts = [], request = 0, disposed = false, saving = false, loaded = false;
  // A month with too many posts for one answer is browsed a day at a time.
  let daily = false;
  const nextDay = day => new Date(Date.parse(day + "T12:00Z") + 86400000).toISOString().slice(0,10);
  const monthStart = offset => {
    const [y, m] = active.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1 + offset, 1, 12)).toISOString().slice(0,10);
  };
  function shift(delta) {
    const date = monthStart(delta);
    void open(date.slice(0,7) === today().slice(0,7) ? today() : date);
  }
  function drawGrid() {
    const begin = new Date(monthStart(0) + "T12:00Z");
    month.textContent = monthName.format(begin);
    const days = [];
    for (let n=0; n<7; n++) days.push(element("span",weekday.format(new Date(Date.UTC(2023,0,1+n,12)))));
    for (let n=0; n<begin.getUTCDay(); n++) days.push(element("span"));
    const counts = new Map();
    for (const item of posts) {
      const day = wall(item.scheduledAt, zone).date;
      counts.set(day, 1 + (counts.get(day) || 0));
    }
    for (let d = begin; d.toISOString().slice(0,7) === active.slice(0,7); d.setUTCDate(d.getUTCDate()+1)) {
      const day = d.toISOString().slice(0,10);
      const pick = button(String(d.getUTCDate()), () => {
        active = day;
        drawGrid();
        if (loaded && !daily) drawDigest();
        else void open(day);
        grid.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
      });
      pick.setAttribute("aria-pressed",String(day === active));
      pick.setAttribute("aria-label",dayName.format(d) + (counts.has(day) ? " · " + copy("פוסטים", "Posts") + " " + counts.get(day) : ""));
      if (day === today()) pick.setAttribute("aria-current","date");
      if (counts.has(day)) pick.dataset.posts = counts.get(day);
      days.push(pick);
    }
    grid.replaceChildren(...days);
  }
  function ask(actions, { prompt, when, label, run, back = drawDigest }) {
    const day = element("input"), hour = element("input");
    if (when) {
      day.type = "date"; day.min = today(); day.value = when.date;
      hour.type = "time"; hour.value = when.time;
      day.setAttribute("aria-label", dateLabel);
      hour.setAttribute("aria-label", timeLabel);
    }
    const save = button(label, async () => {
      if (saving || disposed) return;
      if (when && (notice.textContent = problem(day.value,hour.value,copy,zone))) return;
      saving = true;
      save.disabled = true;
      notice.textContent = copy("שומרים…","Saving…");
      const ticket = request;
      try {
        await run(when && scheduleInstant(day.value,hour.value,zone), zone);
        if (disposed) return;
        refreshHistory();
        await open(when && request === ticket ? day.value : active);
      } catch {
        if (!disposed) await open(active,copy("השינוי לא נשמר. בדקו את המצב העדכני בלוח.", "Change not saved. Check the current schedule."));
      } finally { saving = false; }
    });
    const cancel = button(copy("חזרה","Back"),back);
    actions.replaceChildren(...(when ? [day,hour] : [element("p",prompt)]),save,cancel);
    (when ? day : cancel).focus();
  }
  // Choose a time for a post that was approved earlier and has no schedule.
  function scheduleApproved(post) {
    if (disposed || saving) return;
    ++request;
    loaded = false;
    use.hidden = true;
    notice.textContent = "";
    dayTitle.textContent = copy("תזמון פוסט שאושר", "Schedule an approved post");
    const item = element("article"), actions = element("div");
    const title = element("strong",post.platforms.map(p => names[p] || p).join(", "));
    const text = element("p", post.caption || copy("ללא כיתוב","No caption"));
    title.dir = "ltr";
    text.dir = "auto";
    actions.className = "agenda-actions";
    item.append(title,text,actions);
    details.replaceChildren(item);
    ask(actions, {
      when: { date: active < today() ? today() : active, time: "" },
      label: copy("אישור התזמון","Confirm schedule"),
      run: (instant, timeZone) => scheduleSocialPost(user,post.id,post.platforms,instant,undefined,timeZone),
      back: () => void open(active),
    });
  }
  function drawDigest() {
    dayTitle.textContent = dayName.format(new Date(active + "T12:00Z"));
    details.replaceChildren();
    const items = posts.filter(item => wall(item.scheduledAt, zone).date === active);
    if (!items.length) details.append(element("p",copy("אין פרסומים ביום הזה.", "No posts for this day.")));
    for (const post of items) {
      const item = element("article");
      const title = element("strong",wall(post.scheduledAt, zone).time + " · " + post.platforms.map(p => names[p] || p).join(", "));
      title.dir = "ltr";
      const text = element("p", post.caption || copy("ללא כיתוב","No caption"));
      text.dir = "auto";
      item.append(title,element("small",post.status === "dispatching" && post.platforms.includes("tiktok") ? tiktokSending : states[post.status] || post.status),text);
      if (post.status === "needs_attention") item.append(element("p",scheduleIssue(post.reason,copy)));
      details.append(item);
      // A post past its time can still wait for an Instagram row, so it can be cancelled.
      if (post.status !== "scheduled") continue;
      const actions = element("div");
      actions.className = "agenda-actions";
      item.append(actions);
      function edit(cancel) {
        ask(actions, cancel ? {
          prompt: copy("לבטל את התזמון ולשמור את הפוסט?", "Cancel scheduling and keep this approved post?"),
          label: copy("אישור ביטול התזמון","Confirm cancellation"),
          run: () => cancelSocialSchedule(user,post.id,post.scheduledAt),
        } : {
          when: wall(post.scheduledAt, zone),
          label: copy("שמירת השינוי","Save changes"),
          run: (instant, timeZone) => scheduleSocialPost(user,post.id,post.platforms,instant,post.scheduledAt,timeZone),
        });
      }
      if (Date.parse(post.scheduledAt) > Date.now() && post.platforms.every(name => Object.hasOwn(names,name))) actions.append(button(copy("שינוי מועד","Edit time"),()=>edit(false)));
      actions.append(button(copy("ביטול תזמון","Cancel schedule"),()=>edit(true)));
    }
    use.hidden = active < today() || later.disabled || field.disabled;
  }
  async function open(day, message = "") {
    if (disposed) return;
    const ticket = ++request;
    if (day.slice(0,7) !== active.slice(0,7)) daily = false;
    active = day;
    loaded = false;
    use.hidden = true;
    posts = [];
    drawGrid();
    details.replaceChildren();
    dayTitle.textContent = dayName.format(new Date(active + "T12:00Z"));
    notice.textContent = copy("טוענים את הלוח…","Loading calendar…");
    try {
      const {items} = await socialSchedules(user, ...(daily ? calendarRange(active,nextDay(active),zone) : calendarRange(monthStart(0),monthStart(1),zone)));
      if (disposed || request !== ticket) return;
      posts = items.sort((a,b) => Date.parse(a.scheduledAt)-Date.parse(b.scheduledAt));
      loaded = true;
      notice.textContent = message;
      drawGrid();
      drawDigest();
    } catch (error) {
      if (disposed || request !== ticket) return;
      if (error.code === "SOCIAL_MEDIA_CALENDAR_LIMIT") {
        if (daily) {
          notice.textContent = copy("יש יותר מדי פרסומים ביום הזה לתצוגה בלוח. אפשר לראות אותם בהיסטוריה.", "This day has too many posts for the calendar. See them in the post history.");
          return;
        }
        daily = true;
        notice.textContent = copy("יש יותר מדי פרסומים בחודש הזה לתצוגה אחת. בחרו יום בלוח כדי לראות טווח קצר יותר.", "This month has too many posts to show at once. Pick a day in the calendar for a narrower range.");
        details.replaceChildren(button(copy("הצגת היום הנבחר","Show the selected day"),()=>open(active)));
        return;
      }
      notice.textContent = copy("טעינת הלוח נכשלה.", "Calendar unavailable.");
      details.replaceChildren(button(copy("טעינה מחדש","Reload"),()=>open(active)));
    }
  }
  void open(active);
  return {
    sync,
    get timeZone() { return zone; },
    get saveOnly() { return saveOnly.checked; },
    refresh: () => void open(active),
    scheduleApproved,
    showScheduled: iso => void open(wall(iso, zone).date),
    dispose() {
      disposed = true;
      field.removeEventListener("change", change);
      field.hidden = root.hidden = true;
      formZone.remove();
      zoneNote.hidden = false;
      root.replaceChildren();
    },
  };
}
