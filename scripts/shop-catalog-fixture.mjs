// Expected public catalog, independent of the page generator and cart catalog.
// Every sized line comes in S, M and L (owner decision, 2026-12-19), in that
// order inside its family. Roller shutter S and M are sold out until founders
// set the roller shutter inventory; L models are future 16.1 hardware.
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
export const large = ["wifigate-building-large", "wifigate-sensitive-area-large",
  "wifigate-work-large", "wifigate-all-large", "wifigate-roller-shutter-large"];
// The four lines added on 2026-12-19, with their public line codes.
export const added = { "wifigate-work-small": "WS", "wifigate-sensitive-area-small": "SS",
  "wifigate-all-small": "AS", "wifigate-roller-shutter-medium": "RM" };
export const soldOutProducts = new Set(products.filter((id) => large.includes(id) || id === shutter || id === shutterMedium));
export const offline = new Set(families.sensitive);
