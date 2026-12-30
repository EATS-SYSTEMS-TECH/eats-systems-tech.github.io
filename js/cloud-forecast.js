import { forecast, forecastBounds, forecastDefaults } from "./cloud-forecast-model.js";

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const ils = new Intl.NumberFormat("en-US", { style: "currency", currency: "ILS" });
const count = new Intl.NumberFormat("en-US");
const percent = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1, minimumFractionDigits: 1 });

function artwork(id) {
  const art = make("div", "forecast-art");
  const asset = { sales: "founder-orders.svg", manager: "manager.svg", pay: "pay-secure-card.webp", host: "host.svg" };
  const img = make("img");
  img.alt = "";
  img.width = id === "sales" ? 440 : id === "pay" ? 640 : 276;
  img.height = id === "pay" ? 480 : 150;
  img.src = "/assets/img/dashboard/" + asset[id] + (id === "sales" || id === "pay" ? "" : "?v=20261219blue1");
  art.append(img);
  return art;
}

// The forecast stays local to a single workspace session and never imports report values.
export function createCloudForecast(language) {
  const t = (he, en) => language === "he" ? he : en;
  const root = make("section", "cloud-forecast");
  root.setAttribute("aria-label", t("מחשבון רווחיות צפויה", "Profitability calculator"));
  const inputs = {};
  const displays = {};
  const figures = {};
  const optionalCosts = ["managerCost", "payCost", "hostCost", "extra"];

  function value(key) {
    const amount = make("bdi");
    amount.dir = "ltr";
    amount.dataset.forecast = key;
    figures[key] = amount;
    return amount;
  }

  function field(name, caption, unit = "", type = "number") {
    const label = make("label", "forecast-field");
    const text = make("span", "forecast-caption", caption);
    const input = make("input");
    const [min, max, step] = forecastBounds[name];
    Object.assign(input, { name, type, min, step, dir: "ltr", autocomplete: "off" });
    if (max !== null) input.max = max;
    const box = make("span", "forecast-entry");
    if (type === "range") {
      displays[name] = make("bdi");
      text.append(" ", displays[name]);
      box.classList.add("forecast-range");
    } else {
      input.inputMode = step === 1 ? "numeric" : "decimal";
      if (optionalCosts.includes(name)) input.placeholder = "0";
      input.required = !optionalCosts.includes(name) && name !== "unitCost";
    }
    box.append(input);
    if (unit) box.append(make("bdi", "forecast-unit", unit));
    input.addEventListener("input", update);
    label.append(text, box);
    inputs[name] = input;
    return label;
  }

  function metric(caption, key, className = "") {
    const line = make("div", className);
    const amount = make("dd");
    amount.append(value(key));
    line.append(make("dt", "", caption), amount);
    return line;
  }

  const summary = make("dl", "forecast-summary");
  summary.setAttribute("aria-live", "polite");
  summary.setAttribute("aria-atomic", "true");
  summary.append(
    metric(t("סה״כ רווח חודשי צפוי", "Total monthly profit"), "profit", "forecast-primary"),
    metric(t("סה״כ הכנסות", "Total revenue"), "total"),
    metric(t("סה״כ עלויות", "Total costs"), "total-cost"),
    metric(t("שיעור רווח", "Profit margin"), "gross-margin"),
  );
  const reset = make("button", "forecast-reset", t("איפוס תרחיש", "Reset scenario"));
  reset.type = "button";
  reset.addEventListener("click", restore);
  const note = make("div", "forecast-note");
  note.append(make("p", "", t("תחזית ל־30 יום בדולר, לפני מס. עלויות נוספות שלא הוזנו מחושבות כאפס.",
    "30-day estimate in USD before tax. Unentered additional costs count as zero.")), reset);
  const error = make("p", "forecast-error");
  error.id = "forecast-error";
  error.setAttribute("role", "alert");
  error.hidden = true;

  const streams = make("div", "forecast-streams");
  const costs = t("עלויות נוספות לחודש", "Other monthly costs");
  function product(id, title, subtitle, ...fields) {
    const card = make("section", "forecast-product founder-panel");
    card.dataset.stream = id;
    const header = make("header");
    const h = make("h3", "", title);
    h.id = "forecast-" + id;
    h.dir = "auto";
    const caption = make("p");
    caption.append(subtitle);
    header.append(artwork(id), h, caption);
    card.setAttribute("aria-labelledby", h.id);
    const controls = make("div", "forecast-fields");
    controls.append(...fields);
    for (const input of controls.querySelectorAll("input")) {
      if (optionalCosts.includes(input.name)) input.setAttribute("aria-label", title + " · " + costs + " (USD)");
    }
    const results = make("dl", "forecast-numbers");
    results.append(
      metric(t("הכנסות", "Revenue"), id === "pay" ? "pay-usd" : id),
      metric(t("עלויות ישירות", "Direct costs"), id + "-cost"),
      metric(t("רווח צפוי", "Expected profit"), id + "-profit", "forecast-contribution"),
    );
    card.append(header, controls, results);
    streams.append(card);
  }

  product("sales", t("מכירות", "Sales"), t("מכירת בקרים בחנות", "Hardware sold in the shop"),
    field("sales", t("בקרים שנמכרו בחודש", "Units sold per month")),
    field("price", t("מחיר מכירה ממוצע לבקר", "Average selling price per unit"), "$"),
    field("unitCost", t("עלות ממוצעת לבקר", "Average cost per unit"), "$"));
  inputs.unitCost.placeholder = t("למלא כשיש מכירות", "Required with sales");

  const planField = make("label", "forecast-field");
  const plan = make("select");
  plan.name = "plan";
  plan.add(new Option(t("מחירון · $2.49 לחודש", "List price · $2.49/month"), "current"));
  plan.add(new Option(t("מחיר חודשי מותאם", "Custom monthly price"), "monthly"));
  plan.add(new Option(t("תשלום שנתי מראש", "Annual prepayment"), "annual"));
  plan.addEventListener("change", update);
  planField.append(make("span", "forecast-caption", t("תמחור לבקר", "Pricing per controller")), plan);
  const pricing = make("div", "forecast-pricing");
  const monthly = field("monthly", t("מחיר חודשי לבקר", "Monthly price per controller"), "$");
  const annual = field("annual", t("מחיר שנתי לבקר", "Annual price per controller"), "$");
  const prepaid = make("p", "forecast-prepaid");
  prepaid.append(t("תקבול שנתי מראש ", "Annual payment "), value("prepaid"));
  const comparison = make("p", "forecast-comparison");
  comparison.append(t("שינוי חודשי מהמחירון ", "Monthly change vs list "), value("difference"));
  pricing.append(planField, monthly, annual, prepaid, comparison);
  const managerInfo = make("span");
  managerInfo.append(t("יחידות לחיוב · ", "Billable units · "), value("manager-units"));
  product("manager", "MANAGER", managerInfo,
    field("manager", t("פריטים בניהול, כולל זוגות", "Managed items including pairs")), pricing, field("managerCost", costs, "$"));

  const payInfo = make("span");
  payInfo.append(t("כרטיסים ושהיות · ", "Tickets and stays · "), value("pay"));
  product("pay", "PAY", payInfo,
    field("pay", t("כמות לחיוב · ₪0.50 ליחידה", "Billable units · ₪0.50 each")),
    field("fx", t("שקלים לדולר", "Shekels per dollar"), "₪"), field("payCost", costs, "$"));

  const rate = make("div", "forecast-field");
  rate.append(make("span", "forecast-caption", t("מחיר ממוצע לבקר", "Average controller price")));
  const average = make("span", "forecast-rate");
  average.append(value("host-rate"), make("span", "", t("לפי מדרגות", "Tiered rate")));
  rate.append(average);
  product("host", "HOST", t("מנוי לאירוח וניהול גישה", "Guest access subscriptions"),
    field("host", t("בקרים לחיוב", "Billable controllers")),
    rate, field("hostCost", costs, "$"));

  const processing = make("section", "forecast-settings founder-panel");
  const processingInfo = make("p", "forecast-shared");
  processingInfo.append(t("הערכה זמנית עד לקבלת התעריף מחברת הסליקה. העלות הצפויה היא ", "Provisional estimate until the card processor confirms its rates. Expected cost is "),
    value("processing"), t(" לחודש, והיא כלולה בעלויות הישירות של המכירות, Manager ו־Host.", " per month, included in the direct costs of Sales, Manager and Host."));
  const processingFields = make("div", "forecast-settings-fields");
  processingFields.append(
    field("customers", t("לקוחות משלמים", "Paying customers")),
    field("feePercent", t("עמלה באחוזים", "Percentage fee"), "%"),
    field("feeFixed", t("עמלה קבועה לחיוב", "Fixed fee per charge"), "$"),
  );
  processing.append(make("h3", "", t("עמלות סליקה · הערכה", "Card processing fees · estimate")), processingInfo, processingFields);

  const settings = make("section", "forecast-settings founder-panel");
  const sharedInfo = make("p", "forecast-shared");
  sharedInfo.append(t("מסך הרווחים מנכים ", "The total deducts "),
    value("shared"), t(" לתשתית משותפת ואת ההוצאות הנוספות שהוזנו כאן. כל הוצאה מנוכה פעם אחת.", " for shared infrastructure and any other shared costs below, once."));
  const settingsFields = make("div", "forecast-settings-fields");
  settingsFields.append(
    field("extra", t("הוצאות משותפות נוספות לחודש", "Other shared monthly costs"), "$"),
    field("dual", t("פריטי Manager עם שני בקרים", "Manager items with two controllers"), "", "range"),
    field("margin", t("יעד שיעור הרווח", "Target profit margin"), "", "range"),
  );
  const pricingRule = make("p", "forecast-shared");
  pricingRule.textContent = t("כל בקר נספר פעם אחת. ב־Manager הזינו פיקוד כפול כפריט אחד וקבעו את אחוז הזוגות. כל זוג מחויב כשני בקרים. ב־Host הזינו את מספר הבקרים ישירות.",
    "Each controller counts once. In Manager, enter each Dual Control pair as one item and set the share of pairs. Each pair bills as two controllers. In Host, enter the controller count directly.");
  const gap = make("p", "forecast-gap");
  const gapText = make("span");
  gap.append(gapText, " ", value("total-left"));
  settings.append(make("h3", "", t("הוצאות משותפות ויעד רווח", "Shared costs and target margin")), sharedInfo, settingsFields, pricingRule, gap);

  const method = make("details", "forecast-method founder-panel");
  const breakdown = make("dl", "forecast-breakdown");
  breakdown.append(
    metric(t("בקרי Manager מקוונים", "Online Manager controllers"), "controllers"),
    metric(t("בקשות במנוחה", "Idle requests"), "requests"),
    metric(t("דמי בקשות", "Request fees"), "fees"),
    metric(t("עלות Redis", "Redis cost"), "redis"),
    metric(t("עמלות סליקה", "Card processing fees"), "fee-total"),
    metric(t("תקרת עלות כוללת ליעד", "Total cost ceiling at target"), "ceiling"),
  );
  method.append(make("summary", "", t("איך מחושבת התחזית?", "How is this calculated?")), breakdown);
  for (const line of [
    t("זהו תרחיש מקומי בלבד. הוא מניח חשבון פעיל אחד בכל שירות. הנתונים אינם משנים מחירים ללקוחות ואינם כוללים את חיובי הדוח החודשי.",
      "This local scenario assumes one active account per service. It does not change customer prices or import monthly report charges."),
    t("במכירות מזינים מחיר ממוצע אחרי הנחות ולפני מס. מחיר הדוגמה הוא של Private Home. בעלות לבקר יש לכלול ייצור, משלוח ועמלות מכירה על חשבוננו. עמלות הסליקה מחושבות בנפרד.",
      "Use the average selling price after discounts and before tax. The example uses Private Home. Include manufacturing, shipping and sales commissions we pay in unit cost. Card processing is calculated separately."),
    t("ב־Manager כל בקר הוא יחידת חיוב אחת, עם מינימום של יחידה אחת למנוי פעיל. מספר הזוגות מעוגל למספר השלם הקרוב. תשלום שנתי מחולק ל־12. לכל בקר פיזי מחושבות 86,400 בקשות בחודש במחיר $1.15 למיליון. העלויות הישירות כוללות גם Redis.",
      "Manager bills each controller once, with a one-unit minimum per active account. The estimated number of pairs is rounded to the nearest whole pair. Annual payments are spread over 12 months. Direct costs include Redis and 86,400 requests per physical controller at $1.15 per million."),
    t("עמלת הסליקה היא אחוז מהסכום ועוד סכום קבוע לכל חיוב. מחושבים חיוב אחד לכל בקר שנמכר וחיוב חודשי אחד לכל לקוח משלם, ל־Manager ול־Host יחד. העמלה החודשית מתחלקת ביניהם לפי ההכנסות. ב־Pay העסק נושא בעמלות הסליקה שלו, ולכן הן לא נכללות.",
      "Processing is a percentage of the amount plus a fixed fee per charge: one charge per unit sold and one monthly charge per paying customer for Manager and Host together, split between them by revenue. In Pay each business bears its own processing fees, so they are excluded."),
    t("ב־Pay המחיר הוא ₪0.50 לכרטיס או לשהייה, עם מינימום של $4.90 לחשבון. ההכנסה מומרת לדולר לפי השער שהוזן.",
      "Pay charges ₪0.50 per billable ticket or stay, with a $4.90 account minimum. Revenue is converted to USD at the entered rate."),
    t("ב־Host המחיר הוא $6 לכל אחד מ־14 הבקרים הראשונים, $5 לבקרים 15–49 ו־$4 מהבקר ה־50. המינימום לחשבון הוא $6.",
      "Host charges $6 each for controllers 1–14, $5 each for 15–49 and $4 from the 50th. The account minimum is $6."),
    t("אומדן התשתית המשותפת כולל איזון עומסים והגנת רשת ל־720 שעות. הוסיפו עלויות מחשוב, נתונים ותמיכה רק אם טרם נכללו בהוצאות.",
      "Shared infrastructure includes load balancing and network protection for 720 hours. Add compute, data and support costs only if not already included."),
  ]) method.append(make("p", "", line));
  root.append(summary, note, error, streams, processing, settings, method);

  function display(key, amount, format = usd, signed = false) {
    const el = figures[key];
    el.textContent = format.format(amount);
    if (signed) el.classList.toggle("is-loss", amount < 0);
  }

  function update() {
    const values = { plan: plan.value };
    monthly.hidden = plan.value !== "monthly";
    inputs.monthly.disabled = monthly.hidden;
    annual.hidden = plan.value !== "annual";
    inputs.annual.disabled = annual.hidden;
    comparison.hidden = plan.value === "current";
    prepaid.hidden = plan.value !== "annual";
    inputs.unitCost.required = inputs.sales.valueAsNumber > 0;
    for (const [key, input] of Object.entries(inputs)) {
      const empty = input.value === "" && !input.validity.badInput;
      if (displays[key]) displays[key].textContent = input.value + "%";
      values[key] = empty && optionalCosts.includes(key) ? 0
        : empty && key === "unitCost" ? null : input.valueAsNumber;
      if (forecastBounds[key][1] === null) {
        input.setCustomValidity(!empty && !Number.isSafeInteger(values[key])
          ? t("הזינו מספר שלם שניתן לחשב במדויק.", "Enter a whole number that can be represented exactly.") : "");
      }
      input.setAttribute("aria-invalid", String(!input.validity.valid));
      if (input.validity.valid) input.removeAttribute("aria-describedby");
      else input.setAttribute("aria-describedby", error.id);
    }
    const result = forecast(values);
    error.hidden = Boolean(result);
    if (!result) {
      error.textContent = inputs.unitCost.validity.valueMissing
        ? t("יש מכירות בתרחיש. הזינו את העלות הממוצעת לבקר כדי לחשב רווח.", "Enter a unit cost to calculate profit on hardware sales.")
        : t("בדקו את השדות המסומנים לפני חישוב הרווח.", "Check the highlighted fields before calculating profit.");
      for (const el of Object.values(figures)) {
        el.textContent = "—";
        el.classList.remove("is-loss");
      }
      gap.hidden = true;
      return;
    }
    error.textContent = "";
    for (const [id, revenue] of Object.entries({
      sales: result.salesUsd, manager: result.managerUsd, pay: result.payUsd, host: result.hostUsd,
    })) {
      display(id === "pay" ? "pay-usd" : id, revenue);
      display(id + "-cost", result.costs[id]);
      display(id + "-profit", result.contributions[id], usd, true);
    }
    display("pay", result.payIls, ils);
    figures["host-rate"].textContent = values.host ? usd.format(result.hostUsd / values.host) : "—";
    average.lastChild.textContent = values.host ? t("לפי מדרגות", "Tiered rate") : t("מינימום $6", "$6 minimum");
    display("difference", result.managerUsd - result.published, usd, true);
    if (!prepaid.hidden) display("prepaid", result.prepaid);
    display("total", result.revenue);
    display("total-cost", result.totalCost);
    display("profit", result.profit, usd, true);
    figures["gross-margin"].textContent = percent.format(result.grossMargin) + "%";
    display("manager-units", result.charged, count);
    display("controllers", result.physical, count);
    display("requests", result.requests, count);
    for (const key of ["fees", "redis", "shared", "ceiling", "processing"]) display(key, result[key]);
    display("fee-total", result.processing);
    const remaining = Math.round(result.remaining * 100) / 100;
    gap.hidden = false;
    gap.classList.toggle("is-loss", remaining < 0);
    gapText.textContent = remaining < 0
      ? t("להשגת היעד יש לצמצם את העלויות ב־", "Cost reduction needed to meet target")
      : t("אפשר להוסיף להוצאות ועדיין לעמוד ביעד", "Budget left at target margin");
    display("total-left", Math.abs(remaining));
  }

  function restore() {
    plan.value = forecastDefaults.plan;
    for (const [key, input] of Object.entries(inputs)) {
      input.value = optionalCosts.includes(key) ? "" : forecastDefaults[key] ?? "";
    }
    update();
  }
  restore();
  return root;
}
