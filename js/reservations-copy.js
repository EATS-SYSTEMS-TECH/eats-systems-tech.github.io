// WIFIGATE Reservations wording, Hebrew first, for the Founder page
// (/dashboard/reservations/). Product names stay in English in both languages.

import { workspaceDictionary } from "./workspace-copy.js";

export const productLines = Object.freeze([
  {
    id: "wifigate",
    name: "WIFIGATE",
  },
  {
    id: "wifigate-999",
    name: "WIFIGATE ALL M",
  },
  {
    id: "wifigate-roller-shutter",
    name: "WIFIGATE Roller shutter",
  },
]);

const copy = {
  he: {
    phone: "טלפון",
    errorSession: "פג תוקף ההתחברות. התחברו שוב.",
    errorNetwork: "אין חיבור לשרת. בדקו את החיבור ונסו שוב.",
    moveHint: "גררו את תג הסטטוס לאחת הקבוצות למעלה או פתחו את ההזמנה כדי לעדכן אותה.",
    errorStock: "אין מספיק מלאי לפתיחה מחדש של ההזמנה. בדקו את המלאי ונסו שוב.",
    errorConflict: "ההזמנה השתנתה בינתיים. הרשימה עודכנה.",
    errorGeneric: "משהו השתבש. נסו שוב.",
    loading: "טוענים…",
    reservation: "הזמנה {id}",
    trackingNumber: "מספר משלוח",
    statusNew: "התקבלה",
    statusContacted: "יצרנו קשר",
    statusConfirmed: "אושרה",
    statusShipped: "נשלחה",
    statusDelivered: "נמסרה",
    statusCancelled: "בוטלה",
    by_customer: "על ידכם",
    by_admin: "על ידי WIFIGATE",
    by_system: "אוטומטית",
    refresh: "רענון",
    all: "הכול",
    loadMore: "טעינת עוד",
    truncated: "מוצגות 500 ההזמנות האחרונות בסטטוס הזה.",
    adminEmpty: "אין הזמנות בסטטוס הזה.",
    customer: "לקוח",
    items: "מוצרים",
    erased: "החשבון נמחק. הפרטים האישיים הוסרו.",
    newStatus: "סטטוס",
    customerNote: "הודעה ללקוח",
    adminNoteHint: "רק מייסדי WIFIGATE רואים אותה.",
    saving: "שומרים…",
    saved: "נשמר.",
    adminDenied: "המסך זמין למייסדי WIFIGATE עם אימות דו־שלבי בלבד.",
    openPhoto: "פתיחת תמונה {n}",
    unitSuffix: "×{n}",
    customerDetails: "פרטי הלקוח",
    firstName: "שם פרטי",
    lastName: "שם משפחה",
    city: "עיר או יישוב",
    street: "רחוב ומספר בית",
    addressLine2: "דירה, קומה או כניסה",
    region: "מחוז או אזור",
    optional: "לא חובה",
    scope_delivery: "דירה, הערות ומספר משלוח",
    scope_contact: "טלפון ואימייל",
    scope_contactFull: "טלפון, אימייל, דירה, הערות ומספר משלוח",
    scope_all: "כל הפרטים האישיים",
    erasedAt: "נמחקו: {time}",
    nextErasure: "המחיקה האוטומטית הבאה",
    hold: "השהיית מחיקה",
    holdHint: "שומרת את הפרטים כל עוד יש מחלוקת פתוחה.",
    correctDetails: "תיקון פרטים",
    eraseDetails: "מחיקת פרטים",
    eraseOpen: "לפני מחיקת הפרטים, סמנו את ההזמנה כנמסרה או כבוטלה.",
    errorErased: "הפרטים האלה כבר נמחקו.",
    errorRetention: "את השם והכתובת של רכישה חובה לשמור שבע שנים.",
    errorHold: "המחיקה מושהית בהזמנה הזאת. כבו קודם את ההשהיה.",
    errorNotFound: "ההזמנה לא נמצאה. רעננו את הרשימה ונסו שוב.",
    errorDetails: "חלק מהפרטים אינם תקינים. בדקו אותם ונסו שוב.",
    eraseTitle: "למחוק את פרטי הלקוח?",
    eraseChoice: "מה למחוק",
    eraseList: "הפרטים שיימחקו:",
    eraseNotes: "הערות הלקוח, ההודעה ללקוח וההערה הפנימית",
    eraseAddress: "השם והכתובת, מלבד המדינה",
    eraseReview: "אימות ביקורת שלא הושלם בהזמנה הזאת. ביקורת שכבר נשלחה לא תימחק.",
    eraseNoReview: "אחרי המחיקה אי אפשר יהיה לשלוח או לאשר ביקורת על ההזמנה הזאת.",
    eraseFinal: "אי אפשר לבטל את המחיקה.",
    eraseElsewhere: "שיחת ה־WhatsApp והרישומים של חברת המשלוחים והקבלות מטופלים בנפרד.",
    erasedNow: "הפרטים נמחקו.",
    erasedShop: "הפרטים האישיים נמחקו מההזמנה הזאת.",
  },
  en: {
    phone: "Phone",
    errorSession: "Your sign-in expired. Please sign in again.",
    errorNetwork: "We can't reach the server. Check your connection and try again.",
    moveHint: "Drag the status badge to a group above or open the order to update it.",
    errorStock: "Not enough stock to reopen the order. Check inventory and try again.",
    errorConflict: "The reservation changed in the meantime. The list was updated.",
    errorGeneric: "Something went wrong. Please try again.",
    loading: "Loading…",
    reservation: "Reservation {id}",
    trackingNumber: "Tracking number",
    statusNew: "Received",
    statusContacted: "Contacted",
    statusConfirmed: "Confirmed",
    statusShipped: "Shipped",
    statusDelivered: "Delivered",
    statusCancelled: "Cancelled",
    by_customer: "by you",
    by_admin: "by WIFIGATE",
    by_system: "automatically",
    refresh: "Refresh",
    all: "All",
    loadMore: "Load more",
    truncated: "Showing the latest 500 reservations in this status.",
    adminEmpty: "No reservations in this status.",
    customer: "Customer",
    items: "Products",
    erased: "The account was deleted. Personal details were removed.",
    newStatus: "Status",
    customerNote: "Message to the customer",
    adminNoteHint: "Only Founders see it.",
    saving: "Saving…",
    saved: "Saved.",
    adminDenied: "This page is for Founders with two-step verification only.",
    openPhoto: "Open photo {n}",
    unitSuffix: "×{n}",
    customerDetails: "Customer details",
    firstName: "First name",
    lastName: "Last name",
    city: "City or town",
    street: "Street and house number",
    addressLine2: "Apartment, floor, or entrance",
    region: "State or region",
    optional: "optional",
    scope_delivery: "Apartment, notes and tracking number",
    scope_contact: "Phone and email",
    scope_contactFull: "Phone, email, apartment, notes and tracking number",
    scope_all: "All personal details",
    erasedAt: "Erased: {time}",
    nextErasure: "Next automatic erasure",
    hold: "Pause erasure",
    holdHint: "Keeps the details while there is an open dispute.",
    correctDetails: "Correct details",
    eraseDetails: "Erase details",
    eraseOpen: "Mark the order as delivered or cancelled before erasing details.",
    errorErased: "These details were already erased.",
    errorRetention: "The name and address of a purchase must be kept for seven years.",
    errorHold: "Erasure is paused for this order. Turn off the pause first.",
    errorNotFound: "This reservation was not found. Refresh the list and try again.",
    errorDetails: "Some details are not valid. Check them and try again.",
    eraseTitle: "Erase customer details?",
    eraseChoice: "What to erase",
    eraseList: "Details that will be erased:",
    eraseNotes: "The customer's notes, the message to the customer and the internal note",
    eraseAddress: "Name and address, except the country",
    eraseReview: "An unfinished review check for this order. A submitted review is not erased.",
    eraseNoReview: "After that, a review for this order can no longer be sent or approved.",
    eraseFinal: "This cannot be undone.",
    eraseElsewhere: "The WhatsApp chat, delivery company and receipt records are handled separately.",
    erasedNow: "The details were erased.",
    erasedShop: "Personal details were erased from this order.",
  },
};

// Where the shop delivers. Keep the same list as js/shop-shipping.js and the
// order service.
export const deliveryCountries = Object.freeze((
  "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ " +
  "CA CC CD CF CG CH CI CK CL CM CN CO CR CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR " +
  "GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IS IT JE JM JO JP " +
  "KE KG KH KI KM KN KR KW KY KZ LA LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ " +
  "NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW " +
  "SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ " +
  "UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW"
).split(" "));

export function reservationsText(language) {
  const text = workspaceDictionary(language, copy.he, copy.en);

  return (key, values = {}) =>
    text[key].replace(/\{(\w+)\}/g, (_, name) => String(values[name] ?? ""));
}

export const statusKey = (status) =>
  `status${status[0].toUpperCase()}${status.slice(1)}`;

export function productName(id) {
  return productLines.find((line) => line.id === id)?.name ?? id;
}

export function countryName(code, language) {
  try {
    return (
      new Intl.DisplayNames([language], { type: "region" }).of(code) ?? code
    );
  } catch {
    return code;
  }
}

export function formatDate(value, language) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat(({ he: "he-IL", en: "en-GB" })[language] ?? language, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}
