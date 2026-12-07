// The role labels use the same wording as the corresponding WIFIGATE app labels.
// Keep the website copy local so it can build independently of the app repository.
const labels = {
  en: ["Admins", "Users", "Blue product illustration"],
  es: ["Admins", "Usuarios", "Ilustración azul del producto"],
  fr: ["Admins", "Utilisateurs", "Illustration bleue du produit"],
  de: ["Admins", "Nutzer", "Blaue Produktillustration"],
  he: ["מנהלים", "משתמשים", "איור כחול של המוצר"],
  nl: ["Beheerders", "Gebruikers", "Blauwe productillustratie"],
  it: ["Admin", "Utenti", "Illustrazione blu del prodotto"],
  pt: ["Admins", "Utilizadores", "Ilustração azul do produto"],
  "pt-BR": ["Admins", "Usuários", "Ilustração azul do produto"],
  pl: ["Admini", "Użytkownicy", "Niebieska ilustracja produktu"],
  no: ["Administratorer", "Brukere", "Blå produktillustrasjon"],
  cs: ["Správci", "Uživatelé", "Modrá ilustrace produktu"],
  ru: ["Администраторы", "Пользователи", "Синяя иллюстрация продукта"],
  uk: ["Адміністратори", "Користувачі", "Синя ілюстрація продукту"],
  tr: ["Yöneticiler", "Kullanıcılar", "Mavi ürün çizimi"],
  ar: ["المسؤولون", "المستخدمون", "رسم توضيحي أزرق للمنتج"],
  hi: ["एडमिन", "यूज़र", "उत्पाद का नीला चित्र"],
  bn: ["অ্যাডমিন", "ব্যবহারকারী", "পণ্যের নীল চিত্র"],
  mr: ["ॲडमिन", "युजर", "उत्पादनाचे निळे चित्र"],
  te: ["అడ్మిన్‌లు", "యూజర్‌లు", "ఉత్పత్తి నీలిరంగు రేఖాచిత్రం"],
  "zh-Hans": ["管理员", "用户", "蓝色产品插图"],
  "zh-Hant": ["管理員", "使用者", "藍色產品插圖"],
  ja: ["管理者", "ユーザー", "青い製品イラスト"],
  ko: ["관리자", "사용자", "파란색 제품 일러스트"],
  da: ["Administratorer", "Brugere", "Blå produktillustration"],
  sv: ["Administratörer", "Användare", "Blå produktillustration"],
  el: ["Διαχειριστές", "Χρήστες", "Μπλε απεικόνιση προϊόντος"],
  ro: ["Administratori", "Utilizatori", "Ilustrație albastră a produsului"],
  hr: ["Administratori", "Korisnici", "Plava ilustracija proizvoda"],
  fi: ["Ylläpitäjät", "Käyttäjät", "Sininen tuotekuvitus"],
  bg: ["Администратори", "Потребители", "Синя илюстрация на продукта"],
  sr: ["Администратори", "Корисници", "Плава илустрација производа"],
  sk: ["Správcovia", "Používatelia", "Modrá ilustrácia produktu"],
  sl: ["Skrbniki", "Uporabniki", "Modra ilustracija izdelka"],
  id: ["Admin", "Pengguna", "Ilustrasi produk berwarna biru"],
  th: ["ผู้ดูแล", "ผู้ใช้", "ภาพประกอบผลิตภัณฑ์สีน้ำเงิน"],
  vi: ["Quản trị viên", "Người dùng", "Hình minh họa sản phẩm màu xanh dương"],
  ms: ["Pentadbir", "Pengguna", "Ilustrasi produk berwarna biru"],
  fil: ["Mga admin", "Mga user", "Asul na ilustrasyon ng produkto"],
  hu: ["Adminisztrátorok", "Felhasználók", "Kék termékábra"],
};

export function shopCoverLabels(locale) {
  const [admins, users, artwork] = Object.hasOwn(labels, locale) ? labels[locale] : labels.en;
  return { admins, users, artwork };
}
