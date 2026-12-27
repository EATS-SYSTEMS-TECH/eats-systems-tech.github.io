import { localeQuery, siteLocale } from "./site-locale.js";
import { reviewAdminCopy } from "./reviews-admin-copy.js";
import { hostApiBaseUrl } from "./host-api-config.js";

// The permanent founder-only areas under /dashboard/, in the order the profile shows
// them. The dashboard bar uses the same names, so an area is called the same
// everywhere. Every page and its API check the founder role on their own; this
// list grants nothing.
export const founderAreaIds = Object.freeze(["platform", "reservations", "sales", "factory", "social-media"]);

export function cloudReportAvailable(identity) {
  return identity?.cloudProfitabilityVersion === 1 && identity.platformRole === "admin" &&
    identity.user?.emailVerified === true && identity.mfa?.enrolled === true && identity.mfa.verified === true;
}

// Call only after checking the founder and their second factor. Older shop
// services omit the flag, so the rest of the dashboard can ship independently.
// Do not import the cart and its public review form into the admin bundle.
let reviewSupport;
export function founderReviewsAvailable() {
  reviewSupport ??= fetch(`${hostApiBaseUrl}/api/v1/shop/availability`, {
    cache: "no-store", credentials: "omit", signal: AbortSignal.timeout(5000),
  }).then(response => response.ok ? response.json() : null)
    .then(body => body?.reviewsVersion === 1)
    .catch(() => false)
    .finally(() => { reviewSupport = undefined; });
  return reviewSupport;
}

// Platform management | Reservations | Sales and influencers | Factory - production line | Social media
const names = {
  en: ["Platform management", "Reservations", "Sales and influencers", "Factory - production line", "Social media"],
  es: ["Gestión de la plataforma", "Reservas", "Ventas e influencers", "Fábrica - línea de producción", "Redes sociales"],
  fr: ["Administration de la plateforme", "Réservations", "Ventes et influenceurs", "Usine - ligne de production", "Réseaux sociaux"],
  de: ["Plattformverwaltung", "Reservierungen", "Verkauf und Influencer", "Werk - Produktionslinie", "Soziale Medien"],
  he: ["ניהול פלטפורמה", "הזמנות", "מכירות ומשפיעני רשת", "מפעל - פס ייצור", "מדיה חברתית"],
  nl: ["Platformbeheer", "Reserveringen", "Verkoop en influencers", "Fabriek - productielijn", "Sociale media"],
  it: ["Gestione della piattaforma", "Prenotazioni", "Vendite e influencer", "Fabbrica - linea di produzione", "Social media"],
  pt: ["Gestão da plataforma", "Reservas", "Vendas e influenciadores", "Fábrica - linha de produção", "Redes sociais"],
  "pt-BR": ["Gerenciamento da plataforma", "Reservas", "Vendas e influenciadores", "Fábrica - linha de produção", "Redes sociais"],
  pl: ["Zarządzanie platformą", "Rezerwacje", "Sprzedaż i influencerzy", "Fabryka - linia produkcyjna", "Media społecznościowe"],
  no: ["Plattformadministrasjon", "Reservasjoner", "Salg og influensere", "Fabrikk - produksjonslinje", "Sosiale medier"],
  cs: ["Správa platformy", "Rezervace", "Prodej a influenceři", "Továrna - výrobní linka", "Sociální sítě"],
  ru: ["Управление платформой", "Бронирования", "Продажи и блогеры", "Завод - производственная линия", "Социальные сети"],
  uk: ["Керування платформою", "Бронювання", "Продажі та блогери", "Завод - виробнича лінія", "Соціальні мережі"],
  tr: ["Platform yönetimi", "Rezervasyonlar", "Satış ve influencer’lar", "Fabrika - üretim hattı", "Sosyal medya"],
  ar: ["إدارة المنصة", "الحجوزات", "المبيعات والمؤثرون", "المصنع - خط الإنتاج", "وسائل التواصل الاجتماعي"],
  hi: ["प्लैटफ़ॉर्म प्रबंधन", "आरक्षण", "बिक्री और इन्फ़्लुएंसर", "फ़ैक्टरी - उत्पादन लाइन", "सोशल मीडिया"],
  bn: ["প্ল্যাটফর্ম পরিচালনা", "সংরক্ষণ", "বিক্রি ও ইনফ্লুয়েন্সার", "কারখানা - উৎপাদন লাইন", "সোশ্যাল মিডিয়া"],
  mr: ["प्लॅटफॉर्म व्यवस्थापन", "आरक्षणे", "विक्री आणि इन्फ्लुएन्सर", "कारखाना - उत्पादन लाइन", "सोशल मीडिया"],
  te: ["ప్లాట్‌ఫారమ్ నిర్వహణ", "రిజర్వేషన్లు", "అమ్మకాలు మరియు ఇన్‌ఫ్లుయెన్సర్లు", "ఫ్యాక్టరీ - ఉత్పత్తి లైన్", "సోషల్ మీడియా"],
  "zh-Hans": ["平台管理", "预订", "销售与网红", "工厂 - 生产线", "社交媒体"],
  "zh-Hant": ["平台管理", "預訂", "銷售與網紅", "工廠 - 生產線", "社群媒體"],
  ja: ["プラットフォーム管理", "予約", "販売とインフルエンサー", "工場 - 生産ライン", "ソーシャルメディア"],
  ko: ["플랫폼 관리", "예약", "판매 및 인플루언서", "공장 - 생산 라인", "소셜 미디어"],
  da: ["Platformadministration", "Reservationer", "Salg og influencere", "Fabrik - produktionslinje", "Sociale medier"],
  sv: ["Plattformshantering", "Reservationer", "Försäljning och influencers", "Fabrik - produktionslinje", "Sociala medier"],
  el: ["Διαχείριση πλατφόρμας", "Κρατήσεις", "Πωλήσεις και influencers", "Εργοστάσιο - γραμμή παραγωγής", "Μέσα κοινωνικής δικτύωσης"],
  ro: ["Administrarea platformei", "Rezervări", "Vânzări și influenceri", "Fabrică - linie de producție", "Rețele sociale"],
  hr: ["Upravljanje platformom", "Rezervacije", "Prodaja i influenceri", "Tvornica - proizvodna linija", "Društvene mreže"],
  fi: ["Alustan hallinta", "Varaukset", "Myynti ja vaikuttajat", "Tehdas - tuotantolinja", "Sosiaalinen media"],
  bg: ["Управление на платформата", "Резервации", "Продажби и инфлуенсъри", "Фабрика - производствена линия", "Социални мрежи"],
  sr: ["Управљање платформом", "Резервације", "Продаја и инфлуенсери", "Фабрика - производна линија", "Друштвене мреже"],
  sk: ["Správa platformy", "Rezervácie", "Predaj a influenceri", "Továreň - výrobná linka", "Sociálne siete"],
  sl: ["Upravljanje platforme", "Rezervacije", "Prodaja in vplivneži", "Tovarna - proizvodna linija", "Družbena omrežja"],
  id: ["Pengelolaan platform", "Reservasi", "Penjualan dan influencer", "Pabrik - lini produksi", "Media sosial"],
  th: ["การจัดการแพลตฟอร์ม", "การจอง", "ยอดขายและอินฟลูเอนเซอร์", "โรงงาน - สายการผลิต", "โซเชียลมีเดีย"],
  vi: ["Quản lý nền tảng", "Đặt trước", "Bán hàng và người ảnh hưởng", "Nhà máy - dây chuyền sản xuất", "Mạng xã hội"],
  ms: ["Pengurusan platform", "Tempahan", "Jualan dan pempengaruh", "Kilang - barisan pengeluaran", "Media sosial"],
  fil: ["Pamamahala ng platform", "Mga reserbasyon", "Benta at mga influencer", "Pabrika - linya ng produksyon", "Social media"],
  hu: ["Platformkezelés", "Foglalások", "Értékesítés és influenszerek", "Gyár - gyártósor", "Közösségi média"],
};

export const founderAreaNames = Object.freeze(names);

export function founderAreaName(language, id) {
  if (id === "cloud-profitability") return language === "he" ? "ענן ורווחיות" : "Cloud & Profitability";
  if (id === "reviews") return reviewAdminCopy(language).title;
  return (names[siteLocale(language)] ?? names.en)[founderAreaIds.indexOf(id)];
}

export function founderAreaPath(language, id) {
  return `/dashboard/${id}/` + localeQuery(language);
}
