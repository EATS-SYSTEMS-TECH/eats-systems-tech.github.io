// Expected public catalog, independent of the page generator and cart catalog.
// Regular Roller shutter has a historical cart state. Large models never do.
export const mainLines = ["wifigate-private-home", "wifigate-stay"];
export const buildings = ["wifigate-building-small", "wifigate-building", "wifigate-building-large"];
export const shutter = "wifigate-roller-shutter";
export const families = {
  buildings,
  sensitive: ["wifigate-sensitive-area", "wifigate-sensitive-area-large"],
  work: ["wifigate-work", "wifigate-work-large"],
  all: ["wifigate-999", "wifigate-all-large"],
  shutters: [shutter, "wifigate-roller-shutter-large"],
};
export const products = [...mainLines, ...Object.values(families).flat()];
export const large = ["wifigate-building-large", "wifigate-sensitive-area-large",
  "wifigate-work-large", "wifigate-all-large", "wifigate-roller-shutter-large"];
export const soldOutProducts = new Set(products.filter((id) => large.includes(id) || id === shutter));
export const offline = new Set(families.sensitive);
