// The public shop is a static catalog. Availability is explicit and checkout is
// disabled; the separately authenticated reservations workflow has its own rules.
// Each hardware product carries both its cart controls and its sold-out badge;
// the static flag (js/cart-cookie.js) hides one, and js/shop-page.js swaps them
// when live availability (js/shop-stock.js) says otherwise.
import { isPageHidden } from "../js/hidden-pages.js";
import { cartProduct, hasRfVariant, soldOutLabel } from "../js/cart-cookie.js";
import { unitPrice } from "../js/shop-prices.js";
import { defaultCurrency, displayPrice } from "../js/shop-money.js";
import { currencyCopy } from "../js/shop-currency-copy.js";
import { shopCoverLabels } from "./shop-cover-labels.mjs";
import { ORDER_COPY, orderCopy } from "../js/shop-order-copy.js";
import { RTL_LANGUAGES, SITE_LANGUAGES } from "../js/site-languages.js";
import { orderArtwork } from "./shop-order-art.mjs";
import translations from "./shop-copy.json" with { type: "json" };

const showHostInShop = !isPageHidden("wifigate-host");

// Controller lines share the photos and 3D enclosure; Roller shutter has its
// own panel. `code` is the public line mark.
const CONTROLLER_MEDIA = { image: "/assets/img/wifigate-product-v3.webp", width: 1545, height: 905, secondary: "/assets/img/shop/wifigate-enclosure.webp" };
const SHUTTER_APP_MEDIA = { image: "/assets/img/shop/wifigate-roller-shutter-with-app.webp", width: 1545, height: 905 };
const BLUE_COVER_ART = {
  privateHome: "audience/host-guesthouses.svg",
  buildingSmall: "audience/shop-building-small.svg",
  building: "audience/manager-residential.svg",
  buildingLarge: "audience/host-hotels.svg",
  sensitiveArea: "highlight-flow/default.svg",
  work: "audience/manager-offices.svg",
  stay: "audience/host-rentals.svg",
  generic: "highlight-flow/gate.svg",
  rollerShutter: "highlight-flow/shutter.svg",
};

const COVER_ROLE_ICONS = {
  admin: "m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6ZM8 12l3 3 5-6",
  user: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M17 4a4 4 0 0 1 0 8M22 21v-2a4 4 0 0 0-3-3.87",
};

// Lucide v1.17.0 user-lock, user-round and users-round. See js/vendor/lucide.LICENSE.
const PRODUCT_LIMIT_ICONS = [
  '<path d="M19 16v-2a2 2 0 0 0-4 0v2"/><path d="M9.5 15H7a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><rect x="13" y="16" width="8" height="5" rx=".899"/>',
  '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
  '<path d="M18 21a8 8 0 0 0-16 0"/><circle cx="10" cy="8" r="5"/><path d="M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3"/>',
];

// Each family shares its translated content, capabilities and artwork.
// Building, Sensitive area, Work and ALL come in S, M and L (owner decision,
// 2026-12-19); Private home, Stay and Roller shutter are one product each. Each
// size holds the same users in all four families: S 500 and M 1,000 (owner
// decision, 2026-12-26), L 5,000 (owner decision, 2026-12-27). `code` is
// the current two-letter line code of the shared product line contract
// (tests/vectors/product_lines_v1.json in the firmware, app and backend). Each
// size has its own cart identifier, line mark and user quota. Product ids and
// addresses kept their names when the lines were renamed.
const sensitive = { line: "sensitiveArea", section: "sensitive", accent: "#b42318", offline: true, ...CONTROLLER_MEDIA };
const work = { line: "work", section: "work", accent: "#0a0a0a", ...CONTROLLER_MEDIA };
const all = { line: "generic", section: "all", accent: "#3155a6", ...CONTROLLER_MEDIA };
export const SHOP_PRODUCTS = [
  { id: "wifigate-private-home", line: "privateHome", code: "PH", name: "WIFIGATE Private home", accent: "#17683f", ...CONTROLLER_MEDIA },
  { id: "wifigate-stay", line: "stay", code: "ST", name: "WIFIGATE Stay", accent: "#0f766e", ...CONTROLLER_MEDIA },
  { id: "wifigate-building-small", line: "buildingSmall", code: "BS", name: "WIFIGATE Building S", accent: "#7a5ce6", section: "buildings", ...CONTROLLER_MEDIA },
  { id: "wifigate-building", line: "building", code: "BM", name: "WIFIGATE Building M", accent: "#5b3fd1", section: "buildings", ...CONTROLLER_MEDIA },
  { id: "wifigate-building-large", line: "buildingLarge", code: "BL", name: "WIFIGATE Building L", accent: "#3d2a99", section: "buildings", ...CONTROLLER_MEDIA },
  { ...sensitive, id: "wifigate-sensitive-area-small", code: "SS", name: "WIFIGATE Sensitive area S", users: 500 },
  { ...sensitive, id: "wifigate-sensitive-area", code: "SM", name: "WIFIGATE Sensitive area M" },
  { ...sensitive, id: "wifigate-sensitive-area-large", code: "SL", name: "WIFIGATE Sensitive area L", users: 5000 },
  { ...work, id: "wifigate-work-small", code: "WS", name: "WIFIGATE Work S", users: 500 },
  { ...work, id: "wifigate-work", code: "WM", name: "WIFIGATE Work M" },
  { ...work, id: "wifigate-work-large", code: "WL", name: "WIFIGATE Work L", users: 5000 },
  // ALL S also fits the 8 MB board, so the 16 MB compatibility note of the
  // ALL family does not apply to it.
  { ...all, id: "wifigate-all-small", code: "AS", name: "WIFIGATE ALL S", users: 500, familyCompatibility: false },
  { ...all, id: "wifigate-999", slug: "wifigate-all", code: "AM", name: "WIFIGATE ALL M" },
  { ...all, id: "wifigate-all-large", code: "AL", name: "WIFIGATE ALL L", users: 5000 },
  { id: "wifigate-roller-shutter", line: "rollerShutter", code: "RS", name: "WIFIGATE Roller shutter", section: "shutters", accent: "#8a5a00", shutter: true, image: "/assets/img/shop/wifigate-roller-shutter.webp", width: 1600, height: 1100 },
];

export const SHOP_PAGE_KEYS = ["shop", ...SHOP_PRODUCTS.map(({ id, slug = id }) => `shop/${slug}`)];

// The order page: the cart drawer's order button leads here (js/shop-order.js).
// It depends on the visitor's cart, so it is not indexed or listed in the sitemap.
export const SHOP_ORDER_PAGE_KEY = "shop/order";

// Retired product pages and the page each one forwards to in every language:
// the generic product to the shop, and the shutter sizes to Roller shutter.
export const RETIRED_SHOP_PAGES = {
  "shop/wifigate": "shop",
  "shop/wifigate-roller-shutter-medium": "shop/wifigate-roller-shutter",
  "shop/wifigate-roller-shutter-large": "shop/wifigate-roller-shutter",
};

// Per-line copy. Limits are shown as facts; benefits as the product page list.
const LINES = {
  en: {
    privateHome: { tag: "For private homes", headline: "For private homes, yards, gardens, or private parking spaces.",
      audience: "Your gate opens by itself when anyone in the household arrives, with their phone still in their pocket. Guests get in with a link, and there's no limit on how many you invite.",
      limits: ["20 admins", "20 users", "Unlimited guests"],
      localOpening: true,
      benefits: ["Smooth, automatic entry with Auto Open, while your phone stays in your pocket.", "Let guests and couriers in without sharing the intercom code.", "Send guests and couriers a link with directions and temporary access in one tap.", "Pay once; a subscription is optional."] },
    buildingSmall: { tag: "For small residential buildings", headline: "For small apartment buildings, at the front door or parking gate.",
      audience: "Every resident can open the front door or parking gate with a tap on their phone, or automatically with the phone in their pocket. Pay once per system, with no SIM and no charge to residents.",
      limits: ["20 admins", "500 users", "Unlimited guests"],
      localOpening: true,
      benefits: ["Smooth, automatic entry with Auto Open, while your phone stays in your pocket.", "Let guests and couriers in without sharing the building's intercom code.", "Send guests and couriers a link with directions and temporary access in one tap.", "Easily invite new residents through the app."] },
    building: { tag: "For residential buildings", headline: "For mid-size apartment buildings, at the lobby door or shared parking garage.",
      audience: "Residents can open the lobby door or parking garage with a tap on their phone, or automatically with it in their pocket. Pay once per system, with no SIM and no charge to residents.",
      limits: ["20 admins", "1,000 users", "Unlimited guests"],
      localOpening: true,
      benefits: ["Smooth, automatic entry with Auto Open, while your phone stays in your pocket.", "Let guests and couriers in without sharing the building's intercom code.", "Send guests and couriers a link with directions and temporary access in one tap.", "Easily invite new residents through the app."] },
    buildingLarge: { tag: "For large buildings and complexes", headline: "For large buildings, residential towers, or housing complexes.",
      audience: "Even in a tower with hundreds of apartments, every resident can open the lobby door or parking garage with a tap on their phone, or automatically with the phone in their pocket. Pay once per system, with no SIM and no charge to residents.",
      limits: ["20 admins", "5,000 users", "Unlimited guests"],
      localOpening: true,
      benefits: ["Smooth, automatic entry with Auto Open, while your phone stays in your pocket.", "Let guests and couriers in without sharing the building's intercom code.", "Send guests and couriers a link with directions and temporary access in one tap.", "Easily invite new residents through the app."] },
    sensitiveArea: { tag: "For high-security sites", headline: "For sensitive facilities or areas with heightened security requirements.",
      audience: "You decide who gets in, and the access history shows who opened the entrance and who was denied. A local, secure, and encrypted system that works over Bluetooth even without a network.",
      limits: ["20 admins", "1,000 users", "Unlimited guests"],
      benefits: [
        "Smooth, automatic entry with Auto Open on compatible systems, once enabled, while your phone stays in your pocket.",
        "Full functionality without using the cloud, apart from a one-time account verification when you sign in to the app.",
        "Open the entrance and manage access over Bluetooth. Signing in to the app requires a Google or Apple account with a verified email address.",
        "Every command from the app to the controller is encrypted and authenticated to the AES-256 standard, and each user has their own key.",
        "Every opening from the app has four layers of protection: controller authentication, encryption, phone authentication, and protection against copying and replay attacks.",
        "The protection is built on established NIST algorithms that are also widely used in financial and government systems.",
        { text: "Opening from the app was tested against Flipper Zero, HackRF One, Ubertooth One, and nRF52840 and withstood every attempt.", securityLink: "Security details" },
        "Filter and export the access history, with openings and denied attempts.",
        "Send a personal invitation tied to the authorized user's phone number.",
        "Only admins can invite guests.",
        "Scheduled locking prevents opening from the app.",
      ],
      note: "Local (offline) system. A subscription can't be added." },
    work: { tag: "For offices and businesses", headline: "For offices, business entrances, or employee parking.",
      audience: "New employees get access through a link, and anyone who leaves is removed from the app. No badges to collect and no codes to change. Pay once per system, with no charge per employee.",
      localOpening: true,
      limits: ["20 admins", "1,000 users", "Unlimited visitors"],
      benefits: ["Smooth, automatic entry with Auto Open, while your phone stays in your pocket.", "Let visitors in without sharing the business's entry code.", "In one tap, send job candidates, clients, suppliers, and couriers a link with directions and temporary access.", "Give each employee personal access on their own phone, with no cards to lose.", "Reception staff can invite visitors if they have permission.", "See who arrived and who invited them in the visitor log.", "The access history shows who opened the entrance and when."] },
    stay: { tag: "For hosting: cabins and vacation rentals", headline: "For cabins, vacation rentals, or guesthouses.",
      audience: "Every booking gets an access link for the days of the guest's stay, with directions. There's no need to hand over keys, leave them in a lockbox with a code, or wait for the guest.",
      limits: ["20 admins", "30 users", "Unlimited guests"],
      benefits: ["A separate access link for each booking, from check-in to checkout.", "A private invitation tied to the guest's phone number. Guests sign in to the app with a Google or Apple account.", "The link includes directions, parking information, and location details.", "Cleaning staff use their phones to enter. You can revoke access in the app.", "Pay once, with no required subscription and no fee for inviting guests."] },
    generic: { tag: "For general use",
      summary: "All WIFIGATE capabilities in one controller.", exception: "Except for capabilities specific to WIFIGATE Sensitive area.",
      audience: "Manage access to compatible entrances in the WIFIGATE app, with the option to add a subscription.",
      limits: ["20 admins", "1,000 users"],
      localOpening: true,
      benefits: ["Smooth, automatic entry with Auto Open, while your phone stays in your pocket.", "Let guests and couriers in without sharing the intercom code.", "Send guests and couriers a link with directions and temporary access in one tap.", "Pay once; a subscription is optional."],
      compatibility: "WIFIGATE ALL M is compatible with the 16 MB WIFIGATE controller, hardware versions 16.0 and 16.1." },
    rollerShutter: { tag: "For business roller shutters", headline: "For roller shutters in stores, warehouses, or workshops.",
      audience: "Your team can open and close the business's roller shutter from their phones. There's no need to copy remotes, and no need for an exposed key switch outside. Every opening and closing is logged, along with who did it.",
      limits: ["20 admins", "500 users", "Unlimited guests"],
      benefits: ["Phone control gives you a wide view: you stand facing the shutter as you open and close it.", "There's no need to copy keys or keep track of the copies, which reduces the risk of keys ending up in the wrong hands.", "When an employee leaves, revoke their access in the app.", "Send technicians and suppliers a link with directions and temporary access in one tap.", "A history of openings and closings by name and time.", "Give each employee personal access."] },
  },
  he: {
    privateHome: { tag: "לבית הפרטי", headline: "לבית הפרטי, לחצר, לגינה או לחניה הפרטית.",
      showHeadlineInCatalog: true,
      audience: "השער של הבית נפתח לבד כשאתם מגיעים, כשהטלפון בכיס, לכל בני הבית. אורחים נכנסים בקישור, ואין הגבלה על מספרם.",
      limits: ["20 מנהלים", "20 משתמשים", "אורחים ללא הגבלה"],
      localOpening: true,
      benefits: ["חוויית כניסה חלקה ואוטומטית עם Auto Open, כשהטלפון נשאר בכיס.", "אין צורך לשתף אורחים ושליחים בקוד האינטרקום.", "בלחיצת כפתור שולחים לאורחים ולשליחים קישור עם הוראות הגעה והרשאת כניסה זמנית.", "תשלום חד־פעמי, דמי מנוי לא חובה."] },
    buildingSmall: { tag: "לבנייני מגורים קטנים", headline: "לבתים משותפים קטנים, לדלת הכניסה או לשער החניה.",
      showHeadlineInCatalog: true,
      audience: "כל דייר פותח את דלת הכניסה או את שער החניה בלחיצה בטלפון, או אוטומטית כשהטלפון בכיס. תשלום חד־פעמי למערכת, בלי SIM וללא עלות לדיירים.",
      limits: ["20 מנהלים", "500 משתמשים", "אורחים ללא הגבלה"],
      localOpening: true,
      benefits: ["חוויית כניסה חלקה ואוטומטית עם Auto Open, כשהטלפון נשאר בכיס.", "אין צורך לשתף אורחים ושליחים בקוד האינטרקום של הבניין.", "בלחיצת כפתור שולחים לאורחים ולשליחים קישור עם הוראות הגעה והרשאת כניסה זמנית.", "מזמינים דיירים חדשים בקלות דרך האפליקציה."] },
    building: { tag: "לבנייני מגורים", headline: "לבנייני מגורים בינוניים, לדלת הלובי או לחניון המשותף.",
      showHeadlineInCatalog: true,
      audience: "הדיירים פותחים את הלובי או החניון בלחיצה בטלפון, או אוטומטית כשהוא בכיס. תשלום חד־פעמי למערכת, בלי SIM וללא עלות לדיירים.",
      limits: ["20 מנהלים", "1,000 משתמשים", "אורחים ללא הגבלה"],
      localOpening: true,
      benefits: ["חוויית כניסה חלקה ואוטומטית עם Auto Open, כשהטלפון נשאר בכיס.", "אין צורך לשתף אורחים ושליחים בקוד האינטרקום של הבניין.", "בלחיצת כפתור שולחים לאורחים ולשליחים קישור עם הוראות הגעה והרשאת כניסה זמנית.", "מזמינים דיירים חדשים בקלות דרך האפליקציה."] },
    buildingLarge: { tag: "לבניינים גדולים ולמתחמים", headline: "לבניינים גדולים, למגדלי מגורים או למתחמים.",
      showHeadlineInCatalog: true,
      audience: "גם במגדל עם מאות דירות, כל דייר פותח את הלובי או את החניון בלחיצה בטלפון, או אוטומטית כשהטלפון בכיס. תשלום חד־פעמי למערכת, בלי SIM וללא עלות לדיירים.",
      limits: ["20 מנהלים", "5,000 משתמשים", "אורחים ללא הגבלה"],
      localOpening: true,
      benefits: ["חוויית כניסה חלקה ואוטומטית עם Auto Open, כשהטלפון נשאר בכיס.", "אין צורך לשתף אורחים ושליחים בקוד האינטרקום של הבניין.", "בלחיצת כפתור שולחים לאורחים ולשליחים קישור עם הוראות הגעה והרשאת כניסה זמנית.", "מזמינים דיירים חדשים בקלות דרך האפליקציה."] },
    sensitiveArea: { tag: "לאתרים בדרישות אבטחה גבוהות", headline: "למתקנים רגישים או אזורים עם דרישות אבטחה מוגברות.",
      showHeadlineInCatalog: true,
      audience: "אתם מחליטים מי נכנס, והיומן מראה מי פתח ומי נדחה. מערכת מקומית, מאובטחת ומוצפנת, שעובדת ב־Bluetooth גם בלי רשת.",
      limits: ["20 מנהלים", "1,000 משתמשים", "אורחים ללא הגבלה"],
      benefits: ["חוויית כניסה חלקה ואוטומטית עם Auto Open במערכות תואמות, לאחר הפעלה, כשהטלפון נשאר בכיס.", "פונקציונליות מלאה ללא שימוש בענן, למעט אימות חשבון חד־פעמי בהתחברות לאפליקציה.", "פתיחה וניהול הרשאות ב־Bluetooth. הכניסה לאפליקציה דורשת חשבון Google או Apple עם אימייל מאומת.", "כל פקודה מהאפליקציה לבקר מוצפנת ומאומתת בתקן AES-256, ולכל משתמש מפתח משלו.", "ארבע שכבות הגנה בכל פתיחה מהאפליקציה: אימות הבקר, הצפנה, אימות הטלפון והגנה מפני העתקה ושידור חוזר (Replay Attack).", "ההגנה בנויה על אלגוריתמים מוכרים של NIST, שנמצאים בשימוש נרחב גם במערכות פיננסיות וממשלתיות.", '<span>הפתיחה מהאפליקציה נבדקה מול Flipper Zero, HackRF One, Ubertooth One ו־nRF52840, ועמדה בכל הניסיונות. <a class="shop-plan__details" href="/he/security-privacy/">לפרטים על האבטחה</a></span>', "יומן פתיחות וסירובים עם סינון וייצוא.", "הזמנה אישית למורשה לפי מספר הטלפון.", "רק מנהלים מזמינים אורחים.", "נעילה מתוזמנת חוסמת פתיחה מהאפליקציה."],
      note: "מערכת מקומית (Offline), ללא אפשרות לצרף מנוי." },
    work: { tag: "למשרדים ולעסקים", headline: "למשרדים, לכניסות לעסקים או לחניוני עובדים.",
      showHeadlineInCatalog: true,
      audience: "עובד חדש מקבל גישה בקישור, ועובד שעוזב מוסר מהאפליקציה. בלי לאסוף תגים ובלי להחליף קוד. תשלום חד־פעמי למערכת, בלי תשלום לפי עובד.",
      limits: ["20 מנהלים", "1,000 משתמשים", "מבקרים ללא הגבלה"],
      localOpening: true,
      benefits: ["חוויית כניסה חלקה ואוטומטית עם Auto Open, כשהטלפון נשאר בכיס.", "אין צורך לשתף מבקרים בקוד הכניסה לעסק.", "בלחיצת כפתור שולחים למועמדים, ללקוחות, לספקים ולשליחים קישור עם הוראות הגעה והרשאת כניסה זמנית.", "גישה אישית לכל עובד בטלפון שלו, בלי כרטיסים שהולכים לאיבוד.", "צוות הקבלה יכול להזמין מבקרים אם ניתנה לו הרשאה.", "ביומן המבקרים רואים מי הגיע ומי הזמין אותו.", "בהיסטוריית הפתיחות רואים מי פתח את הכניסה ומתי."] },
    stay: { tag: "לאירוח: צימרים ודירות נופש", headline: "לצימרים, לדירות נופש או לבתי הארחה.",
      showHeadlineInCatalog: true,
      audience: "כל הזמנה מקבלת קישור כניסה לימי השהות של האורח, עם הוראות הגעה. אין צורך למסור מפתחות, להשאיר אותם בכספת עם קוד או לחכות לאורח.",
      limits: ["20 מנהלים", "30 משתמשים", "אורחים ללא הגבלה"],
      benefits: ["קישור גישה נפרד לכל הזמנה, מהצ׳ק־אין עד הצ׳ק־אאוט.", "הזמנה פרטית לפי מספר הטלפון של האורח. הכניסה לאפליקציה באמצעות חשבון Google או Apple.", "הוראות הגעה, חניה ופרטי המיקום בקישור.", "צוות הניקיון נכנס בטלפון. אפשר להסיר גישה באפליקציה.", "תשלום חד־פעמי, ללא דמי מנוי חובה וללא עמלה עבור הזמנת אורח."] },
    generic: { tag: "לשימוש כללי",
      summary: "כל יכולות WIFIGATE בבקר אחד.", exception: "למעט היכולות הייחודיות ל־WIFIGATE Sensitive area.",
      audience: "מנהלים גישה לכניסות תואמות באפליקציית WIFIGATE, עם אפשרות לצרף מנוי.",
      limits: ["20 מנהלים", "1,000 משתמשים"],
      localOpening: true,
      benefits: ["חוויית כניסה חלקה ואוטומטית עם Auto Open, כשהטלפון נשאר בכיס.", "אין צורך לשתף אורחים ושליחים בקוד האינטרקום.", "בלחיצת כפתור שולחים לאורחים ולשליחים קישור עם הוראות הגעה והרשאת כניסה זמנית.", "תשלום חד־פעמי, דמי מנוי לא חובה."],
      compatibility: "WIFIGATE ALL M תואם לבקר WIFIGATE בנפח 16 MB, בגרסאות החומרה 16.0 ו־16.1." },
    rollerShutter: { tag: "לתריסי גלילה בעסקים", headline: "לתריסי גלילה בחנויות, במחסנים או בבתי מלאכה.",
      showHeadlineInCatalog: true,
      audience: "התריס של העסק נפתח ונסגר מהטלפונים של הצוות. אין צורך לשכפל שלטים, ואין צורך במתג מפתח חשוף בחוץ. כל פתיחה וסגירה מתועדת, עם מי שביצע אותה.",
      limits: ["20 מנהלים", "500 משתמשים", "אורחים ללא הגבלה"],
      benefits: ["השליטה מהטלפון מאפשרת שדה ראייה רחב: פותחים וסוגרים כשעומדים מול התריס.", "אין צורך לשכפל מפתחות או לעקוב אחרי עותקים. כך מצמצמים את הסיכון שמפתחות יגיעו לידיים הלא נכונות.", "עובד עזב את העסק? מסירים את הרשאת הגישה שלו דרך האפליקציה.", "בלחיצת כפתור שולחים לטכנאים ולספקים קישור עם הוראות הגעה והרשאת כניסה זמנית.", "יומן פתיחות וסגירות לפי שם ושעה.", "גישה אישית לכל עובד."] },
  },
};

const COPY = {
  en: {
    shop: "Shop", home: "Home", eyebrow: "WIFIGATE COLLECTION", heading: ["One app.", "All your entrances."],
    products: "15 products", view: "Product details", moreDetails: "More details", addToCart: "Add to cart",
    stockNote: "Add it to your cart and send us your order on WhatsApp Business. Our team takes it from there.",
    soldOut: soldOutLabel("Sold out"), largeHardware: "Designed for the upcoming 16.1 board only.",
    localOpeningBenefit: "Local opening needs no cell service, Wi-Fi, or signal at the entrance.",
    managerWifi: "For remote control and management through WIFIGATE Manager, connect the system to a Wi-Fi network.",
    imageAlt: "WIFIGATE controller enclosure", overviewAlt: "The WIFIGATE controller beside the WIFIGATE app on a phone", shutterAlt: "The WIFIGATE Roller shutter surface-mounted panel", shutterMore: "Everything about WIFIGATE for electric roller shutters", rfTitle: "RF remote support", rfIntro: "You can add RF remotes alongside the app.", rfNone: "Without RF remote support", rfNoneText: "The entrance opens from the WIFIGATE app.", rfWith: "With 433.92MHz RF remote support", rfWithText: "Pairs with digital RF remotes.", rfDetails: "About pairing remotes", planTitle: "Choose a plan", planIntro: "The app only, or browser management as well.", planNone: "No subscription fee", planNoneText: "One-time payment for the controller. Full control from the WIFIGATE app on your phone.", planManager: "With WIFIGATE Manager", planManagerText: "Web control of all your systems, from anywhere in the world.", planHost: "With WIFIGATE Host", planHostText: "Automated guest access management for every booking.", planDetails: "Plan details and prices", zoom: "Enlarge image", zoomClose: "Close", zoomPrevious: "Previous image", zoomNext: "Next image", zoomHint: "Click the image to zoom in", view3d: "3D view", view3dLabel: "Open the 3D view", view3dHint: "Drag or use the arrow keys to rotate · scroll, pinch, or +/− to zoom", view3dReset: "Reset view", view3dPhotos: "Photos", view3dPhotosLabel: "Back to the photos", view3dLoading: "Loading the 3D view…", view3dError: "The 3D view isn't supported in this browser.", view3dRetry: "We couldn't load the 3D view. Please try again.", view3dModel: "3D model", view3dDimensions: "Dimensions", view3dUnit: "mm", illustration: "Images and the 3D view are for illustration only.",
    shutterAppAlt: "The WIFIGATE panel for roller shutters beside the app on a phone",
    overview: "Product overview", features: "Everyday use", compatibility: "Installation & compatibility", availability: "How to order", specs: "Technical specifications",
    controllerSpecs: [["Enclosure", "ABS box"], ["Dimensions", "83 × 81 × 56 mm", true], ["Input voltage", "12–24V", true], ["Connectivity", "Wi-Fi 6 · Bluetooth LE", true], ["Connections", "Screw terminals · USB Type-C"]],
    slidesLabel: "Product images", slideLine: "Product line design", linesHeading: "Product lines", shuttersEyebrow: "For business roller shutters", buildingsEyebrow: "For buildings", benefitsLabel: "Highlights", userLimit: (admins, users) => `${admins} · ${users}`,
    shutterSpecs: [["Controllers", "2 WIFIGATE controllers, one to open and one to close"], ["Operation", "Press and hold the button"], ["Safety", "Opening and closing can't run at the same time; the command ends when you release the button"], ["Enclosure", "Surface-mounted 18-module panel, white polycarbonate"], ["Dimensions", "370 × 155 × 70 mm", true], ["Connectivity", "Wi-Fi 6 · Bluetooth LE", true], ["Installation", "Indoor installation, inside the business"], ["Subscription", "Not required · one-time payment"]],
    shutterOverview: "Connect your business's electric roller shutters to the WIFIGATE app. A dedicated controller, installed inside the business, lets you open and close the shutter from your phone.",
    featureShutter1: "Open and close the electric roller shutters of stores, warehouses, and industrial buildings from the WIFIGATE app.",
    featureShutter2: "Manage the shutters from the same app as your business's other WIFIGATE systems.",
    compatibilityText: "The controller is installed alongside a compatible existing control system. Contact our team to check compatibility with your installation.",
    shutterCompatibility: "Designed for electric roller shutters in commercial and industrial settings, for installation inside the business. Contact our team to check compatibility with your shutter and installation.",
    unavailableText: "Add the product to your cart and send us your order on WhatsApp Business. Our team will get back to you there to arrange payment and delivery.",
    factUse: "Suitable for", shutterUseValue: "Business and industrial roller shutters",
    factControl: "Control", factControlValue: "WIFIGATE app", allProducts: "All products",
    businessEyebrow: "WIFIGATE For Business", subscription: "Subscription", businessHeading: "Plans for businesses",
    businessIntro: "WIFIGATE For Business plans give you more ways to control and manage the WIFIGATE systems you already have installed. You can add a plan to your existing systems.",
    businessNote: "WIFIGATE Sensitive area models (S, M, and L) don't support WIFIGATE For Business.",
        hostTag: "Guest access automation", hostDescription: "Automated guest access management for every booking: access starts at check-in and expires at checkout, with no keys or codes.",
            hostFeatures: ["Automatic access for every booking", "Access ends on its own at checkout", "Plans for everything from a single property to large portfolios"],
    managerTag: "Organization management", managerShopTag: "Organization management or <strong>building maintenance.</strong>",
    managerDescription: "Remotely manage the entrance systems in all the buildings you're responsible for, from one dashboard in your browser.",
    hostSegments: ["Hotels", "Vacation rentals", "Guesthouses", "Rental parking spaces", "Storage services", "And more…"], managerSegments: ["Apartment buildings", "Residential complexes", "Office buildings", "Shared parking garages", "And more…"],
    managerFeatures: ["Manage access for residents and maintenance teams", "Group controllers by organization", "Track access events", "Manage scheduled events and automations"],
    catalogTitle: "WIFIGATE Shop | Smart access controllers",
    catalogDescription: "Explore 15 WIFIGATE models for private homes, residential buildings in three sizes, high-security sites, offices, guest stays, general use, and business roller shutters. Order available models via WhatsApp.",
  },
  he: {
    shop: "חנות", home: "בית", eyebrow: "הקולקציה של WIFIGATE", heading: ["אפליקציה אחת.", "כל הכניסות שלכם."],
    products: "15 מוצרים", view: "לפרטי המוצר", moreDetails: "פרטים נוספים", addToCart: "הוספה לסל",
    stockNote: "מוסיפים לסל ושולחים את ההזמנה ל־WhatsApp Business שלנו. הצוות ממשיך איתכם משם.",
    soldOut: soldOutLabel("he"), largeHardware: "מיועד רק ללוח 16.1 העתידי.",
    localOpeningBenefit: "לפתיחה מקומית אין צורך בסלולר, ב־Wi‑Fi או בקליטה בכניסה.",
    managerWifi: "לשליטה ולניהול מרחוק דרך WIFIGATE Manager, יש לחבר את המערכת לרשת Wi‑Fi.",
    imageAlt: "מארז בקר WIFIGATE", overviewAlt: "בקר WIFIGATE לצד אפליקציית WIFIGATE בטלפון", shutterAlt: "לוח חשמל על הטיח של WIFIGATE Roller shutter", shutterMore: "כל המידע על WIFIGATE לתריסים חשמליים", rfTitle: "תמיכה בשלט", rfIntro: "אפשר להוסיף שלטי RF לצד האפליקציה.", rfNone: "בלי תמיכה בשלט", rfNoneText: "הכניסה נפתחת מאפליקציית WIFIGATE.", rfWith: "עם תמיכה בשלט 433.92MHz", rfWithText: "למידת שלטי RF דיגיטליים.", rfDetails: "על למידת שלטים", planTitle: "בחרו מסלול", planIntro: "אפליקציה בלבד, או גם ניהול מהדפדפן.", planNone: "ללא דמי מנוי", planNoneText: "תשלום חד־פעמי על הבקר. שליטה מלאה מאפליקציית WIFIGATE בטלפון.", planManager: "כולל WIFIGATE Manager", planManagerText: "שליטה מהדפדפן בכל המערכות שלכם, מכל מקום בעולם.", planHost: "כולל WIFIGATE Host", planHostText: "ניהול אוטומטי של כניסת האורחים בכל הזמנה.", planDetails: "פרטי המסלול והמחירים", zoom: "הגדלת התמונה", zoomClose: "סגירה", zoomPrevious: "התמונה הקודמת", zoomNext: "התמונה הבאה", zoomHint: "לחצו על התמונה כדי להתקרב", view3d: "תלת־ממד", view3dLabel: "פתיחת תצוגת תלת־ממד", view3dHint: "גררו או השתמשו בחצים כדי לסובב · גללו, צבטו או +/− כדי להתקרב", view3dReset: "איפוס התצוגה", view3dPhotos: "תמונות", view3dPhotosLabel: "חזרה לתמונות", view3dLoading: "טוען את התצוגה בתלת־ממד…", view3dError: "התצוגה בתלת־ממד לא נתמכת בדפדפן הזה.", view3dRetry: "לא הצלחנו לטעון את התצוגה בתלת־ממד. נסו שוב.", view3dModel: "דגם בתלת־ממד", view3dDimensions: "מידות", view3dUnit: "מ״מ", illustration: "התמונות והתצוגה בתלת־ממד להמחשה בלבד.",
    shutterAppAlt: "לוח WIFIGATE לתריסי גלילה לצד האפליקציה בטלפון",
    overview: "על המוצר", features: "בשימוש היומיומי", compatibility: "התקנה והתאמה", availability: "איך מזמינים", specs: "מפרט טכני",
    controllerSpecs: [["מארז", "קופסת ABS"], ["מידות", "83 × 81 × 56 מ״מ"], ["מתח הזנה", "12–24V", true], ["תקשורת", "Wi‑Fi 6 · Bluetooth LE", true], ["חיבורים", "מחברי הברגה · USB Type‑C"]],
    slidesLabel: "תמונות המוצר", slideLine: "עיצוב הקו", linesHeading: "קווי המוצר", shuttersEyebrow: "לתריסי גלילה בעסקים", buildingsEyebrow: "לבניינים", benefitsLabel: "בקצרה", userLimit: (admins, users) => `${admins} · ${users}`,
    shutterSpecs: [["בקרים", "2 בקרי WIFIGATE, אחד לפתיחה ואחד לסגירה"], ["הפעלה", "לוחצים ומחזיקים את הלחצן"], ["בטיחות", "אי אפשר להפעיל פתיחה וסגירה יחד; עזיבת הלחצן מפסיקה את הפקודה"], ["מארז", "לוח על הטיח, 18 מודולים, פוליקרבונט לבן"], ["מידות", "370 × 155 × 70 מ״מ"], ["תקשורת", "Wi‑Fi 6 · Bluetooth LE", true], ["התקנה", "התקנה פנימית, בתוך העסק"], ["מנוי", "לא נדרש · תשלום חד־פעמי"]],
    shutterOverview: "מחברים את תריסי הגלילה החשמליים של העסק לאפליקציית WIFIGATE. בקר ייעודי, שמותקן בתוך העסק, מאפשר לפתוח ולסגור את התריס מהטלפון.",
    featureShutter1: "פותחים וסוגרים תריסי גלילה חשמליים של חנויות, מחסנים ומבני תעשייה דרך אפליקציית WIFIGATE.",
    featureShutter2: "מנהלים את התריסים באותה אפליקציה עם שאר מערכות WIFIGATE של העסק.",
    compatibilityText: "הבקר מותקן לצד מערכת בקרה קיימת ותואמת. צרו קשר עם הצוות כדי לבדוק התאמה להתקנה שלכם.",
    shutterCompatibility: "מיועד לתריסי גלילה חשמליים בעסקים ובתעשייה, בהתקנה בתוך העסק. צרו קשר עם הצוות כדי לבדוק התאמה לתריס ולהתקנה שלכם.",
    unavailableText: "מוסיפים את המוצר לסל ושולחים את ההזמנה ל־WhatsApp Business שלנו. הצוות חוזר אליכם שם לתאם תשלום ומשלוח.",
    factUse: "מתאים עבור", shutterUseValue: "תריסי גלילה בעסקים ובתעשייה",
    factControl: "שליטה", factControlValue: "אפליקציית WIFIGATE", allProducts: "כל המוצרים",
    businessEyebrow: "WIFIGATE לעסקים", subscription: "מנוי", businessHeading: "מסלולים לעסקים",
    businessIntro: "מסלולי WIFIGATE For Business מרחיבים את אפשרויות השליטה והניהול במערכות WIFIGATE שכבר מותקנות אצלכם. ניתן להוסיף מסלול למערכות הקיימות.",
    businessNote: "דגמי WIFIGATE Sensitive area (S, M ו־L) אינם תומכים ב־WIFIGATE For Business.",
        hostTag: "אוטומציה לגישת אורחים", hostDescription: "ניהול אוטומטי של כניסת האורחים בכל הזמנה: ההרשאה נכנסת לתוקף בצ׳ק־אין ופגה בצ׳ק־אאוט, בלי מפתחות ובלי קודים.",
            hostFeatures: ["גישה אוטומטית לכל הזמנה", "הגישה מסתיימת לבד בצ׳ק־אאוט", "מסלולים מנכס יחיד ועד תיקי נכסים גדולים"],
    managerTag: "ניהול ארגוני", managerShopTag: "ניהול ארגוני או <strong>אחזקת בניינים.</strong>",
    managerDescription: "נהלו מרחוק את מערכות הכניסה בכל הבניינים שבאחריותכם, מלוח בקרה אחד בדפדפן.",
    hostSegments: ["מלונות", "דירות נופש", "בתי הארחה", "חניות להשכרה", "שירותי אחסנה", "ועוד…"], managerSegments: ["בנייני מגורים", "מתחמי מגורים", "בנייני משרדים", "חניונים משותפים", "ועוד…"],
    managerFeatures: [
      "ניהול הרשאות לדיירים ולצוותי תחזוקה",
      "ריכוז הבקרים לפי ארגונים",
      "מעקב אחר אירועי כניסה",
      "ניהול אירועים מתוזמנים ואוטומציות",
    ],
    catalogTitle: "החנות של WIFIGATE | בקרי גישה חכמים",
    catalogDescription: "מגלים 15 דגמים של WIFIGATE לבית הפרטי, לבנייני מגורים בשלושה גדלים, לאתרים בדרישות אבטחה גבוהות, למשרדים, לאירוח, לשימוש כללי ולתריסי גלילה בעסקים. דגמים זמינים אפשר להזמין ב־WhatsApp.",
  },
};


export function validateShopLocales(locales) {
  const problems = [];
  function check(value, source, key) {
    if (typeof source === "function" || value === source && typeof source !== "object") return;
    if (typeof source === "string") {
      if (typeof value !== "string" || !value.trim() || /[\u0590-\u05ff\u2047]|\[7\d\d\]/u.test(value)) problems.push(key);
    } else if (Array.isArray(source)) {
      if (!Array.isArray(value) || value.length !== source.length) problems.push(key);
      else source.forEach((item, i) => check(value[i], item, `${key}.${i}`));
    } else if (source && typeof source === "object") {
      if (!value || typeof value !== "object") problems.push(key);
      else Object.entries(source).forEach(([name, item]) => check(value[name], item, `${key}.${name}`));
    } else problems.push(key);
  }
  for (const locale of locales.filter(locale => !Object.hasOwn(COPY, locale))) {
    const bundle = translations[locale];
    if (!bundle) { problems.push(locale); continue; }
    check(bundle.copy, COPY.en, `${locale}.copy`);
    for (const [line, { limits, ...source }] of Object.entries(LINES.en)) check(bundle.lines?.[line], source, `${locale}.${line}`);
    for (const key of ["breadcrumb", "productTitle", "unlimitedGuests", "unlimitedVisitors"]) check(bundle.copy?.[key], key, `${locale}.copy.${key}`);
    check(bundle.copy?.header, { cart: ["cart", "title", "close", "empty", "price", "checkout", "note", "subtotal"], remove: "remove", increase: "increase", decrease: "decrease" }, `${locale}.copy.header`);
    check(bundle.copy?.cart, { items: "items", controller: "controller", subscription: "subscription", subscriptionNote: "note", greeting: "greeting", units: "units", rfNote: "remote", orderNumber: "order", soldOutNow: "sold out" }, `${locale}.copy.cart`);
  }
  if (problems.length) throw new Error(`Missing or invalid shop copy: ${problems.join(", ")}`);
}

function shopCopy(locale) {
  const copy = COPY[locale] || translations[locale]?.copy;
  if (!copy) throw new Error(`Missing shop copy: ${locale}`);
  return copy;
}

export function shopHeaderCopy(locale) {
  const copy = translations[locale]?.copy;
  return copy ? { ...copy.header, shop: copy.shop, runtime: { ...copy.cart, soldOut: copy.soldOut } } : undefined;
}

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
const localePath = (locale, suffix = "") => `${locale === "en" ? "" : `/${locale.toLowerCase()}`}/${suffix ? `${suffix}/` : ""}`;
const productPath = (locale, { id, slug = id }) => localePath(locale, `shop/${slug}`);

// The main detail image and the first listing card load at high priority.
function renderMedia({ image, width, height }, alt, eager = false) {
  return `<img src="${image}" alt="${escapeHtml(alt)}" width="${width}" height="${height}" loading="${eager ? "eager" : "lazy"}" decoding="async"${eager ? ' fetchpriority="high"' : ""} />`;
}

const coverArtwork = (product) => `/assets/img/${BLUE_COVER_ART[product.line]}`;

function coverCapacities(line, locale, labels) {
  const numberFormat = new Intl.NumberFormat(locale);
  return [
    ["admin", labels.admins, line.capacities?.[0] ?? Number(line.limits[0].split(" ", 1)[0].replaceAll(",", ""))],
    ["user", labels.users, line.capacities?.[1] ?? Number(line.limits[1].split(" ", 1)[0].replaceAll(",", ""))],
  ].map(([role, label, count]) => ({
    role,
    label,
    count: numberFormat.format(count),
  }));
}

function renderBlueCover(product, line, locale, labels, first) {
  const device = product.shutter ? SHUTTER_APP_MEDIA : CONTROLLER_MEDIA;
  const capacities = coverCapacities(line, locale, labels).map(({ role, label, count }) => {
    const labelClass = label.length > 13 ? " shop-blue-cover__label--long" : "";
    const icon = `<svg class="shop-blue-cover__role-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${COVER_ROLE_ICONS[role]}"/></svg>`;
    return `<span class="shop-blue-cover__capacity" data-shop-cover-role="${role}"><bdi class="shop-blue-cover__number">${count}</bdi><span class="shop-blue-cover__caption"><bdi class="shop-blue-cover__label${labelClass}">${escapeHtml(label)}</bdi>${icon}</span></span>`;
  }).join("");

  return `<div class="shop-blue-cover" dir="ltr" lang="${locale}">
          <img class="shop-blue-cover__illustration" src="${coverArtwork(product)}" alt="" loading="${first ? "eager" : "lazy"}" decoding="async" />
          <img class="shop-blue-cover__device" src="${device.image}" width="${device.width}" height="${device.height}" alt="" loading="${first ? "eager" : "lazy"}" decoding="async"${first ? ' fetchpriority="high"' : ""} />
          <div class="shop-blue-cover__capacities">${capacities}</div>
        </div>`;
}

const CART_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6"/><circle cx="10" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/></svg>';

// Add to cart puts the product in the wifigate_cart cookie (js/site-cart.js);
// the cart is then sent to WIFIGATE on WhatsApp for our team to continue the order.
// Marks content shown only while a product is available or only while it is
// sold out; the static state decides which starts hidden.
function stockAttributes(productId, when) {
  const product = cartProduct(productId);
  if (product?.kind !== "controller") return "";
  const hidden = when === "sold-out" ? !product.soldOut : product.soldOut;
  return ` data-shop-stock="${productId}" data-shop-when="${when}"${hidden ? " hidden" : ""}`;
}

function renderCartButton(copy, productId, name, className = "shop-actions__cart") {
  return `<button class="${className}" type="button" data-shop-cart="${productId}"${stockAttributes(productId, "available")} aria-label="${escapeHtml(`${copy.addToCart}: ${name}`)}">${CART_ICON}<span>${copy.addToCart}</span></button>`;
}

const renderSoldOut = (copy, productId) => `<strong class="shop-sold-out"${stockAttributes(productId, "sold-out")}>${copy.soldOut}</strong>`;

// Add to cart leads; the details link sits beside it as quieter text.
// Without a page to open (a hidden page, js/hidden-pages.js) only the cart button stays.
function renderActions(copy, { href, label, details, name, productId, detailsClass = "" }) {
  const link = href ? `<a class="shop-actions__details${detailsClass}" href="${href}"${label ? ` aria-label="${escapeHtml(label)}"` : ""}>${details}</a>` : "";
  const soldOut = cartProduct(productId)?.kind === "controller" ? renderSoldOut(copy, productId) : "";
  return `<div class="shop-actions${link ? "" : " shop-actions--cart-only"}">${renderCartButton(copy, productId, name)}${soldOut}${link}</div>`;
}

// The price of one controller; remote support costs the same.
function renderPrice(productId, locale) {
  const price = unitPrice(productId);
  return price === null ? "" : `<p class="shop-price" data-price-product="${productId}">${displayPrice(price, defaultCurrency(locale))}</p>`;
}

const renderList = (className, items) => `<p class="${className}">${items.map((item) => `<span>${item}</span>`).join("")}</p>`;

function lineCopy(locale, { line, users }) {
  if (Object.hasOwn(LINES, locale)) {
    const source = LINES[locale][line];
    if (users === undefined) return source;
    const limits = [...source.limits];
    limits[1] = limits[1].replace(/^[0-9,]+/, new Intl.NumberFormat(locale).format(users));
    return { ...source, limits };
  }
  const copy = shopCopy(locale);
  const base = LINES.en[line];
  const capacities = base.limits.slice(0, 2).map(limit => Number(limit.split(" ", 1)[0].replaceAll(",", "")));
  if (users !== undefined) capacities[1] = users;
  const localized = translations[locale].lines[line];
  const limits = coverCapacities({ capacities }, locale, shopCoverLabels(locale)).map(({ count, label }) => `${count} ${label}`);
  if (base.limits.length === 3) limits.push(line === "work" ? copy.unlimitedVisitors : copy.unlimitedGuests);
  return { ...localized, limits, capacities };
}

function renderLineArt(product) {
  return `<span class="shop-line-art__code" dir="ltr" aria-hidden="true">${product.code}</span>`;
}

function renderProductBenefit(benefit, locale) {
  if (typeof benefit === "string") return `<li>${benefit}</li>`;
  return `<li><span>${escapeHtml(benefit.text)} <a class="shop-plan__details" href="${localePath(locale, "security-privacy")}">${escapeHtml(benefit.securityLink)}</a></span></li>`;
}

// The blue cover leads, followed by the product line artwork.
function renderCard(product, locale, copy, headingTag = "h2", first = false) {
  const line = lineCopy(locale, product);
  const generalUseCard = product.line === "generic";
  const headline = generalUseCard ? line.tag : line.headline;
  const descriptionClass = generalUseCard ? " shop-product-card__description--usage" : "";
  const showHeadline = locale !== "he" || line.showHeadlineInCatalog || generalUseCard;
  const cardCopy = showHeadline ? `<p class="shop-product-card__description${descriptionClass}">${headline}</p>` : "";
  const href = productPath(locale, product);
  const coverLabels = shopCoverLabels(locale);
  const slides = [
    { label: coverLabels.artwork, html: renderBlueCover(product, line, locale, coverLabels, first), className: " shop-product-card__slide--blue-cover" },
    { label: copy.slideLine, html: renderLineArt(product), className: " shop-line-art" },
  ];
  return `<article class="shop-product-card shop-product-card--line" data-product="${product.id}" style="--line-accent:${product.accent}">
    <div class="shop-product-card__media">
      <${headingTag} class="shop-product-card__name shop-blue-cover__title" dir="ltr" lang="en">${escapeHtml(product.name)}</${headingTag}>
      ${slides.map(({ html, className }, index) => `<a class="shop-product-card__slide${className}" href="${href}" tabindex="-1" aria-hidden="true"${index ? " hidden" : ""}>${html}</a>`).join("")}<div class="shop-product-card__dots" role="group" aria-label="${escapeHtml(`${copy.slidesLabel}: ${product.name}`)}">${slides.map(({ label }, index) => `<button type="button" data-shop-slide="${index}" aria-label="${label}" aria-pressed="${index ? "false" : "true"}"></button>`).join("")}</div></div>
    <div class="shop-product-card__body">${cardCopy ? `\n      ${cardCopy}` : ""}
      ${renderList("shop-product-card__facts", line.limits)}
      ${renderPrice(product.id, locale)}
      ${renderActions(copy, { href, label: `${copy.view}: ${product.name}`, details: copy.view, name: product.name, productId: product.id, detailsClass: " shop-product-card__link" })}
    </div>
  </article>`;
}

// Each family gets one translated divider above its S, M and L options.
function renderSection(name, title, products, locale, copy) {
  return `<section class="shop-${name}" aria-labelledby="shop-${name}-title"><div class="shop-divider"><h2 id="shop-${name}-title"><span>${title}</span></h2></div><div class="shop-grid">${products.map((item) => renderCard(item, locale, copy, "h3")).join("\n")}</div></section>`;
}

function renderCatalog(locale, copy) {
  const main = SHOP_PRODUCTS.filter(({ section }) => !section);
  const sections = [...new Set(SHOP_PRODUCTS.map(({ section }) => section).filter(Boolean))];
  const headings = { buildings: copy.buildingsEyebrow, shutters: copy.shuttersEyebrow };
  return `<div class="shop-grid">${main.map((item, index) => renderCard(item, locale, copy, "h2", index === 0)).join("\n")}</div>
    ${sections.map((section) => {
      const family = SHOP_PRODUCTS.filter((item) => item.section === section);
      return renderSection(section, headings[section] ?? lineCopy(locale, family[0]).tag, family, locale, copy);
    }).join("\n")}`;
}

// Each subscription is marked by its initial: a large outline letter, cropped
// at the corner, with the WIFIGATE label and the plan name.
const BUSINESS_LETTERS = { host: "H", manager: "M" };

export function businessArtworkTag(locale, id) {
  return shopCopy(locale)[`${id}Tag`];
}

function renderBusinessCard(copy, { id, name, href }) {
  const features = copy[`${id}Features`].map((feature) => `<li>${feature}</li>`).join("");
  return `<article class="shop-business-card shop-business-card--${id}" data-business="${id}">
    <div class="shop-business-card__media">${href ? `<a class="shop-business-card__media-link" href="${href}" tabindex="-1" aria-hidden="true"></a>` : ""}<span class="shop-business-card__label" dir="ltr">WIFIGATE</span><span class="shop-business-card__letter" dir="ltr" aria-hidden="true">${BUSINESS_LETTERS[id]}</span>
      <div class="shop-business-card__title"><p class="shop-business-card__tag">${copy[`${id}ShopTag`] ?? copy[`${id}Tag`]}</p><h3 class="shop-business-card__name" dir="ltr">${name}</h3></div></div>
    <div class="shop-business-card__body">
      <p class="shop-business-card__description">${copy[`${id}Description`]}</p>
      ${renderList("shop-business-card__segments", copy[`${id}Segments`])}
      <ul class="shop-business-card__features shop-checklist">${features}</ul>
      ${renderActions(copy, { href, label: `${copy.moreDetails}: ${name}`, details: copy.moreDetails, name, productId: `wifigate-${id}` })}
    </div>
  </article>`;
}

function renderBusiness(locale, copy) {
  const cards = [
    { id: "manager", name: "WIFIGATE Manager", page: "wifigate-manager" },
    { id: "host", name: "WIFIGATE Host", page: "wifigate-host" },
  ].filter(({ id }) => showHostInShop || id !== "host")
    .map(({ page, ...card }) => ({ ...card, href: isPageHidden(page) ? null : localePath(locale, page) }));
  const heading = copy.businessHeading;
  const intro = copy.businessIntro;
  const note = copy.businessNote ? `<p><small>* ${copy.businessNote}</small></p>` : "";
  return `<div class="shop-divider" aria-hidden="true"><span>${copy.businessEyebrow}</span></div>
    <section class="shop-business" id="for-business" aria-labelledby="shop-business-title"><header class="shop-business__heading"><h2 id="shop-business-title">${heading}</h2><p>${intro}</p>${note}</header><div class="shop-business__grid">${cards.map((card) => renderBusinessCard(copy, card)).join("\n")}</div></section>`;
}

// Line drawings for the remote and plan choice frames.
const CHOICE_ART = {
  // A key-fob remote sending a signal.
  remote: '<svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="11" width="12" height="18" rx="3.5"/><circle cx="13" cy="17" r="1.8"/><circle cx="13" cy="23" r="1.8"/><path d="M20.5 8.5a5 5 0 0 1 3.5 3.5M21 4a9.5 9.5 0 0 1 7.5 7.5"/></svg>',
  // The phone app beside browser management.
  plan: '<svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="6" width="20" height="15" rx="2"/><path d="M2.5 10h20M5.5 8h.01M8 8h.01M6 14h7M6 17h4"/><rect x="19" y="12" width="10.5" height="17" rx="2.2" class="shop-choice__art-fill"/><path d="M22.5 26h3.5"/></svg>',
};

// A framed choice: a drawing, a title and one line above the options.
function renderChoice(locale, { className, data, title, intro, art, name, details, options }) {
  return `<fieldset class="shop-choice ${className}" ${data}><legend class="shop-choice__head"><span class="shop-choice__art" aria-hidden="true">${CHOICE_ART[art]}</span><span class="shop-choice__heading"><span class="shop-choice__title">${title}</span><span class="shop-choice__intro">${intro}</span></span></legend><div class="shop-choice__options">${options.map(({ value, title: label, text, page }, index) =>
    `<label class="shop-plan"><input type="radio" name="${name}" value="${value}"${index ? "" : " checked"} /><span class="shop-plan__body"><span class="shop-plan__title">${label}</span><span class="shop-plan__text">${text}</span>${page && !isPageHidden(page) ? `<a class="shop-plan__details" href="${localePath(locale, page)}">${details}</a>` : ""}</span></label>`).join("")}</div></fieldset>`;
}

// The controller never needs a subscription; Host and Manager are optional
// add-ons. The chosen plan joins the controller in the cart (js/shop-page.js).
function renderPlanPicker(locale, copy, attributes = "") {
  const options = [
    { value: "", title: copy.planNone, text: copy.planNoneText },
    { value: "wifigate-manager", title: copy.planManager, text: `${copy.planManagerText} ${copy.managerWifi}`, page: "wifigate-manager" },
    { value: "wifigate-host", title: copy.planHost, text: copy.planHostText, page: "wifigate-host" },
  ].filter(({ page }) => showHostInShop || page !== "wifigate-host");
  return renderChoice(locale, { className: "shop-plan-picker", data: `data-shop-plan${attributes}`, title: copy.planTitle, intro: copy.planIntro, art: "plan", name: "shop-plan", details: copy.planDetails, options });
}

// Controllers with an "-rf" cart variant (js/cart-cookie.js) offer 433.92MHz
// remote support. Without is the default; js/shop-page.js adds the chosen one.
function renderRfPicker(locale, copy, attributes = "") {
  const options = [
    { value: "", title: copy.rfNone, text: copy.rfNoneText },
    { value: "rf", title: copy.rfWith, text: copy.rfWithText, page: "rf-remote-pairing" },
  ];
  return renderChoice(locale, { className: "shop-rf-picker", data: `data-shop-rf${attributes}`, title: copy.rfTitle, intro: copy.rfIntro, art: "remote", name: "shop-rf", details: copy.rfDetails, options });
}

// The Google Play and App Store badges of the site footer
// (templates/partials/site-footer.template.html), under the app fact. Google
// Play (owner request 2026-12-19) and App Store (owner request 2026-12-21) link
// to the official listings.
const STORE_BADGES = `<div class="shop-app-stores"><a class="shop-app-store" dir="ltr" href="https://play.google.com/store/apps/details?id=io.wifigate.app" target="_blank" rel="noopener noreferrer"><svg aria-hidden="true" viewBox="0 0 20 22" height="22" width="20"><path d="M1.1 1.2 12 11 1.1 20.8A2 2 0 0 1 .5 19.4V2.6c0-.55.22-1.06.6-1.4Z" fill="#34a853"/><path d="m12 11 3 2.7-11.5 6.5a2 2 0 0 1-2.4-.3L12 11Z" fill="#fbbc05"/><path d="M12 11 1.1 1.2A2 2 0 0 1 3.5.9L15 7.4 12 11Z" fill="#4285f4"/><path d="m15 7.4 3.1 1.8a2 2 0 0 1 0 3.6L15 14.6 12 11l3-3.6Z" fill="#ea4335"/></svg><span class="shop-app-store__text"><span class="shop-app-store__kicker">Get it on</span><span class="shop-app-store__name">Google Play</span></span></a><a class="shop-app-store" dir="ltr" href="https://apps.apple.com/app/wifigate/id6832944055" target="_blank" rel="noopener noreferrer"><svg aria-hidden="true" viewBox="0 0 18 22" height="22" width="18"><path d="M14.7 11.7c0-2.2 1.8-3.3 1.9-3.4-1-1.5-2.6-1.7-3.2-1.7-1.4-.1-2.6.8-3.3.8-.7 0-1.8-.8-3-.8-1.5 0-3 .9-3.7 2.2-1.6 2.7-.4 6.8 1.1 9 .8 1.1 1.7 2.4 3 2.3 1.2 0 1.7-.8 3.1-.8s1.8.8 3.1.8 2.1-1.1 2.9-2.3c.9-1.3 1.2-2.5 1.3-2.6-.1 0-3.2-1.2-3.2-3.5ZM12.5 5.1c.7-.8 1.1-1.9 1-3.1-1 .1-2.1.6-2.8 1.4-.6.7-1.1 1.9-1 3 1.1.1 2.1-.5 2.8-1.3Z" fill="currentColor"/></svg><span class="shop-app-store__text"><span class="shop-app-store__kicker">Download on the</span><span class="shop-app-store__name">App Store</span></span></a></div>`;

const ZOOM_ICON = '<span class="shop-zoom__icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2M11 8v6M8 11h6"/></svg></span>';
// Ionicons "close" matches WiFiGateCloseButton in the app. See assets/icons/IONICONS-LICENSE.txt.
const CLOSE_ICON = '<svg viewBox="0 0 512 512" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M289.94 256l95-95A24 24 0 00351 127l-95 95-95-95a24 24 0 00-34 34l95 95-95 95a24 24 0 1034 34l95-95 95 95a24 24 0 0034-34z"/></svg>';
const CHEVRON_ICON = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';

const RULER_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 15.5 15.5 3.5l5 5-12 12z"/><path d="m7.5 11.5 2 2M10.5 8.5l2 2M13.5 5.5l2 2"/></svg>';
const PHOTO_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m20.5 16-5-5-8.5 8.5"/></svg>';
const RESET_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4.5V9h4.5"/></svg>';
const CUBE_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.8 20.5 7.4v9.2L12 21.2l-8.5-4.6V7.4z"/><path d="M3.8 7.6 12 12l8.2-4.4M12 12v9"/></svg>';

// Products with a 3D model and the textures js/shop-3d.js dresses them in.
const ENCLOSURE_3D = { label: "/assets/img/shop/3d/enclosure-label.webp" };
const PRODUCT_3D = Object.fromEntries(SHOP_PRODUCTS.map(({ id, shutter }) => [id, shutter ? { front: "/assets/img/shop/3d/roller-front.webp" } : ENCLOSURE_3D]));

// The 3D view opens in the photo viewer (js/shop-page.js loads three.js then).
function render3dButton(product, copy) {
  const assets = PRODUCT_3D[product.id];
  if (!assets) return "";
  return `<button type="button" class="shop-3d-button" data-shop-3d="${product.id}" data-shop-3d-assets='${JSON.stringify(assets)}' aria-label="${copy.view3dLabel}" aria-haspopup="dialog">${CUBE_ICON}<span>${copy.view3d}</span></button>`;
}

// Gallery media opens in the full-screen viewer (js/shop-page.js).
function renderZoom(media, index, label) {
  return `<button type="button" class="shop-zoom" data-shop-zoom="${index}" aria-label="${escapeHtml(label)}" aria-haspopup="dialog">${media}${ZOOM_ICON}</button>`;
}

function renderViewer(product, copy, count) {
  // Products with a 3D model switch between their photos and the model from
  // inside the viewer, in both directions; shop-page.js sets the label.
  const mode = PRODUCT_3D[product.id] && count > 0
    ? `<button type="button" class="shop-viewer__mode" data-shop-viewer-mode data-label-3d="${copy.view3dLabel}" data-label-photos="${copy.view3dPhotosLabel}" aria-label="${copy.view3dLabel}"><span class="shop-viewer__mode-3d">${CUBE_ICON}<span>${copy.view3d}</span></span><span class="shop-viewer__mode-photos">${PHOTO_ICON}<span>${copy.view3dPhotos}</span></span></button>`
    : "";
  const nav = count > 1
    ? `<button type="button" class="shop-viewer__nav shop-viewer__nav--previous" data-shop-viewer-step="-1" aria-label="${copy.zoomPrevious}">${CHEVRON_ICON}</button><button type="button" class="shop-viewer__nav shop-viewer__nav--next" data-shop-viewer-step="1" aria-label="${copy.zoomNext}">${CHEVRON_ICON}</button>`
    : "";
  return `<dialog class="shop-viewer" aria-label="${product.name}" data-3d-hint="${copy.view3dHint}" data-3d-loading="${copy.view3dLoading}" data-3d-error="${copy.view3dError}" data-3d-retry="${copy.view3dRetry}" data-3d-label="${copy.view3dModel}: ${product.name}" data-3d-unit="${copy.view3dUnit}"><div class="shop-viewer__stage"></div><p class="shop-viewer__note">${copy.illustration}</p><button type="button" class="shop-viewer__close" aria-label="${copy.zoomClose}">${CLOSE_ICON}</button>${nav}<div class="shop-viewer__tools">${mode}<button type="button" class="shop-viewer__dimensions" aria-pressed="true" hidden>${RULER_ICON}<span>${copy.view3dDimensions}</span></button></div><button type="button" class="shop-viewer__reset" hidden>${RESET_ICON}<span>${copy.view3dReset}</span></button><p class="shop-viewer__hint"><span class="shop-viewer__hint-text" role="status" aria-live="polite">${copy.zoomHint}</span>${count > 1 ? '<span class="shop-viewer__count-wrap"> · <span class="shop-viewer__count" dir="ltr"></span></span>' : ""}</p></dialog>`;
}

function renderGallery(product, line, locale, copy) {
  const overview = product.shutter ? SHUTTER_APP_MEDIA : product;
  const overviewAlt = product.shutter ? copy.shutterAppAlt : copy.overviewAlt;
  const enclosure = product.shutter ? product : { image: product.secondary, width: 1254, height: 1254 };
  const enclosureAlt = product.shutter ? copy.shutterAlt : copy.imageAlt;
  const labels = shopCoverLabels(locale);
  const limits = coverCapacities(line, locale, labels);
  // The button's name repeats the text on the illustration (WCAG 2.5.3).
  const artworkName = [copy.zoom, labels.artwork, limits.map(({ label, count }) => `${count} ${label}`).join(" ")].join(" · ");
  const capacities = limits.map(({ label, count }) =>
    `<span><strong>${count}</strong> <bdi>${escapeHtml(label)}</bdi></span>`).join(" ");
  const artwork = `<span class="shop-gallery-illustration" dir="ltr" lang="${locale}"><img src="${coverArtwork(product)}" alt="" loading="lazy" decoding="async" /><span class="shop-gallery-illustration__limits">${capacities}</span></span>`;
  return `<div class="shop-product-gallery">
    <div class="shop-product-gallery__main">${renderZoom(renderMedia(overview, overviewAlt, true), 0, `${copy.zoom} · ${overviewAlt}`)}${render3dButton(product, copy)}</div>
    <div class="shop-product-gallery__thumbnails">
      <div class="shop-product-gallery__secondary">${renderZoom(renderMedia(enclosure, enclosureAlt), 1, `${copy.zoom} · ${enclosureAlt}`)}</div>
      <div class="shop-product-gallery__secondary shop-product-gallery__secondary--illustration">${renderZoom(artwork, 2, artworkName)}</div>
    </div>
    <p class="shop-product-gallery__note">${copy.illustration}</p>
  </div>`;
}

function shopToolbar(locale, breadcrumb) {
  return `<div class="shop-toolbar">${breadcrumb}<noscript>${escapeHtml(currencyCopy(locale).note)}</noscript></div>`;
}

function renderBreadcrumb(locale, copy, product) {
  return `<nav class="shop-breadcrumb" aria-label="${escapeHtml(copy.breadcrumb || (locale === "he" ? "מיקום באתר" : "Breadcrumb"))}"><ol><li><a href="${localePath(locale)}">${copy.home}</a></li><li>${product ? `<a href="${localePath(locale, "shop")}">${copy.shop}</a>` : `<span aria-current="page">${copy.shop}</span>`}</li>${product ? `<li><span aria-current="page" dir="ltr">${product.name}</span></li>` : ""}</ol></nav>`;
}

function renderSpecs(rows) {
  return `<dl class="shop-specs">${rows.map(([label, value, ltr]) => `<div><dt>${label}</dt><dd${ltr ? ' dir="ltr"' : ""}>${value}</dd></div>`).join("")}</dl>`;
}

function renderAccordion(title, content, { open = false, attributes = "" } = {}) {
  return `<details class="shop-accordion"${attributes}${open ? " open" : ""}><summary>${title}</summary><div class="shop-accordion__content">${content}</div></details>`;
}

export function getShopPageContent(locale, productId = null) {
  const copy = shopCopy(locale);
  const entry = productId === null ? null : SHOP_PRODUCTS.find(({ id, slug }) => id === productId || slug === productId);
  if (productId !== null && !entry) throw new Error(`Unknown shop product: ${productId}`);
  const contentLang = locale;
  const breadcrumbs = [copy.home, copy.shop];
  if (!entry) {
    return {
      title: copy.catalogTitle,
      description: copy.catalogDescription,
      contentLang,
      breadcrumbs,
      main: `${shopToolbar(locale, renderBreadcrumb(locale, copy))}<header class="shop-heading"><p class="shop-eyebrow">${copy.eyebrow}</p><h1 class="shop-heading__title">${copy.heading.map((line) => `<span>${line}</span>`).join(" ")}</h1></header><div class="shop-catalog-meta"><span>${copy.allProducts}</span><span>${copy.products}</span></div>${renderCatalog(locale, copy)}${renderBusiness(locale, copy)}`,
    };
  }
  const product = entry;
  const { shutter } = product, line = lineCopy(locale, product);
  const allInOne = product.line === "generic";
  const usageWithLimits = allInOne;
  const exceptionNote = allInOne
    ? `<p class="shop-all-in-one-exception"><small><span aria-hidden="true">*</span> ${line.exception}</small></p>`
    : "";
  const { soldOut, futureHardware } = cartProduct(product.id);
  const category = usageWithLimits ? "" : `<p class="shop-product-info__category">${line.tag}</p>`;
  const headline = line.headline ? `<p class="shop-product-info__headline">${line.headline}</p>` : "";
  const limits = line.limits.map((label, index) =>
    `<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${PRODUCT_LIMIT_ICONS[index]}</svg>${label}`);
  if (usageWithLimits) limits.unshift(line.tag);
  const checklistClass = allInOne ? " shop-checklist" : "";
  const localOpeningBenefit = line.localOpening
    ? `<li aria-describedby="shop-local-opening-note">${copy.localOpeningBenefit}</li>`
    : "";
  const localOpeningNote = line.localOpening
    ? `<p id="shop-local-opening-note"><small><span aria-hidden="true">*</span> ${copy.managerWifi}</small></p>`
    : "";
  const benefits = `<ul class="shop-product-info__benefits${checklistClass}" aria-label="${copy.benefitsLabel}">${line.benefits.map((item) => renderProductBenefit(item, locale)).join("")}${localOpeningBenefit}</ul>${localOpeningNote}`;
  // Controls that only make sense while the product can be ordered.
  const whenAvailable = stockAttributes(product.id, "available");
  // An offline line takes no subscription, so it has no plan to choose.
  const plans = line.note ? `<p class="shop-product-info__note">${line.note}</p>` : renderPlanPicker(locale, copy, whenAvailable);
  const specifications = renderAccordion(copy.specs, renderSpecs(shutter ? copy.shutterSpecs : copy.controllerSpecs));
  const accordions = shutter
    ? `${renderAccordion(copy.overview, `<p>${copy.shutterOverview}</p>`, { open: true })}${specifications}${renderAccordion(copy.features, `<ul><li>${copy.featureShutter1}</li><li>${copy.featureShutter2}</li></ul>`)}${renderAccordion(copy.compatibility, `<p>${copy.shutterCompatibility}</p>`)}`
    : `${specifications}${renderAccordion(copy.compatibility, `<p>${copy.compatibilityText}</p>${!futureHardware && product.familyCompatibility !== false && line.compatibility ? `<p>${line.compatibility}</p>` : ""}`)}`;
  return {
    title: `${product.name} | ${copy.productTitle || (locale === "he" ? "החנות של WIFIGATE" : "WIFIGATE Shop")}`,
    description: `${line.audience} ${soldOut ? `${copy.soldOut}.` : copy.stockNote}`,
    contentLang,
    breadcrumbs,
    product,
    main: `${shopToolbar(locale, renderBreadcrumb(locale, copy, product))}
      <article class="shop-product-detail" data-product="${product.id}" style="--line-accent:${product.accent}">
        ${renderGallery(product, line, locale, copy)}
        <div class="shop-product-info">${category}<h1 dir="ltr">${product.name}</h1>${renderPrice(product.id, locale)}${renderSoldOut(copy, product.id)}${futureHardware ? `<p class="shop-product-info__hardware">${copy.largeHardware}</p>` : ""}${headline}${allInOne ? `<p class="shop-all-in-one-summary">${line.summary}</p>` : ""}<p class="shop-product-info__description">${line.audience}</p>${exceptionNote}${shutter ? `<a class="shop-product-info__more" href="${localePath(locale, "roller-shutters")}">${copy.shutterMore}</a>` : ""}
          ${renderList("shop-product-card__facts shop-product-info__limits", limits)}
          ${benefits}
          <div class="shop-availability"${whenAvailable}><p>${copy.stockNote}</p></div>
          <dl class="shop-product-facts">${shutter ? `<div><dt>${copy.factUse}</dt><dd>${copy.shutterUseValue}</dd></div>` : ""}<div><dt>${copy.factControl}</dt><dd>${copy.factControlValue}</dd></div></dl>${STORE_BADGES}
          ${hasRfVariant(product.id) ? renderRfPicker(locale, copy, whenAvailable) : ""}
          ${plans}
          ${renderCartButton(copy, product.id, product.name, "shop-purchase")}
          <div class="shop-product-accordions">${accordions}${renderAccordion(copy.availability, `<p>${copy.unavailableText}</p>`, { attributes: whenAvailable })}</div>
        </div>
        ${renderViewer(product, copy, 3)}
      </article>`,
  };
}

const ORDER_STEP_ICON = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';

// The privacy link repeats the site footer's label.
const PRIVACY_LABELS = Object.fromEntries(await Promise.all(SITE_LANGUAGES.map(async ({ code }) =>
  [code, (await import(`./homepage-copy/${code}.mjs`)).default.footer.privacy])));

// Keeps Latin names and the email address in order inside right-to-left text.
const isolateLatin = (text, locale) => RTL_LANGUAGES.has(locale)
  ? escapeHtml(text).replace(/support@wifigate\.io|EATS SYSTEMS TECH|WhatsApp|Google/g, '<bdi dir="ltr">$&</bdi>')
  : escapeHtml(text);

// js/shop-order.js shows the notice that fits the cart. The policy opens in a
// new tab, so typed details stay.
function renderPrivacyNotice(locale, kind, paragraphs) {
  const space = ["ja", "zh-Hans", "zh-Hant"].includes(locale) ? "" : " ";
  return `<div class="shop-order__privacy shop-order__privacy--${kind}" hidden><div>${paragraphs.map((sentences) => `<p>${sentences.map((text) => isolateLatin(text, locale)).join(space)}</p>`).join("")}<p><a href="${localePath(locale, "privacy-policy")}" target="_blank" rel="noopener">${escapeHtml(PRIVACY_LABELS[locale])}</a></p></div></div>`;
}

/** The order page shell; js/shop-order.js fills it from the visitor's cart. */
// The introduction's h1 is hidden with an empty cart or a received order;
// those states bring their own h1, so one page heading is always exposed.
export function getShopOrderPageContent(locale) {
  const copy = shopCopy(locale), order = orderCopy(locale);
  const shopHref = localePath(locale, "shop");
  const runtime = escapeHtml(JSON.stringify({ directButton: order.directButton, allSoldOut: order.allSoldOut, loadError: order.loadError,
    couponLabel: order.couponLabel, couponApplied: order.couponApplied, couponInvalid: order.couponInvalid, couponError: order.couponError }));
  const steps = order.steps.map((label, index) => `<li${index === 0 ? ' class="is-done"' : ""}${index === 1 ? ' aria-current="step"' : ""}><span class="shop-order__step-mark" aria-hidden="true"><span>${index + 1}</span>${ORDER_STEP_ICON}</span><span class="shop-order__step-label"${label === "WhatsApp" ? ' dir="ltr"' : ""}>${escapeHtml(label)}</span></li>`).join("");
  const breadcrumb = `<nav class="shop-breadcrumb" aria-label="${escapeHtml(copy.breadcrumb || (locale === "he" ? "מיקום באתר" : "Breadcrumb"))}"><ol><li><a href="${localePath(locale)}">${copy.home}</a></li><li><a href="${shopHref}">${copy.shop}</a></li><li><span aria-current="page">${escapeHtml(order.crumb)}</span></li></ol></nav>`;
  return {
    title: `${order.title} | ${copy.productTitle || (locale === "he" ? "החנות של WIFIGATE" : "WIFIGATE Shop")}`,
    description: order.description,
    contentLang: locale,
    breadcrumbs: [copy.home, copy.shop, order.crumb],
    main: `${shopToolbar(locale, breadcrumb)}
      <div class="shop-order" data-order-copy="${runtime}">
        <header class="shop-order__hero">
          <div class="shop-order__intro">
            <p class="shop-eyebrow">${escapeHtml(order.eyebrow)}</p>
            <h1>${escapeHtml(order.heading)}</h1>
            <p class="shop-order__lead">${escapeHtml(order.intro)}</p>
            <ol class="shop-order__steps" aria-label="${escapeHtml(order.stepsLabel)}">${steps}</ol>
          </div>
          <div class="shop-order__art">${orderArtwork()}</div>
        </header>
        <p class="shop-order__loading" role="status">${escapeHtml(order.loading)}</p>
        <noscript><p class="shop-order__noscript">${escapeHtml(order.noscript)}</p></noscript>
        <div class="shop-order__layout" hidden>
          <section class="shop-order__summary" aria-labelledby="shop-order-summary-title">
            <div class="shop-order__summary-head">
              <h2 id="shop-order-summary-title">${escapeHtml(order.summaryTitle)}</h2>
              <span class="shop-order__count"></span>
            </div>
            <ul class="shop-order__items"></ul>
            <div class="shop-order__price"></div>
            <dl class="shop-order__discounted" hidden>
              <div><dt>${escapeHtml(order.couponDiscount)}</dt><dd class="shop-order-coupon__discount" dir="ltr"></dd></div>
              <div><dt>${escapeHtml(order.couponTotal)}</dt><dd class="shop-order-coupon__total" dir="ltr"></dd></div>
            </dl>
            <div class="shop-order__usd-total" aria-live="polite" hidden><span>${escapeHtml(currencyCopy(locale).total)}</span><strong dir="ltr"></strong></div>
            <form class="shop-order__coupon" novalidate hidden>
              <div class="shop-order-coupon__field">
                <label for="shop-order-coupon">${escapeHtml(order.couponLabel)}</label>
                <input class="shop-order-coupon__input" id="shop-order-coupon" name="coupon" type="text" dir="ltr" maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="shop-order-coupon-status">
                <button class="shop-order-coupon__apply" type="submit">${escapeHtml(order.couponApply)}</button>
              </div>
              <div class="shop-order-coupon__applied" hidden>
                <span>${escapeHtml(order.couponLabel)}</span> <strong class="shop-order-coupon__code" dir="ltr"></strong>
                <button class="shop-order-coupon__remove" type="button">${escapeHtml(order.couponRemove)}</button>
              </div>
              <p class="shop-order-coupon__status" id="shop-order-coupon-status" role="status"></p>
            </form>
            <button class="shop-order__edit" type="button">${escapeHtml(order.editCart)}</button>
          </section>
          <section class="shop-order__details" aria-labelledby="shop-order-details-title">
            <h2 id="shop-order-details-title">${escapeHtml(order.detailsTitle)}</h2>
            <p class="shop-order__direct" hidden>${escapeHtml(order.directText)}</p>
            <div class="shop-order__form" hidden></div>
            <p class="shop-order__request-note">${escapeHtml(order.requestNote)}</p>
            ${renderPrivacyNotice(locale, "delivery", [[order.privacyWho, order.privacyVoluntary, order.privacyStored, order.privacyRecipients], [order.privacyWhatsapp, order.privacyRights]])}
            ${renderPrivacyNotice(locale, "direct", [[order.privacyDirect]])}
            <p class="shop-order__status" role="status"></p>
            <button class="shop-order__submit" type="button" disabled>${escapeHtml(order.directButton)}</button>
          </section>
        </div>
        <section class="shop-order__empty" aria-labelledby="shop-order-empty-title" hidden>
          <div class="shop-order__done-art">${orderArtwork()}</div>
          <h1 id="shop-order-empty-title">${escapeHtml(order.emptyTitle)}</h1>
          <p>${escapeHtml(order.emptyText)}</p>
          <a class="shop-order__button" href="${shopHref}">${escapeHtml(order.backToShop)}</a>
        </section>
        <section class="shop-order__done" aria-labelledby="shop-order-done-title" tabindex="-1" hidden>
          <div class="shop-order__done-art">${orderArtwork({ done: true })}</div>
          <h1 id="shop-order-done-title">${escapeHtml(order.doneTitle)}</h1>
          <p>${escapeHtml(order.doneText)}</p>
          <p class="shop-order__request-note">${escapeHtml(order.requestNote)}</p>
          <p class="shop-order__number" dir="auto"></p>
          <div class="shop-order__done-actions">
            <a class="shop-order__button shop-order__whatsapp" href="https://wa.me/972553092029" target="_blank" rel="noopener">${escapeHtml(order.doneWhatsapp)}</a>
            <a class="shop-order__button shop-order__button--quiet" href="${shopHref}">${escapeHtml(order.backToShop)}</a>
          </div>
        </section>
      </div>`,
  };
}

/** Every site language needs the complete order page copy. */
export function validateShopOrderLocales(locales) {
  const problems = [];
  for (const locale of locales) {
    const entry = ORDER_COPY[locale];
    if (!entry) { problems.push(locale); continue; }
    for (const [key, source] of Object.entries(ORDER_COPY.en)) {
      const value = entry[key];
      const valid = Array.isArray(source)
        ? Array.isArray(value) && value.length === source.length && value.every((item) => typeof item === "string" && item.trim())
        : typeof value === "string" && value.trim();
      if (!valid || (locale !== "he" && JSON.stringify(value).match(/[\u0590-\u05ff]/u))) problems.push(`${locale}.${key}`);
    }
  }
  if (problems.length) throw new Error(`Missing or invalid order page copy: ${problems.join(", ")}`);
}
