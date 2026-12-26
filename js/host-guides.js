import { hostLanguage, hostText } from "./host-locale.js";
import { node } from "./host-ui.js";
import { appSteps } from "./host-system-cards.js";
import { createManagerDialog } from "./manager-dialog.js";
import { managerConfetti } from "./manager-confetti.js";
import { managerGuideArt } from "./manager-guide-image.js";
import { attachManagerGuideNavigation } from "./manager-guide-navigation.js";
import { workspaceText } from "./workspace-copy.js";

// The Help part of the menu: WIFIGATE Manager's guide window and step by step
// navigation, with what is true in WIFIGATE Host. Reading a guide never adds,
// links or moves a system. Host has drawings where Manager shows screenshots.
const t = (hebrew, english) => workspaceText(hostLanguage, hebrew, english);

let dialog;
// The window sits inside the Host shell, like Manager's, and never outlives
// the screen it was opened from.
const guideWindow = () =>
  (dialog ??= createManagerDialog({
    language: hostLanguage,
    host: document.getElementById("host-workspace-shell") ?? document.body,
  }));
export const closeHostGuides = () => dialog?.cancel();

const open = (title, content) =>
  void guideWindow().info({
    title,
    className: "manager-guide-dialog",
    content,
  });

const toMySystems = () =>
  window.dispatchEvent(
    new CustomEvent("host:workspace-view", { detail: "my-systems" }),
  );

function drawing(art) {
  const panel = node("div", undefined, {
    class: "manager-setup-screenshots host-guide-drawing",
  });
  panel.append(managerGuideArt(art));
  return panel;
}

// One step card at a time: its text beside a drawing, then a finish screen
// whose button leads back to My systems.
function steppedGuide({ intro, steps, labels, completion, finishLabel, finishIcon }) {
  const guide = node("div", undefined, { class: "manager-setup-guide" });
  guide.append(node("p", intro, { class: "manager-setup-intro" }));
  const list = node("ol", undefined, { class: "manager-setup-steps" });
  for (const [index, { art, title, description }] of steps.entries()) {
    const step = node("li", undefined, {
      class: "manager-setup-step-illustrated",
      "data-step": String(index + 1),
    });
    const copy = node("div", undefined, { class: "manager-setup-step-copy" });
    copy.append(node("strong", title, { dir: "auto" }));
    if (description) copy.append(node("p", description));
    step.append(copy, drawing(art));
    list.append(step);
  }
  attachManagerGuideNavigation({
    guide,
    steps: list,
    language: hostLanguage,
    labels,
    completionText: completion,
    finish: {
      label: finishLabel,
      icon: finishIcon,
      onShow: () => managerConfetti(guide.closest("dialog") ?? guide),
      onDone: () => {
        closeHostGuides();
        toMySystems();
      },
    },
  });
  return guide;
}

export const setupGuideTitle = () =>
  t("איך מוסיפים מערכת?", "How do I add a system?");

export function openSetupGuide() {
  const sentences = [...appSteps().children].map((step) => step.textContent);
  open(
    setupGuideTitle(),
    steppedGuide({
      intro: hostText(
        "Systems you add from the WIFIGATE app. Link one to an organization to use it there.",
      ),
      steps: ["profile", "choose", "system"].map((art, index) => ({
        art,
        title: sentences[index],
      })),
      labels: [t("החשבון", "Account"), "Host", t("המערכת", "System")],
      completion: t(
        "עברתם את שלושת שלבי ההדרכה. כעת רעננו את ״המערכות שלי״ ובדקו שהמערכת שהוספתם מופיעה ברשימה.",
        "You've reached the end of the three-step guide. Now refresh My systems and check that the system you added appears in the list.",
      ),
      finishLabel: t("רענון", "Refresh"),
      finishIcon: "refresh",
    }),
  );
}

export const assignmentGuideTitle = () =>
  t("איך משייכים לארגון?", "How do I assign a system to an organization?");

export function openAssignmentGuide() {
  open(
    assignmentGuideTitle(),
    steppedGuide({
      intro: t(
        "כל מערכת שייכת לארגון אחד. מעבירים אותה בגרירה, בתוך ״המערכות שלי״.",
        "Each system belongs to one organization. You move it by dragging, in My systems.",
      ),
      steps: [
        {
          art: "rows",
          title: t("פתחו את ״המערכות שלי״", "Open My systems"),
          description: t(
            "לכל ארגון יש שורה משלו. בשורה ״ללא ארגון״ נמצאות המערכות שעדיין לא שייכתם.",
            "Every organization has its own row. The “No organization” row holds the systems you have not assigned yet.",
          ),
        },
        {
          art: "drag",
          title: t(
            "גררו את המערכת לשורה של הארגון",
            "Drag the system to the organization's row",
          ),
          description: t(
            "לחצו על כרטיס המערכת, גררו אותו לשורה הרצויה ושחררו. בטלפון מחזיקים את הכרטיס לחוץ לרגע ואז גוררים. אפשר גם בלי גרירה: לחצו על ״פתיחת סביבת ניהול״ ובחרו ״שיוך לארגון״.",
            "Press the system's card, drag it to the row you want and let go. On a phone, press and hold the card for a moment, then drag. You can also do it without dragging: select “Open workspace”, then “Link to organization”.",
          ),
        },
        {
          art: "confirm",
          title: t("קראו את ההודעה ואשרו", "Review and confirm"),
          description: t(
            "אחרי האישור, ההזמנות והקישורים לאורחים של המערכת שייכים לארגון שבחרתם. אם היא יוצאת מארגון אחר, אורחים שכבר קיבלו קישור יוכלו להיכנס עד סוף השהייה שלהם.",
            "Once you confirm, the system's bookings and guest links belong to the organization you chose. If it leaves another organization, guests who already have a link can still enter until their stay ends.",
          ),
        },
        {
          art: "done",
          title: t("המערכת בשורה החדשה שלה", "The system is in its new row"),
          description: t(
            "אנשי הארגון יכולים עכשיו להשתמש בה לפי התפקיד שלהם. כדי להוציא מערכת מארגון, גררו אותה לשורה ״ללא ארגון״.",
            "People in the organization can now use it, according to their role. To take a system out of an organization, drag it to the “No organization” row.",
          ),
        },
      ],
      labels: [
        t("המערכות שלי", "My systems"),
        t("גרירה", "Drag"),
        t("אישור", "Confirm"),
        t("סיום", "Finish"),
      ],
      completion: t(
        "כדי להעביר מערכת בין ארגונים, גררו את הכרטיס שלה לשורה אחרת.",
        "To move a system between organizations, drag its card to another row.",
      ),
      finishLabel: t("המערכות שלי", "My systems"),
      finishIcon: "systems",
    }),
  );
}

export const organizationGuideTitle = () =>
  t("למה צריך ארגון?", "Why use an organization?");

export function openOrganizationGuide() {
  const guide = node("section", undefined, {
    class: "manager-organization-guide manager-setup-guide",
  });
  guide.append(
    node(
      "p",
      t(
        "ארגון הוא סביבת עבודה משותפת ב־WIFIGATE Host. הוא מרכז את המערכות של מקום אירוח או עסק, את ההזמנות והקישורים לאורחים שלהן ואת הצוות שמנהל אותן.",
        "An organization is a shared workspace in WIFIGATE Host. It brings together the systems of a guesthouse or business, their bookings and guest links, and the team that runs them.",
      ),
      { class: "manager-organization-guide-intro" },
    ),
  );
  const benefits = node("ul", undefined, {
    class: "manager-organization-benefits",
  });
  for (const [art, title, description] of [
    [
      "rows",
      t("כל המערכות במקום אחד", "Systems in one place"),
      t(
        "משייכים לארגון מערכות קיימות ורואים אותן יחד, עם יומן אחד לכל ההזמנות.",
        "Link existing systems and see them together, with one calendar for all their bookings.",
      ),
    ],
    [
      "team",
      t("ניהול משותף לצוות", "Shared team management"),
      t(
        "מצרפים אנשים לארגון, וכל אחד מהם עובד מהחשבון שלו.",
        "Add people to the organization, and each of them works from their own account.",
      ),
    ],
    [
      "roles",
      t("תפקידים ברורים", "Clear responsibilities"),
      t(
        "הבעלים מנהלים את הארגון ואת הצוות. מנהלים מטפלים במערכות ובחיבורים, איש צוות בהזמנות ובקישורים לאורחים, וצופה רואה את היומן, ההזמנות והמערכות בלי לשנות דבר.",
        "The owner manages the organization and its team. Admins manage systems and connections, staff handle bookings and guest links, and viewers see the calendar, bookings and systems without changing anything.",
      ),
    ],
  ]) {
    const item = node("li");
    item.append(
      managerGuideArt(art),
      node("strong", title),
      node("p", description),
    );
    benefits.append(item);
  }
  guide.append(benefits);
  const when = node("p", undefined, { class: "manager-setup-update" });
  when.append(
    node(
      "strong",
      t("מתי כדאי להשתמש בארגון?", "When is an organization useful?"),
    ),
    ` ${t(
      "כשכמה מערכות שייכות לאותו מקום או עסק, או כשיותר מאדם אחד מטפל בהזמנות ובאורחים.",
      "When several systems belong to the same place or business, or more than one person handles its bookings and guests.",
    )}`,
  );
  guide.append(when);
  open(organizationGuideTitle(), guide);
}
