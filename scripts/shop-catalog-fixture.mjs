// Expected public catalog, independent of the page generator and cart catalog.
// Every sized line comes in S, M and L (owner decision, 2026-12-19), in that
// order inside its family. Roller shutter S and M are sold out until founders
// set the roller shutter inventory; L models and every Sensitive area model are
// future 16.1 hardware (owner decision, 2026-12-25).
export const mainLines = ["wifigate-private-home", "wifigate-stay"];
export const buildings = ["wifigate-building-small", "wifigate-building", "wifigate-building-large"];
export const shutter = "wifigate-roller-shutter";
export const shutterMedium = "wifigate-roller-shutter-medium";
export const families = {
  buildings,
  sensitive: ["wifigate-sensitive-area-small", "wifigate-sensitive-area", "wifigate-sensitive-area-large"],
  work: ["wifigate-work-small", "wifigate-work", "wifigate-work-large"],
  all: ["wifigate-all-small", "wifigate-999", "wifigate-all-large"],
  shutters: [shutter, shutterMedium, "wifigate-roller-shutter-large"],
};
export const products = [...mainLines, ...Object.values(families).flat()];
export const future = ["wifigate-building-large", ...families.sensitive,
  "wifigate-work-large", "wifigate-all-large", "wifigate-roller-shutter-large"];
// The four lines added on 2026-12-19, with their public line codes.
export const added = { "wifigate-work-small": "WS", "wifigate-sensitive-area-small": "SS",
  "wifigate-all-small": "AS", "wifigate-roller-shutter-medium": "RM" };
export const soldOutProducts = new Set(products.filter((id) => future.includes(id) || id === shutter || id === shutterMedium));
export const offline = new Set(families.sensitive);
// The owner's prices of 2026-12-25 in US dollars. Roller shutters have none.
export const prices = {
  "wifigate-private-home": "$151", "wifigate-stay": "$151",
  "wifigate-building-small": "$363", "wifigate-building": "$393", "wifigate-building-large": "$423",
  "wifigate-sensitive-area-small": "$907", "wifigate-sensitive-area": "$982", "wifigate-sensitive-area-large": "$1,058",
  "wifigate-work-small": "$363", "wifigate-work": "$393", "wifigate-work-large": "$423",
  "wifigate-all-small": "$363", "wifigate-999": "$393", "wifigate-all-large": "$423",
};
