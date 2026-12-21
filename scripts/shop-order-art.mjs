// The order page illustration, in the blue isometric line style of the shop
// artwork (assets/img/audience/*.svg): a phone holding the cart, a parcel that
// travels along a dashed path to the customer's door, and a location pin. It is
// inline so css/shop-order.css can animate its parts; it carries no text and is
// mirrored for right-to-left pages. The finished variant shows the parcel at
// the door under a check badge.
const BLUE = "#146BFF";
const ORIGIN = [180, 122];

// Isometric projection: x runs toward the lower right, y toward the lower left, z up.
const point = ([x, y, z = 0]) => [ORIGIN[0] + (x - y) * 0.866, ORIGIN[1] + (x + y) * 0.5 - z];
const fmt = (value) => Number(value.toFixed(1));
const polygon = (points) => `M${points.map((p) => point(p).map(fmt).join(" ")).join("L")}Z`;
const polyline = (points) => `M${points.map((p) => point(p).map(fmt).join(" ")).join("L")}`;

const thin = `stroke-width="1.4" stroke-opacity=".8"`;
const bold = `stroke-width="2.4"`;
const face = (points, extra = "") => `<path d="${polygon(points)}" fill="#fff" ${thin}${extra}/>`;
const tint = (points) => `<path d="${polygon(points)}" fill="${BLUE}" fill-opacity=".1" stroke="none"/>`;

// The visible faces of an axis-aligned box: top (+z), front right (+x) and front left (+y).
function box([x0, x1], [y0, y1], [z0, z1]) {
  return [
    face([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]]),
    face([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]),
    face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]),
  ].join("");
}

function ground() {
  const top = [[-112, -66], [112, -66], [112, 66], [-112, 66]];
  const edge = (a, b) => `<path d="${polygon([[...a, 0], [...b, 0], [...b, -5], [...a, -5]])}" fill="${BLUE}" fill-opacity=".05" ${thin}/>`;
  return `<path d="${polygon(top.map(([x, y]) => [x, y, 0]))}" fill="${BLUE}" fill-opacity=".035" ${thin}/>${edge(top[1], top[2])}${edge(top[2], top[3])}`;
}

function phone() {
  const screen = [[-90, -9, 7], [-90, 9, 7], [-90, 9, 43], [-90, -9, 43]];
  const rows = [36, 29, 22].map((z, index) => `<path class="shop-order-art__row shop-order-art__row--${index + 1}" d="${polyline([[-90, 5, z], [-90, -3, z]])}" ${bold}/>`).join("");
  const ticks = [36, 29, 22].map((z) => `<path d="${polyline([[-90, -5, z], [-90, -7, z]])}" ${thin}/>`).join("");
  const total = `<path d="${polygon([[-90, 6, 10], [-90, -6, 10], [-90, -6, 15], [-90, 6, 15]])}" fill="${BLUE}" fill-opacity=".85" stroke="none"/>`;
  return `<g class="shop-order-art__phone">${box([-95, -90], [-12, 12], [0, 50])}${tint(screen)}<path d="${polygon(screen)}" ${bold}/>${rows}${ticks}${total}</g>`;
}

function bubble() {
  const [x, y] = point([-92, 0, 66]);
  const left = fmt(x - 6), top = fmt(y - 14);
  const dots = [0, 1, 2].map((index) => `<circle class="shop-order-art__dot" cx="${fmt(left + 9 + index * 7)}" cy="${fmt(top + 9)}" r="1.9" fill="${BLUE}" stroke="none"/>`).join("");
  return `<g class="shop-order-art__bubble"><path d="M${left + 4} ${top}h27a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H${left + 10}l-6 5v-5a4 4 0 0 1-4-4V${top + 4}a4 4 0 0 1 4-4Z" fill="#fff" ${bold}/>${dots}</g>`;
}

function house() {
  const roofFront = [[50, -5, 30], [90, -5, 30], [90, -25, 46], [50, -25, 46]];
  const gable = [[90, -5, 30], [90, -45, 30], [90, -25, 46]];
  const door = [[63, -5, 0], [75, -5, 0], [75, -5, 18], [63, -5, 18]];
  const window = [[90, -33, 13], [90, -19, 13], [90, -19, 22], [90, -33, 22]];
  return `<g class="shop-order-art__house">${box([50, 90], [-45, -5], [0, 30])}${face(gable)}${face(roofFront)}${tint(door)}<path d="${polygon(door)}" fill="none" ${bold}/><path d="${polygon(window)}" fill="none" ${thin}/><path d="${polyline([[90, -26, 13], [90, -26, 22]])}" ${thin}/></g>`;
}

const ROUTE = [[-82, 10, 0], [69, 10, 0], [69, -5, 0]];

function parcel(className) {
  const [x0, x1, y0, y1, height] = [-68, -52, 2, 18, 13];
  const tape = `<path d="${polyline([[x0, 10, height], [x1, 10, height], [x1, 10, 0]])}" ${bold}/>`;
  return `<g class="${className}"><g class="shop-order-art__hop">${tint([[x1, y0, 0], [x1, y1, 0], [x1, y1, height], [x1, y0, height]])}${box([x0, x1], [y0, y1], [0, height])}${tint([[x0, y0, height], [x1, y0, height], [x1, y1, height], [x0, y1, height]])}${tape}</g></g>`;
}

function pin() {
  const [x, y] = point([70, -25, 78]);
  const [gx, gy] = point([69, -5, 0]);
  const top = fmt(y - 12);
  return `<ellipse class="shop-order-art__ripple" cx="${fmt(gx)}" cy="${fmt(gy)}" rx="13" ry="6.5" fill="none" ${bold}/>`
    + `<g class="shop-order-art__pin"><path d="M${fmt(x)} ${fmt(y + 14)}c-6-7-10-12-10-17a10 10 0 0 1 20 0c0 5-4 10-10 17Z" fill="#fff" ${bold}/><circle cx="${fmt(x)}" cy="${top + 9}" r="3.6" fill="${BLUE}" stroke="none"/></g>`;
}

function sparkles() {
  return [[[-40, -48, 46], 1], [[18, -60, 30], 2], [[105, 30, 40], 3]].map(([position, index]) => {
    const [x, y] = point(position).map(fmt);
    return `<path class="shop-order-art__spark shop-order-art__spark--${index}" d="M${x} ${y - 5}v10M${x - 5} ${y}h10" ${thin}/>`;
  }).join("");
}

function check() {
  const [x, y] = point([70, -25, 92]);
  const [cx, cy] = [fmt(x), fmt(y)];
  // The check keeps its direction when the artwork is mirrored for right-to-left pages.
  return `<g class="shop-order-art__upright"><g class="shop-order-art__badge"><circle cx="${cx}" cy="${cy}" r="21" fill="#fff" ${bold}/><circle cx="${cx}" cy="${cy}" r="21" fill="${BLUE}" fill-opacity=".1" stroke="none"/><path class="shop-order-art__check" pathLength="1" d="M${fmt(cx - 9)} ${fmt(cy + 1)}l6 6 12-13" stroke-width="3"/></g></g>`;
}

/** The order page artwork; `done` draws the delivered state. */
export function orderArtwork({ done = false } = {}) {
  const route = `<path class="shop-order-art__route" d="${polyline(ROUTE)}" stroke-width="2" stroke-dasharray="3 6"/>`;
  const content = done
    ? `${ground()}${route}${phone()}${house()}${parcel("shop-order-art__parcel shop-order-art__parcel--delivered")}${check()}${sparkles()}`
    : `${ground()}${route}${phone()}${house()}${pin()}${parcel("shop-order-art__parcel")}${bubble()}${sparkles()}`;
  return `<svg class="shop-order-art${done ? " shop-order-art--done" : ""}" viewBox="0 0 360 250" width="360" height="250" fill="none" stroke="${BLUE}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${content}</svg>`;
}
