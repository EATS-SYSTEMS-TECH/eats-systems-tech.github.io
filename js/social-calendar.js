import { cancelSocialSchedule, scheduleSocialPost, socialSchedules } from "./api/index.js?v=20261224composer1";

const zone = "Asia/Jerusalem";
const local = new Intl.DateTimeFormat("en-CA", {
  timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
});
function wall(instant) {
  const {year, month, day, hour, minute} = Object.fromEntries(local.formatToParts(new Date(instant)).map(p => [p.type, p.value]));
  return { date: [year, month, day].join("-"), time: hour + ":" + minute };
}

// Sample the zone's offsets on either side of a possible clock change. Exactly
// one round trip must match the chosen minute; a gap or fold needs a new time.
export function scheduleInstant(date, time) {
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || !/^\d\d:\d\d$/.test(time)) return;
  const requested = Date.parse(date + "T" + time + ":00Z");
  if (!Number.isFinite(requested)) return;
  const matches = new Set();
  for (const sample of [requested - 86400000, requested + 86400000]) {
    const parts = wall(sample);
    const offset = Date.parse(parts.date + "T" + parts.time + ":00Z") - sample;
    const instant = requested - offset;
    const check = wall(instant);
    if (check.date === date && check.time === time) matches.add(instant);
  }
  if (matches.size === 1) return new Date([...matches][0]).toISOString();
}

function problem(date, time, copy) {
  if (!date || !time) return copy("בחרו תאריך ושעה.", "Choose a date and time.");
  const iso = scheduleInstant(date, time);
  if (!iso) return copy("השעה חסרה או חוזרת במעבר לשעון קיץ או חורף. בחרו שעה אחרת.", "This time is skipped or repeated during a clock change. Choose another time.");
  if (Date.parse(iso) <= Date.now()) return copy("בחרו מועד עתידי לפי שעון ישראל.", "Choose a future time in Israel.");
  return "";
}

const names = { facebook: "Facebook", instagram: "Instagram", youtube: "YouTube", linkedin: "LinkedIn", threads: "Threads" };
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
  const date = byId("schedule-day");
  const time = byId("schedule-hour");
  const warning = byId("schedule-warning");
  const dateLabel = copy("תאריך", "Date"), timeLabel = copy("שעה", "Time");
  const zoneLabel = copy("שעון ישראל", "Israel time") + " · " + zone;
  const today = () => wall(Date.now()).date;
  const fmt = options => new Intl.DateTimeFormat(language, { timeZone: zone, calendar: "gregory", ...options });
  const monthName = fmt({ month: "long", year: "numeric" });
  const dayName = fmt({ weekday: "long", day: "numeric", month: "long" });
  const weekday = fmt({ weekday: "short" });
  const readable = fmt({ dateStyle: "medium", timeStyle: "short" });
  const selected = () => scheduleInstant(date.value, time.value);
  byId("social-time-label").textContent = copy("מועד הפרסום", "Publication time");
  byId("social-now").textContent = copy("עכשיו", "Now");
  byId("social-later").textContent = copy("תזמון", "Schedule");
  byId("schedule-day-label").textContent = dateLabel;
  byId("schedule-hour-label").textContent = timeLabel;
  byId("schedule-zone").textContent = zoneLabel;
  field.hidden = root.hidden = false;
  date.min = today();
  function change() {
    if (later.checked && !date.value) date.value = today();
    updateForm(false);
    if (later.checked && date.value && date.value !== active) void open(date.value);
  }
  field.addEventListener("change", change);
  function sync(live, busy) {
    // If permissions change, keep the user's scheduled intent and block submit.
    // Never fall back to immediate delivery.
    field.disabled = busy;
    later.disabled = !live && !later.checked;
    use.hidden = !live || busy || active < today();
    byId("publish-at").hidden = !later.checked;
    const unavailable = copy("תזמון זמין רק ליעדים שמוכנים לפרסום.", "Scheduling requires destinations that are ready to publish.");
    warning.textContent = !live ? unavailable : later.checked ? problem(date.value, time.value, copy) : "";
    warning.hidden = !warning.textContent;
    if (!later.checked) return;
    byId("approve-label").textContent = copy("אישור ותזמון הפוסט", "Approve and schedule post");
    const instant = !warning.textContent && selected();
    byId("social-mode").textContent = instant
      ? copy("הפרסום מתוכנן ל־", "Scheduled publication · ") + readable.format(new Date(instant)) + " · " + zone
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
  side.append(dayTitle, element("small", zoneLabel), notice, details, use);
  layout.append(panel, side);
  root.replaceChildren(heading, layout);

  const states = {
    scheduled: copy("מתוזמן", "Scheduled"),
    dispatching: copy("בשליחה", "Sending"),
    completed: copy("הטיפול הסתיים", "Completed"),
    needs_attention: copy("נדרשת בדיקה", "Needs review"),
  };
  let active = today(), posts = [], request = 0, disposed = false, saving = false, loaded = false;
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
      const day = wall(item.scheduledAt).date;
      counts.set(day, 1 + (counts.get(day) || 0));
    }
    for (let d = begin; d.toISOString().slice(0,7) === active.slice(0,7); d.setUTCDate(d.getUTCDate()+1)) {
      const day = d.toISOString().slice(0,10);
      const pick = button(String(d.getUTCDate()), () => {
        active = day;
        drawGrid();
        if (loaded) drawDigest();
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
  function drawDigest() {
    dayTitle.textContent = dayName.format(new Date(active + "T12:00Z"));
    details.replaceChildren();
    const items = posts.filter(item => wall(item.scheduledAt).date === active);
    if (!items.length) details.append(element("p",copy("אין פרסומים ביום הזה.", "No posts for this day.")));
    for (const post of items) {
      const item = element("article");
      const title = element("strong",wall(post.scheduledAt).time + " · " + post.platforms.map(p => names[p] || p).join(", "));
      title.dir = "ltr";
      const text = element("p", post.caption || copy("ללא כיתוב","No caption"));
      text.dir = "auto";
      item.append(title,element("small",states[post.status] || post.status),text);
      details.append(item);
      if (post.status !== "scheduled" || Date.parse(post.scheduledAt) <= Date.now()) continue;
      const actions = element("div");
      actions.className = "agenda-actions";
      item.append(actions);
      function edit(cancel) {
        const when = wall(post.scheduledAt);
        const day = element("input"), hour = element("input");
        day.type = "date"; day.min = today(); day.value = when.date;
        hour.type = "time"; hour.value = when.time;
        day.setAttribute("aria-label", dateLabel);
        hour.setAttribute("aria-label", timeLabel);
        const prompt = element("p",copy("לבטל את התזמון ולשמור את הפוסט?", "Cancel scheduling and keep this approved post?"));
        const save = button(cancel ? copy("אישור ביטול התזמון","Confirm cancellation") : copy("שמירת השינוי","Save changes"),async () => {
          if (saving || disposed) return;
          if (!cancel && (notice.textContent = problem(day.value,hour.value,copy))) return;
          saving = true;
          save.disabled = true;
          notice.textContent = copy("שומרים…","Saving…");
          const ticket = request;
          try {
            if (cancel) await cancelSocialSchedule(user,post.id,post.scheduledAt);
            else await scheduleSocialPost(user,post.id,post.platforms,scheduleInstant(day.value,hour.value),post.scheduledAt);
            if (disposed) return;
            refreshHistory();
            await open(!cancel && request === ticket ? day.value : active);
          } catch {
            if (!disposed) await open(active,copy("השינוי לא נשמר. בדקו את המצב העדכני בלוח.", "Change not saved. Check the current schedule."));
          } finally { saving = false; }
        });
        const back = button(copy("חזרה","Back"),drawDigest);
        actions.replaceChildren(...(cancel ? [prompt] : [day,hour]),save,back);
        (cancel ? back : day).focus();
      }
      if (post.platforms.every(name => Object.hasOwn(names,name))) actions.append(button(copy("שינוי מועד","Edit time"),()=>edit(false)));
      actions.append(button(copy("ביטול תזמון","Cancel schedule"),()=>edit(true)));
    }
    use.hidden = active < today() || later.disabled || field.disabled;
  }
  async function open(day, message = "") {
    if (disposed) return;
    const ticket = ++request;
    active = day;
    loaded = false;
    use.hidden = true;
    posts = [];
    drawGrid();
    details.replaceChildren();
    dayTitle.textContent = dayName.format(new Date(active + "T12:00Z"));
    notice.textContent = copy("טוענים את הלוח…","Loading calendar…");
    try {
      const {items} = await socialSchedules(user, scheduleInstant(monthStart(0),"00:00"), scheduleInstant(monthStart(1),"00:00"));
      if (disposed || request !== ticket) return;
      posts = items.sort((a,b) => Date.parse(a.scheduledAt)-Date.parse(b.scheduledAt));
      loaded = true;
      notice.textContent = message;
      drawGrid();
      drawDigest();
    } catch {
      if (disposed || request !== ticket) return;
      notice.textContent = copy("טעינת הלוח נכשלה.", "Calendar unavailable.");
      details.replaceChildren(button(copy("טעינה מחדש","Reload"),()=>open(active)));
    }
  }
  void open(active);
  return {
    sync,
    showScheduled: iso => void open(wall(iso).date),
    dispose() {
      disposed = true;
      field.removeEventListener("change", change);
      field.hidden = root.hidden = true;
      root.replaceChildren();
    },
  };
}
