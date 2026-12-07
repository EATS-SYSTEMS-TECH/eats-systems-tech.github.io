// The public shop is a static catalog. Availability is explicit and checkout is
// disabled; the separately authenticated reservations workflow has its own rules.
import { isPageHidden } from "../js/hidden-pages.js";
import { cartProduct, soldOutLabel } from "../js/cart-cookie.js";

const showHostInShop = !isPageHidden("wifigate-host");

// Controller lines share the photos and 3D enclosure. Roller shutter has
// its own panel and appears after a divider. `code` is the public line mark.
const CONTROLLER_MEDIA = { image: "/assets/img/wifigate-product-v3.webp", width: 1545, height: 905, secondary: "/assets/img/shop/wifigate-enclosure.webp" };

export const SHOP_PRODUCTS = [
  { id: "wifigate-private-home", line: "privateHome", code: "PH", name: "WIFIGATE Private home", accent: "#17683f", ...CONTROLLER_MEDIA },
  { id: "wifigate-building", line: "building", code: "BU", name: "WIFIGATE Building", accent: "#5b3fd1", ...CONTROLLER_MEDIA },
  { id: "wifigate-sensitive-area", line: "sensitiveArea", code: "SA", name: "WIFIGATE Sensitive area", accent: "#b42318", offline: true, ...CONTROLLER_MEDIA },
  { id: "wifigate-work", line: "work", code: "WO", name: "WIFIGATE Work", accent: "#0a0a0a", ...CONTROLLER_MEDIA },
  { id: "wifigate-stay", line: "stay", code: "ST", name: "WIFIGATE Stay", accent: "#0f766e", ...CONTROLLER_MEDIA },
  { id: "wifigate-999", line: "generic", code: "999", name: "WIFIGATE 999", accent: "#3155a6", ...CONTROLLER_MEDIA },
  { id: "wifigate-roller-shutter", line: "rollerShutter", code: "RS", name: "WIFIGATE Roller shutter", accent: "#8a5a00", shutter: true, image: "/assets/img/shop/wifigate-roller-shutter.webp", width: 1600, height: 1100 },
];

export const SHOP_PAGE_KEYS = ["shop", ...SHOP_PRODUCTS.map(({ id }) => `shop/${id}`)];

// The former generic product page; it now forwards to the shop in every language.
export const RETIRED_SHOP_PAGE_KEYS = ["shop/wifigate"];

// Per-line copy. Limits are shown as facts; benefits as the product page list.
const LINES = {
  en: {
    privateHome: { tag: "For private homes", headline: "Come home. Your entrance opens automatically.",
      inUseAlt: "A resident carrying groceries through a private driveway gate",
      audience: "Your home gate opens by itself as you arrive, for everyone in the household, and for unlimited guests by link. No remote copies or SIM at the gate. No required subscription fees.",
      limits: ["20 admins", "20 users", "Unlimited guests"],
      benefits: ["Seamless automatic entry with Auto Open, while your phone stays in your pocket.", "Let guests and couriers in without sharing the intercom code.", "WhatsApp links for guests and couriers, with directions and a time window you choose.", "One-time payment. No required subscription fees.", "No cellular service, Wi-Fi, or reception needed at the entrance."] },
    building: { tag: "For residential buildings", headline: "The committee stops copying remotes.",
      inUseAlt: "A resident with a phone arriving at the shared entrance to an apartment building",
      audience: "Residents can use the building’s systems from their phones. There is one payment per system, with no SIM and no per-resident charge.",
      limits: ["20 admins", "1,000 users", "Unlimited guests"],
      benefits: ["Seamless automatic entry with Auto Open, while your phone stays in your pocket.", "Let guests and couriers in without sharing the intercom code.", "WhatsApp links for guests and couriers, with directions and a time window you choose.", "Easy user invitations", "Invite guests in one tap."] },
    sensitiveArea: { tag: "For restricted rooms", headline: "Retire the code everyone knows.",
      inUseAlt: "A staff member holding a phone outside a closed service-room door",
      audience: "For the room where you must know who went in: only people you approved by name, a log of openings and denials, and local access that works even when the network goes down.",
      limits: ["20 admins", "950 users", "Unlimited guests"],
      benefits: ["Seamless automatic entry with Auto Open on compatible systems, once enabled, while your phone stays in your pocket.", "Names and phone numbers on the access list stay local.", "Open doors and manage permissions over Bluetooth. App sign-in uses a Google or Apple account with a verified email.", "Encrypted access communication with replay protection.", "Filter and export logged openings and denials.", "Personal invitations tied to an authorized user’s phone number.", "Guest invitations are issued by admins.", "Scheduled or manual lockdown blocks opening from the app."],
      note: "Offline system. Subscription add-ons are unavailable." },
    work: { tag: "For offices and businesses", headline: "Interview invites in one tap. No limit.",
      inUseAlt: "A receptionist welcoming a visitor at an office entrance",
      audience: "Staff open with their phones, and candidates, clients and couriers get a link in one tap. No fobs, no shared code and no per-employee fee.",
      limits: ["20 admins", "990 users", "Unlimited visitors"],
      benefits: ["Seamless automatic entry with Auto Open, while your phone stays in your pocket.", "Invite staff by link and revoke access in the app.", "Scheduled access links for interviews, clients and suppliers.", "Reception can invite visitors with guest invitation rights.", "Visitor history with visitor and inviter names."] },
    stay: { tag: "For short stays", headline: "Your guest is on the way. So is their access.",
      inUseAlt: "A guest with a suitcase arriving at a vacation rental",
      audience: "Every booking gets an entry link for its stay, with arrival directions. No key handover, no lockbox and no waiting up at night.",
      limits: ["20 admins", "30 users", "Unlimited guests"],
      benefits: ["A separate access link for each booking, from check-in to check-out.", "Private invitations use the guest’s phone number. Guests sign in to the app with Google or Apple.", "Directions, parking and unit details in the link.", "Cleaning staff use their phones, with access revocable in the app.", "One-time payment with no required subscription or per-booking fees."] },
    generic: { tag: "For general use", headline: "All WIFIGATE capabilities ALL IN ONE",
      inUseAlt: "A pedestrian gate, a glass entrance door and a parking barrier, with a phone in the foreground",
      summary: "All WIFIGATE capabilities in one controller.", exception: "Except for capabilities specific to WIFIGATE Sensitive Area.",
      audience: "Manage access to compatible entrances from the WIFIGATE app, with optional subscriptions.",
      limits: ["20 admins", "999 users"],
      benefits: ["Open supported entrances from the WIFIGATE app.", "Enable Auto Open on compatible systems.", "Share scheduled guest access links with arrival directions.", "Manage your systems remotely with an optional WIFIGATE Manager subscription."],
      compatibility: "WIFIGATE 999 supports the WIFIGATE 16 MB controller on hardware revisions 16.0 and 16.1." },
    rollerShutter: { tag: "For business roller shutters", headline: "Teams change. Your shutter stays yours.",
      inUseAlt: "A business operator holding a phone beside a partially open workshop shutter",
      audience: "Your shop's roller shutter opens and closes from your team's phones. No remotes to copy, no key switch exposed outside, and a record of who opened and who closed.",
      limits: ["20 admins", "500 users", "Unlimited guests"],
      benefits: ["Authorized staff open and close from their phones near the shutter.", "Give each employee individual access without handing out keys or tracking copies.", "Temporary access links for technicians or suppliers during chosen hours.", "Opening and closing history by name and time."] },
  },
  he: {
    privateHome: { tag: "לבית הפרטי", headline: "לבית הפרטי, לחצר, גינה או לחניה הפרטית.",
      showHeadlineInCatalog: true,
      inUseAlt: "דייר עם שקית מצרכים עובר בשער הכניסה לבית פרטי",
      audience: "השער של הבית נפתח לבד כשאתם מגיעים, לכל בני הבית, ולאורחים ללא הגבלה, בקישור. בלי שכפול שלטים ובלי SIM בשער. דמי מנוי לא חובה.",
      limits: ["20 מנהלים", "20 משתמשים", "אורחים ללא הגבלה"],
      benefits: ["חוויית כניסה חלקה ואוטומטית עם Auto Open, כשהטלפון נשאר בכיס.", "בלי לשתף אורחים ושליחים בקוד האינטרקום.", "קישור לאורחים ושליחים בוואטסאפ, עם הוראות הגעה ותוקף לבחירתכם.", "תשלום חד־פעמי, דמי מנוי לא חובה.", "בלי צורך בסלולר, ב־Wi‑Fi או בקליטה בכניסה."] },
    building: { tag: "לבנייני מגורים", headline: "לבנייני מגורים, לדלת הלובי או לחניון המשותף.",
      showHeadlineInCatalog: true,
      inUseAlt: "דיירת עם טלפון מגיעה לכניסה המשותפת לבניין מגורים",
      audience: "מערכות הבניין בטלפון של הדיירים, בתשלום חד־פעמי למערכת. בלי SIM ובלי תשלום לדייר.",
      limits: ["20 מנהלים", "1,000 משתמשים", "אורחים ללא הגבלה"],
      benefits: ["חוויית כניסה חלקה ואוטומטית עם Auto Open, כשהטלפון נשאר בכיס.", "בלי לשתף אורחים ושליחים בקוד האינטרקום.", "קישור לאורחים ושליחים בוואטסאפ, עם הוראות הגעה ותוקף לבחירתכם.", "הזמנת משתמשים פשוטה", "הזמנת אורחים בלחיצת כפתור."] },
    sensitiveArea: { tag: "לחדרים מוגבלי גישה", headline: "למתקנים רגישים או אזורים עם דרישות אבטחה מוגברות.",
      showHeadlineInCatalog: true,
      inUseAlt: "איש צוות מחזיק טלפון ליד דלת חדר שירות סגורה",
      audience: "לחדר שבו חייבים לדעת מי נכנס: רק מי שאישרתם בשמו, יומן פתיחות וסירובים והגדרת גישה מקומית שעובדת גם כשהרשת נופלת.",
      limits: ["20 מנהלים", "950 משתמשים", "אורחים ללא הגבלה"],
      benefits: ["חוויית כניסה חלקה ואוטומטית עם Auto Open במערכות תואמות, לאחר הפעלה, כשהטלפון נשאר בכיס.", "שמות ומספרי טלפון ברשימת מורשי הגישה נשמרים מקומית, ללא העלאה לענן.", "פתיחה וניהול הרשאות ב־Bluetooth. הכניסה לאפליקציה דורשת חשבון Google או Apple עם אימייל מאומת.", "תקשורת מוצפנת בפתיחה, עם הגנה מפני שידור חוזר (Replay Attack).", "יומן פתיחות וסירובים עם סינון וייצוא.", "הזמנה אישית למורשה לפי מספר הטלפון.", "רק מנהלים מזמינים אורחים.", "נעילה מתוזמנת או מיידית חוסמת פתיחה מהאפליקציה."],
      note: "מערכת מקומית (Offline), ללא אפשרות לצרף מנוי." },
    work: { tag: "למשרדים ולעסקים", headline: "למשרדים, לכניסות לעסקים או לחניוני עובדים.",
      showHeadlineInCatalog: true,
      inUseAlt: "עובדת קבלה מקבלת מבקר בכניסה למשרד",
      audience: "העובדים נכנסים מהטלפון, ומועמדים, לקוחות ושליחים מקבלים קישור בלחיצה. בלי תגים, בלי קוד משותף ובלי תשלום לעובד.",
      limits: ["20 מנהלים", "990 משתמשים", "מבקרים ללא הגבלה"],
      benefits: ["חוויית כניסה חלקה ואוטומטית עם Auto Open, כשהטלפון נשאר בכיס.", "מזמינים עובדים בקישור ומסירים גישה באפליקציה.", "קישור מתוזמן לראיונות, לקוחות וספקים.", "צוות הקבלה מזמין מבקרים בהרשאת הזמנה.", "יומן מבקרים עם שם המבקר והמזמין."] },
    stay: { tag: "לאירוח: צימרים ודירות נופש", headline: "לצימרים, לדירות נופש או לבתי הארחה.",
      showHeadlineInCatalog: true,
      inUseAlt: "אורחת עם מזוודה מגיעה לדלת של דירת נופש",
      audience: "כל הזמנה מקבלת קישור כניסה לימי השהות שלה, עם הוראות הגעה. בלי מסירת מפתחות, בלי כספת קוד ובלי לחכות לאורח בלילה.",
      limits: ["20 מנהלים", "30 משתמשים", "אורחים ללא הגבלה"],
      benefits: ["קישור גישה נפרד לכל הזמנה, מהצ׳ק־אין עד הצ׳ק־אאוט.", "הזמנה פרטית לפי מספר הטלפון של האורח. הכניסה לאפליקציה דרך Google או Apple.", "הוראות הגעה, חניה ופרטי היחידה בקישור.", "צוות הניקיון נכנס בטלפון. אפשר להסיר גישה באפליקציה.", "תשלום חד־פעמי, ללא דמי מנוי חובה וללא עמלה להזמנה."] },
    generic: { name: "WIFIGATE ALL", tag: "לשימוש כללי",
      inUseAlt: "שער להולכי רגל, דלת כניסה מזכוכית ומחסום חניה, עם טלפון בחזית",
      summary: "כל יכולות WIFIGATE בבקר אחד.", exception: "למעט היכולות הייחודיות ל־WIFIGATE Sensitive Area.",
      audience: "מנהלים גישה לכניסות תואמות באפליקציית WIFIGATE, עם אפשרות לצרף מנוי.",
      limits: ["20 מנהלים", "999 משתמשים"],
      benefits: ["פותחים כניסות תואמות מהאפליקציה של WIFIGATE.", "מפעילים Auto Open במערכות תואמות.", "משתפים קישורי גישה מתוזמנים לאורחים עם הוראות הגעה.", "מנהלים את המערכות מרחוק עם מנוי WIFIGATE Manager לבחירה."],
      compatibility: "WIFIGATE ALL תואם לבקר WIFIGATE בנפח 16 MB, בגרסאות החומרה 16.0 ו־16.1." },
    rollerShutter: { tag: "לתריסי גלילה בעסקים", headline: "לתריסי גלילה בחנויות, במחסנים או בבתי מלאכה.",
      showHeadlineInCatalog: true,
      inUseAlt: "עובד בבית מלאכה מחזיק טלפון ליד תריס גלילה פתוח חלקית",
      audience: "התריס של העסק נפתח ונסגר מהטלפון של הצוות. בלי שלטים לשכפל, בלי מתג מפתח חשוף בחוץ, ועם תיעוד של מי פתח ומי סגר.",
      limits: ["20 מנהלים", "500 משתמשים", "אורחים ללא הגבלה"],
      benefits: ["עובדים מורשים פותחים וסוגרים מהטלפון ליד התריס.", "גישה אישית לכל עובד, בלי לחלק מפתחות או לעקוב אחרי עותקים.", "קישור זמני לטכנאי או לספק בשעות שבחרתם.", "יומן פתיחות וסגירות לפי שם ושעה."] },
  },
};

const COPY = {
  en: {
    shop: "Shop", home: "Home", eyebrow: "WIFIGATE COLLECTION", heading: ["One app.", "All your entrances."],
    products: "6 products", view: "Product details", moreDetails: "More details", addToCart: "Add to cart",
    stockNote: "Add it to your cart and send your order to our WhatsApp Business. Our team takes it from there.",
    soldOut: soldOutLabel("en"),
    imageAlt: "WIFIGATE controller enclosure", overviewAlt: "The WIFIGATE controller beside the WIFIGATE mobile app", shutterAlt: "The WIFIGATE Roller shutter wall panel", shutterMore: "Everything about WIFIGATE for electric roller shutters", planTitle: "Choose a plan", planNone: "No subscription fee", planNoneText: "One-time purchase of the controller. Full control from the WIFIGATE app on your phone.", planManager: "With WIFIGATE Manager", planManagerText: "Web control of all your systems, from anywhere in the world.", planHost: "With WIFIGATE Host", planHostText: "Automated guest access management for every booking.", planDetails: "Plan details and prices", zoom: "Enlarge image", zoomClose: "Close", zoomPrevious: "Previous image", zoomNext: "Next image", zoomHint: "Click the image to zoom in", view3d: "3D view", view3dLabel: "Open the 3D view", view3dHint: "Drag or use the arrow keys to rotate · scroll, pinch or +/− to zoom", view3dReset: "Reset view", view3dPhotos: "Photos", view3dPhotosLabel: "Back to the photos", view3dLoading: "Loading the 3D view…", view3dError: "The 3D view is not supported in this browser.", view3dRetry: "The 3D view could not load. Please try again.", view3dModel: "3D model", view3dDimensions: "Dimensions", view3dUnit: "mm", illustration: "Images and the 3D view are for illustration only.",
    overview: "Product overview", features: "Everyday use", compatibility: "Installation & compatibility", availability: "How to order", specs: "Technical specifications",
    gateSpecs: [["Enclosure", "ABS box"], ["Dimensions", "83 × 81 × 56 mm", true], ["Power input", "12–24V", true], ["Connectivity", "Wi‑Fi 6 · Bluetooth LE", true], ["Remote receiver", "433.92MHz, digital RF remote pairing"], ["Connections", "Screw terminals · USB Type‑C"], ["Users", ""], ["Guest invites", "Unlimited"], ["History", "Latest 1,000 events"], ["Scheduled events", "Up to 50"], ["Subscription", "Not required · one-time purchase"]],
    slidesLabel: "Product images", slideController: "Controller and app", slidePanel: "Controller panel", slideLine: "Line design", usersLabel: "Users", subscriptionLabel: "Subscription", linesHeading: "Product lines", shuttersEyebrow: "For business roller shutters", benefitsLabel: "Highlights", userLimit: (admins, users) => `${admins} · ${users}`,
    shutterSpecs: [["Controllers", "2 WIFIGATE controllers, one to open and one to close"], ["Operation", "Press and hold the button"], ["Safety", "Open and close cannot run together; releasing the button releases the command"], ["Enclosure", "Surface-mounted 18-module panel, white polycarbonate"], ["Dimensions", "370 × 155 × 70 mm", true], ["Connectivity", "Wi‑Fi 6 · Bluetooth LE", true], ["Installation", "Indoor installation, inside the business"], ["Subscription", "Not required · one-time purchase"]],
    shutterOverview: "Bring your business's electric roller shutters into the WIFIGATE app. A dedicated controller, installed inside the business, lets you open and close the shutter from your phone.",
    featureShutter1: "Open and close the electric roller shutters of shops, warehouses and industrial buildings from the WIFIGATE app.",
    featureShutter2: "Manage the shutters from the same app as your business's other WIFIGATE systems.",
    compatibilityText: "The controller is installed alongside a compatible existing control system. Contact our team to check suitability for your installation.",
    shutterCompatibility: "Designed for electric roller shutters in businesses and industry, installed inside the business. Contact our team to check compatibility with your shutter and installation.",
    unavailableText: "Add the product to your cart and send the order to our WhatsApp Business. Our team gets back to you there about price, installation and delivery.",
    factUse: "Made for", shutterUseValue: "Business and industrial roller shutters",
    factControl: "Control", factControlValue: "WIFIGATE app", allProducts: "All products",
    businessEyebrow: "WIFIGATE for Business", subscription: "Subscription", businessHeading: "Subscription plans.",
    businessIntro: "WIFIGATE works locally, straight from the app, with no cloud services. Subscription plans add cloud extensions: WIFIGATE Manager to control all your systems from anywhere in the world, and WIFIGATE Host for automated guest access management. The choice is yours, depending on your needs.",
    managerOnlyHeading: "Optional subscription",
    managerOnlyIntro: "WIFIGATE works locally, straight from the app, with no cloud services. With an optional WIFIGATE Manager subscription, you can control all your systems from anywhere in the world.",
        hostTag: "Guest access automation", hostDescription: "Automated guest access management for every booking: access starts at check-in and expires at checkout, with no keys or codes.",
            hostFeatures: ["Automatic access for every booking", "Access ends on its own at checkout", "Plans from a single property to large portfolios"],
    managerTag: "Organization management", managerDescription: "All your systems, from anywhere in the world: your organization's controllers, users and permissions in one browser dashboard.",
    hostSegments: ["Hotels", "Vacation rentals", "Guesthouses", "Rental parking", "Storage services", "And more…"], managerSegments: ["Residential buildings", "Offices", "Sports facilities", "Parking facilities", "And more…"],
    managerFeatures: ["All your systems in one place", "People and permissions management", "Complete access history"],
    catalogTitle: "WIFIGATE Shop | Smart access controllers",
    catalogDescription: "Explore the six WIFIGATE product lines: private homes, residential buildings, restricted rooms, offices, short stays and business roller shutters. Add them to your cart and send your order on WhatsApp.",
  },
  he: {
    shop: "חנות", home: "בית", eyebrow: "הקולקציה של WIFIGATE", heading: ["אפליקציה אחת.", "כל הכניסות שלכם."],
    products: "6 מוצרים", view: "לפרטי המוצר", moreDetails: "פרטים נוספים", addToCart: "הוספה לסל",
    stockNote: "מוסיפים לסל ושולחים את ההזמנה ל־WhatsApp Business שלנו. הצוות ממשיך איתכם משם.",
    soldOut: soldOutLabel("he"),
    imageAlt: "מארז בקר WIFIGATE", overviewAlt: "בקר WIFIGATE לצד אפליקציית WIFIGATE בטלפון", shutterAlt: "לוח עה״ט של WIFIGATE Roller shutter", shutterMore: "כל המידע על WIFIGATE לתריסים חשמליים", planTitle: "בחרו מסלול", planNone: "ללא דמי מנוי", planNoneText: "תשלום חד־פעמי על הבקר. שליטה מלאה מאפליקציית WIFIGATE בטלפון.", planManager: "כולל WIFIGATE Manager", planManagerText: "שליטה וובית בכל המערכות שלכם, מכל מקום בעולם.", planHost: "כולל WIFIGATE Host", planHostText: "ניהול כניסת אורחים אוטומטית לכל הזמנה.", planDetails: "פרטים ומחירים על המסלול", zoom: "הגדלת התמונה", zoomClose: "סגירה", zoomPrevious: "התמונה הקודמת", zoomNext: "התמונה הבאה", zoomHint: "לחצו על התמונה כדי להתקרב", view3d: "תלת־ממד", view3dLabel: "פתיחת תצוגת תלת־ממד", view3dHint: "גררו או השתמשו בחצים כדי לסובב · גללו, צבטו או +/− כדי להתקרב", view3dReset: "איפוס התצוגה", view3dPhotos: "תמונות", view3dPhotosLabel: "חזרה לתמונות", view3dLoading: "טוען את התצוגה בתלת־ממד…", view3dError: "התצוגה בתלת־ממד לא נתמכת בדפדפן הזה.", view3dRetry: "לא הצלחנו לטעון את התצוגה בתלת־ממד. נסו שוב.", view3dModel: "דגם בתלת־ממד", view3dDimensions: "מידות", view3dUnit: "מ״מ", illustration: "התמונות והתצוגה בתלת־ממד להמחשה בלבד.",
    overview: "על המוצר", features: "בשימוש היומיומי", compatibility: "התקנה והתאמה", availability: "איך מזמינים", specs: "מפרט טכני",
    gateSpecs: [["מארז", "קופסת ABS"], ["מידות", "83 × 81 × 56 מ״מ"], ["מתח הזנה", "12–24V", true], ["תקשורת", "Wi‑Fi 6 · Bluetooth LE", true], ["מקלט שלטים", "433.92MHz, למידת שלטי RF דיגיטליים"], ["חיבורים", "מחברי הברגה · USB Type‑C"], ["משתמשים", ""], ["הזמנות אורח", "ללא הגבלה"], ["היסטוריה", "1,000 אירועי הגישה האחרונים"], ["אירועים מתוזמנים", "עד 50"], ["מנוי", "לא נדרש · תשלום חד־פעמי"]],
    slidesLabel: "תמונות המוצר", slideController: "בקר ואפליקציה", slidePanel: "לוח הבקרים", slideLine: "עיצוב הקו", usersLabel: "משתמשים", subscriptionLabel: "מנוי", linesHeading: "קווי המוצר", shuttersEyebrow: "לתריסי גלילה בעסקים", benefitsLabel: "בקצרה", userLimit: (admins, users) => `${admins} · ${users}`,
    shutterSpecs: [["בקרים", "2 בקרי WIFIGATE, אחד לפתיחה ואחד לסגירה"], ["הפעלה", "לוחצים ומחזיקים את הלחצן"], ["בטיחות", "אי אפשר להפעיל פתיחה וסגירה יחד; שחרור הלחצן משחרר את הפקודה"], ["מארז", "לוח עה״ט 18 מודולים, פוליקרבונט לבן"], ["מידות", "370 × 155 × 70 מ״מ"], ["תקשורת", "Wi‑Fi 6 · Bluetooth LE", true], ["התקנה", "התקנה פנימית, בתוך העסק"], ["מנוי", "לא נדרש · תשלום חד־פעמי"]],
    shutterOverview: "מחברים את תריסי הגלילה החשמליים של העסק לאפליקציית WIFIGATE. בקר ייעודי, שמותקן בתוך העסק, מאפשר לפתוח ולסגור את התריס מהטלפון.",
    featureShutter1: "פותחים וסוגרים תריסי גלילה חשמליים של חנויות, מחסנים ומבני תעשייה דרך אפליקציית WIFIGATE.",
    featureShutter2: "מנהלים את התריסים באותה אפליקציה עם שאר מערכות WIFIGATE של העסק.",
    compatibilityText: "הבקר מותקן לצד מערכת בקרה קיימת ותואמת. צרו קשר עם הצוות כדי לבדוק התאמה להתקנה שלכם.",
    shutterCompatibility: "מיועד לתריסי גלילה חשמליים בעסקים ובתעשייה, בהתקנה בתוך העסק. צרו קשר עם הצוות כדי לבדוק התאמה לתריס ולהתקנה שלכם.",
    unavailableText: "מוסיפים את המוצר לסל ושולחים את ההזמנה ל־WhatsApp Business שלנו. הצוות חוזר אליכם שם לתאם מחיר, התקנה ומשלוח.",
    factUse: "מתאים ל", shutterUseValue: "תריסי גלילה בעסקים ובתעשייה",
    factControl: "שליטה", factControlValue: "אפליקציית WIFIGATE", allProducts: "כל המוצרים",
    businessEyebrow: "WIFIGATE לעסקים", subscription: "מנוי", businessHeading: "מסלולי מנויים.",
    businessIntro: "WIFIGATE עובדת מקומית, ישירות מהאפליקציה ובלי שירותי ענן. מסלולי המנוי מוסיפים הרחבות בענן: WIFIGATE Manager לשליטה בכל המערכות מכל מקום בעולם, ו־WIFIGATE Host לניהול כניסת אורחים אוטומטית. הבחירה בידיכם, לפי הצורך.",
    managerOnlyHeading: "מנוי לבחירה",
    managerOnlyIntro: "WIFIGATE עובדת מקומית, ישירות מהאפליקציה ובלי שירותי ענן. אפשר להוסיף מנוי WIFIGATE Manager כדי לשלוט בכל המערכות מכל מקום בעולם.",
        hostTag: "אוטומציה לגישת אורחים", hostDescription: "ניהול כניסת אורחים אוטומטית לכל הזמנה: ההרשאה נכנסת לתוקף בצ׳ק־אין ופגה בצ׳ק־אאוט, בלי מפתחות ובלי קודים.",
            hostFeatures: ["גישה אוטומטית לכל הזמנה", "הגישה מסתיימת לבד בצ'ק-אאוט", "מסלולים מנכס יחיד ועד תיקי נכסים גדולים"],
    managerTag: "ניהול ארגוני", managerDescription: "כל המערכות שלכם, מכל מקום בעולם: הבקרים, המשתמשים וההרשאות של הארגון בלוח בקרה אחד בדפדפן.",
    hostSegments: ["מלונות", "דירות נופש", "בתי הארחה", "חניות להשכרה", "שירותי אחסנה", "ועוד…"], managerSegments: ["בנייני מגורים", "משרדים", "מתקני ספורט", "חניונים", "ועוד…"],
    managerFeatures: ["כל המערכות במקום אחד", "ניהול אנשים והרשאות", "היסטוריית גישה מלאה"],
    catalogTitle: "החנות של WIFIGATE | בקרי גישה חכמים",
    catalogDescription: "מגלים את שישה קווי המוצר של WIFIGATE: לבית הפרטי, לבנייני מגורים, לחדרים מוגבלי גישה, למשרדים, לאירוח ולתריסי גלילה בעסקים. מוסיפים לסל ושולחים את ההזמנה ב־WhatsApp.",
  },
};

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
const localePath = (locale, suffix = "") => `${locale === "en" ? "" : `/${locale.toLowerCase()}`}/${suffix ? `${suffix}/` : ""}`;
const productPath = (locale, id) => localePath(locale, `shop/${id}`);

// The product page image and the first listing card are the largest thing in
// the first screen, so they load at once with high priority.
function renderMedia(product, copy, { detail = false, first = false } = {}) {
  const alt = product.shutter ? copy.shutterAlt : copy.overviewAlt;
  const eager = detail || first;
  return `<img src="${product.image}" alt="${alt}" width="${product.width}" height="${product.height}" loading="${eager ? "eager" : "lazy"}" decoding="async"${eager ? ' fetchpriority="high"' : ""} />`;
}

function renderInUsePhoto(product, line) {
  return `<img src="/assets/img/shop/${product.id}-in-use.webp" alt="${escapeHtml(line.inUseAlt)}" width="1280" height="720" loading="lazy" decoding="async" data-shop-in-use /><span class="media-watermark" data-media-watermark aria-hidden="true"></span>`;
}

const CART_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6"/><circle cx="10" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/></svg>';

// Add to cart puts the product in the wifigate_cart cookie (js/site-cart.js);
// the cart is then sent to WIFIGATE on WhatsApp for our team to continue the order.
function renderCartButton(copy, productId, name, className = "shop-actions__cart") {
  return `<button class="${className}" type="button" data-shop-cart="${productId}" aria-label="${escapeHtml(`${copy.addToCart}: ${name}`)}">${CART_ICON}<span>${copy.addToCart}</span></button>`;
}

const renderSoldOut = (copy) => `<strong class="shop-sold-out">${copy.soldOut}</strong>`;

// Add to cart leads; the details link sits beside it as quieter text.
// Without a page to open (a hidden page, js/hidden-pages.js) only the cart button stays.
function renderActions(copy, { href, label, details, name, productId, detailsClass = "" }) {
  const link = href ? `<a class="shop-actions__details${detailsClass}" href="${href}"${label ? ` aria-label="${escapeHtml(label)}"` : ""}>${details}</a>` : "";
  const action = cartProduct(productId)?.soldOut ? renderSoldOut(copy) : renderCartButton(copy, productId, name);
  return `<div class="shop-actions${link ? "" : " shop-actions--cart-only"}">${action}${link}</div>`;
}

const renderList = (className, items) => `<p class="${className}">${items.map((item) => `<span>${item}</span>`).join("")}</p>`;

const lineCopy = (locale, product) => LINES[locale === "he" ? "he" : "en"][product.line];

function localizeProduct(locale, product) {
  const { name } = lineCopy(locale, product);
  return name ? { ...product, name } : product;
}

// The line artwork: the WIFIGATE label, the line mark as a large
// outline cropped at the corner, and the line's tag. Same composition as the
// subscription cards below.
function renderLineArt(product, line) {
  return `<span class="shop-line-art__label" dir="ltr">WIFIGATE</span><span class="shop-line-art__code" dir="ltr" aria-hidden="true">${product.code}</span><span class="shop-line-art__tag">${line.tag}</span>`;
}

const COVER_SCENES = {
  privateHome: { en: "Private home", he: "בית פרטי", path: "M6 28 30 9l24 19M12 24v25h36V24M24 49V34h12v15M38 15v-5h8v11M6 43h6m36 0h10m-6-5v11m6-11v11" },
  building: { en: "Residential building", he: "בניין מגורים", path: "M7 49h50M13 49V8h27v41M40 23h11v26M23 49V38h8v11M20 16h3m7 0h3m-13 8h3m7 0h3m-13 8h3m7 0h3m12-1h2m-2 8h2" },
  sensitiveArea: { en: "Sensitive area", he: "אזור רגיש", path: "M9 17 28 9l19 8v11c0 12-9 19-19 23-10-4-19-11-19-23zM23 28v-3a5 5 0 0 1 10 0v3m-12 0h14v11H21zm7 5v2M51 14h6m-3-3v6" },
  work: { en: "Workplace", he: "מקום עבודה", path: "M9 23h46v25H9zM24 23v-6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v6M9 33c9 5 14 6 19 6m8 0c5 0 10-1 19-6m-27 3h8v6h-8z" },
  stay: { en: "Short stays", he: "אירוח", path: "M8 45V19m48 26v-8a6 6 0 0 0-6-6H8m0 10h48M16 31v-6h10a6 6 0 0 1 6 6m8-1v-6a4 4 0 0 1 4-4h6m-5-5 5 5-5 5" },
  generic: { en: "General use", he: "שימוש כללי", path: "M11 10h16v16H11zM37 10h16v16H37zM11 34h16v16H11zM37 34h16v16H37zM16 19l2 2 5-6m19 4 2 2 5-6m-32 28 2 2 5-6m19 4 2 2 5-6" },
  rollerShutter: { en: "Roller shutter", he: "תריס גלילה", path: "M6 24 32 10l26 14M10 22v27h44V22M18 49V27h28v22m-28-16h28m-28 6h28m-28 6h28" },
};

const COVER_ROLES = [
  "M3 20v-2a4 4 0 0 1 4-4h5m2-7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm5 6 4 2v3c0 2-2 4-4 5-2-1-4-3-4-5v-3l4-2Z",
  "M3 20v-2a4 4 0 0 1 4-4h5a4 4 0 0 1 4 4v2m6 0v-2a4 4 0 0 0-4-4m-4-7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm4-4a4 4 0 0 1 0 8",
];

function renderCatalogCover(product, line, locale, copy, first) {
  const scene = COVER_SCENES[product.line];
  const capacity = line.limits.slice(0, 2).map((limit, index) => {
    const [count, ...label] = limit.split(" ");
    return `<span class="shop-cover__limit"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${COVER_ROLES[index]}"/></svg><strong>${count}</strong><span dir="auto">${label.join(" ")}</span></span>`;
  }).join("");
  const phone = product.shutter ? '<span class="shop-cover__shutter-phone"></span>' : "";
  return `<span class="shop-cover__scene"><svg viewBox="0 0 64 56" aria-hidden="true"><path d="${scene.path}"/></svg><span dir="auto">${scene[locale === "he" ? "he" : "en"]}</span></span>
        <span class="shop-cover__product${product.shutter ? " shop-cover__product--shutter" : ""}">${renderMedia(product, copy, { first })}${phone}</span>
        <span class="shop-cover__capacity">${capacity}</span>`;
}

function renderAllInOneSummary(line) {
  return `<p class="shop-all-in-one-summary">${line.summary}<span>${line.exception}</span></p>`;
}

// The two catalog slides are the product cover and the line artwork.
function renderCard(product, locale, copy, headingTag = "h2", first = false) {
  const line = lineCopy(locale, product);
  const allInOne = product.line === "generic";
  const generalUseCard = allInOne && locale === "he";
  const useChecklist = allInOne && !generalUseCard;
  const category = useChecklist ? `<p class="shop-product-card__category">${line.tag}</p>` : "";
  const headline = generalUseCard ? line.tag : line.headline;
  const descriptionClass = generalUseCard ? " shop-product-card__description--usage" : "";
  const showHeadline = locale !== "he" || line.showHeadlineInCatalog || generalUseCard;
  const description = showHeadline
    ? `<p class="shop-product-card__description${descriptionClass}">${headline}</p>${useChecklist ? renderAllInOneSummary(line) : ""}`
    : "";
  const cardCopy = category + description;
  const href = productPath(locale, product.id);
  const slides = [
    { label: product.shutter ? copy.slidePanel : copy.slideController, html: renderCatalogCover(product, line, locale, copy, first), className: " shop-cover" },
    { label: copy.slideLine, html: renderLineArt(product, line), className: " shop-line-art" },
  ];
  return `<article class="shop-product-card shop-product-card--line" data-product="${product.id}" style="--line-accent:${product.accent}">
    <div class="shop-product-card__media">${slides.map(({ html, className }, index) => `<a class="shop-product-card__slide${className}" href="${href}" tabindex="-1" aria-hidden="true"${index ? " hidden" : ""}>${html}</a>`).join("")}<div class="shop-product-card__dots" role="group" aria-label="${escapeHtml(`${copy.slidesLabel}: ${product.name}`)}">${slides.map(({ label }, index) => `<button type="button" data-shop-slide="${index}" aria-label="${label}" aria-pressed="${index ? "false" : "true"}"></button>`).join("")}</div></div>
    <div class="shop-product-card__body">
      <${headingTag} class="shop-product-card__name" dir="ltr">${product.name}</${headingTag}>${cardCopy ? `\n      ${cardCopy}` : ""}
      ${renderList(useChecklist ? "shop-product-card__facts shop-checklist" : "shop-product-card__facts", line.limits)}
      ${renderActions(copy, { href, label: `${copy.view}: ${product.name}`, details: copy.view, name: product.name, productId: product.id, detailsClass: " shop-product-card__link" })}
    </div>
  </article>`;
}

// Controller lines, then Roller shutter in its own section after a divider.
function renderCatalog(locale, copy) {
  const products = SHOP_PRODUCTS.map((product) => localizeProduct(locale, product));
  const main = products.filter(({ shutter }) => !shutter), shutters = products.filter(({ shutter }) => shutter);
  return `<div class="shop-grid">${main.map((item, index) => renderCard(item, locale, copy, "h2", index === 0)).join("\n")}</div>
    <section class="shop-shutters" aria-labelledby="shop-shutters-title"><div class="shop-divider"><h2 id="shop-shutters-title"><span>${copy.shuttersEyebrow}</span></h2></div><div class="shop-grid">${shutters.map((item) => renderCard(item, locale, copy, "h3")).join("\n")}</div></section>`;
}

// The controller specifications, with this line's user limits and, for an
// offline line, no subscription.
function lineSpecs(copy, product, line) {
  const rows = product.line === "generic"
    ? copy.gateSpecs.filter(([label]) => label === copy.usersLabel || label === copy.subscriptionLabel)
    : copy.gateSpecs;
  return rows.map(([label, value, ltr]) => {
    if (label === copy.usersLabel) return [label, copy.userLimit(line.limits[0], line.limits[1])];
    if (label === copy.subscriptionLabel && line.note) return [label, line.note];
    return [label, value, ltr];
  });
}

// Each subscription is marked by its initial: a large outline letter, cropped
// at the corner, with the WIFIGATE label and the plan name.
const BUSINESS_LETTERS = { host: "H", manager: "M" };

export function businessArtworkTag(locale, id) {
  return COPY[locale === "he" ? "he" : "en"][`${id}Tag`];
}

function renderBusinessCard(copy, { id, name, href }) {
  const features = copy[`${id}Features`].map((feature) => `<li>${feature}</li>`).join("");
  return `<article class="shop-business-card shop-business-card--${id}" data-business="${id}">
    <div class="shop-business-card__media"><span class="shop-business-card__label" dir="ltr">WIFIGATE</span><span class="shop-business-card__letter" dir="ltr" aria-hidden="true">${BUSINESS_LETTERS[id]}</span>
      <div class="shop-business-card__title"><p class="shop-business-card__tag">${copy[`${id}Tag`]}</p><h3 class="shop-business-card__name" dir="ltr">${name}</h3></div></div>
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
  const heading = showHostInShop ? copy.businessHeading : copy.managerOnlyHeading;
  const intro = showHostInShop ? copy.businessIntro : copy.managerOnlyIntro;
  return `<div class="shop-divider" aria-hidden="true"><span>${copy.businessEyebrow}</span></div>
    <section class="shop-business" id="for-business" aria-labelledby="shop-business-title"><header class="shop-business__heading"><h2 id="shop-business-title">${heading}</h2><p>${intro}</p></header><div class="shop-business__grid">${cards.map((card) => renderBusinessCard(copy, card)).join("\n")}</div></section>`;
}

// The controller never needs a subscription; Host and Manager are optional
// add-ons. The chosen plan joins the controller in the cart (js/shop-page.js).
function renderPlanPicker(locale, copy) {
  const plans = [
    { value: "", title: copy.planNone, text: copy.planNoneText },
    { value: "wifigate-manager", title: copy.planManager, text: copy.planManagerText, page: "wifigate-manager" },
    { value: "wifigate-host", title: copy.planHost, text: copy.planHostText, page: "wifigate-host" },
  ].filter(({ page }) => showHostInShop || page !== "wifigate-host");
  return `<fieldset class="shop-plan-picker" data-shop-plan><legend>${copy.planTitle}</legend>${plans.map(({ value, title, text, page }, index) =>
    `<label class="shop-plan"><input type="radio" name="shop-plan" value="${value}"${index ? "" : " checked"} /><span class="shop-plan__body"><span class="shop-plan__title">${title}</span><span class="shop-plan__text">${text}</span>${page && !isPageHidden(page) ? `<a class="shop-plan__details" href="${localePath(locale, page)}">${copy.planDetails}</a>` : ""}</span></label>`).join("")}</fieldset>`;
}

const ZOOM_ICON = '<span class="shop-zoom__icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2M11 8v6M8 11h6"/></svg></span>';
const CLOSE_ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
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

// Each product photo opens the full-screen viewer (js/shop-page.js).
function renderZoom(image, index, label) {
  return `<button type="button" class="shop-zoom" data-shop-zoom="${index}" aria-label="${escapeHtml(label)}" aria-haspopup="dialog">${image}${ZOOM_ICON}</button>`;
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

function renderGallery(product, copy) {
  const secondary = product.secondary
    ? `<figure class="shop-product-gallery__secondary">${renderZoom(`<img src="${product.secondary}" alt="${copy.imageAlt}" width="1254" height="1254" loading="lazy" decoding="async" />`, 1, copy.zoom)}</figure>`
    : "";
  return `<div class="shop-product-gallery">
    <div class="shop-product-gallery__main">${renderZoom(renderMedia(product, copy, { detail: true }), 0, copy.zoom)}${render3dButton(product, copy)}</div>
    ${secondary}
    <p class="shop-product-gallery__note">${copy.illustration}</p>
  </div>`;
}

function renderBreadcrumb(locale, copy, product) {
  return `<nav class="shop-breadcrumb" aria-label="${locale === "he" ? "מיקום באתר" : "Breadcrumb"}"><ol><li><a href="${localePath(locale)}">${copy.home}</a></li><li>${product ? `<a href="${localePath(locale, "shop")}">${copy.shop}</a>` : `<span aria-current="page">${copy.shop}</span>`}</li>${product ? `<li><span aria-current="page" dir="ltr">${product.name}</span></li>` : ""}</ol></nav>`;
}

function renderSpecs(rows) {
  return `<dl class="shop-specs">${rows.map(([label, value, ltr]) => `<div><dt>${label}</dt><dd${ltr ? ' dir="ltr"' : ""}>${value}</dd></div>`).join("")}</dl>`;
}

function renderAccordion(title, content, { open = false } = {}) {
  return `<details class="shop-accordion"${open ? " open" : ""}><summary>${title}</summary><div class="shop-accordion__content">${content}</div></details>`;
}

export function getShopPageContent(locale, productId = null) {
  const copy = COPY[locale === "he" ? "he" : "en"];
  const entry = productId === null ? null : SHOP_PRODUCTS.find(({ id }) => id === productId);
  if (productId !== null && !entry) throw new Error(`Unknown shop product: ${productId}`);
  const contentLang = locale === "he" ? "he" : "en";
  if (!entry) {
    return {
      title: copy.catalogTitle,
      description: copy.catalogDescription,
      contentLang,
      main: `${renderBreadcrumb(locale, copy)}<header class="shop-heading"><p class="shop-eyebrow">${copy.eyebrow}</p><h1 class="shop-heading__title">${copy.heading.map((line) => `<span>${line}</span>`).join(" ")}</h1></header><div class="shop-catalog-meta"><span>${copy.allProducts}</span><span>${copy.products}</span></div>${renderCatalog(locale, copy)}${renderBusiness(locale, copy)}`,
    };
  }
  const product = localizeProduct(locale, entry);
  const { shutter } = product, line = lineCopy(locale, product);
  const inUseIndex = product.secondary ? 2 : 1;
  const allInOne = product.line === "generic";
  const usageWithLimits = allInOne && locale === "he";
  const soldOut = cartProduct(product.id)?.soldOut;
  const category = usageWithLimits ? "" : `<p class="shop-product-info__category">${line.tag}</p>`;
  const headline = line.headline ? `<p class="shop-product-info__headline">${line.headline}</p>` : "";
  const limits = usageWithLimits ? [line.tag, ...line.limits] : line.limits;
  const checklistClass = allInOne ? " shop-checklist" : "";
  const benefits = `<ul class="shop-product-info__benefits${checklistClass}" aria-label="${copy.benefitsLabel}">${line.benefits.map((item) => `<li>${item}</li>`).join("")}</ul>`;
  // An offline line takes no subscription, so it has no plan to choose.
  const plans = line.note ? `<p class="shop-product-info__note">${line.note}</p>` : renderPlanPicker(locale, copy);
  const accordions = shutter
    ? `${renderAccordion(copy.overview, `<p>${copy.shutterOverview}</p>`, { open: true })}${renderAccordion(copy.specs, renderSpecs(copy.shutterSpecs), { open: true })}${renderAccordion(copy.features, `<ul><li>${copy.featureShutter1}</li><li>${copy.featureShutter2}</li></ul>`)}${renderAccordion(copy.compatibility, `<p>${copy.shutterCompatibility}</p>`)}`
    : `${renderAccordion(copy.specs, renderSpecs(lineSpecs(copy, product, line)), { open: true })}${renderAccordion(copy.compatibility, `<p>${copy.compatibilityText}</p>${line.compatibility ? `<p>${line.compatibility}</p>` : ""}`)}`;
  return {
    title: `${product.name} | ${locale === "he" ? "החנות של WIFIGATE" : "WIFIGATE Shop"}`,
    description: `${line.audience} ${soldOut ? `${copy.soldOut}.` : copy.stockNote}`,
    contentLang,
    product,
    main: `${renderBreadcrumb(locale, copy, product)}
      <article class="shop-product-detail" data-product="${product.id}" style="--line-accent:${product.accent}">
        ${renderGallery(product, copy)}
        <div class="shop-product-info">${allInOne ? "" : category}<h1 dir="ltr">${product.name}</h1>${soldOut ? renderSoldOut(copy) : ""}${allInOne ? category : ""}${headline}${allInOne ? renderAllInOneSummary(line) : ""}<p class="shop-product-info__description">${line.audience}</p>${shutter ? `<a class="shop-product-info__more" href="${localePath(locale, "roller-shutters")}">${copy.shutterMore}</a>` : ""}
          ${renderList(`shop-product-card__facts shop-product-info__limits${checklistClass}`, limits)}
          ${benefits}
          ${soldOut ? "" : `<div class="shop-availability"><p>${copy.stockNote}</p></div>`}
          <dl class="shop-product-facts">${shutter ? `<div><dt>${copy.factUse}</dt><dd>${copy.shutterUseValue}</dd></div>` : ""}<div><dt>${copy.factControl}</dt><dd>${copy.factControlValue}</dd></div></dl>
          ${soldOut ? "" : plans}
          ${soldOut ? "" : renderCartButton(copy, product.id, product.name, "shop-purchase")}
          <div class="shop-product-accordions">${accordions}${soldOut ? "" : renderAccordion(copy.availability, `<p>${copy.unavailableText}</p>`)}</div>
        </div>
        <figure class="shop-product-in-use">
          ${renderZoom(renderInUsePhoto(product, line), inUseIndex, `${copy.zoom} · ${line.inUseAlt}`)}
          <figcaption>${copy.illustration}</figcaption>
        </figure>
        ${renderViewer(product, copy, inUseIndex + 1)}
      </article>`,
  };
}
