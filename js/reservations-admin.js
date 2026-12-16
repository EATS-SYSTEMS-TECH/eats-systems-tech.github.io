import { reservationAdminIcon as icon } from "./reservations-admin-icons.js";
import { workspaceText } from "./workspace-copy.js";
import { attachPopover } from "./popover.js";
import {
  adminListReservations,
  adminGetReservation,
  adminChangeReservationStatus,
  reservationPhoto,
} from "./api/index.js";
import {
  reservationsText,
  statusKey,
  productName,
  countryName,
  formatDate,
} from "./reservations-copy.js";

const statuses = ["new", "contacted", "confirmed", "shipped", "delivered", "cancelled"];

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
  if (error?.status === 401) return t("errorSession");
  return t("errorGeneric");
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
  return { counts, queues, items };
}

export function createReservationsAdmin({ root, user, language }) {
  const t = reservationsText(language);
  const text = (he, en) => workspaceText(language, he, en);
  const queueTypes = {
    waiting: { stages: ["new", "contacted"], label: text("ממתינות לטיפול", "Awaiting follow-up"), icon: "waiting", tone: "amber" },
    shipping: { stages: ["confirmed", "shipped"], label: text("בהכנה ובמשלוח", "Preparing & shipping"), icon: "shipped" },
    delivered: { stages: ["delivered"], label: text("נמסרו בהצלחה", "Delivered"), icon: "delivered", tone: "mint" },
  };
  const day = new Intl.DateTimeFormat(language, { day: "2-digit", month: "2-digit", year: "numeric" });
  const number = new Intl.NumberFormat(language);
  const format = value => number.format(value);
  const statusName = stage => stage === "all" ? t("all") : t(statusKey(stage));
  const unavailable = text("פרטים לא זמינים", "Details unavailable");
  const notice = () => element("p", { className: "reservation-status", role: "status", "aria-live": "polite" });
  const intro = document.getElementById("founder-intro-detail");
  const initialIntro = intro?.textContent;
  let counts, active;
  let queues = [];
  let closed = false;
  let generation = 0;
  let selected = "all";
  const displayed = new Set();
  const photoUrls = new Set();

  const overview = element("div", { className: "founder-metrics" });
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
  const columns = element("div", { className: "order-grid order-columns", hidden: true },
    ...[text("הזמנה ותאריך", "Reservation and date"), t("customer"), t("items"), text("יעד", "Destination"), t("newStatus")]
      .map(label => element("span", { text: label })),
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
  const panel = element("section", { className: "founder-panel" }, toolbar, status, columns, empty, list, truncated, footer);
  root.hidden = false;
  root.className = "reservations-admin";
  root.replaceChildren(overview, panel, filters, drawer);

  function choose(stage) {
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
    shown.textContent = text("מוצגים {shown} מתוך {total} הזמנות", "Showing {shown} of {total} reservations")
      .replace("{shown}", format(displayed.size)).replace("{total}", value(selected));
  }

  function pill(stage) {
    return element("span", { className: "reservation-pill", "data-status": stage, text: statusName(stage) });
  }

  function rowFor(item) {
    const date = new Date(item.createdAt);
    const arrow = icon("arrow");
    arrow.classList.add("order-arrow");
    const button = element("button", {
      type: "button", className: "order-grid reservations-admin-row", "aria-haspopup": "dialog",
      onclick: () => void open(button, item.id),
    },
    element("span", { className: "order-code" },
      element("bdi", { dir: "ltr", text: item.id }),
      element("small", { text: Number.isNaN(date.getTime()) ? "—" : day.format(date) })),
    element("span", { className: "order-customer" },
      element("bdi", { dir: "auto", text: item.fullName || unavailable }),
      item.email && element("small", { dir: "ltr", text: item.email })),
    element("span", { className: "order-products" }, ...item.items.map(({ productLine, quantity }) =>
      element("span", {}, element("bdi", { dir: "ltr", text: productName(productLine) }),
        element("bdi", { dir: "ltr", text: t("unitSuffix", { n: quantity }) })))),
    element("span", { className: "order-city" },
      element("bdi", { dir: "auto", text: item.city || "—" }),
      item.country && element("small", { text: countryName(item.country, language) })),
    pill(item.status), arrow);
    return button;
  }

  function message(node, text, tone = "") {
    node.textContent = text;
    node.dataset.tone = tone;
  }

  async function load(append = false) {
    const request = ++generation;
    if (!append) {
      queues = (queueTypes[selected]?.stages ?? [selected]).map(stage => ({ stage, items: [] }));
      list.replaceChildren();
      displayed.clear();
      columns.hidden = footer.hidden = truncated.hidden = true;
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
      for (const item of page.items) {
        if (displayed.has(item.id)) continue;
        displayed.add(item.id);
        list.append(rowFor(item));
      }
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
        const blob = await reservationPhoto(user, reservation.id, index, true);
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
    const { contact, address } = reservation;
    const info = element("dl");
    for (const [label, value, dir] of [
      [text("חברה", "Company"), contact.company],
      [t("phone"), contact.phone, "ltr"],
      [text("כתובת", "Address"), [address.street, address.city, address.country && countryName(address.country, language)].filter(Boolean).join(", ")],
      [text("מיקוד", "Postal code"), address.postalCode, "ltr"],
      [text("התקבלה", "Received"), formatDate(reservation.createdAt, language)],
    ]) {
      if (value) info.append(element("dt", { text: label }), element("dd", {}, element("bdi", { dir: dir ?? "auto", text: value })));
    }
    return element("section", { className: "order-summary", "aria-label": t("customer") },
      element("div", { className: "order-party" },
        element("div", {}, element("strong", { dir: "auto", text: contact.fullName || unavailable }),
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
      element("option", { value: reservation.status, text: statusName(reservation.status) }),
      ...(reservation.nextStatuses ?? []).map(stage => element("option", { value: stage, text: statusName(stage) })));
    const customerNote = element("textarea", { name: "customerNote", rows: "2", maxlength: "500", dir: "auto" });
    customerNote.value = reservation.customerNote ?? "";
    const adminNote = element("textarea", { name: "adminNote", rows: "2", maxlength: "1000", dir: "auto" });
    adminNote.value = reservation.adminNote ?? "";
    const tracking = element("input", { name: "trackingNumber", dir: "ltr", maxlength: "64", placeholder: "—" });
    tracking.value = reservation.trackingNumber ?? "";
    const save = element("button", { type: "submit", className: "order-save" },
      icon("check"), text("שמירת עדכון", "Save update"));
    const form = element("form", { className: "reservations-admin-form" },
      element("div", { className: "order-fields" },
        element("label", {}, text("סטטוס ההזמנה", "Reservation status"), statusSelect),
        element("label", {}, t("trackingNumber"), tracking)),
      element("label", {}, t("customerNote"), customerNote, element("small", { text: t("customerNoteHint") })),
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
      const controls = [...form.elements];
      for (const control of controls) control.disabled = true;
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
        for (const control of controls) control.disabled = false;
        save.replaceChildren(icon("check"), text("שמירת עדכון", "Save update"));
        message(result, errorText(t, error), "error");
        save.focus({ preventScroll: true });
      }
    });
    return form;
  }

  function renderDetail(record, reservation, feedback = "", tone = "") {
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
        element("div", {}, element("strong", { dir: "ltr", text: productName(item.productLine) }),
          element("small", { text: text("כמות", "Quantity") + " · " + format(item.quantity) })));
    });
    const children = [
      reservation.erased ? element("p", { className: "reservations-admin-erased", text: t("erased") }) : null,
      customer(reservation), ...items,
      reservation.notes ? element("div", { className: "order-note" }, text("הערת הלקוח", "Customer note"), " · ",
        element("bdi", { dir: "auto", text: reservation.notes })) : null,
      gallery,
      ...(editable ? [editForm(record, reservation, timeline, result)] : [timeline, result]),
    ];
    content.replaceChildren(...children.filter(Boolean));
    if (reservation.photoCount) void loadPhotos(gallery, reservation);
    if (feedback) {
      message(result, feedback, tone);
      result.tabIndex = -1;
      result.focus();
    }
  }

  function syncStage(record, reservation) {
    const marker = record.row.querySelector(".reservation-pill");
    const old = marker.dataset.status;
    if (old !== reservation.status) {
      counts[old] = Math.max(0, (counts[old] ?? 0) - 1);
      counts[reservation.status] = (counts[reservation.status] ?? 0) + 1;
      marker.replaceWith(pill(reservation.status));
      renderCounts();
      // A change can invalidate either cursor even within the same queue.
      if (selected !== "all") record.refreshList = true;
    }
    if (reservation.erased) record.refreshList = true;
  }

  function isCurrent(record) {
    return !closed && active === record && drawer.open;
  }

  async function read(record, conflict) {
    const loading = notice();
    message(loading, t("loading"));
    content.replaceChildren(loading);
    try {
      const { reservation } = await adminGetReservation(user, record.id);
      if (!isCurrent(record)) return;
      syncStage(record, reservation);
      renderDetail(record, reservation, conflict, "error");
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

  drawer.addEventListener("close", () => {
    if (drawer.open || closed) return;
    const reload = active?.refreshList;
    active = undefined;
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
      ++generation;
      active = undefined;
      popup.close();
      drawer.close();
      releasePhotos();
      if (intro) intro.textContent = initialIntro;
      root.replaceChildren();
      root.hidden = true;
    },
  };
}
