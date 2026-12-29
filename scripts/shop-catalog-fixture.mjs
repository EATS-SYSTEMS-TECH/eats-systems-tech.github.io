// Expected public catalog, independent of the page generator and cart catalog.
// Building, Sensitive area, Work and ALL come in S, M and L, in that order
// inside their family (owner decision, 2026-12-19). Roller shutter is one product
// and is sold out until founders set its inventory; L models and every Sensitive area model are
// future 16.1 hardware (owner decision, 2026-12-25).
export const mainLines = ["wifigate-private-home", "wifigate-stay"];
export const buildings = ["wifigate-building-small", "wifigate-building", "wifigate-building-large"];
export const shutter = "wifigate-roller-shutter";
export const retiredShutters = ["wifigate-roller-shutter-medium", "wifigate-roller-shutter-large"];
export const families = {
  buildings,
  sensitive: ["wifigate-sensitive-area-small", "wifigate-sensitive-area", "wifigate-sensitive-area-large"],
  work: ["wifigate-work-small", "wifigate-work", "wifigate-work-large"],
  all: ["wifigate-all-small", "wifigate-999", "wifigate-all-large"],
  shutters: [shutter],
};
export const products = [...mainLines, ...Object.values(families).flat()];
export const future = ["wifigate-building-large", ...families.sensitive,
  "wifigate-work-large", "wifigate-all-large"];
// The three S lines added on 2026-12-19, with their public line codes.
export const added = { "wifigate-work-small": "WS", "wifigate-sensitive-area-small": "SS",
  "wifigate-all-small": "AS" };
export const soldOutProducts = new Set(products.filter((id) => future.includes(id) || id === shutter));
export const offline = new Set(families.sensitive);
// The owner's prices of 2026-12-25 in US dollars.
export const prices = {
  "wifigate-roller-shutter": "$199",
  "wifigate-private-home": "$149", "wifigate-stay": "$149",
  "wifigate-building-small": "$359", "wifigate-building": "$389", "wifigate-building-large": "$419",
  "wifigate-sensitive-area-small": "$899", "wifigate-sensitive-area": "$979", "wifigate-sensitive-area-large": "$1,049",
  "wifigate-work-small": "$359", "wifigate-work": "$389", "wifigate-work-large": "$419",
  "wifigate-all-small": "$359", "wifigate-999": "$389", "wifigate-all-large": "$419",
};
// The owner's final prices of 2026-12-29 in shekels, for customers in Israel.
export const pricesIls = {
  "wifigate-roller-shutter": "₪650",
  "wifigate-private-home": "₪490", "wifigate-stay": "₪490",
  "wifigate-building-small": "₪1,180", "wifigate-building": "₪1,280", "wifigate-building-large": "₪1,380",
  "wifigate-sensitive-area-small": "₪2,960", "wifigate-sensitive-area": "₪3,220", "wifigate-sensitive-area-large": "₪3,450",
  "wifigate-work-small": "₪1,180", "wifigate-work": "₪1,280", "wifigate-work-large": "₪1,380",
  "wifigate-all-small": "₪1,180", "wifigate-999": "₪1,280", "wifigate-all-large": "₪1,380",
};
// Hebrew pages show shekels, every other language dollars.
export const localePrices = (locale) => locale === "he" ? pricesIls : prices;
