import { reservationAdminIcon as icon } from "./reservations-admin-icons.js";
import { workspaceFormat, workspaceText } from "./workspace-copy.js";
import { adminCreateCoupon, adminGetCoupon, adminListCoupons, adminUpdateCoupon } from "./api/index.js";
import { formatDate, reservationsText, statusKey } from "./reservations-copy.js";
import { formatPrice } from "./shop-prices.js";
import { localePrefix } from "./site-locale.js";

// Sales and influencers (/dashboard/sales/), for verified Founders only. Every
// coupon code belongs to one influencer or salesperson. A shop order placed
// with a code keeps it, so this page shows the sales each person brought. The
// server checks the Founder role on every request.
const periods = ["all", "7", "30", "90", "365"];
const partnerTypes = ["influencer", "salesperson"];
const CODE = /^[A-Z0-9][A-Z0-9-]{2,23}$/;
const money = cents => formatPrice(cents / 100);

const element = (tag, attributes = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (value === undefined || value === null || value === false) continue;
    if (name === "className") node.className = value;
    else if (name === "text") node.textContent = value;
    else if (name.startsWith("on")) node.addEventListener(name.slice(2), value);
    else node.setAttribute(name, value === true ? "" : value);
  }
  node.append(...children.filter(child => child !== null && child !== undefined));
  return node;
};

export function createSalesAdmin({ root, user, language }) {
  const t = reservationsText(language);
  const text = (he, en) => workspaceText(language, he, en);
  const number = new Intl.NumberFormat(language);
  const day = new Intl.DateTimeFormat(language, { day: "2-digit", month: "2-digit", year: "numeric" });
  const count = value => number.format(value);
  const intro = document.getElementById("founder-intro-detail");
  const words = {
    codes: text("קודי קופון", "Coupon codes"),
    code: text("קוד", "Code"),
    person: text("משפיען רשת או איש מכירות", "Influencer or salesperson"),
    orders: text("הזמנות", "Orders"),
    units: text("יחידות", "Units"),
    sales: text("שווי מכירות", "Sales value"),
    discount: text("הנחה", "Discount"),
    last: text("הזמנה אחרונה", "Last order"),
    changed: text("הקוד השתנה בינתיים. בדקו את הפרטים העדכניים ושמרו שוב.", "The code changed in the meantime. Check the latest details and save again."),
    partial: text("מוצג רק חלק מההזמנות.", "Only some of the orders are shown."),
  };
  const typeName = {
    influencer: text("משפיען רשת", "Influencer"),
    salesperson: text("איש מכירות", "Salesperson"),
  };
  const notice = () => element("p", { className: "reservation-status", role: "status", "aria-live": "polite" });
  const message = (node, value, tone = "") => {
    node.textContent = value;
    node.dataset.tone = tone;
  };

  let report;
  let active;
  let closed = false;
  let generation = 0;

  function errorText(error) {
    if (error?.code === "PLATFORM_ADMIN_REQUIRED" || error?.code === "TOTP_REQUIRED") return t("adminDenied");
    if (error?.code === "COUPON_EXISTS") return text("הקוד הזה כבר קיים. בחרו קוד אחר.", "This code already exists. Choose another one.");
    if (error?.code === "HOST_API_UNAVAILABLE") return t("errorNetwork");
    if (error?.status === 401) return t("errorSession");
    return t("errorGeneric");
  }

  const metric = (name, label, symbol, tone = "") => {
    const image = icon(symbol);
    image.className = "founder-metric-icon" + (tone ? " " + tone : "");
    const amount = element("span", { className: "founder-value", dir: "ltr", text: "…" });
    return { name, amount, node: element("div", { className: "founder-metric", "data-metric": name }, image,
      element("span", {}, amount, element("span", { className: "founder-caption", text: label }))) };
  };
  const metrics = [
    metric("orders", words.orders, "new"),
    metric("sales", words.sales, "sales", "mint"),
    metric("units", words.units, "box"),
    metric("cancelled", text("בוטלו", "Cancelled"), "cancelled", "rose"),
  ];

  const select = (name, label, options, onchange) => {
    const node = element("select", { name, "aria-label": label, onchange },
      ...options.map(([value, title]) => element("option", { value, text: title })));
    return node;
  };
  const typeFilter = select("partnerType", words.person, [
    ["all", t("all")],
    ["influencer", text("משפיעני רשת", "Influencers")],
    ["salesperson", text("אנשי מכירות", "Salespeople")],
  ], () => render());
  const period = select("period", text("תקופה", "Period"), periods.map(value => [value, value === "all"
    ? text("כל הזמן", "All time")
    : workspaceFormat(language, `${value} הימים האחרונים`, "Last {0} days", count(Number(value)))]), () => void load());
  const refresh = element("button", {
    type: "button", className: "order-refresh", "aria-label": t("refresh"), onclick: () => void load(),
  }, icon("refresh"), element("span", { text: t("refresh") }));
  const add = element("button", { type: "button", className: "order-save sales-add", onclick: () => open(add) },
    icon("plus"), text("קוד חדש", "New code"));
  const total = element("span", { className: "order-count", text: "…" });
  const status = notice();
  const columns = element("div", { className: "order-grid order-columns sales-grid", hidden: true },
    ...[words.code, words.person, words.discount, words.orders, words.units, words.sales, words.last].map(label => element("span", { text: label })));
  const list = element("div", { className: "reservations-list" });
  const empty = element("div", { className: "reservations-admin-empty", hidden: true }, icon("sales"),
    element("h3", { text: text("עוד אין קודי קופון", "No coupon codes yet") }),
    element("p", { text: text("צרו קוד למשפיען רשת או לאיש מכירות. כל הזמנה שתתבצע עם הקוד תיספר כאן.",
      "Create a code for an influencer or a salesperson. Every order placed with it is counted here.") }));
  const truncated = element("div", { className: "order-limit", hidden: true, text: words.partial });
  const note = element("p", { className: "sales-note", text: text(
    "הזמנות שבוטלו לא נספרות כמכירות. מנויים ומוצרים בלי מחיר מפורסם לא נכללים בסכומים.",
    "Cancelled orders are not counted as sales. Subscriptions and products without a published price are not included in the amounts.") });
  const title = element("h2", { id: "sales-title" });
  const content = element("div", { className: "order-content" });
  const drawer = element("dialog", { className: "founder-drawer order-drawer", "aria-labelledby": title.id, closedby: "any" },
    element("div", { className: "order-heading" }, title, element("button", {
      type: "button", className: "order-close", "aria-label": text("סגירה", "Close"), onclick: () => drawer.close(),
    }, icon("close"))), content);
  const panel = element("section", { className: "founder-panel" },
    element("div", { className: "founder-toolbar" }, element("h2", { text: words.codes }, total),
      element("div", { className: "order-tools sales-tools" }, typeFilter, period, refresh, add)),
    status, columns, empty, list, truncated, note);

  root.hidden = false;
  root.className = "reservations-admin sales-admin";
  root.replaceChildren(element("div", { className: "founder-metrics four" }, ...metrics.map(({ node }) => node)), panel, drawer);
  if (intro) intro.textContent = text("מעקב אחרי המכירות שכל משפיען רשת או איש מכירות מביא עם קוד הקופון שלו.",
    "Track the sales each influencer or salesperson brings with their coupon code.");

  const state = coupon => element("span", { className: "reservation-pill", "data-status": coupon.active ? "delivered" : "contacted",
    text: coupon.active ? text("פעיל", "Active") : text("לא פעיל", "Inactive") });
  // On small screens each number carries its own label.
  const cell = (label, value, name) => element("span", { className: "sales-cell", "data-cell": name, "data-label": label },
    element("bdi", { dir: "ltr", text: value }));

  function rowFor(coupon) {
    const { sales } = coupon;
    const row = element("button", {
      type: "button", className: "order-grid reservations-admin-row sales-grid", "aria-haspopup": "dialog", "data-code": coupon.code,
      onclick: () => open(row, coupon.code),
    },
    element("span", { className: "order-code" }, element("bdi", { dir: "ltr", text: coupon.code }), state(coupon)),
    element("span", { className: "order-customer" }, element("bdi", { dir: "auto", text: coupon.partnerName }),
      element("small", { text: typeName[coupon.partnerType] })),
    cell(words.discount, coupon.discountPercent + "%", "discount"),
    cell(words.orders, count(sales.orders), "orders"),
    cell(words.units, count(sales.units), "units"),
    cell(words.sales, money(sales.salesCents), "sales"),
    cell(words.last, sales.lastOrderAt ? day.format(new Date(sales.lastOrderAt)) : "—", "last"));
    return row;
  }

  function render() {
    const type = typeFilter.value;
    const coupons = report.coupons.filter(coupon => type === "all" || coupon.partnerType === type)
      .sort((a, b) => b.active - a.active || b.sales.salesCents - a.sales.salesCents || b.sales.orders - a.sales.orders ||
        b.createdAt.localeCompare(a.createdAt));
    // One kind of person selected: the totals above follow the same codes.
    const sum = name => type === "all" ? report.totals[name] : coupons.reduce((value, { sales }) => value + sales[name], 0);
    const values = { orders: count(sum("orders")), sales: money(sum("salesCents")), units: count(sum("units")), cancelled: count(sum("cancelled")) };
    for (const { name, amount } of metrics) amount.textContent = values[name];
    total.textContent = count(coupons.length);
    list.replaceChildren(...coupons.map(rowFor));
    columns.hidden = note.hidden = !coupons.length;
    empty.hidden = Boolean(coupons.length);
    truncated.hidden = !report.truncated;
  }

  async function load() {
    const request = ++generation;
    refresh.disabled = true;
    root.setAttribute("aria-busy", "true");
    if (!report) columns.hidden = note.hidden = true;
    message(status, t("loading"));
    try {
      const next = await adminListCoupons(user, period.value);
      if (closed || request !== generation) return;
      report = next;
      render();
      message(status, "");
    } catch (error) {
      if (!closed && request === generation) message(status, errorText(error), "error");
    } finally {
      if (!closed && request === generation) {
        refresh.disabled = false;
        root.setAttribute("aria-busy", "false");
      }
    }
  }

  const isCurrent = record => !closed && active === record && drawer.open;

  function shareLink(code) {
    const address = `https://wifigate.io${localePrefix(language)}/shop/?coupon=${code}`;
    const label = text("העתקת הקישור", "Copy link");
    const button = element("button", { type: "button", className: "sales-copy", text: label, onclick: async () => {
      try {
        await navigator.clipboard.writeText(address);
        button.textContent = text("הקישור הועתק", "Link copied");
        setTimeout(() => { button.textContent = label; }, 2500);
      } catch {
        // The clipboard may be blocked: select the address for a manual copy.
        getSelection().selectAllChildren(output);
      }
    } });
    const output = element("bdi", { dir: "ltr", className: "sales-link", text: address });
    return element("section", { className: "order-summary" },
      element("strong", { text: text("קישור לשיתוף", "Link to share") }), output, button);
  }

  function form(record, coupon) {
    const code = element("input", { name: "code", dir: "ltr", maxlength: "24", required: true, autocomplete: "off", autocapitalize: "characters", spellcheck: "false" });
    const hint = element("small", { id: "sales-code-hint", text: text("3–24 אותיות באנגלית, ספרות או מקפים", "3–24 English letters, digits or hyphens") });
    code.setAttribute("aria-describedby", hint.id);
    const name = element("input", { name: "partnerName", dir: "auto", maxlength: "80", required: true, autocomplete: "off" });
    const type = element("select", { name: "partnerType" }, ...partnerTypes.map(value => element("option", { value, text: typeName[value] })));
    const discount = element("input", { name: "discountPercent", type: "number", inputmode: "numeric", min: "0", max: "100", step: "1", dir: "ltr", required: true });
    const enabled = element("input", { name: "active", type: "checkbox" });
    name.value = coupon?.partnerName ?? "";
    type.value = coupon?.partnerType ?? (typeFilter.value === "all" ? "influencer" : typeFilter.value);
    discount.value = String(coupon?.discountPercent ?? 0);
    enabled.checked = coupon?.active ?? true;
    const saveLabel = () => [icon("check"), coupon ? text("שמירת עדכון", "Save update") : text("יצירת קוד", "Create code")];
    const save = element("button", { type: "submit", className: "order-save" }, ...saveLabel());
    const result = notice();
    const node = element("form", { className: "reservations-admin-form" },
      coupon ? null : element("label", {}, words.code, code, hint),
      element("label", {}, text("שם", "Name"), name),
      element("div", { className: "order-fields" },
        element("label", {}, words.person, type),
        element("label", {}, text("הנחה ללקוח (%)", "Customer discount (%)"), discount)),
      element("label", { className: "sales-active" }, enabled, text("פעיל", "Active")),
      save, result);
    code.addEventListener("input", () => {
      code.setCustomValidity(CODE.test(code.value.trim().toUpperCase()) ? "" : hint.textContent);
    });

    node.addEventListener("submit", async event => {
      event.preventDefault();
      if (save.disabled || !isCurrent(record)) return;
      const input = {
        partnerName: name.value.trim(), partnerType: type.value,
        discountPercent: Number(discount.value), active: enabled.checked,
      };
      const controls = [...node.elements];
      for (const control of controls) control.disabled = true;
      save.textContent = t("saving");
      message(result, "");
      try {
        const { coupon: saved } = coupon
          ? await adminUpdateCoupon(user, coupon.code, { version: coupon.version, ...input })
          : await adminCreateCoupon(user, { code: code.value.trim().toUpperCase(), ...input });
        if (closed) return;
        void load();
        if (isCurrent(record)) {
          record.code = saved.code;
          await read(record, t("saved"), "success");
        }
      } catch (error) {
        if (!isCurrent(record)) return;
        if (error?.code === "VERSION_CONFLICT") {
          void load();
          await read(record, words.changed, "error");
          return;
        }
        for (const control of controls) control.disabled = false;
        save.replaceChildren(...saveLabel());
        message(result, errorText(error), "error");
        (error?.code === "COUPON_EXISTS" ? code : save).focus({ preventScroll: true });
      }
    });
    return { node, result };
  }

  function orderList({ orders, truncated: partial }) {
    return element("section", { className: "sales-orders" },
      element("h3", { text: text("הזמנות עם הקוד הזה", "Orders with this code") }),
      orders.length ? element("ol", {}, ...orders.map(order => element("li", {},
        element("span", {}, element("bdi", { dir: "ltr", text: order.id }),
          element("small", { text: formatDate(order.createdAt, language) })),
        element("span", { className: "reservation-pill", "data-status": order.status, text: t(statusKey(order.status)) }),
        element("bdi", { className: "sales-amount", dir: "ltr", text: money(order.totalCents) }))))
        : element("p", { text: text("עוד אין הזמנות עם הקוד הזה.", "No orders with this code yet.") }),
      partial ? element("p", { text: words.partial }) : null);
  }

  async function read(record, feedback = "", tone = "") {
    const loading = notice();
    message(loading, t("loading"));
    title.textContent = "\u2066" + record.code + "\u2069";
    content.replaceChildren(loading);
    try {
      const detail = await adminGetCoupon(user, record.code);
      if (!isCurrent(record)) return;
      const { node, result } = form(record, detail.coupon);
      content.replaceChildren(shareLink(detail.coupon.code), node, orderList(detail));
      if (feedback) {
        message(result, feedback, tone);
        result.tabIndex = -1;
        result.focus();
      }
    } catch (error) {
      if (isCurrent(record)) message(loading, errorText(error), "error");
    }
  }

  function open(opener, code) {
    active = { opener, code };
    if (code) {
      drawer.showModal();
      void read(active);
    } else {
      title.textContent = text("קוד חדש", "New code");
      content.replaceChildren(form(active).node);
      drawer.showModal();
      content.querySelector("input").focus();
    }
    drawer.scrollTop = 0;
  }

  drawer.addEventListener("close", () => {
    if (drawer.open || closed) return;
    // Saving rebuilds the list, so return focus to the same code's new row.
    const row = active?.code && [...list.children].find(node => node.dataset.code === active.code);
    (row || add).focus({ preventScroll: true });
    active = undefined;
    content.replaceChildren();
    title.textContent = "";
  });

  void load();
  return {
    close() {
      closed = true;
      ++generation;
      active = undefined;
      drawer.close();
      root.replaceChildren();
      root.hidden = true;
    },
  };
}
