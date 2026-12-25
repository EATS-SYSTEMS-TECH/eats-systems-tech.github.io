import { localeQuery, siteLocale } from "./site-locale.js";

// The four founder-only areas under /dashboard/, in the order the profile shows
// them. The dashboard bar uses the same names, so an area is called the same
// everywhere. Every page and its API check the founder role on their own; this
// list grants nothing.
export const founderAreaIds = Object.freeze(["platform", "reservations", "factory", "social-media"]);

// Platform management | Reservations | Factory - production line | Social media
const names = {
  en: ["Platform management", "Reservations", "Factory - production line", "Social media"],
  es: ["Gestión de la plataforma", "Reservas", "Fábrica - línea de producción", "Redes sociales"],
  fr: ["Administration de la plateforme", "Réservations", "Usine - ligne de production", "Réseaux sociaux"],
  de: ["Plattformverwaltung", "Reservierungen", "Werk - Produktionslinie", "Soziale Medien"],
  he: ["ניהול פלטפורמה", "הזמנות", "מפעל - פס ייצור", "מדיה חברתית"],
  nl: ["Platformbeheer", "Reserveringen", "Fabriek - productielijn", "Sociale media"],
  it: ["Gestione della piattaforma", "Prenotazioni", "Fabbrica - linea di produzione", "Social media"],
  pt: ["Gestão da plataforma", "Reservas", "Fábrica - linha de produção", "Redes sociais"],
  "pt-BR": ["Gerenciamento da plataforma", "Reservas", "Fábrica - linha de produção", "Redes sociais"],
  pl: ["Zarządzanie platformą", "Rezerwacje", "Fabryka - linia produkcyjna", "Media społecznościowe"],
  no: ["Plattformadministrasjon", "Reservasjoner", "Fabrikk - produksjonslinje", "Sosiale medier"],
  cs: ["Správa platformy", "Rezervace", "Továrna - výrobní linka", "Sociální sítě"],
  ru: ["Управление платформой", "Бронирования", "Завод - производственная линия", "Социальные сети"],
  uk: ["Керування платформою", "Бронювання", "Завод - виробнича лінія", "Соціальні мережі"],
  tr: ["Platform yönetimi", "Rezervasyonlar", "Fabrika - üretim hattı", "Sosyal medya"],
  ar: ["إدارة المنصة", "الحجوزات", "المصنع - خط الإنتاج", "وسائل التواصل الاجتماعي"],
  hi: ["प्लैटफ़ॉर्म प्रबंधन", "आरक्षण", "फ़ैक्टरी - उत्पादन लाइन", "सोशल मीडिया"],
  bn: ["প্ল্যাটফর্ম পরিচালনা", "সংরক্ষণ", "কারখানা - উৎপাদন লাইন", "সোশ্যাল মিডিয়া"],
  mr: ["प्लॅटफॉर्म व्यवस्थापन", "आरक्षणे", "कारखाना - उत्पादन लाइन", "सोशल मीडिया"],
  te: ["ప్లాట్‌ఫారమ్ నిర్వహణ", "రిజర్వేషన్లు", "ఫ్యాక్టరీ - ఉత్పత్తి లైన్", "సోషల్ మీడియా"],
  "zh-Hans": ["平台管理", "预订", "工厂 - 生产线", "社交媒体"],
  "zh-Hant": ["平台管理", "預訂", "工廠 - 生產線", "社群媒體"],
  ja: ["プラットフォーム管理", "予約", "工場 - 生産ライン", "ソーシャルメディア"],
  ko: ["플랫폼 관리", "예약", "공장 - 생산 라인", "소셜 미디어"],
  da: ["Platformadministration", "Reservationer", "Fabrik - produktionslinje", "Sociale medier"],
  sv: ["Plattformshantering", "Reservationer", "Fabrik - produktionslinje", "Sociala medier"],
  el: ["Διαχείριση πλατφόρμας", "Κρατήσεις", "Εργοστάσιο - γραμμή παραγωγής", "Μέσα κοινωνικής δικτύωσης"],
  ro: ["Administrarea platformei", "Rezervări", "Fabrică - linie de producție", "Rețele sociale"],
  hr: ["Upravljanje platformom", "Rezervacije", "Tvornica - proizvodna linija", "Društvene mreže"],
  fi: ["Alustan hallinta", "Varaukset", "Tehdas - tuotantolinja", "Sosiaalinen media"],
  bg: ["Управление на платформата", "Резервации", "Фабрика - производствена линия", "Социални мрежи"],
  sr: ["Управљање платформом", "Резервације", "Фабрика - производна линија", "Друштвене мреже"],
  sk: ["Správa platformy", "Rezervácie", "Továreň - výrobná linka", "Sociálne siete"],
  sl: ["Upravljanje platforme", "Rezervacije", "Tovarna - proizvodna linija", "Družbena omrežja"],
  id: ["Pengelolaan platform", "Reservasi", "Pabrik - lini produksi", "Media sosial"],
  th: ["การจัดการแพลตฟอร์ม", "การจอง", "โรงงาน - สายการผลิต", "โซเชียลมีเดีย"],
  vi: ["Quản lý nền tảng", "Đặt trước", "Nhà máy - dây chuyền sản xuất", "Mạng xã hội"],
  ms: ["Pengurusan platform", "Tempahan", "Kilang - barisan pengeluaran", "Media sosial"],
  fil: ["Pamamahala ng platform", "Mga reserbasyon", "Pabrika - linya ng produksyon", "Social media"],
  hu: ["Platformkezelés", "Foglalások", "Gyár - gyártósor", "Közösségi média"],
};

export const founderAreaNames = Object.freeze(names);

export function founderAreaName(language, id) {
  return (names[siteLocale(language)] ?? names.en)[founderAreaIds.indexOf(id)];
}

export function founderAreaPath(language, id) {
  return `/dashboard/${id}/` + localeQuery(language);
}
