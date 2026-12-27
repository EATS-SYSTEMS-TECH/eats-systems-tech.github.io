import { getCloudProfitability } from "./api/index.js";
import { createCloudForecast } from "./cloud-forecast.js";

function node(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text != null) el.textContent = text;
  return el;
}

function action(text, handler) {
  const el = node("button", "", text);
  el.type = "button";
  el.addEventListener("click", handler);
  return el;
}

const productOrder = ["manager", "host", "pay", "shop", "core", "ota", "factory", "shared"];
const present = value => Number.isFinite(value);

// This optional export can be in another currency and never replaces accounting values.
function billingExport(data) {
  const bill = data.billing;
  return bill?.source === "google-cloud" && typeof bill.currency === "string" && /^[A-Z]{3}$/.test(bill.currency) &&
    present(Date.parse(bill.asOf)) && present(bill.netCost) ? bill : null;
}

// No financial values come from the page, account profile or pricing calculator.
// A server-provided projection is independent of recognized revenue and profit.
export function createCloudProfitability({ root, user, language }) {
  const t = (he, en) => language === "he" ? he : en;
  const names = {
    manager: "Manager", host: "Host", pay: "Pay · Duration Pay", shop: t("חנות", "Shop"),
    core: t("שירותי ליבה", "Core"), ota: "FOTA", factory: t("מפעל", "Factory"),
    shared: t("תשתית משותפת", "Shared infrastructure"),
  };
  const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
  const smallCost = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 6 });
  const number = new Intl.NumberFormat(language);
  const percent = new Intl.NumberFormat(language, { maximumFractionDigits: 1 });
  const date = new Intl.DateTimeFormat(language, {
    timeZone: "UTC", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
  const monthLabel = new Intl.DateTimeFormat(language, { timeZone: "UTC", month: "long", year: "numeric" });
  const month = node("select");
  const today = new Date();
  for (let offset = 0; offset < 12; offset++) {
    const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - offset, 1));
    month.add(new Option(monthLabel.format(start), start.toISOString().slice(0, 7)));
  }
  const period = node("label", "cloud-period", t("חודש", "Month"));
  period.append(month);
  const refresh = action(t("רענון", "Refresh"), load);
  refresh.dataset.action = "refresh";
  month.addEventListener("change", load);

  const toolbar = node("div", "cloud-tools founder-panel founder-toolbar");
  const picker = node("div", "cloud-picker");
  const stamp = node("div", "cloud-stamp");
  picker.append(period, refresh);
  toolbar.append(picker, stamp);
  const status = node("div", "cloud-status");
  status.setAttribute("role", "status");
  const report = node("section", "cloud-report founder-panel");
  const heading = node("div", "cloud-heading");
  const title = node("h2", "", t("לפי מוצר", "By product"));
  const modes = node("div", "cloud-modes");
  modes.setAttribute("role", "group");
  modes.setAttribute("aria-label", t("מדדים", "Metrics"));
  const financials = action(t("עלויות ורווחיות", "Costs & profitability"), () => render("financials"));
  const traffic = action(t("עומסים", "Traffic"), () => render("traffic"));
  modes.append(financials, traffic);
  heading.append(title, modes);
  const content = node("div", "cloud-content");
  content.setAttribute("aria-live", "polite");
  report.append(heading, content);
  report.hidden = true;
  root.className = "cloud-admin";
  root.hidden = false;
  root.setAttribute("aria-label", document.querySelector("#platform-title").textContent);
  const views = node("div", "cloud-views");
  views.setAttribute("role", "group");
  views.setAttribute("aria-label", root.getAttribute("aria-label"));
  const actuals = action(t("דוח חודשי", "Monthly report"), () => selectView(false));
  const forecast = action(t("מחשבון רווחיות צפויה", "Profitability calculator"), () => selectView(true));
  const history = node("div", "cloud-history");
  history.append(toolbar, status, report);
  const calculator = createCloudForecast(language);
  let requested = false;
  views.append(forecast, actuals);
  root.replaceChildren(views, calculator, history);
  function selectView(showCalculator) {
    history.hidden = showCalculator;
    calculator.hidden = !showCalculator;
    actuals.setAttribute("aria-pressed", String(!showCalculator));
    forecast.setAttribute("aria-pressed", String(showCalculator));
    if (!showCalculator && !requested) {
      requested = true;
      void load();
    }
  }
  selectView(true);

  const missing = t("אין נתון", "Unavailable");
  let mode = "financials", snapshot, pending;

  function cell(target, label, value, format, note, accent) {
    const item = node("td");
    const mobileLabel = node("span", "cloud-label", label);
    mobileLabel.setAttribute("aria-hidden", "true");
    const container = node("div", "cloud-value");
    if (!present(value)) {
      const blank = node("span", "cloud-none", "—");
      blank.setAttribute("aria-label", missing);
      container.append(blank);
    } else {
      const amount = node("bdi", accent, format(value));
      amount.dir = "ltr";
      container.append(amount);
      if (note) container.append(note);
    }
    item.append(mobileLabel, container);
    target.append(item);
  }

  function render(next) {
    if (!snapshot) return;
    mode = next;
    const isLoad = mode === "traffic";
    const bill = !isLoad && billingExport(snapshot);
    const net = bill && new Intl.NumberFormat("en-US", { style: "currency", currency: bill.currency, maximumFractionDigits: 6 });
    financials.setAttribute("aria-pressed", String(!isLoad));
    traffic.setAttribute("aria-pressed", String(isLoad));
    const columns = isLoad
      ? [t("בקשות", "Requests"), t("שיא בקשות בשעה", "Peak requests per hour"), t("שגיאות שרת (5xx)", "Server errors (5xx)")]
      : [t("עלות בדולר", "Cost in USD"), t("הכנסה נטו", "Net revenue"), t("רווח גולמי", "Gross profit"),
        t("שיעור רווח גולמי", "Gross margin"), t("צפי מנויים לחודש מלא", "Full-month subscription estimate")];
    if (bill) columns.push(t("חיוב ענן זמני", "Provisional cloud bill") + " (" + bill.currency + ")");
    const table = node("table", isLoad ? "cloud-load" : "cloud-finance");
    table.setAttribute("aria-label", isLoad ? traffic.textContent : financials.textContent);
    const row = table.createTHead().insertRow();
    for (const column of [t("מוצר", "Product"), ...columns]) {
      const field = node("th", "", column);
      field.scope = "col";
      row.append(field);
    }
    const body = table.createTBody();
    const max = Math.max(0, ...snapshot.products.map(item => present(item.requests) ? item.requests : 0));
    for (const product of productOrder) {
      const item = snapshot.products.find(entry => entry.product === product);
      if (!item) continue;
      const tr = body.insertRow();
      tr.dataset.product = product;
      const label = node("th");
      label.scope = "row";
      label.append(node("bdi", "", names[product]));
      tr.append(label);
      if (isLoad) {
        let bar;
        if (max && item.requests > 0) {
          bar = node("meter");
          bar.setAttribute("aria-hidden", "true");
          bar.max = max;
          bar.value = item.requests;
        }
        cell(tr, columns[0], item.requests, number.format, bar);
        cell(tr, columns[1], item.peakHourlyRequests, number.format);
        cell(tr, columns[2], item.serverErrors, number.format, null, item.serverErrors > 0 ? "cloud-negative" : "");
      } else {
        const actual = item.costBasis === "actual";
        const estimated = item.costBasis === "estimate";
        const basis = node("small", actual ? "cloud-actual" : "cloud-estimate",
          actual ? t("בפועל", "Actual") : t("אומדן חלקי", "Partial estimate"));
        const verified = actual && present(item.costUsd) && present(item.revenueUsd);
        const tone = n => n < 0 ? "cloud-negative" : n > 0 ? "cloud-positive" : "";
        cell(tr, columns[0], actual || estimated ? item.costUsd : null, smallCost.format, basis);
        cell(tr, columns[1], item.revenueUsd, money.format);
        cell(tr, columns[2], verified ? item.grossProfitUsd : null, money.format, null, tone(item.grossProfitUsd));
        cell(tr, columns[3], verified && item.revenueUsd > 0 ? item.grossMarginPct : null,
          value => percent.format(value) + "%", null, tone(item.grossMarginPct));
        cell(tr, columns[4], item.projectedMonthlyRevenueUsd, money.format);
        if (bill) cell(tr, columns[5], item.billedCloudCost, net.format);
      }
    }
    const foot = node("footer");
    foot.append(node("span", "", t("— אין נתון", "— Unavailable")));
    const notes = node("div");
    notes.append(node("p", "", isLoad
      ? t("הפסים מציגים את מספר הבקשות ביחס למוצר עם מספר הבקשות הגבוה ביותר.", "Bars show request counts relative to the largest row.")
      : t("ההכנסות והרווח בדולרים, לפני מס. צפי המנויים אינו נכלל בהכנסות או ברווח. אומדן הענן כולל זמן ריצה ובקשות לפי מחירון Cloud Run. בשירות משותף האומדן מתחלק לפי מספר הבקשות. עלות Redis משויכת ל־Manager ועלויות איזון עומסים והגנת רשת לתשתית המשותפת, לפי השעות שחלפו.",
          "Revenue and profit in USD before tax. Subscription estimates do not count towards revenue or profit. Cloud estimates use Cloud Run list rates for billable time and requests, allocated by request count on mixed services. Hourly costs include Redis for Manager and load balancing and network protection under shared infrastructure.")));
    const attribution = snapshot.attributionFrom
      ? t("שיוך בקשות בשירות המשותף החל ב־", "Product attribution on the shared service starts at ") + timestamp(snapshot.attributionFrom) + " UTC. "
      : t("אין נתוני שיוך לשירות המשותף בחודש הזה. ", "No shared-service breakdown is available for this month. ");
    notes.append(node("p", "", attribution + t("בקשות מוקדמות או לא מזוהות נכללות בתשתית המשותפת. המדידה כוללת שעות מלאות בלבד.", "Earlier or unclassified requests stay under shared infrastructure. Only complete hours are measured.")));
    foot.append(notes);
    content.replaceChildren();
    if (bill) {
      const line = node("div", "cloud-billing");
      const amount = node("bdi", "", net.format(bill.netCost) + " " + bill.currency);
      amount.dir = "ltr";
      const asOf = node("bdi", "", timestamp(bill.asOf) + " UTC");
      line.append(node("strong", "", t("חיוב זמני ב־Google Cloud אחרי זיכויים", "Provisional Google Cloud bill after credits")),
        amount, asOf, node("p", "", t(
          "לפי חודש השימוש ב־UTC. ייתכנו חיובים שטרם התקבלו. עלויות ללא שיוך מופיעות בתשתית המשותפת. החיוב מוצג בנפרד ואינו מתווסף לאומדן או לחישוב הרווח.",
          "By UTC usage month. Some charges may still be missing. Unallocated costs appear under shared infrastructure. This bill is separate from the estimate and excluded from profit calculations.",
        )));
      content.append(line);
    }
    content.append(table, foot);
    report.hidden = false;
  }

  function timestamp(value) {
    const stamp = value && Date.parse(value);
    return present(stamp) ? date.format(stamp) : missing;
  }

  async function load() {
    pending?.abort();
    pending = new AbortController();
    const { signal } = pending;
    const selected = month.value;
    snapshot = undefined;
    report.hidden = true;
    content.replaceChildren();
    stamp.replaceChildren();
    status.textContent = t("טוען נתונים…", "Loading report…");
    refresh.disabled = true;
    try {
      const data = await getCloudProfitability(user, selected, signal);
      if (signal.aborted) return;
      if (data?.month !== selected || data.currency !== "USD" || !Array.isArray(data.products)) throw new Error("cloud-report-invalid");
      const updated = node("span", "", t("עדכון אחרון", "Last observation") + " · " + timestamp(data.observedAt));
      const coverage = node("span", "", t("תקופת המדידה", "Coverage") + " · " + timestamp(data.from) + " – " + timestamp(data.through));
      stamp.append(updated, coverage, node("bdi", "", "UTC"));
      const anyMetrics = billingExport(data) || data.products.some(item => productOrder.includes(item.product) &&
        [item.requests, item.serverErrors, item.peakHourlyRequests, item.costUsd, item.revenueUsd, item.projectedMonthlyRevenueUsd].some(present));
      if (!anyMetrics) {
        status.textContent = t("אין עדיין נתונים לחודש הנבחר.", "No data for this month yet.");
        return;
      }
      snapshot = data;
      status.textContent = data.partial ? t("הדוח חלקי. מדדים שעדיין לא התקבלו מסומנים בקו.", "Partial report. A dash marks unavailable metrics.") : "";
      render(mode);
    } catch (error) {
      if (signal.aborted) return;
      status.textContent = [401, 403].includes(error.status)
        ? t("אין גישה לנתוני הענן. יש לבדוק את הרשאות החשבון.", "Cloud data access denied. Check account permissions.")
        : t("הדוח אינו זמין כרגע. אפשר לנסות לרענן.", "The report is unavailable. Try refreshing.");
    } finally {
      if (!signal.aborted) refresh.disabled = false;
    }
  }

  return {
    close() {
      pending?.abort();
      snapshot = undefined;
      root.replaceChildren();
      root.hidden = true;
    },
  };
}
