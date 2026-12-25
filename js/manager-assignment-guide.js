import { workspaceText } from "./workspace-copy.js";
import { managerUiIcon } from "./manager-ui-icons.js";
import { createManagerDialog } from "./manager-dialog.js";
import { managerConfetti } from "./manager-confetti.js";
import { attachManagerGuideNavigation } from "./manager-guide-navigation.js";
import { managerGuideImageContent } from "./manager-guide-image.js";

/** How a system gets to an organization: its card is dragged in My systems.
    Shown in a dialog. Moving through the steps never moves a system; `onDone`
    runs from the finish screen. */
export function createManagerAssignmentGuide(language = "en", { onDone } = {}) {
  const t = (he, en) => workspaceText(language, he, en);
  const node = (tag, text, className) => {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    if (className) element.className = className;
    return element;
  };
  const images = createManagerDialog({ language });
  const guide = node("div", undefined, "manager-setup-guide manager-assignment-guide");
  guide.append(node("p", t(
    "כל מערכת שייכת לארגון אחד. מעבירים אותה בגרירה, בתוך ״המערכות שלי״.",
    "Each system belongs to one organization. You move it by dragging, in My systems.",
  ), "manager-setup-intro"));
  const steps = node("ol", undefined, "manager-setup-steps");
  for (const [index, [icon, asset, title, description]] of [
    ["systems", "my-systems",
      t("פתחו את ״המערכות שלי״", "Open My systems"),
      t(
        "לכל ארגון יש שורה משלו. בשורה ״ללא ארגון״ נמצאות המערכות שעדיין לא שייכתם.",
        "Every organization has its own row. The “No organization” row holds the systems you have not assigned yet.",
      )],
    ["grip", "drag-system",
      t("גררו את המערכת לשורה של הארגון", "Drag the system to the organization's row"),
      t(
        "לחצו על כרטיס המערכת, גררו אותו לשורה הרצויה ושחררו. בטלפון מחזיקים את הכרטיס לחוץ לרגע ואז גוררים. אפשר גם בלי גרירה: בתפריט שלוש הנקודות של הכרטיס בחרו ״שיוך לארגון״.",
        "Press the system's card, drag it to the row you want and let go. On a phone, press and hold the card for a moment, then drag. You can also do it without dragging: in the card's three-dot menu, select “Assign organization”.",
      )],
    ["admin", "confirm-move",
      t("קראו את ההודעה ואשרו", "Review and confirm"),
      t(
        "החלון מראה איפה המערכת עכשיו ולאן היא עוברת. אם היא יוצאת מארגון, השער ימחק בבדיקה הבאה את רשתות ה־Wi-Fi השמורות בו ויתנתק מ־Manager. אשרו כשאפשר להגיע לשער ולהגדיר בו Wi-Fi מחדש.",
        "The window shows where the system is now and where it goes. If it leaves an organization, the gate deletes its saved Wi-Fi networks on its next check and disconnects from Manager. Confirm when someone can get to the gate and set its Wi-Fi again.",
      )],
    ["organizations", "system-moved",
      t("המערכת בשורה החדשה שלה", "The system is in its new row"),
      t(
        "אנשי הארגון יכולים עכשיו להיכנס אליה לפי התפקיד שלהם. כדי להוציא מערכת מארגון, גררו אותה לשורה ״ללא ארגון״.",
        "People in the organization can now open it, according to their role. To take a system out of an organization, drag it to the “No organization” row.",
      )],
  ].entries()) {
    const step = node("li", undefined, "manager-setup-step-illustrated manager-setup-step-desktop");
    step.dataset.step = String(index + 1);
    const copy = node("div", undefined, "manager-setup-step-copy");
    const symbol = node("span", undefined, "manager-setup-step-icon");
    symbol.append(managerUiIcon(icon));
    copy.append(symbol, node("strong", title), node("p", description));
    const image = node("img");
    image.src = `/assets/img/manager/assignment/${asset}-${language === "he" ? "he" : "en"}.jpg?v=20261225drag1`;
    image.alt = title;
    image.width = 1280;
    image.height = 720;
    image.loading = "lazy";
    image.decoding = "async";
    const zoom = node("span", t("לחצו להגדלה", "Select to enlarge"), "manager-setup-screenshot-zoom");
    zoom.prepend(managerUiIcon("search"));
    const enlarge = node("button", undefined, "manager-setup-screenshot-button");
    enlarge.type = "button";
    enlarge.setAttribute("aria-label", t("הגדלת צילום המסך: ", "Enlarge screenshot: ") + title);
    enlarge.setAttribute("aria-haspopup", "dialog");
    enlarge.append(image, zoom);
    enlarge.addEventListener("click", () => {
      void images.info({ title, className: "manager-guide-image-dialog", content: managerGuideImageContent(image, language) });
    });
    const figure = node("figure", undefined, "manager-setup-screenshot manager-setup-screenshot-desktop");
    figure.append(enlarge);
    const gallery = node("div", undefined, "manager-setup-screenshots");
    gallery.append(figure);
    step.append(copy, gallery);
    steps.append(step);
  }
  attachManagerGuideNavigation({ guide, steps, language,
    labels: [t("המערכות שלי", "My systems"), t("גרירה", "Drag"), t("אישור", "Confirm"), t("סיום", "Finish")],
    completionText: t(
      "כדי להעביר מערכת בין ארגונים, גררו את הכרטיס שלה לשורה אחרת.",
      "To move a system between organizations, drag its card to another row.",
    ),
    finish: {
      label: t("המערכות שלי", "My systems"),
      icon: "systems",
      onShow: () => managerConfetti(guide.closest("dialog") ?? guide),
      onDone,
    },
  });
  // The controls stay last, where the dialog keeps them in view.
  guide.lastElementChild.before(node("p", t(
    "צילומי מסך מתוך מסכי האתר, עם מערכת וארגון לדוגמה. מעבר בין השלבים אינו מבצע שיוך. לחצו על תמונה כדי להגדיל אותה.",
    "Screenshots of the website using an example system and organization. Moving between steps does not assign a system. Select an image to enlarge it.",
  ), "manager-setup-screenshot-note"));
  return guide;
}
