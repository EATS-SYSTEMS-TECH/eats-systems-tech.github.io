import qrcode from "/js/vendor/qrcode-generator.js";
if (location.protocol !== "http:" || location.hostname !== "127.0.0.1")
  throw Error("Local lab only");
const he = new URLSearchParams(location.search).get("lang") !== "en";
const L = (h, e) => (he ? h : e);
document.documentElement.dir = L("rtl", "ltr");
document.documentElement.lang = L("he", "en");
const titles = L(
  [
    "סקירה",
    "מערכות וחיבורים",
    "נקודות ומדבקות",
    "תעריפים",
    "עסקאות",
    "כרטיסים חיים",
    "שהיות ויתרות",
    "אימות כרטיס",
    "החזרים ומחלוקות",
    "התחשבנות לעסק",
    "עמלות",
    "חשבון סוחר",
    "צוות והרשאות",
    "יומן ביקורת",
    "ייצוא דוחות",
    "בקרת ניסוי",
    "הגדרות",
  ],
  [
    "Overview",
    "Connections",
    "Pay points",
    "Tariffs",
    "Transactions",
    "Live tickets",
    "Stays & balances",
    "Verify ticket",
    "Refunds & disputes",
    "Settlement",
    "Fees",
    "Merchant",
    "Team & roles",
    "Audit log",
    "Reports",
    "Lab controls",
    "Settings",
  ],
);
const modes = {
  "single-entry": L("כניסה אחת", "Single entry"),
  metered: L("לפי זמן שהייה", "Pay by duration"),
  timed: L("גישה לזמן קצוב", "Timed access"),
};
const words = {
  ...modes,
  ended: L("הסתיים", "Ended"),
  abandoned: L("פג", "Abandoned"),
  cancelled: L("בוטל", "Cancelled"),
  review: L("ממתין לבירור", "Under review"),
  entry_failed: L("כניסה נכשלה", "Entry failed"),
  issued: L("תקף", "Issued"),
  active: L("פעיל", "Active"),
  inside: L("בפנים", "Inside"),
  exited: L("יצא", "Exited"),
  used: L("נוצל", "Used"),
  paid: L("ממתין ליציאה", "Paid"),
  closed: L("נסגר", "Closed"),
  unknown: L("בבירור", "Review"),
  refunded: L("זוכה", "Refunded"),
  unpaid: L("יתרה פתוחה", "Unpaid"),
  expired: L("פג", "Expired"),
  pending: L("ממתין", "Pending"),
  approve: L("אישור", "Approve"),
  decline: L("סירוב", "Decline"),
  verified: L("אושר", "Verified"),
  duplicate: L("הודעה כפולה", "Duplicate"),
  mismatch: L("אי התאמה", "Mismatch"),
  "no-wallet": L("אין ארנק", "No wallet"),
  ok: L("תקין", "OK"),
  busy: L("תפוס", "Busy"),
  offline: L("מנותק", "Offline"),
  ready: L("מוכן", "Ready"),
  suspended: L("מושהה", "Suspended"),
  rejected: L("נדחה", "Rejected"),
};
const $ = (id) => document.getElementById(id);
function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
const box = (...children) => {
  const n = el("div", null, "lab-row");
  n.append(...children.filter(Boolean));
  return n;
};
const muted = (t) => el("span", t, "lab-muted");
const label = (t) => el("span", t, "lab-badge");
const card = (...children) => {
  const n = el("section", null, "manager-card lab-card");
  n.append(...children.filter(Boolean));
  return n;
};
const cash = (v) => "₪" + (v / 100).toFixed(2);
const stamp = (ts) =>
  new Date(ts).toLocaleString(he ? "he-IL" : "en-GB", {
    timeZone: "Asia/Jerusalem",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
const url = (p) => "/pay/?p=" + p.code + (he ? "" : "&lang=en");
function link(text, url) {
  const a = el("a", text, "lab-link");
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener";
  return a;
}
function button(title, fn, main = false) {
  const b = el(
    "button",
    title,
    "manager-button" + (main ? " lab-primary" : ""),
  );
  b.type = "button";
  b.onclick = fn;
  return b;
}
function pick(values, selected, onchange, description = "") {
  const n = el("select");
  n.setAttribute("aria-label", description);
  for (const [k, v] of Object.entries(values)) {
    n.add(new Option(v, k));
  }
  n.value = selected;
  n.onchange = () => onchange?.(n.value);
  return n;
}
const options = (...keys) =>
  Object.fromEntries(keys.map((k) => [k, words[k] || k]));
const base = "/api/v1/pay-lab";
let s,
  user = "owner",
  view = 0,
  editId,
  dirty = false,
  lock = false,
  filter = "",
  period = "30",
  serial = 0,
  searchText = "";
const manage = () => ["admin", "owner"].includes(s.actor.role);
const staff = () => s.actor.role !== "viewer";
const point = (id) => s.points.find((p) => p.id === id);
const m = () => $("main");
const show = (t) => {
  $("message").textContent = t;
};
function err(e) {
  show(
    {
      VERSION_CONFLICT: L(
        "גרסה ישנה. רעננו ובדקו את המחיר.",
        "Reload to check new price",
      ),
      INVALID_REQUEST: L("יש לבדוק את שדות הטופס", "Check the fields"),
      FORBIDDEN: L("אין הרשאה לפעולה", "Permission denied"),
      INVALID_QR: L("כרטיס לא תקין", "Invalid ticket"),
    }[e.message] || e.message,
  );
}
async function api(op, body, method = "POST") {
  const response = await fetch(base + op, {
    method,
    headers: {
      "Content-Type": "application/json",
      "X-Pay-Lab": user,
      "Idempotency-Key": crypto.randomUUID(),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok)
    throw Error((await response.json()).error || String(response.status));
  return response;
}
async function read() {
  if (lock || dirty || document.hidden) return;
  const gen = ++serial;
  try {
    const data = await (await api("", null, "GET")).json();
    if (gen !== serial || dirty || $("dialog").open) return;
    s = data;
    draw();
  } catch (e) {
    if (serial === gen) {
      m().replaceChildren();
      $("nav").replaceChildren();
      err(e);
    }
  }
}
async function run(op, body) {
  if (lock) return;
  lock = true;
  ++serial;
  show("");
  try {
    const { result, state } = await (await api("/" + op, body)).json();
    s = state;
    dirty = false;
    if (op === "save") {
      editId = result.point;
      view = 2;
    }
    if (op === "export") {
      const resp = await api(result.url.substring(base.length), null, "GET");
      const a = el("a");
      a.href = URL.createObjectURL(await resp.blob());
      a.download = "pay-simulation-" + body.kind + ".csv";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }
    draw();
    show(
      result.verified
        ? result.verified.name +
            " · " +
            (words[result.verified.state] || result.verified.state) +
            " · " +
            result.verified.id
        : L("עודכן בסביבת הניסוי", "Saved in test environment"),
    );
  } catch (e) {
    err(e);
  } finally {
    lock = false;
  }
}
function leave() {
  return (
    !dirty || confirm(L("לצאת ולוותר על השינויים?", "Discard this draft?"))
  );
}
function go(i, id) {
  if (lock || !leave()) return;
  ++serial;
  dirty = false;
  view = i;
  editId = id;
  show("");
  draw();
  scrollTo(0, 0);
  if (![3, 16].includes(i)) void read();
}
window.addEventListener("beforeunload", (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = "";
  }
});
const sum = (rows, k) => rows.reduce((v, p) => v + p[k], 0);
function table(headers, rows) {
  if (!rows.length)
    return card(muted(L("אין רשומות בטווח שנבחר", "No records in this range")));
  const wrap = el("div", null, "lab-table");
  const n = el("table");
  wrap.append(n);
  const tr = n.createTHead().insertRow();
  for (const k of headers) tr.append(el("th", k));
  const body = n.createTBody();
  for (const row of rows) {
    const r = body.insertRow();
    for (const value of row) {
      const td = r.insertCell();
      td.append(value ?? "—");
    }
  }
  return wrap;
}
function metrics(list) {
  const grid = el("div", null, "lab-grid");
  for (const [title, value] of list)
    grid.append(card(muted(title), el("b", value, "lab-value")));
  return grid;
}
function price(c) {
  return (
    cash(c.mode === "metered" ? c.hourly : c.price) +
    (c.mode === "metered"
      ? L(" לשעה", " / hr")
      : c.mode === "timed"
        ? " · " + c.window + L(" דקות", " min")
        : "")
  );
}
function draw() {
  const main = m();
  main.replaceChildren();
  const nav = $("nav");
  nav.replaceChildren();
  $("time").textContent = stamp(s.now);
  const header = el("h2", titles[view]);
  main.append(
    box(header, view === 3 ? null : button(L("רענון", "Refresh"), read)),
  );
  titles.forEach((title, i) => {
    if (((i === 15 || i === 14) && !manage()) || (i === 7 && !staff())) return;
    const b = button(title, () => go(i));
    if (view === i) b.setAttribute("aria-current", "page");
    nav.append(b);
  });
  const zone = filter ? point(filter) : null;
  const since = s.now - Number(period) * 86400000;
  const payments = s.payments.filter(
    (p) => (!zone || p.point === filter) && p.at >= since,
  );
  const verified = payments.filter((p) => p.state === "verified");
  const tickets = s.tickets.filter((t) => !zone || t.point === filter);
  const fees = s.fees.filter(
    (f) => f.at >= since && tickets.some((t) => t.id === f.ticket),
  );
  const amount = sum(verified, "amount"),
    credited = sum(verified, "refunded"),
    net = amount - credited;
  if ([0, 4, 5, 6, 8, 9, 10].includes(view)) {
    const controls = box(
      pick(
        {
          "": L("כל הנקודות", "All points"),
          ...Object.fromEntries(s.points.map((p) => [p.id, p.config.name])),
        },
        filter,
        (v) => {
          filter = v;
          draw();
        },
        L("נקודה", "Point"),
      ),
    );
    if (![5, 6].includes(view))
      controls.append(
        pick(
          {
            1: L("24 שעות", "24 hours"),
            7: L("7 ימים", "7 days"),
            30: L("30 ימים", "30 days"),
          },
          period,
          (v) => {
            period = v;
            draw();
          },
          L("תקופה", "Period"),
        ),
      );
    main.append(controls);
  }
  const record = L("מזהה", "ID"),
    when = L("זמן", "Time"),
    status = L("מצב", "Status"),
    value = L("סכום", "Amount"),
    ticket = L("כרטיס", "Ticket"),
    target = L("נקודה", "Point"),
    actions = L("פעולות", "Actions");
  const paymentRows = (ps) =>
    table(
      [record, when, target, value, status, actions],
      ps.map((p) => [
        p.id,
        stamp(p.at),
        p.config.name,
        cash(p.amount),
        label(
          p.refunded === p.amount ? words.refunded : words[p.state] || p.state,
        ),
        button(L("פרטים", "Details"), () => detail(p)),
      ]),
    );
  if (view === 0) {
    const opened = tickets.filter(
      (t) => t.commands.length && t.created >= since,
    ).length;
    main.append(
      metrics([
        [L("לאחר החזרים", "After refunds"), cash(net)],
        [L("עסקאות מאושרות", "Verified payments"), verified.length],
        [L("כרטיסים שמומשו", "Opened tickets"), opened],
        [L("החזרים", "Refunds"), cash(credited)],
      ]),
    );
    const grid = el("div", null, "lab-points");
    for (const p of zone ? [zone] : s.points) {
      const c = p.config;
      grid.append(
        card(
          label(modes[c.mode]),
          el("h3", c.name),
          el("strong", price(c)),
          link(L("פתיחה במסך הנהג", "Driver view") + " ↗", url(p)),
        ),
      );
    }
    main.append(
      box(
        el("h3", titles[2]),
        button(L("ניהול נקודות", "Manage points"), () => go(2)),
      ),
      grid,
      box(
        el("h3", L("עסקאות אחרונות", "Recent activity")),
        button(titles[4], () => go(4)),
      ),
      paymentRows(payments.slice(0, 5)),
    );
    const issues = tickets.filter(
      (t) => t.state === "unknown" || (t.on && s.now >= t.expires),
    );
    if (issues.length)
      main.prepend(
        button(L("דורש טיפול · ", "Needs attention · ") + issues.length, () =>
          go(5),
        ),
      );
  }
  if (view === 0) {
    const relevant = s.audit.filter(
      (e) =>
        e.at >= since && (!zone || tickets.some((t) => t.id === e.subject)),
    );
    const failures = relevant.filter((e) => e.gate && e.gate !== "ok").length;
    const live = tickets.filter((t) =>
      ["inside", "active", "issued", "paid"].includes(t.state),
    ).length;
    const count = payments.length;
    main.append(
      metrics([
        [
          L("אישור מתוך ניסיונות", "Approval rate"),
          count ? Math.round((100 * verified.length) / count) + "%" : "—",
        ],
        [L("פתיחות ללא אישור", "Unconfirmed openings"), failures],
        [titles[5], live],
        [L("עמלה לפני מס", "Fee before tax"), cash(sum(fees, "amount"))],
      ]),
    );
  }
  if (view === 1 || view === 2) {
    if (manage() && view === 2)
      main.append(
        button(L("הוספת נקודה", "New point"), () => go(3, "new"), true),
      );
    for (const p of s.points) {
      const c = p.config;
      const update = (action) =>
        run("point", { action, point: p.id, version: p.version });
      const controls = box(
        link(L("מסך הנהג", "Driver view"), url(p)),
        button(L("תעריף", "Tariff"), () => go(3, p.id)),
      );
      const sticker = el("div", null, "lab-sticker");
      if (view === 2) {
        const q = qrcode(0, "M");
        q.addData(location.origin + url(p));
        q.make();
        const image = el("img");
        image.src = q.createDataURL(5, 20);
        image.width = 135;
        image.alt = "QR";
        sticker.append(image);
        controls.append(
          button(L("הדפסת A6", "Print A6"), () => printPoint(p, image)),
        );
        if (manage())
          controls.append(
            button(p.enabled ? L("השהיה", "Pause") : L("הפעלה", "Enable"), () =>
              update(p.enabled ? "pause" : "resume"),
            ),
            button(L("החלפת QR", "Rotate QR"), () => {
              if (confirm(L("לבטל את הקישור הישן?", "Invalidate old link?")))
                update("rotate");
            }),
          );
      } else if (manage())
        controls.append(
          button(
            p.connected
              ? L("ניתוק", "Disconnect")
              : L("חיבור למדמה", "Connect simulator"),
            () => {
              if (
                !p.connected ||
                confirm(L("להפסיק פתיחות בנקודה זו?", "Disable openings here?"))
              )
                update(p.connected ? "disconnect" : "connect");
            },
          ),
        );
      main.append(
        card(
          box(
            sticker,
            el("h3", c.name),
            label(
              !p.connected
                ? words.offline
                : p.enabled
                  ? words.active
                  : words.suspended,
            ),
          ),
          muted(
            modes[c.mode] +
              " · " +
              c.target +
              " · " +
              price(c) +
              " · v" +
              p.version,
          ),
          controls,
        ),
      );
    }
  }
  if (view === 3) editor();
  if (view === 16) settings();
  if (view === 4) {
    const search = el("input");
    search.placeholder = L(
      "חיפוש כרטיס, עסקה, שעה או 0000",
      "Ticket, payment, time or 0000",
    );
    search.value = searchText;
    const results = el("div");
    const paint = () =>
      results.replaceChildren(
        paymentRows(
          payments.filter((p) =>
            [p.id, p.ticket, stamp(p.at), "0000"]
              .join(" ")
              .toLowerCase()
              .includes(searchText.toLowerCase()),
          ),
        ),
      );
    search.oninput = () => {
      searchText = search.value;
      paint();
    };
    paint();
    main.append(search, results);
  }
  if (view === 5 || view === 6) {
    const stays = tickets.filter(
      (t) =>
        t.config.mode === "metered" &&
        ["inside", "unpaid", "paid", "unknown"].includes(t.state),
    );
    if (view === 6)
      for (const p of s.points.filter(
        (p) => p.config.mode === "metered" && (!zone || p.id === filter),
      ))
        main.append(
          card(
            el("strong", p.config.name),
            muted(
              L("תפוסה · ", "Occupancy · ") +
                stays.filter((t) => t.point === p.id && t.state !== "unpaid")
                  .length +
                " / " +
                p.config.capacity,
            ),
          ),
        );
    const list =
      view === 6
        ? stays
        : tickets.filter(
            (t) =>
              ["issued", "unknown", "active", "paid", "inside"].includes(
                t.state,
              ) || t.on,
          );
    main.append(
      table(
        [ticket, target, status, when, actions],
        list.map((t) => {
          const tools = box();
          if (manage() && t.state === "unknown")
            for (const confirmed of [true, false])
              tools.append(
                button(
                  confirmed
                    ? L("אישור פתיחה", "Confirmed")
                    : L("לא נפתח", "Not opened"),
                  () =>
                    because((reason) =>
                      run("reconcile", { ticket: t.id, reason, confirmed }),
                    ),
                ),
              );
          if (view === 6 && staff() && t.state !== "unknown")
            for (const [action, text] of [
              ["external", L("הוסדר", "Settled")],
              ["waive", L("ויתור", "Waive")],
              ["balance", L("העברה ליתרה", "Move to balance")],
            ]) {
              if (
                manage() ||
                action === "external" ||
                (action === "waive" && s.actor.refund)
              )
                tools.append(
                  button(text, () =>
                    because((reason) =>
                      run("close", { ticket: t.id, reason, action }),
                    ),
                  ),
                );
            }
          const remaining = Math.max(
            0,
            Math.ceil(
              ((t.state === "paid" ? t.exitBy : t.expires) - s.now) / 60000,
            ),
          );
          return [
            t.id,
            t.config.name,
            label(
              (words[t.state] || t.state) +
                (t.on ? " · ON" : "") +
                (t.frozenAt ? L(" · נעצר", " · Frozen") : "") +
                (view === 6
                  ? " · " +
                    (t.estimate?.minutes ?? 0) +
                    L(" דקות · ", " min · ") +
                    cash(t.balance ?? t.estimate?.due ?? 0)
                  : ""),
            ),
            t.state === "unpaid"
              ? "—"
              : stamp(t.state === "paid" ? t.exitBy : t.expires) +
                " · " +
                remaining +
                L(" דק׳", " min"),
            tools,
          ];
        }),
      ),
    );
  }
  if (view === 7) {
    const input = el("input");
    input.placeholder = L("תוכן QR של כרטיס", "Ticket QR content");
    main.append(
      card(
        el("h3", L("בדיקת כרטיס ללא פתיחה", "Read-only ticket check")),
        input,
        button(
          L("אימות", "Verify"),
          () => run("verify", { token: input.value.trim() }),
          true,
        ),
      ),
    );
    if ("BarcodeDetector" in window) {
      const scan = el("input");
      scan.type = "file";
      scan.accept = "image/*";
      scan.setAttribute("capture", "environment");
      scan.onchange = async () => {
        try {
          const data = await new BarcodeDetector({
            formats: ["qr_code"],
          }).detect(await createImageBitmap(scan.files[0]));
          input.value = data[0].rawValue;
        } catch {
          show(L("לא נמצא QR", "No QR detected"));
        }
      };
      main.append(scan);
    }
  }
  if (view === 8) {
    main.append(
      paymentRows(verified),
      el("h3", titles[8]),
      table(
        [when, record, value, L("סיבה", "Reason")],
        [...s.refunds, ...s.disputes]
          .filter((r) => verified.some((p) => p.id === r.payment))
          .map((r) => [stamp(r.at), r.payment, cash(r.amount), r.reason]),
      ),
    );
  }
  if (view === 9 || view === 10) {
    main.append(
      metrics([
        [L("אישורים", "Confirmed"), cash(amount)],
        [L("החזרים", "Refunds"), cash(credited)],
        [L("לפני עמלות", "Before fees"), cash(net)],
        [L("עמלה לפני מס", "Fee before tax"), cash(sum(fees, "amount"))],
      ]),
    );
    main.append(
      card(
        muted(
          L(
            "סימולציה בלבד. המינימום החודשי מחושב במסך עמלות, אין העברת כספים.",
            "Simulation only. $4.90 minimum and exchange separate. No payout.",
          ),
        ),
      ),
    );
    main.append(
      view === 9
        ? paymentRows(verified)
        : table(
            [ticket, when, value],
            fees.map((f) => [f.ticket, stamp(f.at), cash(f.amount)]),
          ),
    );
  }
  if (view === 10) {
    const days = {};
    for (const fee of fees) {
      const day = new Date(fee.at).toLocaleDateString("sv-SE", {
        timeZone: "Asia/Jerusalem",
      });
      days[day] = (days[day] || 0) + fee.amount;
    }
    main.append(
      el("h3", L("עמלות יומיות", "Daily fees")),
      table(
        [when, L("כרטיסים", "Tickets"), value],
        Object.entries(days).map(([date, total]) => [
          date,
          total / 50,
          cash(total),
        ]),
      ),
    );
    const month = new Date(s.now)
      .toLocaleDateString("sv-SE", { timeZone: "Asia/Jerusalem" })
      .slice(0, 7);
    const monthly = s.fees.filter((f) =>
      new Date(f.at)
        .toLocaleDateString("sv-SE", { timeZone: "Asia/Jerusalem" })
        .startsWith(month),
    );
    const rate = el("input");
    rate.type = "number";
    rate.min = 0.01;
    rate.step = 0.01;
    rate.placeholder = L("שער דולר לבדיקה", "Test USD rate");
    rate.setAttribute("aria-label", rate.placeholder);
    const total = el("strong");
    rate.oninput = () => {
      total.textContent =
        +rate.value > 0
          ? cash(
              Math.max(Math.round(+rate.value * 490), sum(monthly, "amount")),
            )
          : "";
    };
    main.append(
      card(
        el("h3", L("אומדן לכל הארגון · ", "Whole organization · ") + month),
        muted(
          L(
            "לפני מע״מ. הגבוה מבין $4.90 ועמלות החודש. הזינו שער דולר לדוגמה.",
            "Before VAT. Higher of $4.90 and monthly fees. Enter a sample exchange rate.",
          ),
        ),
        box(rate, total),
      ),
    );
  }
  if (view === 11) {
    main.append(
      card(
        label(words[s.merchant]),
        el("h3", L("עסק בדיקה · חניוני הגפן", "Test merchant · Gefen")),
        muted(
          L(
            "בדיקת זיהוי סוחר וארנקים מדומה. אין מסמכי לקוח.",
            "Simulated KYC and wallets. No documents.",
          ),
        ),
        s.actor.role === "owner" &&
          box(
            ...["pending", "ready", "suspended", "rejected"].map((state) =>
              button(
                words[state],
                () => run("merchant", { state }),
                state === s.merchant,
              ),
            ),
          ),
      ),
    );
  }
  if (view === 12) {
    for (const member of s.members) {
      const sel = pick(
        options("admin", "staff", "viewer"),
        member.role,
        null,
        "Role",
      );
      const cb = el("input");
      cb.type = "checkbox";
      cb.checked = member.refund;
      const text = el(
        "label",
        L("זיכוי צוות עד ₪200", "Staff refund up to ₪200"),
      );
      text.prepend(cb);
      const save = (enabled) =>
        run("member", {
          user: member.user,
          role: sel.value,
          refund: cb.checked,
          enabled,
        });
      main.append(
        card(
          box(
            el("strong", "DEMO · " + member.user),
            label(member.role),
            muted(member.enabled ? words.active : words.suspended),
          ),
          member.user !== "owner" &&
            member.user !== s.actor.user &&
            manage() &&
            box(
              sel,
              text,
              button(L("עדכון", "Update"), () => save(true), true),
              button(L("חסימה", "Block"), () => save(false)),
            ),
        ),
      );
    }
  }
  if (view === 13)
    main.append(
      table(
        [
          when,
          L("משתמש", "User"),
          L("פעולה", "Event"),
          record,
          L("פרטים", "Details"),
        ],
        s.audit
          .slice(0, 200)
          .map((e) => [
            stamp(e.at),
            e.by,
            e.event,
            e.subject,
            e.reason || e.action || e.state || "—",
          ]),
      ),
    );
  if (view === 14) {
    main.append(
      card(
        muted(
          L(
            "דוח דמה בלבד · סכומים באגורות · קישור ל־15 דקות",
            "Test report · agorot · 15 minute link",
          ),
        ),
        box(
          ...["payments", "refunds", "fees"].map((kind, i) =>
            button(
              "CSV · " + titles[[4, 8, 10][i]],
              () => run("export", { kind }),
              true,
            ),
          ),
        ),
      ),
    );
  }
  if (view === 15 && manage()) {
    const payment = pick(
      options(
        "approve",
        "pending",
        "decline",
        "duplicate",
        "mismatch",
        "no-wallet",
      ),
      s.scenario.payment,
      null,
      "Payment",
    );
    const gate = pick(
      options("ok", "busy", "unknown", "offline"),
      s.scenario.gate,
      null,
      "Controller",
    );
    main.append(
      card(
        el("h3", L("תרחיש פעיל עד לשינוי", "Scenario until changed")),
        box(
          el("b", L("תשלום", "Payment")),
          payment,
          el("b", L("מדמה בקר", "Controller simulator")),
          gate,
          button(
            L("שמירת תרחיש", "Apply scenario"),
            () => run("scenario", { payment: payment.value, gate: gate.value }),
            true,
          ),
        ),
      ),
    );
    const minutes = el("input");
    minutes.type = "number";
    minutes.min = 1;
    minutes.max = 10080;
    minutes.value = 15;
    main.append(
      card(
        el("h3", L("שעון הניסוי", "Test clock")),
        muted(
          L("קידום ישפיע על כל הכרטיסים", "Time advances for every ticket"),
        ),
        box(
          el("b", L("דקות", "Minutes")),
          minutes,
          ...["advance", "outage"].map((op) =>
            button(
              op === "advance"
                ? L("קידום זמן", "Advance")
                : L("דימוי השבתה", "Simulate outage"),
              () => run(op, { minutes: Number(minutes.value) }),
            ),
          ),
        ),
      ),
    );
    for (const p of s.payments.filter((p) => p.state === "pending"))
      main.append(
        card(
          p.id,
          box(
            ...["approve", "decline", "mismatch"].map((result) =>
              button(words[result], () =>
                run("resolve", { payment: p.id, result }),
              ),
            ),
          ),
        ),
      );
  }
}
function because(fn) {
  const reason = prompt(L("סיבה לפעולה", "Reason"));
  if (reason?.trim().length >= 2) fn(reason);
}
function detail(p) {
  const d = $("dialog");
  const t = s.tickets.find((t) => t.id === p.ticket);
  const events = s.audit.filter(
    (e) => e.subject === p.ticket || e.subject === p.id || e.payment === p.id,
  );
  d.replaceChildren(
    box(
      el("h2", p.config.name),
      button(L("סגירה", "Close"), () => d.close()),
    ),
    label(words[p.state] || p.state),
    el("h3", cash(p.amount) + " · " + p.id),
    muted(p.ticket || "—"),
    el("p", L("החזר מדומה · ", "Simulated refund · ") + cash(p.refunded)),
    table(
      [L("זמן", "Time"), L("פעולה", "Action")],
      events.map((e) => [
        stamp(e.at),
        e.event + " " + (e.command || "") + " " + (e.gate || e.state || ""),
      ]),
    ),
  );
  if (p.receipt) d.append(muted(L("אסמכתה · ", "Receipt · ") + p.receipt));
  if (
    p.state === "verified" &&
    p.amount > p.refunded &&
    t?.state !== "unknown" &&
    !s.disputes.some((x) => x.payment === p.id)
  ) {
    if (manage() || (s.actor.refund && !t?.commands.length)) {
      const amount = el("input");
      amount.type = "number";
      amount.step = ".01";
      amount.value = (p.amount - p.refunded) / 100;
      d.append(
        box(
          amount,
          button(L("זיכוי דמה", "Simulate refund"), () =>
            because((reason) => {
              const v = Math.round(+amount.value * 100);
              if (
                v > 20000 &&
                !confirm(
                  L(
                    "אישור מנהל מדומה מעל ₪200",
                    "Simulate manager approval over ₪200",
                  ),
                )
              )
                return;
              d.close();
              run("refund", {
                payment: p.id,
                amount: v,
                reason,
                confirmed: v > 20000,
              });
            }),
          ),
        ),
      );
    }
    if (manage() && !p.refunded)
      d.append(
        button(L("דיווח מחלוקת", "Dispute"), () =>
          because((reason) => {
            d.close();
            run("dispute", { payment: p.id, reason });
          }),
        ),
      );
  }
  d.showModal();
}
function printPoint(p, image) {
  const c = p.config;
  const n = $("print");
  n.replaceChildren();
  for (const side of c.mode === "metered" ? [0, 1] : [0]) {
    const section = el("section");
    section.append(
      el("b", "WIFIGATE Pay · DEMO"),
      el("h1", c.name),
      el("h2", side ? L("לשלם ולצאת", "Pay & exit") : modes[c.mode]),
      image.cloneNode(),
      el("h2", price(c)),
      el(
        "p",
        c.mode === "metered"
          ? L("חיוב לפי דקה. עד ", "Per minute. Up to ") +
              c.free +
              L(
                " דקות חינם, אחריהן מהדקה הראשונה",
                " free minutes, then from minute one",
              ) +
              (c.cap ? " · " + cash(c.cap) + "/24h" : "")
          : String(c.mode === "timed" ? c.window : c.validity) +
              L(" דקות", " minutes"),
      ),
      el("p", c.phone),
      muted(L("מדבקת בדיקה מקומית בלבד", "Local test sticker only")),
    );
    n.append(section);
  }
  window.print();
}
function settings() {
  const form = el("form", null, "manager-card lab-card");
  form.append(
    el("h3", L("ברירות מחדל לנקודות חדשות", "Defaults for new points")),
    muted(
      L(
        "שינוי הגדרות לא משנה כרטיסים קיימים. אסמכתאות חלות על כל העסקאות החדשות.",
        "Existing tickets keep their terms. Receipts apply to all new purchases.",
      ),
    ),
  );
  const inputs = {};
  for (const [key, heTitle, enTitle, low, high] of [
    ["phone", "טלפון לעזרה", "Help phone"],
    ["validity", "תוקף בדקות", "Validity in minutes", 5, 120],
    ["from", "שעת פתיחה", "Opening hour", 0, 23],
    ["to", "שעת סגירה", "Closing hour", 1, 24],
    ["autoRefund", "זיכוי אוטומטי לכרטיס שלא נוצל", "Refund unused tickets"],
    ["receipts", "אסמכתאות דמה במסך הנהג", "Demo receipts in driver view"],
  ]) {
    const row = el("label", L(heTitle, enTitle), "lab-row");
    const n = el("input");
    n.disabled = !manage();
    const val = s.settings[key];
    if (typeof val === "boolean") {
      n.type = "checkbox";
      n.checked = val;
    } else {
      n.value = val;
      n.required = true;
      if (typeof val === "number") {
        n.type = "number";
        n.min = low;
        n.max = high;
      }
    }
    inputs[key] = n;
    row.append(n);
    form.append(row);
  }
  form.oninput = () => (dirty = true);
  if (manage()) {
    const save = button(L("שמירת הגדרות", "Save settings"), null, true);
    save.type = "submit";
    form.append(save);
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    const body = {};
    for (const [k, n] of Object.entries(inputs))
      body[k] =
        n.type === "checkbox"
          ? n.checked
          : n.type === "number"
            ? +n.value
            : n.value;
    run("settings", body);
  };
  m().append(form);
}
function editor() {
  const p = point(editId) || (!editId ? s.points[0] : null);
  const c = { ...(p ?? s.points[0]).config };
  if (!p) {
    Object.assign(c, s.settings, { name: "" });
    delete c.receipts;
  }
  const choosePoint = pick(
    {
      ...Object.fromEntries(s.points.map((q) => [q.id, q.config.name])),
      ...(manage() ? { new: L("נקודה חדשה", "New point") } : {}),
    },
    p?.id || "new",
    (id) => {
      if (leave()) {
        dirty = false;
        go(3, id);
      } else choosePoint.value = p?.id || "new";
    },
    "Point",
  );
  m().append(choosePoint);
  const form = el("form", null, "manager-card lab-card");
  const fields = el("div", null, "lab-fields");
  const inputs = {};
  const priceNote = el("strong");
  function add(key, caption, type = "number", min, max) {
    const lab = el("label", caption);
    let node;
    if (key === "mode" || key === "target") {
      node = pick(
        key === "mode"
          ? modes
          : options("pulse", "dual", "group", "pair", "toggle"),
        c[key],
        null,
        caption,
      );
    } else {
      node = el("input");
      node.type = type;
      node.required = type !== "checkbox" && key !== "cap";
      if (type === "checkbox") node.checked = c[key];
      else node.value = c[key] ?? "";
      if (min !== undefined) {
        node.min = min;
        node.max = max;
        node.step = key === "window" ? 5 : 1;
      }
    }
    node.name = key;
    node.disabled = !manage() || Boolean(p && ["mode", "target"].includes(key));
    inputs[key] = node;
    lab.append(node);
    fields.append(lab);
  }
  add("name", L("שם הנקודה", "Point name"), "text");
  add("mode", L("מסלול", "Mode"));
  add("target", L("סוג מערכת", "Target"));
  add("phone", L("טלפון עזרה", "Support"), "text");
  for (const [k, h, e, lo, hi] of [
    ["price", "מחיר באגורות", "Price (agorot)", 500, 100000],
    ["validity", "תוקף בדקות", "Validity (min)", 5, 120],
    ["window", "חלון בדקות", "Window (min)", 15, 1440],
    ["hourly", "תעריף שעתי באגורות", "Hourly (agorot)", 100, 10000],
    ["free", "דקות חינם", "Free minutes", 0, 30],
    ["cap", "תקרת 24 שעות באגורות", "24h cap (agorot)", 1, 100000],
    ["exitGrace", "חלון יציאה בדקות", "Exit grace (min)", 5, 30],
    ["maxHours", "שהייה מרבית בשעות", "Max hours", 1, 168],
    ["capacity", "תפוסה", "Capacity", 1, 10000],
    ["dailyLimit", "מכסה יומית בכרטיסים", "Daily ticket limit", 1, 10000],
    ["from", "משעה", "From hour", 0, 23],
    ["to", "עד שעה", "To hour", 1, 24],
  ])
    add(k, L(h, e), "number", lo, hi);
  for (const [k, h, e] of [
    ["controlledExit", "יציאה מבוקרת", "Controlled exit"],
    ["autoRefund", "זיכוי אוטומטי", "Auto refund"],
    ["offAtEnd", "כיבוי בסיום", "OFF at end"],
    ["exitByTicket", "יציאה בכרטיס", "Include exit"],
  ])
    add(k, L(h, e), "checkbox");
  const calculate = el("input");
  calculate.type = "number";
  calculate.value = "135";
  calculate.min = 0;
  const preview = box(
    muted(L("בדיקת שהייה בדקות", "Preview duration (min)")),
    calculate,
    priceNote,
  );
  function collect() {
    const draft = {};
    for (const [key, n] of Object.entries(inputs))
      draft[key] =
        n.type === "checkbox"
          ? n.checked
          : n.type === "number"
            ? n.value === ""
              ? null
              : +n.value
            : n.value;
    return draft;
  }
  function adapt() {
    const q = collect();
    const met = q.mode === "metered";
    const timed = q.mode === "timed";
    const targets = met
      ? ["pulse", "dual", "pair"]
      : timed
        ? ["pulse", "dual", "group", "toggle"]
        : ["pulse", "dual", "group"];
    for (const option of inputs.target.options)
      option.disabled = !targets.includes(option.value);
    if (!targets.includes(q.target))
      q.target = inputs.target.value = targets[0];
    for (const [k, n] of Object.entries(inputs)) {
      const hidden = [
        "hourly",
        "free",
        "cap",
        "exitGrace",
        "maxHours",
        "capacity",
        "controlledExit",
      ].includes(k)
        ? !met
        : k === "window"
          ? !timed
          : k === "validity"
            ? met || timed
            : k === "offAtEnd"
              ? !timed || q.target !== "toggle"
              : k === "exitByTicket"
                ? met || timed || q.target !== "dual"
                : k === "price" || k === "autoRefund"
                  ? met
                  : false;
      n.parentNode.hidden = hidden;
    }
    const duration = Math.max(0, Math.ceil(+calculate.value)),
      cap = q.cap ?? Infinity;
    const cost =
      duration <= q.free
        ? 0
        : Math.floor(duration / 1440) * Math.min(cap, q.hourly * 24) +
          Math.min(cap, Math.ceil(((duration % 1440) * q.hourly) / 60));
    preview.hidden = !met;
    priceNote.textContent = cash(cost < 100 ? 0 : cost);
  }
  fields.oninput = () => {
    dirty = true;
    adapt();
  };
  calculate.oninput = adapt;
  adapt();
  form.append(
    el("h3", L("עריכת תעריף", "Edit tariff")),
    muted(
      L(
        "סוג המערכת והמסלול נקבעים ביצירה. מחיר ומכסות נשמרים בנפרד.",
        "Target and track are set at creation. Amounts are in agorot.",
      ),
    ),
    fields,
    preview,
  );
  form.onsubmit = (e) => {
    e.preventDefault();
    run("save", { point: p?.id, version: p?.version ?? 0, config: collect() });
  };
  if (manage()) {
    const save = button(L("שמירת תעריף", "Save tariff"), null, true);
    save.type = "submit";
    form.append(save);
  }
  m().append(form);
}
$("role").onchange = (e) => {
  if (lock || !leave()) {
    e.target.value = user;
    return;
  }
  user = e.target.value;
  dirty = false;
  view = 0;
  filter = "";
  s = null;
  show("");
  $("nav").replaceChildren();
  m().replaceChildren();
  read();
};
$("mobile").textContent = L("מסך הנהג ↗", "Driver view ↗");
$("mobile").href = he ? "/pay/" : "/pay/?lang=en";
$("lang").textContent = L("EN", "עברית");
$("lang").href = he ? "/?lang=en" : "/";
$("theme").onclick = () => document.body.classList.toggle("night");
read();
setInterval(() => {
  if (
    [0, 5, 6, 15].includes(view) &&
    !m().contains(document.activeElement) &&
    !$("dialog").open
  )
    read();
}, 15000);
