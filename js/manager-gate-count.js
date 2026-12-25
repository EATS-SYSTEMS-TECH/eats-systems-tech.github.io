// "3 gates" in every site language. A count needs its own plural form, which a
// single translated word after a number cannot give (Polish 2 bramy, 5 bram).
const forms = Object.freeze({
  en: { one: "# gate", other: "# gates" },
  he: { one: "# שער", other: "# שערים" },
  ar: { zero: "لا بوابات", one: "بوابة واحدة", two: "بوابتان", few: "# بوابات", many: "# بوابةً", other: "# بوابة" },
  bg: { one: "# порта", other: "# порти" },
  bn: { other: "#টি গেট" },
  cs: { one: "# brána", few: "# brány", other: "# bran" },
  da: { one: "# port", other: "# porte" },
  de: { one: "# Tor", other: "# Tore" },
  el: { one: "# πύλη", other: "# πύλες" },
  es: { one: "# portón", other: "# portones" },
  fi: { one: "# portti", other: "# porttia" },
  fil: { other: "# gate" },
  fr: { one: "# portail", other: "# portails" },
  hi: { other: "# गेट" },
  hr: { other: "# vrata" },
  hu: { other: "# kapu" },
  id: { other: "# gerbang" },
  it: { one: "# cancello", other: "# cancelli" },
  ja: { other: "ゲート#台" },
  ko: { other: "게이트 #개" },
  mr: { other: "# गेट" },
  ms: { other: "# pintu pagar" },
  nl: { one: "# poort", other: "# poorten" },
  no: { one: "# port", other: "# porter" },
  pl: { one: "# brama", many: "# bram", other: "# bramy" },
  pt: { one: "# portão", other: "# portões" },
  "pt-BR": { one: "# portão", other: "# portões" },
  ro: { one: "# poartă", few: "# porți", other: "# de porți" },
  ru: { one: "# ворота", other: "# ворот" },
  sk: { one: "# brána", few: "# brány", other: "# brán" },
  sl: { one: "# vrata", two: "# vrata", few: "# vrata", other: "# vrat" },
  sr: { few: "# капије", other: "# капија" },
  sv: { one: "# grind", other: "# grindar" },
  te: { one: "# గేట్", other: "# గేట్లు" },
  th: { other: "ประตูรั้ว # บาน" },
  tr: { other: "# kapı" },
  uk: { one: "# ворота", other: "# воріт" },
  vi: { other: "# cổng" },
  "zh-Hans": { other: "# 个大门" },
  "zh-Hant": { other: "# 座大門" },
});

export function managerGateCount(language, count) {
  const row = forms[language] ?? forms.en;
  // Browsers know Norwegian as "nb".
  const category = new Intl.PluralRules(language === "no" ? "nb" : language).select(count);
  return (row[category] ?? row.other).replace("#", String(count));
}
