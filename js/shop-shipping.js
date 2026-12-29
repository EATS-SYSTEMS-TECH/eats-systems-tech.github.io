import { shippingCopy } from "./shop-shipping-copy.js?v=20261229privacy1";

// ISO 3166-1 alpha-2. Send only the code, regardless of the display language.
// The shop does not deliver to CU, IQ, IR, KP, LB or SY (owner, 2026-12-29).
// The order service keeps the same list.
const countryCodes = (
  "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ " +
  "CA CC CD CF CG CH CI CK CL CM CN CO CR CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR " +
  "GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IS IT JE JM JO JP " +
  "KE KG KH KI KM KN KR KW KY KZ LA LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ " +
  "NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW " +
  "SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ " +
  "UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW"
).split(" ");

function countrySelect(language) {
  const select = document.createElement("select");
  const names = Intl.DisplayNames && new Intl.DisplayNames(language, { type: "region" });
  const collator = new Intl.Collator(language);
  const options = countryCodes.map((code) => new Option(names?.of(code) || code, code));
  options.sort((a, b) => collator.compare(a.text, b.text));
  select.append(new Option("—", ""), ...options);
  return select;
}

// The delivery form of the order page (js/shop-order.js). Only the open page
// owns these values. Never put them in the cart cookie, analytics events or the
// WhatsApp URL.
export function createShippingForm({ language, onSubmit }) {
  const text = shippingCopy(language);
  const form = Object.assign(document.createElement("form"), {
    className: "shop-order-form", id: "shop-order-form", method: "post", noValidate: true,
  });

  function group(title) {
    const fieldset = document.createElement("fieldset");
    fieldset.append(Object.assign(document.createElement("legend"), { textContent: title }));
    form.append(fieldset);
    return fieldset;
  }

  function field(parent, name, autocomplete, maxLength, { optional = false, half = false, type = "text" } = {}) {
    const label = document.createElement("label");
    if (half) label.className = "shop-order-form__half";
    const caption = Object.assign(document.createElement("span"), { textContent: text[name] });
    if (optional) caption.append(Object.assign(document.createElement("small"), { textContent: ` (${text.optional})` }));
    const control = name === "country" ? countrySelect(language)
      : name === "notes" ? document.createElement("textarea")
      : Object.assign(document.createElement("input"), { type });
    if (maxLength) control.maxLength = maxLength;
    control.name = name;
    control.required = !optional;
    control.autocomplete = autocomplete;
    control.dir = type === "email" || type === "tel" ? "ltr" : "auto";
    label.append(caption, control);
    parent.append(label);
    return control;
  }

  const contact = group(text.contact);
  field(contact, "firstName", "given-name", 80, { half: true });
  field(contact, "lastName", "family-name", 80, { optional: true, half: true });
  const phone = field(contact, "phone", "tel", 32, { type: "tel" });
  phone.pattern = String.raw`\+?(?:[ .\(\)\-]*[0-9]){7,15}[ .\(\)\-]*`;
  const email = field(contact, "email", "email", 254, { type: "email" });
  // Match the order API's email constraints in addition to native email validation.
  email.pattern = String.raw`(?!\.)(?!.*\.\.)(?!.*['.]@)[\w'+.\-]+@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}`;

  const address = group(text.address);
  field(address, "country", "shipping country");
  field(address, "city", "shipping address-level2", 100);
  field(address, "street", "shipping address-line1", 160);
  field(address, "addressLine2", "shipping address-line2", 100, { optional: true });
  field(address, "region", "shipping address-level1", 100, { optional: true, half: true });
  field(address, "postalCode", "shipping postal-code", 20, { optional: true, half: true });
  const notes = field(address, "notes", "off", 500, { optional: true });
  const hint = Object.assign(document.createElement("p"), { className: "shop-order-form__hint", id: "shop-order-notes-hint", textContent: text.notesHint });
  notes.setAttribute("aria-describedby", hint.id);
  address.append(hint);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    for (const input of form.querySelectorAll("input, textarea")) input.value = input.value.trim();
    if (form.reportValidity()) onSubmit(Object.fromEntries(new FormData(form)));
  });
  return { form, text };
}
