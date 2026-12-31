import { getTutorialQueue, setTutorialQueue } from "./api/index.js?v=20261231tutorials1";
import { languageNameIn } from "./language-names.js";
import { SITE_LANGUAGES } from "./site-languages.js";

function validStatus(queue) {
  return typeof queue?.enabled === "boolean" && typeof queue.ready === "boolean" &&
    [queue.version, queue.total, queue.uploaded, queue.linked, queue.today].every(value => Number.isSafeInteger(value) && value >= 0) &&
    queue.linked <= queue.uploaded && queue.uploaded <= queue.total &&
    queue.dailyLimit === 10 && queue.today <= queue.dailyLimit &&
    (queue.issue === null || typeof queue.issue === "string") &&
    (queue.next === null || (SITE_LANGUAGES.some(({ code }) => code === queue.next?.language) &&
      typeof queue.next.episode === "string" && /^0[1-6]$/.test(queue.next.episode)));
}

export function mountTutorialQueue(container, user, language, copy) {
  const issueText = new Map([
    ["configuration", copy("יש להשלים את הגדרות הפרסום בשרת.", "Finish configuring tutorial publishing on the server.")],
    ["authorization", copy("אשרו גישה לערוץ ולפלייליסטים בחיבור YouTube.", "Authorize channel and playlist access in the YouTube connection below.")],
    ["manifest", copy("יש לבדוק את רשימת ההדרכות וקובצי הווידאו בשרת.", "Check the tutorial list and video files on the server.")],
    ["quota", copy("מכסת YouTube נוצלה. יש להמתין לחידוש המכסה.", "Waiting for the YouTube quota to reset.")],
    ["review", copy("יש לבדוק את ההעלאה האחרונה בערוץ לפני ההמשך.", "Check the latest upload on the channel before continuing.")],
    ["retry", copy("ההעלאה ממתינה לניסיון נוסף.", "An upload is waiting for another attempt.")],
    ["linking", copy("סרטון שהועלה ממתין לקישור לפלייליסט ולאתר.", "An uploaded video is waiting for its playlist and website link.")],
    ["founder", copy("יש לבדוק את הרשאת המייסד לפרסום.", "Check the founder’s publishing access.")],
  ]);
  const element = (tag, parent, text = "") => {
    const node = document.createElement(tag);
    node.textContent = text;
    parent.append(node);
    return node;
  };
  const header = element("div", container);
  header.className = "tutorial-heading";
  element("h2", header, copy("הדרכות YouTube", "YouTube tutorials")).id = "tutorials-title";
  const badge = element("strong", header);
  badge.setAttribute("role", "status");
  element("p", container, copy(
    "השרת מעלה עד 10 סרטונים ביום בכל השפות יחד בין 19:50 ל־23:00 לפי שעון ישראל, גם כשהמחשב כבוי. כל סרטון מקושר לדף הבית בשפה המתאימה.",
    "The server uploads up to 10 videos a day across all languages between 19:50 and 23:00 Israel time, even when your computer is off. Each video gets a link on the matching homepage.",
  ));
  const metrics = element("dl", container);
  function metric(label) {
    const group = element("div", metrics);
    element("dt", group, label);
    return element("dd", group);
  }
  const today = metric(copy("היום לפי שעון ישראל", "Today in Israel"));
  const uploaded = metric(copy("הועלו לערוץ", "Uploaded to YouTube"));
  const linked = metric(copy("קושרו לאתר", "Linked on site"));
  const next = metric(copy("ההדרכה הבאה", "Next tutorial"));
  today.dir = uploaded.dir = linked.dir = "ltr";
  const message = element("p", container);
  message.setAttribute("role", "status");
  const actions = element("div", container);
  actions.className = "tutorial-actions";
  const toggle = element("button", actions);
  const reload = element("button", actions, copy("רענון", "Refresh"));
  toggle.type = reload.type = "button";
  let current;
  let busy = false;
  const active = () => header.isConnected;

  function render(notice = "") {
    const complete = current?.total > 0 && current.linked === current.total;
    const problem = current && (!current.ready || current.issue !== null);
    const blocked = copy("נדרשת בדיקה", "Needs attention");
    const paused = copy("מושהה", "Paused");
    badge.textContent = !current ? copy("לא זמין", "Unavailable")
      : complete ? copy("הושלם", "Complete")
      : !current.enabled ? paused
      : problem ? blocked
      : current.today === current.dailyLimit ? copy("המכסה היומית הושלמה", "Daily limit reached")
      : copy("מופעל", "Enabled");
    badge.dataset.tone = !current || (problem && !complete) ? "warning" : complete || current.enabled ? "active" : "paused";
    metrics.hidden = toggle.hidden = !current;
    if (current) {
      today.textContent = `${current.today} / ${current.dailyLimit}`;
      uploaded.textContent = `${current.uploaded} / ${current.total}`;
      linked.textContent = `${current.linked} / ${current.total}`;
      next.textContent = current.next ? `${languageNameIn(language, current.next.language)} · ${current.next.episode}` : "—";
      toggle.textContent = current.enabled ? copy("השהיית התור", "Pause queue") : copy("הפעלת התור", "Resume queue");
      toggle.disabled = !current.enabled && (!current.ready || complete);
    }
    message.textContent = notice || (problem && !complete ? issueText.get(current.issue) ?? blocked : "");
    message.hidden = !message.textContent;
  }

  async function update(write = false) {
    if (busy || !active()) return;
    busy = reload.disabled = toggle.disabled = true;
    container.setAttribute("aria-busy", "true");
    let notice;
    try {
      let result;
      if (write) {
        try {
          result = await setTutorialQueue(user, !current.enabled, current.version);
        } catch (error) {
          if (!active()) return;
          // A concurrent change or a lost reply needs a read, never a second write.
          notice = error.status === 409
            ? copy("מצב התור השתנה. בדקו את הנתונים המעודכנים.", "The queue changed. Review the latest status.")
            : copy("העדכון לא אושר. בדקו את המצב הנוכחי.", "Could not confirm the change. Check the current status.");
        }
      }
      result ??= await getTutorialQueue(user);
      current = validStatus(result) ? result : undefined;
    } catch {
      current = undefined;
    } finally {
      if (active()) {
        busy = reload.disabled = false;
        container.removeAttribute("aria-busy");
        render(current ? notice : copy("טעינת התור נכשלה. נסו לרענן.", "Could not load the queue. Refresh to try again."));
        container.hidden = false;
      }
    }
  }
  const refresh = () => void update();
  reload.addEventListener("click", refresh);
  toggle.addEventListener("click", () => void update(true));
  refresh();
  return {
    refresh,
    dispose() {
      container.hidden = true;
      container.removeAttribute("aria-busy");
      container.replaceChildren();
    },
  };
}
