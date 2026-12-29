import { reservationAdminIcon as icon } from "./reservations-admin-icons.js";
import { workspaceText } from "./workspace-copy.js";
import { attachPopover } from "./popover.js";
import {
  adminListReservations,
  adminGetReservation,
  adminChangeReservationStatus,
  adminEraseReservation,
  adminCorrectReservation,
  adminHoldReservation,
  adminGetIncome,
  adminGetInventory,
  adminUpdateInventory,
  adminReservationPhoto,
} from "./api/index.js";
import { cartProduct } from "./cart-cookie.js";
import { formatPrice } from "./shop-prices.js";
import {
  reservationsText,
  statusKey,
  productName,
  countryName,
  formatDate,
  deliveryCountries,
} from "./reservations-copy.js";

const statuses = ["new", "contacted", "confirmed", "shipped", "delivered", "cancelled"];
const boards = ["8.0", "16.0", "16.1"];
const openStatuses = statuses.slice(0, 4);
// Each scope also erases the ones before it.
const eraseScopes = ["delivery", "contact", "all"];
const isShop = reservation => reservation.source === "shop";

const element = (tag, attributes = {}, ...children) => {
  const node = document.createElement(tag);

  for (const [name, value] of Object.entries(attributes)) {
    if (value === undefined || value === null || value === false) continue;
    if (name === "className") node.className = value;
    else if (name === "text") node.textContent = value;
    else if (name.startsWith("on")) node.addEventListener(name.slice(2), value);
    else node.setAttribute(name, value === true ? "" : value);
  }

  node.append(...children.filter((child) => child !== null && child !== undefined));

  return node;
};

function errorText(t, error) {
  if (error?.code === "PLATFORM_ADMIN_REQUIRED" || error?.code === "TOTP_REQUIRED")
    return t("adminDenied");
  if (["VERSION_CONFLICT", "INVALID_STATUS_TRANSITION", "RESERVATION_ERASED"].includes(error?.code))
    return t("errorConflict");
  if (error?.code === "HOST_API_UNAVAILABLE") return t("errorNetwork");
  if (error?.code === "OUT_OF_STOCK") return t("errorStock");
  if (error?.status === 401) return t("errorSession");
  return t("errorGeneric");
}

// The server refused a customer detail change because the order is not as shown.
const detailConflicts = {
  VERSION_CONFLICT: "errorConflict",
  RESERVATION_ERASED: "errorErased",
  RESERVATION_OPEN: "eraseOpen",
  RETENTION_REQUIRED: "errorRetention",
  RETENTION_HOLD: "errorHold",
};

// Forms hold their saved values as defaults, so a typed change can be told
// apart and put back when the order is drawn again.
const isChanged = control => control.tagName === "SELECT"
  ? !control.selectedOptions[0]?.defaultSelected
  : control.value !== control.defaultValue;
const draftOf = form => form && Object.fromEntries([...form.elements]
  .filter(control => control.name && isChanged(control))
  .map(control => [control.name, control.value]));

function restoreDraft(form, draft = {}) {
  for (const [name, value] of Object.entries(draft)) {
    const control = form.elements[name];
    if (!control) continue;
    const saved = control.value;
    control.value = value;
    // The order can no longer move to this status.
    if (control.selectedIndex === -1) control.value = saved;
  }
}

// The server pages one status at a time by createdAt descending, then ID
// descending. For a combined queue, stop at the first exhausted page that
// still has a cursor. Keep the other queue's tail for the next Load more.
async function nextPage(user, streams) {
  const pages = await Promise.all(streams.map(async stream => {
    if (stream.items.length || stream.nextCursor === null) return stream;
    const page = await adminListReservations(user, { status: stream.stage, after: stream.nextCursor });
    return { ...page, stage: stream.stage };
  }));
  const counts = pages.find((page, i) => page !== streams[i]).counts;
  const queues = pages.map(page => ({ ...page, items: [...page.items] }));
  const items = [];
  while (!queues.some(queue => !queue.items.length && queue.nextCursor)) {
    const [first, second] = queues.filter(queue => queue.items.length);
    if (!first) break;
    const a = first.items[0], b = second?.items[0];
    const firstWins = !b || a.createdAt > b.createdAt || (a.createdAt === b.createdAt && a.id > b.id);
    items.push((firstWins ? first : second).items.shift());
  }
  return {
    counts, queues, items,
    canMoveOrders: pages.every(page => page.canMoveOrders === true),
    hasPrices: pages.every(page => page.pricesVersion === 1),
  };
}

export function createReservationsAdmin({ root, user, language }) {
  const t = reservationsText(language);
  const text = (he, en) => workspaceText(language, he, en);
  // The first status of each group is its drop destination. A drop in
  // the current group keeps the more specific Contacted or Shipped status.
  const queueTypes = {
    waiting: { stages: ["new", "contacted"], label: text("ממתינות לטיפול", "Awaiting follow-up"), icon: "waiting", tone: "amber" },
    shipping: { stages: ["confirmed", "shipped"], label: text("בהכנה ובמשלוח", "Preparing & shipping"), icon: "shipped" },
    delivered: { stages: ["delivered"], label: text("נמסרו בהצלחה", "Delivered"), icon: "delivered", tone: "mint" },
    cancelled: { stages: ["cancelled"], label: text("בוטל", "Cancelled"), icon: "cancelled", tone: "rose" },
  };
  const day = new Intl.DateTimeFormat(language, { day: "2-digit", month: "2-digit", year: "numeric" });
  const number = new Intl.NumberFormat(language);
  const format = value => number.format(value);
  const statusName = stage => stage === "all" ? t("all") : t(statusKey(stage));
  const unavailable = text("פרטים לא זמינים", "Details unavailable");
  const inChat = text("פרטי הקשר בשיחת WhatsApp", "Contact details are in the WhatsApp chat");
  const sourceBadge = () => element("span", { className: "order-source", text: text("חנות · WhatsApp", "Shop · WhatsApp") });
  // Shop items are cart ids; an "-rf" id is the same product with remote support.
  const productTag = item => {
    const product = item.product && (cartProduct(item.product) ?? cartProduct(item.product.replace(/-rf$/, "")));
    const name = item.product
      ? (product?.name ?? item.product) + (product && item.product.endsWith("-rf") ? " · RF" : "")
      : productName(item.productLine);
    return element("span", { className: "order-product-tag", dir: "ltr" },
      item.line ? element("bdi", { className: "order-line", text: item.line }) : null,
      element("bdi", { className: "order-model", text: name }));
  };
  const allocationText = allocation => boards
    .filter(board => allocation?.[board] > 0)
    .map(board => "HW " + board + " × " + format(allocation[board]))
    .join(" · ");
  const notice = () => element("p", { className: "reservation-status", role: "status", "aria-live": "polite" });
  const intro = document.getElementById("founder-intro-detail");
  const initialIntro = intro?.textContent;
  let counts, active;
  let queues = [];
  let closed = false;
  let generation = 0;
  let selected = "all";
  let moving = false;
  let cancelDrag;
  let suppressClick;
  const displayed = new Set();
  const photoUrls = new Set();

  // The money in from every order that is not cancelled, whatever the list
  // shows. It stays hidden until a server with order prices answers.
  const money = price => Number.isInteger(price?.cents) ? formatPrice(price.cents / 100) : "—";
  const incomeValue = element("bdi", { className: "order-income-value", dir: "ltr", text: "…" });
  const incomeNote = element("small");
  const incomeIcon = icon("income");
  incomeIcon.className = "founder-metric-icon mint";
  const income = element("section", { className: "founder-panel order-income", hidden: true, "aria-live": "polite" },
    incomeIcon, element("span", {},
      element("span", { className: "founder-caption", text: text("סה״כ כסף נכנס מהזמנות", "Total money in from orders") }),
      incomeValue, incomeNote));
  let incomeGeneration = 0;

  const overview = element("div", { className: "founder-metrics four" });
  const metrics = Object.entries(queueTypes).map(([key, queue]) => {
    const image = icon(queue.icon);
    image.className = "founder-metric-icon" + (queue.tone ? " " + queue.tone : "");
    const amount = element("span", { className: "founder-value" });
    const button = element("button", {
      type: "button", className: "founder-metric", "data-queue": key,
      onclick: () => choose(selected === key ? "all" : key),
    }, image, element("span", {}, amount, element("span", { className: "founder-caption", text: queue.label })));
    overview.append(button);
    return { key, amount, button };
  });

  const filters = element("nav", { className: "reservations-filters", id: "order-stages", "aria-label": t("newStatus") });
  const stages = ["all", ...statuses].map(stage => {
    const amount = element("b");
    const button = element("button", {
      type: "button", "data-stage": stage, onclick: () => choose(stage),
    }, icon(stage), element("span", { text: statusName(stage) }), amount);
    filters.append(button);
    return { stage, amount, button };
  });
  const currentStage = element("span");
  const toggle = element("button", {
    type: "button", className: "order-filter", "aria-controls": filters.id,
  }, currentStage, icon("down"));
  const popup = attachPopover(toggle, filters, {
    align: "end",
    focus: () => filters.querySelector('[aria-pressed="true"]') ?? filters.firstElementChild,
  });
  const refresh = element("button", {
    type: "button", className: "order-refresh", "aria-label": t("refresh"), onclick: () => void load(),
  }, icon("refresh"), element("span", { text: t("refresh") }));
  const count = element("span", { className: "order-count" });
  const toolbar = element("div", { className: "founder-toolbar" },
    element("h2", { text: text("רשימת הזמנות", "Reservation list") }, count),
    element("div", { className: "order-tools" }, toggle, refresh),
  );
  const status = notice();
  const moveHint = element("p", { className: "order-move-hint", id: "order-move-hint", hidden: true },
    icon("grip"), t("moveHint"));
  const columns = element("div", { className: "order-grid order-columns", hidden: true },
    ...[text("הזמנה ותאריך", "Reservation and date"), t("customer"), t("items"), text("יעד", "Destination")]
      .map(label => element("span", { text: label })),
    element("span", { className: "order-price", text: text("מחיר", "Price") }),
    element("span", { text: t("newStatus") }),
  );
  const list = element("div", { className: "reservations-list" });
  const empty = element("div", { className: "reservations-admin-empty", hidden: true }, icon("new"), element("h3"), element("p"));
  const truncated = element("div", { className: "order-limit", hidden: true });
  const shown = element("span", { "aria-live": "polite" });
  const more = element("button", {
    type: "button", className: "order-more", text: t("loadMore"), hidden: true, onclick: () => void load(true),
  }, icon("down"));
  const footer = element("div", { className: "order-footer", hidden: true }, shown, more);
  const title = element("h2", { id: "order-title" });
  const dismiss = element("button", {
    type: "button", className: "order-close", autofocus: true, "aria-label": text("סגירה", "Close"),
    onclick: () => drawer.close(),
  }, icon("close"));
  const content = element("div", { className: "order-content" });
  const drawer = element("dialog", {
    className: "founder-drawer order-drawer", "aria-labelledby": title.id, closedby: "any",
  }, element("div", { className: "order-heading" }, title, dismiss), content);
  const eraseDialog = element("dialog", {
    className: "platform-access-dialog order-erase", "aria-labelledby": "order-erase-title",
    // Escape should not hide an erasure on its way. A browser may still close
    // it on a repeated Escape; changeDetails then reports in the order.
    oncancel: event => { if (eraseDialog.querySelector(":disabled")) event.preventDefault(); },
  });
  const panel = element("section", { className: "founder-panel" }, toolbar, moveHint, status, columns, empty, list, truncated, footer);

  // Hardware inventory: the shop shows OUT OF STOCK from these counts, and
  // each shop order takes its boards from them (a cancelled order returns them).
  // Roller shutters draw only from their own pool (shutterStock); every other
  // product draws only from the hardware pool (stock).
  let stockVersion = 0;
  // Set once an inventory version is shown: a failed refresh keeps it editable.
  let stockLoaded = false;
  let stockGeneration = 0;
  let stockSaving = false;
  let stockDirty = false;
  const boardInputs = prefix => boards.map(board => element("input", {
    type: "number", name: prefix + board, inputmode: "numeric", min: "0", max: "100000", step: "1",
    dir: "ltr", required: true, disabled: true,
    oninput: event => {
      stockDirty = true;
      updateStockLevel(event.currentTarget);
    },
  }));
  const stockInputs = boardInputs("stock-");
  const shutterInputs = boardInputs("shutter-stock-");
  const stockGroup = (pool, legend, inputs) => element("fieldset", { className: "inventory-group", "data-pool": pool },
    element("legend", { text: legend }),
    element("div", { className: "inventory-fields" }, ...boards.map((board, index) =>
      element("label", {}, element("bdi", { dir: "ltr", text: "HW " + board }), inputs[index]))));
  const stockSaveLabel = () => [icon("check"), text("שמירת מלאי", "Save inventory")];
  const stockSave = element("button", { type: "submit", className: "order-save", disabled: true }, ...stockSaveLabel());
  const stockForm = element("form", { className: "inventory-form" },
    element("div", { className: "inventory-groups" },
      stockGroup("main", text("כל המוצרים מלבד תריסי גלילה", "All products except roller shutters"), stockInputs),
      stockGroup("shutter", text("מלאי תריסי גלילה", "Roller shutter inventory"), shutterInputs)),
    stockSave);
  const stockStatus = notice();
  const stockNote = element("p", {
    className: "inventory-note", hidden: true,
    text: text("המלאי עוד לא הוגדר — החנות מציגה את הזמינות הקבועה שלה.", "Inventory is not set yet — the shop shows its fixed availability."),
  });
  const stockUpdated = element("p", { className: "inventory-updated", hidden: true });
  const inventory = element("section", { className: "founder-panel inventory-panel", "aria-labelledby": "inventory-title" },
    element("div", { className: "founder-toolbar" },
      element("h2", { id: "inventory-title" }, icon("box"), text("מלאי חומרה", "Hardware inventory"))),
    element("div", { className: "inventory-body" },
      element("p", { className: "inventory-hint", text: text(
        "החנות מסמנת מוצרים שאזלו מהמלאי לפי הכמויות האלה, והזמנות מהחנות מורידות מהן.",
        "The shop marks products as out of stock from these counts, and shop orders deduct from them.") + " " + text(
        "מוצרי תריסי הגלילה לוקחים רק ממלאי תריסי הגלילה; כל שאר המוצרים לוקחים רק ממלאי החומרה.",
        "Roller shutter products use only the roller shutter inventory; all other products use only the hardware inventory.") }),
      stockNote, stockForm, stockUpdated),
    stockStatus);

  root.hidden = false;
  root.className = "reservations-admin";
  root.replaceChildren(income, overview, panel, inventory, filters, drawer, eraseDialog);

  function choose(stage) {
    if (moving) return;
    popup.close(true);
    selected = stage;
    void load();
  }

  function total(stage) {
    const keys = stage === "all" ? statuses : queueTypes[stage]?.stages ?? [stage];
    return keys.reduce((sum, key) => sum + (counts[key] ?? 0), 0);
  }

  function renderCounts() {
    const value = key => counts ? format(total(key)) : "…";
    for (const { key, button, amount } of metrics) {
      button.setAttribute("aria-pressed", String(selected === key));
      amount.textContent = value(key);
    }
    for (const { stage, button, amount } of stages) {
      button.setAttribute("aria-pressed", String(selected === stage));
      amount.textContent = value(stage);
    }
    currentStage.textContent = selected === "all" ? text("כל הסטטוסים", "All statuses")
      : statuses.includes(selected) ? statusName(selected) : queueTypes[selected].label;
    count.textContent = value(selected);
    if (intro && counts) intro.textContent = text("הזמנות חדשות", "New reservations") + " · " + value("new");
    shown.textContent = text("הזמנות בתצוגה · {shown} מתוך {total}", "Showing {shown} of {total} reservations")
      .replace("{shown}", format(displayed.size)).replace("{total}", value(selected));
  }

  function pill(stage, movable = false) {
    return element("span", { className: "reservation-pill", "data-status": stage },
      movable ? icon("grip") : null, statusName(stage));
  }

  function priceCell(price) {
    return element("span", { className: "order-price" },
      element("small", { text: text("מחיר", "Price") }),
      element("bdi", { dir: "ltr", text: money(price) }));
  }

  async function loadIncome() {
    if (income.hidden) return;
    const request = ++incomeGeneration;
    try {
      const { income: current } = await adminGetIncome(user);
      if (closed || request !== incomeGeneration) return;
      incomeValue.textContent = money({ cents: current.totalCents });
      incomeNote.textContent = [
        text("כולל את כל ההזמנות שלא בוטלו.", "Every order that is not cancelled is counted."),
        current.unpriced ? text("הזמנות בלי מחיר: {count}", "Orders without a price: {count}")
          .replace("{count}", format(current.unpriced)) : "",
        current.truncated ? text("נספרות רק 5,000 ההזמנות האחרונות.", "Only the newest 5,000 orders are counted.") : "",
      ].filter(Boolean).join(" ");
    } catch (error) {
      if (closed || request !== incomeGeneration) return;
      // An old total could be wrong after a change, so none is shown.
      incomeValue.textContent = "—";
      incomeNote.textContent = errorText(t, error);
    }
  }

  function rowFor(item, canMoveOrders) {
    const date = new Date(item.createdAt);
    const arrow = icon("arrow");
    arrow.classList.add("order-arrow");
    const movable = canMoveOrders && !item.erased && Number.isInteger(item.version) && item.version > 0;
    const legacyShop = isShop(item) && !item.fullName && !item.phone && !item.email;
    const button = element("button", {
      type: "button", className: "order-grid reservations-admin-row", "aria-haspopup": "dialog",
      "aria-describedby": movable ? moveHint.id : null,
      "data-version": movable ? item.version : null,
      onpointerdown: movable ? event => beginDrag(event, button, item.id) : null,
      onclick: event => {
        if (!moving && !(event.detail && suppressClick === button)) open(button, item.id);
      },
    },
    element("span", { className: "order-code" },
      element("bdi", { dir: "ltr", text: item.id }),
      element("small", { text: Number.isNaN(date.getTime()) ? "—" : day.format(date) })),
    element("span", { className: "order-customer" },
      isShop(item) ? sourceBadge() : null,
      isShop(item) && item.erased ? element("small", { text: t("erasedShop") })
        : legacyShop ? element("small", { text: inChat }) : element("bdi", { dir: "auto", text: item.fullName || unavailable }),
      item.phone && element("small", { dir: "ltr", text: item.phone }),
      item.email && element("small", { dir: "ltr", text: item.email })),
    element("span", { className: "order-products" }, ...item.items.map(entry =>
      element("span", {}, productTag(entry),
        element("bdi", { className: "order-quantity", dir: "ltr", text: t("unitSuffix", { n: entry.quantity }) })))),
    element("span", { className: "order-city" },
      element("bdi", { dir: "auto", text: item.city || "—" }),
      item.country && element("small", { text: countryName(item.country, language) })),
    priceCell(item.price), pill(item.status, movable), arrow);
    return button;
  }

  function message(node, text, tone = "") {
    node.textContent = text;
    node.dataset.tone = tone;
  }

  // A mouse can lift the entire order. On touch screens only the status
  // grip captures a drag, leaving the rest of the row available for scrolling.
  function beginDrag(event, row, id) {
    suppressClick = null;
    if (!event.isPrimary || event.button !== 0 || cancelDrag || refresh.disabled || !row.dataset.version) return;
    if (event.pointerType !== "mouse" && !event.target.closest(".reservation-pill")) return;
    const { pointerId, clientX, clientY } = event;
    const previous = row.querySelector(".reservation-pill").dataset.status;
    const controller = new AbortController();
    const options = { signal: controller.signal };
    let preview, target;
    const destination = point => {
      const node = document.elementFromPoint(point.clientX, point.clientY);
      return metrics.find(({ key, button }) => button.contains(node) && !queueTypes[key].stages.includes(previous));
    };
    const stop = () => {
      controller.abort();
      cancelDrag = undefined;
      if (row.hasPointerCapture(pointerId)) row.releasePointerCapture(pointerId);
      if (!preview) return;
      suppressClick = row;
      preview.remove();
      row.classList.remove("order-lifted");
      overview.classList.remove("order-dropping");
      target?.button.classList.remove("order-target");
    };
    cancelDrag = stop;
    row.setPointerCapture(pointerId);
    row.addEventListener("pointermove", point => {
      if (point.pointerId !== pointerId) return;
      if (!preview) {
        if (Math.hypot(point.clientX - clientX, point.clientY - clientY) < 6) return;
        preview = element("span", { className: "order-drag", "aria-hidden": "true", dir: "ltr" }, icon("box"), id);
        root.append(preview);
        overview.classList.add("order-dropping");
        row.classList.add("order-lifted");
      }
      preview.style.left = Math.min(point.clientX + 12, innerWidth - preview.offsetWidth - 6) + "px";
      preview.style.top = Math.max(4, point.clientY - preview.offsetHeight - 10) + "px";
      target?.button.classList.remove("order-target");
      target = destination(point);
      target?.button.classList.add("order-target");
    }, options);
    row.addEventListener("pointerup", point => {
      if (point.pointerId !== pointerId) return;
      const drop = preview && destination(point);
      stop();
      if (drop) void moveOrder(row, id, queueTypes[drop.key].stages[0]);
    }, options);
    row.addEventListener("lostpointercapture", stop, options);
    row.addEventListener("pointercancel", stop, options);
    window.addEventListener("blur", stop, options);
    window.addEventListener("keydown", key => { if (key.key === "Escape") stop(); }, options);
  }

  async function moveOrder(row, id, stage) {
    // Commit the pill and counters only after the versioned server update.
    // Omit the three editable fields so dragging cannot overwrite any notes.
    const controls = [toggle, refresh, more, ...metrics.map(metric => metric.button)];
    const record = { row, id };
    moving = true;
    for (const control of controls) control.disabled = true;
    row.setAttribute("aria-busy", "true");
    message(status, t("saving"));
    let feedback, tone;
    try {
      const { reservation } = await adminChangeReservationStatus(user, id, {
        version: Number(row.dataset.version), status: stage,
      });
      if (closed) return;
      syncStage(record, reservation);
      feedback = t("saved") + " " + statusName(reservation.status);
      tone = "success";
    } catch (error) {
      if (closed) return;
      record.refreshList = ["VERSION_CONFLICT", "INVALID_STATUS_TRANSITION", "RESERVATION_ERASED", "RESERVATION_NOT_FOUND"].includes(error?.code);
      if (error?.code === "OUT_OF_STOCK") void loadInventory();
      feedback = errorText(t, error);
      tone = "error";
    } finally {
      moving = false;
      row.removeAttribute("aria-busy");
      for (const control of controls) control.disabled = false;
    }
    if (record.refreshList) {
      const request = generation + 1;
      await load();
      if (closed || generation !== request || status.dataset.tone === "error") return;
    } else if (tone === "success") void loadInventory();
    message(status, feedback, tone);
  }

  async function load(append = false) {
    if (moving) return;
    cancelDrag?.();
    const request = ++generation;
    if (!append) {
      queues = (queueTypes[selected]?.stages ?? [selected]).map(stage => ({ stage, items: [] }));
      list.replaceChildren();
      displayed.clear();
      columns.hidden = footer.hidden = truncated.hidden = moveHint.hidden = true;
      renderCounts();
    }
    more.hidden = empty.hidden = refresh.disabled = true;
    root.setAttribute("aria-busy", "true");
    message(status, t("loading"));
    try {
      const page = await nextPage(user, queues);
      if (closed || request !== generation) return;
      counts = page.counts;
      queues = page.queues;
      income.hidden = !page.hasPrices;
      root.classList.toggle("with-prices", page.hasPrices);
      for (const item of page.items) {
        if (displayed.has(item.id)) continue;
        displayed.add(item.id);
        list.append(rowFor(item, page.canMoveOrders));
      }
      moveHint.hidden = !list.querySelector("[data-version]");
      renderCounts();
      message(status, "");
      footer.hidden = columns.hidden = !displayed.size;
      empty.hidden = Boolean(displayed.size);
      empty.querySelector("h3").textContent = selected === "all"
        ? text("ההזמנות הבאות שלכם מתחילות כאן", "Your next reservations start here") : t("adminEmpty");
      empty.querySelector("p").textContent = selected === "all"
        ? text("כשתישלח הזמנה מחשבון WIFIGATE, היא תופיע כאן ותוכלו ללוות אותה עד המסירה.", "Reservations submitted from WIFIGATE accounts will appear here, ready to follow through to delivery.")
        : text("אפשר לבחור שלב אחר או לרענן כדי לבדוק הזמנות חדשות.", "Choose another stage or refresh to check for new reservations.");
      const limits = queues.filter(q => q.truncated);
      truncated.hidden = !limits.length;
      truncated.textContent = limits.map(q => statusName(q.stage) + " · " + t("truncated")).join(" ");
    } catch (error) {
      if (closed || request !== generation) return;
      message(status, errorText(t, error), "error");
    } finally {
      if (!closed && request === generation) {
        more.hidden = !queues.some(q => q.nextCursor);
        refresh.disabled = false;
        root.setAttribute("aria-busy", "false");
        if (!append) {
          void loadInventory();
          void loadIncome();
        }
      }
    }
  }

  function releasePhotos() {
    for (const url of photoUrls) URL.revokeObjectURL(url);
    photoUrls.clear();
  }

  async function loadPhotos(gallery, reservation) {
    for (let index = 0; index < reservation.photoCount; index++) {
      try {
        const blob = await adminReservationPhoto(user, reservation.id, index);
        if (!gallery.isConnected || closed) return;
        const url = URL.createObjectURL(blob);
        photoUrls.add(url);
        gallery.append(element("a",
          { href: url, target: "_blank", rel: "noopener", "aria-label": t("openPhoto", { n: index + 1 }) },
          element("img", { src: url, alt: "" })));
      } catch {
        if (!gallery.isConnected || closed) return;
      }
    }
  }

  function customer(reservation) {
    const info = element("dl");
    const contact = reservation.contact ?? {};
    const address = reservation.address ?? {};
    const name = contact.fullName || [contact.firstName, contact.lastName].filter(Boolean).join(" ");
    const legacyShop = isShop(reservation) && !reservation.erased && !name && !contact.phone && !reservation.email;
    const destination = [address.street, address.addressLine2, address.city, address.region,
      address.country && countryName(address.country, language)].filter(Boolean).join(", ");
    for (const [label, value, dir] of [
      [text("חברה", "Company"), contact.company],
      [t("phone"), contact.phone, "ltr"],
      [text("כתובת", "Address"), destination],
      [text("מיקוד", "Postal code"), address.postalCode, "ltr"],
      [text("התקבלה", "Received"), formatDate(reservation.createdAt, language)],
    ]) {
      if (value) info.append(element("dt", { text: label }), element("dd", {}, element("bdi", { dir: dir ?? "auto", text: value })));
    }
    return element("section", { className: "order-summary", "aria-label": t("customer") },
      element("div", { className: "order-party" },
        element("div", {}, isShop(reservation) ? sourceBadge() : null,
          element("strong", { dir: "auto", text: name || (legacyShop ? inChat : unavailable) }),
          reservation.email && element("small", { dir: "ltr", text: reservation.email })),
        pill(reservation.status)),
      info);
  }

  function history(reservation, expanded) {
    return element("details", { className: "order-history", open: expanded },
      element("summary", { text: text("היסטוריית טיפול", "Activity history") + " (" + format(reservation.history.length) + ")" }),
      element("ol", {}, ...reservation.history.map(entry =>
        element("li", {}, element("strong", { text: statusName(entry.status) }),
          " · ", formatDate(entry.at, language), " · ",
          entry.actorEmail ? element("bdi", { dir: "ltr", text: entry.actorEmail }) : t("by_" + entry.by)))));
  }

  function editForm(record, reservation, timeline, result) {
    const statusSelect = element("select", { name: "status" },
      element("option", { value: reservation.status, text: statusName(reservation.status), selected: true }),
      ...(reservation.nextStatuses ?? []).map(stage => element("option", { value: stage, text: statusName(stage) })));
    const customerNote = element("textarea", { name: "customerNote", rows: "2", maxlength: "500", dir: "auto" });
    customerNote.defaultValue = reservation.customerNote ?? "";
    const adminNote = element("textarea", { name: "adminNote", rows: "2", maxlength: "1000", dir: "auto" });
    adminNote.defaultValue = reservation.adminNote ?? "";
    const tracking = element("input", { name: "trackingNumber", dir: "ltr", maxlength: "64", placeholder: "—" });
    tracking.defaultValue = reservation.trackingNumber ?? "";
    // Servers without order prices omit the field.
    const { price } = reservation;
    const priceValue = Number.isInteger(price?.cents) ? String(price.cents / 100) : "";
    const priceInput = element("input", {
      type: "number", name: "price", inputmode: "decimal", min: "0", max: "1000000", step: "0.01", dir: "ltr", placeholder: "—",
    });
    priceInput.defaultValue = priceValue;
    const [setBefore, setAfter = ""] = price?.source === "founder"
      ? text("עודכן {time} על ידי {email}", "Updated {time} by {email}")
        .replace("{time}", formatDate(price.updatedAt, language)).split("{email}") : [];
    const priceField = price ? element("label", {}, text("מחיר ההזמנה (דולר)", "Order price (US dollars)"), priceInput,
      price.source === "founder" ? element("small", {}, setBefore, element("bdi", { dir: "ltr", text: price.updatedBy }), setAfter, " · ",
        text("מחיקת הסכום מחזירה את מחיר החנות.", "Clear the field to return to the shop price.")) : null) : null;
    const save = element("button", { type: "submit", className: "order-save" },
      icon("check"), text("שמירת עדכון", "Save update"));
    const form = element("form", { className: "reservations-admin-form" },
      element("div", { className: "order-fields" },
        element("label", {}, text("סטטוס ההזמנה", "Reservation status"), statusSelect),
        element("label", {}, t("trackingNumber"), tracking)),
      priceField,
      element("label", {}, t("customerNote"), customerNote),
      element("label", {}, text("הערה פנימית למייסדים", "Internal note for Founders"), adminNote,
        element("small", { text: t("adminNoteHint") })),
      timeline, save, result);

    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (save.disabled || !isCurrent(record)) return;
      const payload = {
        version: reservation.version,
        status: statusSelect.value,
        customerNote: customerNote.value.trim() || null,
        adminNote: adminNote.value.trim() || null,
        trackingNumber: tracking.value.trim() || null,
      };
      // Saving other fields leaves a shop price as the shop set it.
      if (price && priceInput.value !== priceValue)
        payload.priceCents = priceInput.value ? Math.round(Number(priceInput.value) * 100) : null;
      const unlock = lock();
      save.textContent = t("saving");
      message(result, "");
      try {
        const { reservation: updated } = await adminChangeReservationStatus(user, reservation.id, payload);
        if (closed) return;
        if (!isCurrent(record)) {
          // A closed drawer never repopulates itself or overwrites the next order.
          if (!active) void load();
          else active.refreshList = true;
          return;
        }
        syncStage(record, updated);
        renderDetail(record, updated, t("saved"), "success");
        // Cancelling or reopening a shop order may change either stock pool.
        void loadInventory();
      } catch (error) {
        if (closed) return;
        if (!isCurrent(record)) {
          message(status, errorText(t, error), "error");
          return;
        }
        if (["VERSION_CONFLICT", "INVALID_STATUS_TRANSITION", "RESERVATION_ERASED"].includes(error?.code)) {
          await read(record, t("errorConflict"));
          return;
        }
        if (error?.code === "OUT_OF_STOCK") void loadInventory();
        unlock();
        save.replaceChildren(icon("check"), text("שמירת עדכון", "Save update"));
        message(result, errorText(t, error), "error");
        save.focus({ preventScroll: true });
      }
    });
    return form;
  }

  function customerNotes(reservation) {
    return element("div", { className: "order-note", hidden: !reservation.notes }, text("הערת הלקוח", "Customer note"), " · ",
      element("bdi", { dir: "auto", text: reservation.notes }));
  }

  // One change at a time: every control of the open order waits for it.
  function lock() {
    const controls = [content, eraseDialog]
      .flatMap(node => [...node.querySelectorAll("button, input, select, textarea")])
      .filter(control => !control.disabled);
    for (const control of controls) control.disabled = true;
    return () => { for (const control of controls) control.disabled = false; };
  }

  async function changeDetails(record, { request, actor, note, done, invalid }) {
    const unlock = lock();
    message(note, t("saving"));
    try {
      const { reservation } = await request();
      if (closed) return;
      if (!isCurrent(record)) {
        if (!active) void load();
        else active.refreshList = true;
        return;
      }
      unlock();
      syncStage(record, reservation);
      done(reservation);
    } catch (error) {
      if (closed) return;
      const conflict = detailConflicts[error?.code];
      const feedback = conflict ? t(conflict)
        : error?.code === "RESERVATION_NOT_FOUND" ? t("errorNotFound")
          : invalid && error?.status === 400 ? t(invalid) : errorText(t, error);
      if (!isCurrent(record)) {
        message(status, feedback, "error");
        return;
      }
      if (conflict) {
        eraseDialog.close();
        await read(record, feedback, true);
        return;
      }
      unlock();
      if (!note.closest("dialog").open) {
        record.report(feedback, "error");
        return;
      }
      message(note, feedback, "error");
      actor.focus({ preventScroll: true });
    }
  }

  // Erasing phone and email also erases whatever is left of the delivery details.
  function scopeName(scope, withDelivery) {
    return t(scope === "contact" && withDelivery ? "scope_contactFull" : "scope_" + scope);
  }

  function openErase(record, reservation, scopes) {
    const list = element("ul", { "aria-live": "polite" });
    const note = notice();
    const reviews = element("p", { "aria-live": "polite" });
    let scope = scopes[0];
    const showList = () => {
      list.replaceChildren(...[
        t("addressLine2"), t("eraseNotes"), t("trackingNumber"),
        ...(scope === "delivery" ? [] : [t("scope_contact")]),
        ...(scope === "all" ? [t("eraseAddress"), t("eraseReview")] : []),
      ].map(item => element("li", { text: item })));
      // Reviews are checked against the order's email.
      reviews.textContent = scope === "delivery" ? "" : t("eraseNoReview");
    };
    const confirm = element("button", {
      type: "button", className: "platform-access-remove", text: t("eraseDetails"),
      onclick: () => void changeDetails(record, {
        actor: confirm, note,
        request: () => adminEraseReservation(user, reservation.id, { version: reservation.version, scope }),
        done: updated => {
          eraseDialog.close();
          record.refreshList = true;
          const draft = takeDraft(true);
          for (const key of ["customerNote", "adminNote", "trackingNumber"]) delete draft.order?.[key];
          renderDetail(record, updated, t("erasedNow"), "success", true, draft);
        },
      }),
    });
    showList();
    // No form here: Enter on a choice must not erase anything.
    eraseDialog.replaceChildren(
      element("h2", { id: "order-erase-title", text: t("eraseTitle") }),
      element("fieldset", {}, element("legend", { text: t("eraseChoice") }), ...scopes.map(key =>
        element("label", {}, element("input", {
          type: "radio", name: "eraseScope", value: key, checked: key === scope,
          onchange: () => { scope = key; showList(); },
        }), element("span", { text: scopeName(key, scopes.includes("delivery")) })))),
      element("p", { text: t("eraseList") }), list,
      element("p", { className: "order-erase-final", text: t("eraseFinal") }),
      reviews,
      element("p", { text: t("eraseElsewhere") }),
      note,
      element("div", { className: "platform-access-buttons" },
        element("button", { type: "button", text: text("ביטול", "Cancel"), onclick: () => eraseDialog.close() }), confirm));
    eraseDialog.showModal();
  }

  function correctionForm(record, reservation, { cancel, done }) {
    const { privacy } = reservation;
    const contact = reservation.contact ?? {};
    const address = reservation.address ?? {};
    const values = {
      firstName: contact.firstName || contact.fullName, lastName: contact.lastName, phone: contact.phone, email: reservation.email,
      country: address.country, city: address.city, street: address.street, addressLine2: address.addressLine2,
      region: address.region, postalCode: address.postalCode, notes: reservation.notes,
    };
    const field = (name, label, maxlength, { tag = "input", optional = false, ...attributes } = {}, ...children) => {
      const control = element(tag, { name, maxlength, dir: "auto", autocomplete: "off", required: !optional, ...attributes }, ...children);
      if (tag !== "select") control.defaultValue = values[name] ?? "";
      return element("label", {}, element("span", {}, label, optional ? element("small", { text: " (" + t("optional") + ")" }) : null), control);
    };
    const countries = [...new Set([...deliveryCountries, ...(address.country ? [address.country] : [])])]
      .map(code => element("option", { value: code, text: countryName(code, language), selected: code === address.country }))
      .sort((a, b) => a.text.localeCompare(b.text, language));
    const note = notice();
    const save = element("button", { type: "submit", className: "order-save" }, icon("check"), text("שמירה", "Save"));
    // Erased details are not offered again. The patterns match the order form.
    const form = element("form", { className: "reservations-admin-form order-correction", "aria-label": t("correctDetails") },
      element("div", { className: "order-fields" },
        field("firstName", t("firstName"), 80),
        field("lastName", t("lastName"), 80, { optional: true })),
      ...(privacy.contactErasedAt ? [] : [
        field("phone", t("phone"), 32, { type: "tel", dir: "ltr", pattern: String.raw`\+?(?:[ .\(\)\-]*[0-9]){7,15}[ .\(\)\-]*` }),
        field("email", text("אימייל", "Email"), 254, { type: "email", dir: "ltr",
          pattern: String.raw`(?!\.)(?!.*\.\.)(?!.*['.]@)[\w'+.\-]+@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}` }),
      ]),
      field("country", text("מדינה", "Country"), null, { tag: "select" }, element("option", { value: "", text: "—", selected: !address.country }), ...countries),
      field("city", t("city"), 100),
      field("street", t("street"), 160),
      privacy.deliveryErasedAt ? null : field("addressLine2", t("addressLine2"), 100, { optional: true }),
      element("div", { className: "order-fields" },
        field("region", t("region"), 100, { optional: true }),
        field("postalCode", text("מיקוד", "Postal code"), 20, { optional: true })),
      privacy.deliveryErasedAt ? null : field("notes", text("הערת הלקוח", "Customer note"), 500, { tag: "textarea", rows: "2", optional: true }),
      note,
      element("div", { className: "order-privacy-actions" }, save,
        element("button", { type: "button", text: text("ביטול", "Cancel"), onclick: cancel })));
    form.addEventListener("submit", event => {
      event.preventDefault();
      if (save.disabled || !isCurrent(record)) return;
      for (const control of form.querySelectorAll("input, textarea")) control.value = control.value.trim();
      if (!form.reportValidity()) return;
      const data = new FormData(form);
      const input = { version: reservation.version };
      for (const name of Object.keys(values)) input[name] = data.get(name) || null;
      void changeDetails(record, {
        actor: save, note, done, invalid: "errorDetails",
        request: () => adminCorrectReservation(user, reservation.id, input),
      });
    });
    return form;
  }

  // Correcting, erasing and keeping the customer details of a shop order. A
  // server without these routes omits privacy, and nothing is shown.
  function privacySection(record, reservation, refresh) {
    const { privacy } = reservation;
    const note = notice();
    const facts = element("dl");
    const fact = (label, value) => facts.append(element("dt", { text: label }), element("dd", { text: value }));
    const erased = [privacy.deliveryErasedAt, privacy.contactErasedAt, privacy.erasedAt];
    erased.forEach((at, index) => {
      // One erasure sets the time of every scope it includes.
      if (at && !erased.includes(at, index + 1))
        fact(scopeName(eraseScopes[index], at === erased[0]), t("erasedAt", { time: formatDate(at, language) }));
    });
    // A time that has passed is not a promise of what comes next.
    if (eraseScopes.includes(privacy.next?.scope) && Date.parse(privacy.next.at) > Date.now())
      fact(t("nextErasure"), scopeName(privacy.next.scope, !privacy.deliveryErasedAt) + " · " + formatDate(privacy.next.at, language));

    const hold = element("input", {
      type: "checkbox", role: "switch", "aria-describedby": "order-hold-hint",
      onchange: async () => {
        await changeDetails(record, {
          actor: hold, note,
          request: () => adminHoldReservation(user, reservation.id, { version: reservation.version, hold: hold.checked }),
          done: updated => refresh(updated).focusHold(),
        });
        hold.checked = Boolean(reservation.privacy?.hold);
      },
    });
    hold.checked = Boolean(privacy.hold);
    const [heldBefore, heldAfter = ""] = privacy.hold ? text("עודכן {time} על ידי {email}", "Updated {time} by {email}")
      .replace("{time}", formatDate(privacy.hold.at, language)).split("{email}") : [];
    const holdRow = privacy.erasedAt && !privacy.hold ? null : element("div", { className: "order-hold" },
      element("label", {}, hold, element("span", { text: t("hold") })),
      element("small", { id: "order-hold-hint", text: t("holdHint") }),
      privacy.hold ? element("small", {}, heldBefore, element("bdi", { dir: "ltr", text: privacy.hold.by }), heldAfter) : null);

    const scopes = eraseScopes.filter(scope => privacy.eraseScopes?.includes(scope));
    const correct = privacy.erasedAt || !(reservation.contact || reservation.address) ? null : element("button", {
      type: "button",
      onclick: () => openCorrection().querySelector("input").focus(),
    }, icon("edit"), t("correctDetails"));
    const openCorrection = draft => {
      const form = correctionForm(record, reservation, {
        cancel: () => {
          form.remove();
          tools.hidden = false;
          correct.focus();
        },
        done: updated => {
          record.refreshList = true;
          refresh(updated).report(t("saved"), "success");
        },
      });
      restoreDraft(form, draft);
      tools.hidden = true;
      message(note, "");
      tools.after(form);
      return form;
    };
    const erase = scopes.length ? element("button", {
      type: "button", className: "order-erase-open", "aria-haspopup": "dialog",
      onclick: () => openErase(record, reservation, scopes),
    }, icon("erase"), t("eraseDetails")) : null;
    const waiting = !erase && !privacy.erasedAt && !privacy.hold && openStatuses.includes(reservation.status);
    const tools = element("div", { className: "order-privacy-tools" }, holdRow,
      correct || erase ? element("div", { className: "order-privacy-actions" }, correct, erase) : null,
      waiting ? element("small", { text: t("eraseOpen") }) : null);
    return {
      node: element("section", { className: "order-privacy", "aria-labelledby": "order-privacy-title" },
        element("h3", { id: "order-privacy-title", text: t("customerDetails") }),
        facts.childElementCount ? facts : null, tools, note),
      openCorrection: correct && openCorrection,
      report(feedback, tone) {
        message(note, feedback, tone);
        note.tabIndex = -1;
        note.focus();
      },
      focusHold() {
        message(note, t("saved"), "success");
        (hold.isConnected ? hold : note).focus({ preventScroll: true });
      },
    };
  }

  // What was typed and not saved. The order form gives up its own draft when
  // it is saved or refused.
  function takeDraft(inDetails) {
    return {
      order: inDetails ? draftOf(content.querySelector(".reservations-admin-form:not(.order-correction)")) : undefined,
      correction: draftOf(content.querySelector(".order-correction")),
    };
  }

  function renderDetail(record, reservation, feedback = "", tone = "", inDetails = false, draft = takeDraft(inDetails)) {
    releasePhotos();
    const expanded = content.querySelector(".order-history")?.open ?? false;
    const timeline = history(reservation, expanded);
    const result = notice();
    const editable = !reservation.erased || reservation.nextStatuses?.length;
    const gallery = element("div", { className: "reservations-admin-photos" });
    const items = reservation.items.map(item => {
      const image = icon("box");
      image.className = "founder-metric-icon";
      return element("div", { className: "order-product" }, image,
        element("div", {}, productTag(item),
          element("small", { text: text("כמות", "Quantity") + " · " + format(item.quantity) }),
          allocationText(item.allocation) ? element("small", {
            className: "order-allocation", "data-pool": item.stockPool === "shutter" ? "shutter" : "main",
          },
          (item.stockPool === "shutter" ? text("ממלאי תריסי הגלילה", "From roller shutter inventory") : text("מלוחות", "From boards")) + " · ",
          element("bdi", { dir: "ltr", text: allocationText(item.allocation) })) : null));
    });
    let summary = customer(reservation);
    let notes = customerNotes(reservation);
    // Update the customer in place: a draft in the order form stays, and its
    // next save uses the new version.
    const refresh = updated => {
      Object.assign(reservation, updated);
      const [nextSummary, nextNotes, next] = [customer(reservation), customerNotes(reservation), privacySection(record, reservation, refresh)];
      summary.replaceWith(nextSummary);
      notes.replaceWith(nextNotes);
      privacy.node.replaceWith(next.node);
      [summary, notes, privacy] = [nextSummary, nextNotes, next];
      return next;
    };
    let privacy = isShop(reservation) && reservation.privacy ? privacySection(record, reservation, refresh) : null;
    record.report = (...feedback) => privacy.report(...feedback);
    const form = editable ? editForm(record, reservation, timeline, result) : null;
    if (form) restoreDraft(form, draft.order);
    const children = [
      reservation.erased ? element("p", { className: "reservations-admin-erased", text: t(isShop(reservation) ? "erasedShop" : "erased") }) : null,
      summary, ...items,
      reservation.coupon ? element("div", { className: "order-note" }, text("קוד קופון", "Coupon code"), " · ",
        element("bdi", { dir: "ltr", text: reservation.coupon.code }), " · ",
        element("bdi", { dir: "auto", text: reservation.coupon.partnerName }), " · ",
        element("bdi", { dir: "ltr", text: formatPrice(reservation.coupon.totalCents / 100) }),
        reservation.coupon.discountPercent ? element("bdi", { dir: "ltr", text: " (−" + reservation.coupon.discountPercent + "%)" }) :
          reservation.coupon.discountCents ? element("bdi", { dir: "ltr", text: " (−" + formatPrice(reservation.coupon.discountCents / 100) + ")" }) : null) : null,
      notes,
      isShop(reservation) ? null : gallery,
      ...(form ? [form] : [timeline, result]),
      privacy?.node,
    ];
    content.replaceChildren(...children.filter(Boolean));
    if (reservation.photoCount) void loadPhotos(gallery, reservation);
    if (draft.correction) privacy?.openCorrection?.(draft.correction);
    if (feedback && inDetails && privacy) privacy.report(feedback, tone);
    else if (feedback) {
      message(result, feedback, tone);
      result.tabIndex = -1;
      result.focus();
    }
  }

  function syncStage(record, reservation) {
    const marker = record.row.querySelector(".reservation-pill");
    const old = marker.dataset.status;
    const movable = record.row.hasAttribute("data-version") && !reservation.erased;
    if (movable) record.row.dataset.version = reservation.version;
    else record.row.removeAttribute("data-version");
    if (old !== reservation.status) {
      counts[old] = Math.max(0, (counts[old] ?? 0) - 1);
      counts[reservation.status] = (counts[reservation.status] ?? 0) + 1;
      marker.replaceWith(pill(reservation.status, movable));
      renderCounts();
      // A change can invalidate either cursor even within the same queue.
      if (selected !== "all") record.refreshList = true;
    }
    if (reservation.price) {
      const cell = record.row.querySelector(".order-price");
      const next = priceCell(reservation.price);
      const changed = cell.textContent !== next.textContent;
      cell.replaceWith(next);
      if (changed || old !== reservation.status) void loadIncome();
    }
    if (reservation.erased) record.refreshList = true;
  }

  function isCurrent(record) {
    return !closed && active === record && drawer.open;
  }

  async function read(record, conflict, inDetails) {
    const draft = takeDraft(inDetails);
    const loading = notice();
    message(loading, t("loading"));
    content.replaceChildren(loading);
    try {
      const { reservation } = await adminGetReservation(user, record.id);
      if (!isCurrent(record)) return;
      syncStage(record, reservation);
      renderDetail(record, reservation, conflict, "error", inDetails, draft);
    } catch (error) {
      if (isCurrent(record)) message(loading, errorText(t, error), "error");
    }
  }

  function open(row, id) {
    active = { row, id };
    title.textContent = t("reservation", { id: "\u2066" + id + "\u2069" });
    drawer.showModal();
    drawer.scrollTop = 0;
    void read(active);
  }

  function setStockBusy(busy) {
    for (const control of [...stockInputs, ...shutterInputs, stockSave]) control.disabled = busy;
  }

  function updateStockLevel(input) {
    const count = input.valueAsNumber;
    if (count === 0) input.dataset.stockLevel = "empty";
    else if (Number.isInteger(count) && count > 0 && count < 10) input.dataset.stockLevel = "low";
    else delete input.dataset.stockLevel;
  }

  function renderInventory(current) {
    stockVersion = current.version;
    stockLoaded = true;
    stockDirty = false;
    boards.forEach((board, index) => {
      stockInputs[index].value = String(current.stock[board] ?? 0);
      // A server without the roller shutter pool, or a document saved before it, means zero.
      shutterInputs[index].value = String(current.shutterStock?.[board] ?? 0);
      updateStockLevel(stockInputs[index]);
      updateStockLevel(shutterInputs[index]);
    });
    stockForm.hidden = false;
    stockNote.hidden = current.configured;
    stockUpdated.hidden = !current.updatedAt;
    stockUpdated.replaceChildren();
    if (current.updatedAt) {
      const when = formatDate(current.updatedAt, language);
      if (current.updatedBy) {
        const [before, after = ""] = text("עודכן {time} על ידי {email}", "Updated {time} by {email}")
          .replace("{time}", when).split("{email}");
        stockUpdated.append(before, element("bdi", { dir: "ltr", text: current.updatedBy }), after);
      } else stockUpdated.textContent = text("עודכן {time}", "Updated {time}").replace("{time}", when);
    }
    setStockBusy(false);
  }

  function inventoryFailed(error) {
    // Before the server update the route does not exist; the orders keep working.
    if (error?.status === 404) {
      stockForm.hidden = stockNote.hidden = stockUpdated.hidden = true;
      message(stockStatus, text("ניהול המלאי יהיה זמין אחרי עדכון השרת. שאר הדף ממשיך לעבוד כרגיל.",
        "Inventory management needs the server update. The rest of this page works as usual."));
      return;
    }
    message(stockStatus, errorText(t, error), "error");
  }

  async function loadInventory(feedback = "", tone = "") {
    // A save returns the newest counts itself, and a refresh keeps a draft.
    if (stockSaving || (stockDirty && !feedback)) return;
    const request = ++stockGeneration;
    setStockBusy(true);
    try {
      const { inventory: current } = await adminGetInventory(user);
      if (closed || request !== stockGeneration) return;
      if (!current?.stock) throw new Error("Invalid inventory response");
      renderInventory(current);
      message(stockStatus, feedback, tone);
    } catch (error) {
      if (closed || request !== stockGeneration) return;
      // A failed refresh keeps the counts already loaded editable.
      if (stockLoaded && error?.status !== 404) setStockBusy(false);
      inventoryFailed(error);
    }
  }

  stockForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (stockSaving || closed) return;
    const boardCounts = inputs => Object.fromEntries(boards.map((board, index) => [board, Number(inputs[index].value)]));
    const stock = boardCounts(stockInputs);
    const shutterStock = boardCounts(shutterInputs);
    const request = ++stockGeneration;
    stockSaving = true;
    setStockBusy(true);
    stockSave.textContent = t("saving");
    message(stockStatus, "");
    try {
      const { inventory: current } = await adminUpdateInventory(user, { version: stockVersion, stock, shutterStock });
      if (closed || request !== stockGeneration) return;
      stockSaving = false;
      renderInventory(current);
      message(stockStatus, text("המלאי נשמר.", "Inventory saved."), "success");
    } catch (error) {
      if (closed || request !== stockGeneration) return;
      stockSaving = false;
      if (error?.code === "VERSION_CONFLICT") {
        stockDirty = false;
        void loadInventory(text("המלאי השתנה בינתיים. נטענו הכמויות העדכניות; בדקו ושמרו שוב.",
          "The inventory changed in the meantime. The latest counts are loaded; check them and save again."), "error");
        return;
      }
      setStockBusy(false);
      inventoryFailed(error);
    } finally {
      if (!closed) {
        stockSaving = false;
        stockSave.replaceChildren(...stockSaveLabel());
      }
    }
  });

  drawer.addEventListener("close", () => {
    if (drawer.open || closed) return;
    const reload = active?.refreshList;
    active = undefined;
    eraseDialog.close();
    eraseDialog.replaceChildren();
    releasePhotos();
    content.replaceChildren();
    title.textContent = "";
    if (reload) {
      toggle.focus({ preventScroll: true });
      void load();
    }
  });

  void load();
  return {
    close() {
      closed = true;
      cancelDrag?.();
      ++generation;
      ++stockGeneration;
      active = undefined;
      popup.close();
      eraseDialog.close();
      drawer.close();
      releasePhotos();
      if (intro) intro.textContent = initialIntro;
      root.replaceChildren();
      root.hidden = true;
    },
  };
}
