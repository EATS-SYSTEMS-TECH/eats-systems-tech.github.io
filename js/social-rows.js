import {
  cancelSocialRow,
  createSocialRow,
  getSocialPost,
  recentSocialPosts,
  resumeSocialRow,
  saveSocialRotation,
  socialRows,
} from "./api/index.js?v=20261231social2";
import { networkPermalink } from "./social-history.js?v=20261231social2";
import { languageNameIn } from "./language-names.js";
import { SITE_LANGUAGES } from "./site-languages.js";

const pollInterval = 15_000;
const instagramProfile = "https://www.instagram.com/wifigate.io/";
const open = row => ["publishing", "stopped"].includes(row.status);

// The same rule as the server: an approved Instagram-only MP4 with a language
// that has no schedule, belongs to no row and was never sent.
export function rowCandidate(post) {
  if (post?.platforms?.length !== 1 || post.platforms[0] !== "instagram" || post.mediaType !== "video/mp4" ||
      !post.language || post.scheduledAt || post.scheduleStatus || post.rowId) return false;
  if (!post.targets) return true;
  const [target] = post.targets;
  return post.targets.length === 1 && target.status === "staged" && !target.attempt && Boolean(target.assetId);
}

export function mountSocialRows(section, user, copy, { language, onChange = () => {}, languages = SITE_LANGUAGES.map(({ code }) => code) }) {
  const nameOf = code => languageNameIn(language, code);
  const dates = new Intl.DateTimeFormat(language, { dateStyle: "short", timeStyle: "short" });
  const element = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const button = (text, action) => {
    const node = element("button", text);
    node.type = "button";
    node.addEventListener("click", action);
    return node;
  };

  const rowStates = {
    publishing: copy("בפרסום", "Publishing"),
    stopped: copy("נעצרה", "Stopped"),
    completed: copy("הושלמה", "Completed"),
    cancelled: copy("בוטלה", "Cancelled"),
  };
  const postStates = {
    staged: copy("ממתין לתורו", "Waiting"),
    processing: copy("בשליחה", "Sending"),
    provider_processing: copy("בעיבוד באינסטגרם", "Instagram is processing it"),
    published: copy("פורסם", "Published"),
    failed: copy("השליחה נכשלה", "Delivery failed"),
    needs_attention: copy("נדרשת בדיקה באינסטגרם", "Check it on Instagram"),
    unknown: copy("תוצאת השליחה לא ברורה", "Delivery outcome unknown"),
  };
  const unresolved = copy("אינסטגרם לא אישר את תוצאת השליחה. בדקו בחשבון אם הסרטון פורסם.", "Instagram did not confirm the outcome. Check the account for the video.");
  const reasons = {
    access: copy("הרשאת המייסד לא אומתה.", "Founder access could not be confirmed."),
    destination: copy("חשבון Instagram לא היה מוכן לשליחה. בדקו את חיבור Meta.", "The Instagram account was not ready. Check the Meta connection."),
    needs_reconnect: copy("נדרש חידוש הרשאה בחיבור Meta.", "Renew authorization in the Meta connection."),
    rate_limited: copy("אינסטגרם הגביל את קצב הפרסום. נסו שוב מאוחר יותר.", "Instagram limited the publishing rate. Try again later."),
    incompatible_media: copy("הסרטון לא מתאים לאינסטגרם.", "The video does not meet Instagram requirements."),
    video_rejected: copy("הסרטון נדחה או הוסר.", "The video was rejected or removed."),
    session_expired: copy("פג תוקף ההעלאה.", "The upload session expired."),
    needs_attention: copy("הסרטון דורש בדיקה בחשבון Instagram.", "Check the video on the Instagram account."),
    failed: copy("השליחה נכשלה.", "Delivery failed."),
    unknown: unresolved,
    processing: unresolved,
    provider_processing: unresolved,
  };

  const heading = element("h2", copy("שורות באינסטגרם", "Instagram rows"));
  heading.id = "social-rows-title";
  const intro = element("p", copy(
    "כל שורה כוללת שלושה סרטונים, ואנגלית תמיד באמצע. השרת שולח כל סרטון רק אחרי שהקודם פורסם.",
    "Each row has three videos, with English always in the middle. The server sends each one only after the previous one is published.",
  ));
  const notice = element("p");
  notice.setAttribute("role", "status");
  const list = element("div");
  const form = element("form", undefined, "row-form");
  const priorityBox = element("details");
  const refresh = button(copy("רענון השורות", "Refresh rows"), () => void reload());
  const footer = element("div", undefined, "agenda-actions");
  footer.append(refresh);
  section.setAttribute("aria-labelledby", heading.id);
  section.replaceChildren(heading, intro, notice, form, list, priorityBox, footer);
  form.hidden = priorityBox.hidden = true;
  section.hidden = false;

  let rows = [], rotation, drawn, attempt, confirmed;
  let disposed = false, busy = false, stale = false, request = 0, timer;

  function poll() {
    clearTimeout(timer);
    if (disposed || document.hidden || !rows.some(row => row.status === "publishing")) return;
    timer = setTimeout(() => void load(true), pollInterval);
  }
  function visibility() {
    if (document.hidden) clearTimeout(timer);
    else if (!busy && rows.some(row => row.status === "publishing")) void load(true);
  }
  document.addEventListener("visibilitychange", visibility);

  async function load(quiet = false) {
    clearTimeout(timer);
    const ticket = ++request;
    if (!quiet) notice.textContent = copy("טוענים את השורות…", "Loading rows…");
    try {
      const result = await socialRows(user);
      if (disposed || ticket !== request) return false;
      const wasOpen = rows.some(open);
      rows = result.rows;
      // Once a list shows the row, the same videos may start a new one.
      const created = rows.find(row => row.id === attempt?.id);
      if (created) {
        attempt = undefined;
        confirmed = created;
      }
      setRotation(result.rotation);
      if (!quiet || stale) notice.textContent = "";
      stale = false;
      drawRows();
      drawForm();
      if (wasOpen && !rows.some(open)) void loadPosts();
      return true;
    } catch {
      if (disposed || ticket !== request) return false;
      stale = true;
      notice.textContent = copy("טעינת השורות נכשלה. נסו לרענן.", "Could not load the rows. Refresh to try again.");
      return false;
    } finally {
      if (ticket === request) poll();
    }
  }
  async function reload() {
    if (busy) return;
    if (await load()) void loadPosts();
  }

  // One write at a time. An uncertain or refused write is followed by a read,
  // never by a second write.
  async function write(action, failure) {
    if (busy || disposed) return;
    busy = true;
    ++request;
    clearTimeout(timer);
    for (const node of section.querySelectorAll("button")) node.disabled = true;
    notice.textContent = copy("הבקשה בטיפול…", "Working…");
    let message = "";
    try {
      await action();
    } catch (error) {
      message = failure(error);
    }
    if (disposed) return;
    drawn = undefined;
    const loaded = await load(true);
    if (disposed) return;
    busy = false;
    for (const node of section.querySelectorAll("button")) node.disabled = false;
    drawForm();
    drawPriority();
    if (loaded || message) notice.textContent = message;
    onChange();
  }
  const unconfirmed = () => copy("לא ניתן לאשר שהפעולה הושלמה. בדקו את מצב השורה לפני ניסיון נוסף.", "Could not confirm the change. Check the row before trying again.");

  function drawRows() {
    const next = JSON.stringify(rows);
    if (next === drawn) return;
    drawn = next;
    list.replaceChildren(...rows.map(rowCard));
    if (!rows.length) list.append(element("p", copy("טרם פורסמו שורות.", "No rows yet.")));
  }
  function rowCard(row) {
    const card = element("article", undefined, "agenda-day");
    card.dataset.row = row.id;
    card.append(element("h3", copy("שורה מ־", "Row from ") + dates.format(new Date(row.createdAt)) + " · " + (rowStates[row.status] ?? row.status)));
    const tiles = element("ol", undefined, "row-tiles");
    row.posts.forEach((post, index) => {
      const tile = element("li");
      const waiting = post.status === "staged";
      tile.dataset.outcome = post.status;
      if (row.status === "publishing" && index === row.position) tile.setAttribute("aria-current", "step");
      tile.append(element("strong", nameOf(post.language)), " ", element("small", waiting && row.status === "cancelled"
        ? copy("לא נשלח", "Not sent") : postStates[post.status] ?? copy("הסטטוס אינו זמין", "Status unavailable")));
      const href = networkPermalink("instagram", post.permalink);
      if (href) {
        const link = element("a", copy("צפייה ב־Instagram", "View on Instagram"));
        link.href = href;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        tile.append(" ", link);
      }
      tiles.append(tile);
    });
    card.append(tiles);
    if (row.status !== "stopped") return card;
    card.append(element("p", reasons[row.reason] ?? copy("השורה נעצרה ודורשת בדיקה.", "The row stopped and needs a check.")));
    card.append(element("p", copy("פוסטים אחרים שכוללים Instagram ימתינו עד שתמשיכו או תבטלו את השורה.", "Other posts that include Instagram wait until you continue or cancel this row.")));
    const actions = element("div", undefined, "agenda-actions");
    card.append(actions);
    const changed = error => error.status === 409
      ? copy("מצב השורה השתנה, או שמייסד אחר אישר אותה. רק מי שאישר את השורה יכול להמשיך אותה.", "The row changed or another founder approved it. Only the founder who approved a row can continue it.")
      : unconfirmed();
    function choices() {
      actions.replaceChildren();
      // A person must settle a post in review; the server refuses to go past it.
      if (row.posts[row.position]?.status !== "needs_attention") {
        actions.append(button(copy("המשך השורה", "Continue the row"), () => void write(() => resumeSocialRow(user, row.id, row.version), changed)));
      }
      actions.append(button(copy("ביטול השורה", "Cancel the row"), confirmCancel));
    }
    function confirmCancel() {
      const back = button(copy("חזרה", "Back"), choices);
      actions.replaceChildren(
        element("p", copy("סרטונים שכבר פורסמו יישארו באינסטגרם. לבטל את השורה?", "Videos already published stay on Instagram. Cancel this row?")),
        button(copy("אישור ביטול השורה", "Confirm cancellation"), () => void write(() => cancelSocialRow(user, row.id, row.version), changed)),
        back,
      );
      back.focus();
    }
    choices();
    return card;
  }

  // New row
  const slots = [
    { label: copy("סרטון ראשון (צד)", "First video (side)"), fits: code => code !== "en", wanted: () => rotation?.next[0] },
    { label: copy("סרטון שני (אמצע, אנגלית)", "Second video (middle, English)"), fits: code => code === "en", wanted: () => "en" },
    { label: copy("סרטון שלישי (צד)", "Third video (side)"), fits: code => code !== "en", wanted: () => rotation?.next[1] },
  ].map(slot => ({ ...slot, touched: false, select: element("select") }));
  const suggestion = element("p");
  const fields = element("div", undefined, "date-fields");
  for (const slot of slots) {
    const label = element("label");
    label.append(element("span", slot.label), slot.select);
    slot.select.required = true;
    slot.select.addEventListener("change", () => { slot.touched = true; drawForm(); });
    fields.append(label);
  }
  const problem = element("p");
  problem.setAttribute("role", "status");
  const aligned = element("input");
  aligned.type = "checkbox";
  aligned.required = true;
  const alignedLabel = element("label", undefined, "agenda-actions");
  alignedLabel.append(aligned, element("span", copy("בדקתי את הגריד באינסטגרם: השורות מיושרות ויש 0 או 3 פוסטים נעוצים.", "I checked the live Instagram grid: rows are aligned and there are 0 or 3 pinned posts."), "confirmation-copy"));
  const gridLink = element("a", copy("פתיחת הגריד באינסטגרם", "Open the Instagram grid"));
  gridLink.href = instagramProfile;
  gridLink.target = "_blank";
  gridLink.rel = "noopener noreferrer";
  const submit = element("button", copy("אישור ופרסום השורה", "Approve and publish the row"));
  submit.type = "submit";
  const older = button(copy("חיפוש בפוסטים ישנים יותר", "Look in older posts"), () => void loadPosts(true));
  const formActions = element("div", undefined, "agenda-actions");
  formActions.append(submit, older);
  form.append(element("h3", copy("שורה חדשה", "New row")), suggestion, fields, problem, gridLink, alignedLabel, formActions);

  let posts = new Map(), cursor, search = 0, searching = false, searchFailed = false;

  async function loadPosts(more = false) {
    if (disposed || !rotation || rows.some(open)) return;
    const ticket = ++search;
    searching = true;
    searchFailed = false;
    drawForm();
    let next = more ? cursor : undefined;
    const found = new Map(more ? posts : []);
    const enough = () => slots.every(slot => [...found.values()].some(post => post.language === slot.wanted()));
    try {
      let pages = 0;
      do {
        const page = await recentSocialPosts(user, next);
        const details = await Promise.all(page.items.filter(rowCandidate).map(item => getSocialPost(user, item.id)));
        if (disposed || ticket !== search) return;
        for (const { post } of details) if (rowCandidate(post)) found.set(post.id, post);
        next = page.nextCursor ?? undefined;
      } while (next && ++pages < 5 && !enough());
      posts = found;
      cursor = next;
    } catch {
      if (disposed || ticket !== search) return;
      searchFailed = true;
    }
    searching = false;
    drawForm();
  }

  function drawForm() {
    if (disposed) return;
    form.hidden = !rotation || rows.some(open);
    if (form.hidden) return;
    suggestion.textContent = copy("השפות הבאות בתור: ", "Next languages: ") + [rotation.next[0], "en", rotation.next[1]].map(nameOf).join(" · ");
    for (const slot of slots) {
      const chosen = slot.select.value;
      const fitting = [...posts.values()].filter(post => slot.fits(post.language));
      const options = fitting.map(post => {
        const caption = (post.targets[0].caption ?? post.caption) || copy("ללא כיתוב", "No caption");
        const option = element("option", nameOf(post.language) + " · " + (caption.length > 40 ? caption.slice(0, 40) + "…" : caption));
        option.value = post.id;
        return option;
      });
      const empty = element("option", copy("בחרו סרטון", "Choose a video"));
      empty.value = "";
      slot.select.replaceChildren(empty, ...options);
      if (fitting.some(post => post.id === chosen)) slot.select.value = chosen;
      else if (!slot.touched) slot.select.value = fitting.find(post => post.language === slot.wanted())?.id ?? "";
    }
    const missing = [...new Set(slots.filter(slot => !slot.select.value && !slot.touched).map(slot => slot.wanted()))];
    const sides = [slots[0], slots[2]].map(slot => posts.get(slot.select.value)?.language);
    const repeated = sides.filter(code => code && rotation.used.includes(code) && !rotation.priority.includes(code));
    const same = Boolean(sides[0]) && sides[0] === sides[1];
    problem.textContent = searching ? copy("מחפשים סרטונים מתאימים…", "Looking for matching videos…")
      : searchFailed ? copy("טעינת הסרטונים נכשלה. נסו לרענן.", "Could not load the videos. Refresh to try again.")
      : same ? copy("בחרו שתי שפות שונות לצדדים.", "Choose two different languages for the sides.")
      : missing.length ? copy("אין סרטון מאושר בשפה: ", "No approved video in ") + missing.map(nameOf).join(", ") + ". " +
        copy("אשרו סרטון MP4 בשפה הזו ליעד Instagram בלבד עם ״שמירה בלי שליחה״, או בחרו שפה אחרת.", "Approve an MP4 in that language for Instagram only with “Save without sending”, or choose another language.")
      : repeated.length ? repeated.map(nameOf).join(", ") + " · " + copy("השפה כבר הופיעה בסבב הזה, והשרת עשוי לדחות את השורה. אפשר להוסיף אותה לשפות המועדפות.", "Already used in this rotation, so the server may refuse the row. You can add it to the priority languages.")
      : "";
    problem.hidden = !problem.textContent;
    submit.disabled = busy || searching || same || slots.some(slot => !slot.select.value);
    older.hidden = !cursor;
    older.disabled = busy || searching;
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    if (submit.disabled || busy || !aligned.checked) return;
    const ids = slots.map(slot => slot.select.value);
    // The same three posts keep their row id, so a repeat cannot start a second row.
    if (attempt?.key !== ids.join()) attempt = { key: ids.join(), id: crypto.randomUUID() };
    const { id } = attempt;
    void write(() => createSocialRow(user, { id, posts: ids, gridConfirmed: true }), error => ({
      SOCIAL_MEDIA_ROW_CONFLICT: copy("אחד הסרטונים או השפות כבר לא מתאימים לשורה. בחרו שוב.", "A video or language no longer fits this row. Choose again."),
      SOCIAL_MEDIA_ROW_PENDING: copy("שורה אחרת או פוסט אחר באינסטגרם עדיין בטיפול. נסו שוב כשיסתיים.", "Another row or Instagram post is still in progress. Try again when it finishes."),
    }[error.code] ?? copy("לא ניתן לאשר שהשורה נוצרה. בדקו ברשימה. ניסיון חוזר לא יצור שורה נוספת.", "Could not confirm the row. Check the list. Trying again will not create a second row."))).then(() => {
      if (disposed) return;
      // A lost reply still counts once the list shows this row.
      if (confirmed?.id === id && open(confirmed)) {
        aligned.checked = false;
        for (const slot of slots) slot.touched = false;
        notice.textContent = copy("השורה אושרה. ההתקדמות מופיעה ברשימה.", "Row approved. Progress appears in the list.");
      }
      void loadPosts();
    });
  });

  // Priority languages
  const chosen = element("ul");
  const adder = element("select");
  const add = button(copy("הוספה", "Add"), () => {
    if (!adder.value) return;
    draft.push(adder.value);
    drawPriority();
    adder.focus();
  });
  const save = button(copy("שמירת השפות המועדפות", "Save priority languages"), () => {
    const priority = [...draft];
    void write(async () => {
      const result = await saveSocialRotation(user, rotation.version, priority);
      // Accept the saved list as the new starting point of the editor.
      draft = [...result.rotation.priority];
      rotation = result.rotation;
    }, error => {
      if (error.status !== 409) return unconfirmed();
      draft = undefined;
      return copy("השפות המועדפות השתנו בינתיים. בדקו את הרשימה המעודכנת.", "The priority languages changed meanwhile. Review the updated list.");
    });
  });
  let draft;
  const adderLabel = element("label");
  adderLabel.append(element("span", copy("הוספת שפה", "Add a language")), adder);
  const adderField = element("div", undefined, "date-fields");
  adderField.append(adderLabel, add);
  const priorityActions = element("div", undefined, "agenda-actions");
  priorityActions.append(save);
  priorityBox.append(
    element("summary", copy("שפות מועדפות", "Priority languages")),
    element("p", copy("שפה מועדפת יכולה להופיע שוב לפני שהסבב מסתיים.", "A priority language may appear again before the rotation ends.")),
    chosen, adderField, priorityActions,
  );

  function setRotation(next) {
    const edited = rotation && draft && draft.join() !== rotation.priority.join();
    // Unsaved edits stay unless someone else changed the list itself.
    if (!edited || next.priority.join() !== rotation.priority.join()) draft = [...next.priority];
    rotation = next;
    drawPriority();
  }
  function drawPriority() {
    if (disposed || !rotation || !draft) return;
    priorityBox.hidden = false;
    chosen.replaceChildren(...draft.map(code => {
      const item = element("li", nameOf(code) + " ");
      const remove = button(copy("הסרה", "Remove"), () => {
        draft = draft.filter(name => name !== code);
        drawPriority();
        adder.focus();
      });
      remove.setAttribute("aria-label", copy("הסרת ", "Remove ") + nameOf(code));
      remove.disabled = busy;
      item.append(remove);
      return item;
    }));
    if (!draft.length) chosen.append(element("li", copy("לא נבחרו שפות מועדפות.", "No priority languages.")));
    const left = languages.filter(code => code !== "en" && !draft.includes(code));
    adder.replaceChildren(...left.map(code => {
      const option = element("option", nameOf(code));
      option.value = code;
      return option;
    }));
    add.disabled = busy || !left.length;
    save.disabled = busy || draft.join() === rotation.priority.join();
  }

  // The rotation names the languages to look for, so the rows come first.
  void load().then(() => loadPosts());

  const dispose = () => {
    disposed = true;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", visibility);
    section.hidden = true;
    section.replaceChildren();
  };
  // A post saved, scheduled or released elsewhere can change what fits a row.
  dispose.refresh = () => { if (!disposed && !busy) void loadPosts(); };
  return dispose;
}
