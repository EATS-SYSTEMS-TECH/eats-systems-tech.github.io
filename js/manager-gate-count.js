// "2 controllers" in every site language: how many controllers a system has.
// A count needs its own plural form, which a single translated word after a
// number cannot give (Polish 2 sterowniki, 5 sterowników).
const forms = Object.freeze({
  en: { one: "# controller", other: "# controllers" },
  he: { one: "# בקר", other: "# בקרים" },
  ar: { zero: "لا وحدات تحكم", one: "وحدة تحكم واحدة", two: "وحدتا تحكم", few: "# وحدات تحكم", other: "# وحدة تحكم" },
  bg: { one: "# контролер", other: "# контролера" },
  bn: { other: "#টি কন্ট্রোলার" },
  cs: { one: "# řídicí jednotka", few: "# řídicí jednotky", other: "# řídicích jednotek" },
  da: { one: "# styreenhed", other: "# styreenheder" },
  de: { other: "# Controller" },
  el: { one: "# μονάδα ελέγχου", other: "# μονάδες ελέγχου" },
  es: { one: "# controlador", other: "# controladores" },
  fi: { one: "# ohjain", other: "# ohjainta" },
  fil: { other: "# controller" },
  fr: { one: "# contrôleur", other: "# contrôleurs" },
  hi: { other: "# कंट्रोलर" },
  hr: { one: "# upravljačka jedinica", few: "# upravljačke jedinice", other: "# upravljačkih jedinica" },
  hu: { other: "# vezérlő" },
  id: { other: "# pengontrol" },
  it: { other: "# controller" },
  ja: { other: "コントローラー # 台" },
  ko: { other: "컨트롤러 #개" },
  mr: { other: "# कंट्रोलर" },
  ms: { other: "# unit kawalan" },
  nl: { one: "# controller", other: "# controllers" },
  no: { one: "# styringsenhet", other: "# styringsenheter" },
  pl: { one: "# sterownik", few: "# sterowniki", many: "# sterowników", other: "# sterownika" },
  pt: { one: "# controlador", other: "# controladores" },
  "pt-BR": { one: "# controlador", other: "# controladores" },
  ro: { one: "# unitate de control", few: "# unități de control", other: "# de unități de control" },
  ru: { one: "# контроллер", many: "# контроллеров", other: "# контроллера" },
  sk: { one: "# riadiaca jednotka", few: "# riadiace jednotky", other: "# riadiacich jednotiek" },
  sl: { one: "# krmilnik", two: "# krmilnika", few: "# krmilniki", other: "# krmilnikov" },
  sr: { one: "# контролер", other: "# контролера" },
  sv: { one: "# styrenhet", other: "# styrenheter" },
  te: { one: "# కంట్రోలర్", other: "# కంట్రోలర్‌లు" },
  th: { other: "ตัวควบคุม # ตัว" },
  tr: { other: "# kontrol ünitesi" },
  uk: { one: "# контролер", few: "# контролери", many: "# контролерів", other: "# контролера" },
  vi: { other: "# bộ điều khiển" },
  "zh-Hans": { other: "# 台控制器" },
  "zh-Hant": { other: "# 台控制器" },
});

export function managerGateCount(language, count) {
  const row = forms[language] ?? forms.en;
  // Browsers know Norwegian as "nb".
  const category = new Intl.PluralRules(language === "no" ? "nb" : language).select(count);
  return (row[category] ?? row.other).replace("#", String(count));
}
