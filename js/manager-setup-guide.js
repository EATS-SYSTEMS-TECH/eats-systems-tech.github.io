import { workspaceText } from "./workspace-copy.js";
import { managerUiIcon } from "./manager-ui-icons.js";
import { createManagerDialog } from "./manager-dialog.js";
import { managerConfetti } from "./manager-confetti.js";
import { attachManagerGuideNavigation } from "./manager-guide-navigation.js";
import { managerGuideArt, managerGuideImageContent } from "./manager-guide-image.js";
const node = (tag, text, className) => {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
};

/** Static help for the app's existing first-export flow; performs no actions.
    Shown in a dialog; `onDone` runs from its finish screen. */
export function createManagerSetupGuide(language = "en", { onDone } = {}) {
  const t = (he, en) => (workspaceText(language, he, en));
  const imageDialog = createManagerDialog({ language });
  const screenshots = [
    ["app-home", t("פתחו את תמונת הפרופיל באפליקציה", "Open your profile picture in the app")],
    ["app-profile", t("לחצו על WIFIGATE For Business", "Tap WIFIGATE For Business")],
    ["app-business", t("בחרו WIFIGATE Manager", "Choose WIFIGATE Manager")],
    ["app-system", t("זהו את כרטיס המערכת ואת גישת ה־Admin המקומית", "Find your system card and its local Admin access")],
    ["app-export", t("כפתור ״ייצוא״ (Export) נמצא בתחתית כרטיס המערכת", "Export is at the bottom of the system card")],
    ["desktop-my-systems", t("המערכת שלכם מופיעה ב״המערכות שלי״ — צילום מסך מהמחשב עם נתוני דוגמה", "Your system appears in My systems — a desktop screenshot with example data")],
  ];
  const guide = node("div", undefined, "manager-setup-guide");
  guide.append(
    node(
      "p",
      t(
        "מוסיפים את המערכת דרך אפליקציית WIFIGATE, ואז מנהלים אותה כאן באתר.",
        "Add your system through the WIFIGATE app, then manage it here on the website.",
      ),
      "manager-setup-intro",
    ),
  );
  const steps = node("ol", undefined, "manager-setup-steps");
  for (const [title, description] of [
    [
      t("לחצו על ״הפרופיל שלי״", "Tap My Profile"),
      t(
        "באפליקציית WIFIGATE לחצו על תמונת הפרופיל שבראש המסך. ודאו שהתחברתם לאותו חשבון שבו אתם משתמשים באתר.",
        "In the WIFIGATE app, tap your profile picture at the top of the screen. Make sure you are signed in with the same account you use on this website.",
      ),
    ],
    [
      t("לחצו על WIFIGATE For Business", "Tap WIFIGATE For Business"),
      t(
        "במסך ״הפרופיל שלי״ שנפתח, לחצו על השורה WIFIGATE For Business.",
        "On the My Profile screen that opens, tap the WIFIGATE For Business row.",
      ),
    ],
    [
      t("בחרו WIFIGATE Manager", "Choose WIFIGATE Manager"),
      t(
        "בחלון שנפתח בחרו Manager. לייצוא נדרשת גישת משתמש פעילה ל־WIFIGATE Manager.",
        "In the window that opens, choose Manager. Export requires active User access to WIFIGATE Manager.",
      ),
    ],
    [
      t("בחרו את המערכת שתרצו להוסיף", "Choose the system to add"),
      t(
        "ודאו שהמערכת שמורה באפליקציה ושיש לכם גישת מנהל מקומי פעילה. הפעילו Bluetooth והישארו ליד הבקר. בקבוצה יש לאמת כל מערכת שנכללת בה.",
        "Make sure the system is saved in the app and you have active local administrator access. Enable Bluetooth and stay near the controller. For a group, each included system must be verified.",
      ),
    ],
    [
      t(
        "לחצו ״ייצוא״ (Export) והמתינו לאישור",
        "Select Export and wait for confirmation",
      ),
      t(
        "בכרטיס המערכת לחצו ״ייצוא״ (Export). הישארו במסך עד שתופיע הודעה שהמערכת יוצאה ל־WIFIGATE Manager בהצלחה.",
        "Select Export on the system card. Stay on the screen until the app confirms that the system was exported to WIFIGATE Manager successfully.",
      ),
    ],
    [
      t("חזרו אל המערכות שלי באתר", "Return to My systems on the website"),
      t(
        "פתחו את WIFIGATE Manager באתר עם אותו חשבון, בחרו ״המערכות שלי״ ולחצו ״רענון״. המערכת שיוצאה תופיע ברשימה.",
        "Open WIFIGATE Manager on this website with the same account, select My systems, then Refresh. Your exported system will appear in the list.",
      ),
    ],
  ]) {
    const step = node("li");
    const stepIndex = steps.children.length;
    step.dataset.step = String(stepIndex + 1);
    const copy = node("div", undefined, "manager-setup-step-copy");
    const art = managerGuideArt(["profile", "business", "choose", "system", "export", "website"][stepIndex]);
    copy.append(art, node("strong", title), node("p", description));
    step.append(copy);
    step.classList.add("manager-setup-step-illustrated");
    const gallery = node("div", undefined, "manager-setup-screenshots");
    const [asset, caption] = screenshots[stepIndex];
    const figure = node("figure", undefined, "manager-setup-screenshot");
    const enlarge = node("button", undefined, "manager-setup-screenshot-button");
    enlarge.type = "button";
    enlarge.setAttribute("aria-label", t("הגדלת צילום המסך: ", "Enlarge screenshot: ") + caption);
    enlarge.setAttribute("aria-haspopup", "dialog");
    // The system card: step 4 shows it plain, step 5 points at Export.
    const card = ["app-system", "app-export"].includes(asset);
    const image = node("img");
    const desktop = asset === "desktop-my-systems";
    image.src = desktop
      ? `/assets/img/manager/setup/${asset}-${language === "he" ? "he" : "en"}.jpg?v=20261225drag1`
      : `/assets/img/manager/setup/${asset}.webp?v=20261105generic1`;
    image.alt = caption;
    image.loading = "lazy";
    image.decoding = "async";
    image.width = desktop ? 1280 : card ? 1312 : 852;
    image.height = desktop ? 720 : card ? 1199 : 1846;
    figure.dataset.screen = asset;
    if (card) figure.classList.add("manager-setup-screenshot-card");
    if (desktop) { figure.classList.add("manager-setup-screenshot-desktop"); step.classList.add("manager-setup-step-desktop"); }
    const zoom = node("span", t("לחצו להגדלה", "Select to enlarge"), "manager-setup-screenshot-zoom");
    zoom.prepend(managerUiIcon("search"));
    enlarge.append(image, zoom);
    enlarge.addEventListener("click", () => {
      void imageDialog.info({ title: caption, className: "manager-guide-image-dialog", content: managerGuideImageContent(image, language) });
    });
    figure.append(enlarge, node("figcaption", caption));
    gallery.append(figure);
    step.append(gallery);
    if (stepIndex === 4) copy.append(node("p", t(
      "כפתור ״ייצוא״ (Export) מופעל לאחר טעינת החשבון ואימות הגישה. אם הוא אפור, בדקו את החיבור ואת תוכנית Manager לפני הייצוא.",
      "Export becomes available after your account and access are checked. If it is grey, check your connection and Manager plan before exporting.",
    ), "manager-setup-export-note"));
    steps.append(step);
  }
  const update = node("p", undefined, "manager-setup-update");
  update.append(
    node("strong", t("כבר ייצאתם את המערכת?", "Already exported your system?")),
    document.createTextNode(
      " " +
        t(
          "לעדכון שלה, חזרו למסך WIFIGATE Manager באפליקציה והשתמשו ב״סנכרון״ (Sync).",
          "To update it, return to WIFIGATE Manager in the app and use Sync.",
        ),
    ),
  );
  steps.lastElementChild.querySelector(".manager-setup-step-copy").append(update);
  attachManagerGuideNavigation({ guide, steps, language,
    labels: [t("הפרופיל שלי", "My profile"), "For Business", "Manager", t("המערכת", "System"), t("ייצוא", "Export"), t("האתר", "Website")],
    completionText: t(
      "עברתם את כל שלבי ההדרכה. כעת רעננו את ״המערכות שלי״ ובדקו שהמערכת שייצאתם מופיעה ברשימה.",
      "You've reached the end of the guide. Now refresh My systems and check that your exported system appears in the list.",
    ),
    finish: {
      label: t("רענון", "Refresh"),
      onShow: () => managerConfetti(guide.closest("dialog") ?? guide),
      onDone,
    },
  });
  // The controls stay last, where the dialog keeps them in view.
  guide.lastElementChild.before(node("p", t(
    "צילומי המסך מהאפליקציה ומהאתר מציגים פרטי דוגמה להמחשה. צילומי האפליקציה הותאמו ללא דגלים. לחצו על תמונה כדי להגדיל אותה. השלמת המדריך אינה מבצעת ייצוא של מערכת.",
    "App and website screenshots use example details for illustration. App screenshots were adapted without flags. Select an image to enlarge it. Completing the guide does not export a system.",
  ), "manager-setup-screenshot-note"));
  return guide;
}
