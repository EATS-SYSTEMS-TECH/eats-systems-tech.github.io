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
const percent = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2, minimumFractionDigits: 1 });

// The scenario has no network, storage or dependency on the selected report month.
export function createCloudForecast(language) {
  const t = (he, en) => language === "he" ? he : en;
  const root = make("section", "cloud-forecast");
  root.setAttribute("aria-labelledby", "cloud-forecast-title");
  const title = make("h2", "", t("מחשבון רווחיות צפויה", "Profitability calculator"));
  title.id = "cloud-forecast-title";
  const header = make("header", "forecast-intro");
  const intro = make("div");
  intro.append(title, make("p", "", t(
    "תרחיש מקומי ל־30 יום, לפני מס. חשבון פעיל אחד לכל מוצר, כולל מינימום חודשי וללא תוספות. השינויים כאן אינם משפיעים על מחירון הלקוחות.",
    "Local 30-day scenario before tax. One active account per product, including minimums and excluding add-ons. Changes here do not affect customer pricing.",
  )));
  const reset = make("button", "", t("איפוס תרחיש", "Reset scenario"));
  reset.type = "button";
  header.append(intro, reset);

  const controls = make("div", "forecast-controls founder-panel");
  const results = make("section", "forecast-results founder-panel");
  const error = make("p", "cloud-negative");
  error.setAttribute("role", "alert");
  error.hidden = true;
  const inputs = {};
  const displays = {};
  function field(name, caption, type = "number") {
    const label = make("label", "forecast-field");
    const text = make("span", "", caption);
    const input = make("input");
    const [min, max, step] = forecastBounds[name];
    Object.assign(input, { name, type, min, max, step, dir: "ltr", autocomplete: "off" });
    if (type === "range") {
      displays[name] = make("bdi");
      text.append(" ", displays[name]);
    } else input.inputMode = step === 1 ? "numeric" : "decimal";
    input.required = name !== "extra";
    input.addEventListener("input", update);
    label.append(text, input);
    inputs[name] = input;
    return label;
  }

  const customer = make("div", "forecast-fields");
  customer.append(
    field("manager", t("מערכות לחיוב ב־Manager", "Billable Manager systems")),
    field("host", t("בקרים ב־Host (עד 500)", "Host controllers (up to 500)")),
    field("pay", t("כרטיסים ושהיות לחיוב ב־Pay", "Billable Pay tickets and stays")),
    field("fx", t("שקלים לדולר בתרחיש", "Scenario exchange rate (ILS per USD)")),
    field("margin", t("יעד רווח גולמי", "Gross margin target"), "range"),
    field("dual", t("מערכות Manager עם שני בקרים", "Two-controller Manager systems"), "range"),
  );
  const planGroup = make("fieldset", "forecast-plans");
  planGroup.append(make("legend", "", t("מחיר Manager למערכת", "Manager price per system")));
  const options = [
    ["current", t("מחירון נוכחי", "Current list price")],
    ["monthly", t("תרחיש חודשי", "Monthly scenario")],
    ["annual", t("תרחיש שנתי מראש", "Annual prepayment scenario")],
  ];
  const radios = {};
  for (const [id, caption] of options) {
    const line = make("div", "forecast-plan");
    const select = make("label");
    const radio = make("input");
    Object.assign(radio, { name: "forecast-plan", value: id, type: "radio" });
    radio.addEventListener("change", update);
    radios[id] = radio;
    select.append(radio, caption);
    line.append(select);
    if (id === "current") {
      const price = make("span");
      price.append(make("bdi", "", "$1.90"), t(" לחודש", " per month"));
      line.append(price);
    } else {
      line.append(field(id, id === "annual" ? t("דולר לשנה", "USD per year") : t("דולר לחודש", "USD per month")));
    }
    planGroup.append(line);
  }
  controls.append(make("h3", "", t("היקף המכירות", "Sales volume")), customer, planGroup, error);
  const table = make("table");
  const row = table.createTHead().insertRow();
  for (const heading of [t("מוצר", "Product"), t("הכנסה חודשית", "Monthly revenue"), t("תקרת עלות ישירה", "Direct cost ceiling")]) {
    const th = make("th", "", heading);
    th.scope = "col";
    row.append(th);
  }
  const figures = {};
  function value(name) {
    const el = make("bdi");
    el.dir = "ltr";
    el.dataset.forecast = name;
    figures[name] = el;
    return el;
  }
  const body = table.createTBody();
  for (const [id, name] of [["manager", "Manager"], ["host", "Host"], ["pay", "Pay"], ["total", t("סה״כ בדולר", "Total in USD")]]) {
    const next = (id === "total" ? table.createTFoot() : body).insertRow();
    const product = make("th", "", name);
    product.scope = "row";
    next.append(product);
    next.insertCell().append(value(id));
    next.insertCell().append(value(id + "-limit"));
  }
  const comparison = make("p", "forecast-comparison");
  const prepaid = make("p", "forecast-prepaid");
  prepaid.append(t("תקבול שנתי מראש ב־Manager", "Manager annual cash upfront"), " · ", value("prepaid"),
    t(". בטבלה נכלל רק החלק של חודש אחד.", ". The table includes one month’s share."));
  const details = make("dl", "forecast-breakdown");
  function entry(caption, name) {
    const line = make("div");
    const amount = make("dd");
    amount.append(value(name));
    line.append(make("dt", "", caption), amount);
    details.append(line);
  }
  entry(t("בקרי Manager מקוונים", "Online Manager controllers"), "controllers");
  entry(t("בקשות במנוחה", "Idle requests"), "requests");
  entry(t("דמי בקשות", "Request fees"), "fees");
  entry(t("Redis עבור Manager", "Manager Redis"), "redis");
  entry(t("תשתית משותפת", "Shared infrastructure"), "shared");
  const limits = make("div", "forecast-limits");
  const captions = {};
  for (const name of ["manager-left", "total-left"]) {
    const cell = make("div");
    captions[name] = make("span");
    cell.append(captions[name], value(name));
    limits.append(cell);
  }
  const summary = make("div", "forecast-summary");
  summary.setAttribute("aria-live", "polite");
  const remainingCosts = field("extra", t("עלויות ישירות נוספות לחודש בדולר", "Other direct monthly costs in USD"));
  inputs.extra.placeholder = t("לא חובה", "Optional");
  inputs.extra.setAttribute("aria-describedby", "forecast-extra-hint");
  const hint = make("p", "", t(
    "כללו מחשוב, מסד נתונים, תעבורה, תמיכה וסליקה. השאירו בחוץ את דמי הבקשות, Redis והתשתית המשותפת שכבר נוכו.",
    "Include compute, database, network traffic, support and processing fees. Exclude the request fees, Redis and shared infrastructure already deducted.",
  ));
  hint.id = "forecast-extra-hint";
  const numbers = make("div", "forecast-numbers");
  numbers.append(table, comparison, prepaid, details, make("p", "forecast-baseline",
    t("תקציב לפני העלויות הנוספות", "Budget before other direct costs")), limits);
  results.append(make("h3", "", t("תחזית חודשית", "Monthly forecast")), numbers, remainingCosts, hint, summary);
  const assumptions = make("details", "forecast-method");
  assumptions.append(make("summary", "", t("איך מחושבת התחזית?", "How is this calculated?")));
  for (const line of [
    t("Manager מחייב לפחות מערכת אחת. שני בקרים במערכת אחת מכפילים את הבקשות שלה. החישוב מניח 86,400 בקשות לבקר בחודש ומחיר של $1.15 למיליון בקשות.",
      "Manager bills at least one system. Two controllers in a system double its requests. The model assumes 86,400 requests per controller each month at $1.15 per million requests."),
    t("ב־Host כל אחד מ־14 הבקרים הראשונים עולה $6, בקרים 15–49 עולים $5 ומהבקר ה־50 העלות היא $4. המינימום לחשבון הוא $6.",
      "Host charges $6 each for controllers 1–14, $5 each for 15–49 and $4 from the 50th, with a $6 account minimum."),
    t("Pay גובה את הגבוה מבין ₪0.50 לכל כרטיס או שהייה לחיוב לבין $4.90 לחשבון. הסיכום בדולרים משתמש בשער שהוזן.",
      "Pay charges the higher of ₪0.50 per billable ticket or stay and a $4.90 account minimum. The total in USD uses the entered exchange rate."),
    t("תקרת העלות היא הסכום שאפשר להוציא כדי לעמוד ביעד הרווח הגולמי. אומדן התשתית ל־720 שעות כולל Redis, איזון עומסים ו־Cloud Armor. נתוני הדוח החודשי אינם מתווספים לתרחיש.",
      "The cost ceiling is the maximum spend at the target gross margin. The 720-hour infrastructure estimate includes Redis, load balancing and Cloud Armor. Monthly report data is kept separate."),
  ]) assumptions.append(make("p", "", line));
  root.append(header, controls, results, assumptions);

  function balance(name, amount, product) {
    const rounded = Math.round(amount * 100) / 100;
    captions[name].textContent = product + " · " + (rounded < 0 ? t("חסר ליעד", "Target shortfall") : t("יתרה ליעד", "Budget left"));
    figures[name].textContent = usd.format(Math.abs(rounded));
    figures[name].classList.toggle("cloud-negative", rounded < 0);
  }
  function update() {
    const plan = options.find(([id]) => radios[id].checked)[0];
    inputs.monthly.disabled = plan !== "monthly";
    inputs.annual.disabled = plan !== "annual";
    const values = { plan };
    for (const [name, input] of Object.entries(inputs)) {
      values[name] = name === "extra" && !input.value && !input.validity.badInput ? null : input.valueAsNumber;
      if (displays[name]) displays[name].textContent = input.value + "%";
      input.setAttribute("aria-invalid", String(!input.validity.valid));
    }
    const result = forecast(values);
    error.hidden = Boolean(result);
    numbers.hidden = !result;
    error.textContent = result ? "" : t("יש לבדוק את הערכים המסומנים.", "Check the highlighted values.");
    if (!result) {
      summary.classList.add("forecast-loss");
      summary.textContent = error.textContent;
      return;
    }
    for (const [key, amount, currency] of [
      ["manager", result.managerUsd, usd], ["host", result.hostUsd, usd],
      ["pay", result.payIls, ils], ["total", result.revenue, usd],
    ]) {
      figures[key].textContent = currency.format(amount);
      figures[key + "-limit"].textContent = currency.format(amount * result.ratio);
    }
    comparison.hidden = plan === "current";
    comparison.replaceChildren(t("שינוי בהכנסה החודשית של Manager לעומת המחירון", "Monthly Manager change vs list price"), " · ",
      make("bdi", "", usd.format(result.managerUsd - result.published)));
    comparison.lastChild.dir = "ltr";
    prepaid.hidden = result.prepaid === null;
    figures.prepaid.textContent = result.prepaid === null ? "" : usd.format(result.prepaid);
    figures.controllers.textContent = count.format(result.physical);
    figures.requests.textContent = count.format(result.requests);
    for (const id of ["fees", "redis", "shared"]) figures[id].textContent = usd.format(result[id]);
    balance("manager-left", result.managerRemaining, "Manager");
    balance("total-left", result.remaining, t("שלושת המוצרים", "All three products"));
    summary.classList.toggle("forecast-loss", result.profit !== null && result.profit < 0);
    if (result.profit === null) {
      summary.textContent = t("הזינו את יתר העלויות כדי לחשב רווח גולמי צפוי.", "Enter the remaining costs to estimate gross profit.");
    } else {
      summary.replaceChildren(t("רווח גולמי צפוי לחודש", "Expected monthly gross profit"), " · ",
        make("bdi", "", usd.format(result.profit)), " · ", make("bdi", "", percent.format(result.grossMargin) + "%"));
      for (const amount of summary.querySelectorAll("bdi")) amount.dir = "ltr";
    }
  }
  function restore() {
    radios[forecastDefaults.plan].checked = true;
    for (const [key, input] of Object.entries(inputs)) input.value = forecastDefaults[key] ?? "";
    update();
  }
  reset.addEventListener("click", restore);
  restore();
  return root;
}
