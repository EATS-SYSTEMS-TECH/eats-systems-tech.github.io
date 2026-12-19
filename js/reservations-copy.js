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
    name: "WIFIGATE ALL",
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
    customerNoteHint: "הלקוח רואה את ההודעה ב״ההזמנות שלי״.",
    adminNoteHint: "רק מייסדי WIFIGATE רואים אותה.",
    saving: "שומרים…",
    saved: "נשמר.",
    adminDenied: "המסך זמין למייסדי WIFIGATE עם אימות דו־שלבי בלבד.",
    openPhoto: "פתיחת תמונה {n}",
    unitSuffix: "×{n}",
  },
  en: {
    phone: "Phone",
    errorSession: "Your sign-in expired. Please sign in again.",
    errorNetwork: "We can't reach the server. Check your connection and try again.",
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
    customerNoteHint: "The customer sees it under My reservations.",
    adminNoteHint: "Only Founders see it.",
    saving: "Saving…",
    saved: "Saved.",
    adminDenied: "This page is for Founders with two-step verification only.",
    openPhoto: "Open photo {n}",
    unitSuffix: "×{n}",
  },
};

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
