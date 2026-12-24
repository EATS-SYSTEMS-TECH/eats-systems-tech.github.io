// The role labels use the same wording as the corresponding WIFIGATE app labels.
// Keep the website copy local so it can build independently of the app repository.
const labels = {
  en: ["Admins", "Users", "Blue product illustration"],
  es: ["Administradores", "Usuarios", "Ilustración azul del producto"],
  fr: ["Admins", "Utilisateurs", "Illustration bleue du produit"],
  de: ["Admins", "Nutzer", "Blaue Produktillustration"],
  he: ["מנהלים", "משתמשים", "איור כחול של המוצר"],
  nl: ["Beheerders", "Gebruikers", "Blauwe illustratie van het product"],
  it: ["Admin", "Utenti", "Illustrazione blu del prodotto"],
  pt: ["Admins", "Utilizadores", "Ilustração azul do produto"],
  "pt-BR": ["Admins", "Usuários", "Ilustração azul do produto"],
  pl: ["adminów", "użytkowników", "Niebieska ilustracja produktu"],
  no: ["Administratorer", "Brukere", "Blå illustrasjon av produktet"],
  cs: ["správců", "uživatelů", "Modrá ilustrace produktu"],
  ru: ["администраторов", "пользователей", "Синяя иллюстрация товара"],
  uk: ["адміністраторів", "користувачів", "Синя ілюстрація товару"],
  tr: ["yönetici", "kullanıcı", "Mavi ürün çizimi"],
  ar: ["مسؤول", "مستخدم", "رسم توضيحي أزرق للمنتج"],
  hi: ["एडमिन", "यूज़र", "प्रोडक्ट का नीला चित्र"],
  bn: ["অ্যাডমিন", "ব্যবহারকারী", "পণ্যের নীল রঙের চিত্র"],
  mr: ["ॲडमिन", "वापरकर्ते", "उत्पादनाचे निळे चित्र"],
  te: ["అడ్మిన్‌లు", "యూజర్లు", "ఉత్పత్తిని చూపే నీలిరంగు రేఖాచిత్రం"],
  "zh-Hans": ["管理员", "用户", "产品的蓝色插图"],
  "zh-Hant": ["管理員", "使用者", "以藍色繪製的產品插圖"],
  ja: ["管理者", "ユーザー", "製品の青いイラスト"],
  ko: ["관리자", "사용자", "파란색 제품 일러스트"],
  da: ["Administratorer", "Brugere", "Blå illustration af produktet"],
  sv: ["Administratörer", "Användare", "Blå illustration av produkten"],
  el: ["Διαχειριστές", "Χρήστες", "Μπλε απεικόνιση του προϊόντος"],
  ro: ["Administratori", "Utilizatori", "Ilustrație albastră a produsului"],
  hr: ["Administratori", "Korisnici", "Plava ilustracija proizvoda"],
  fi: ["Ylläpitäjät", "Käyttäjät", "Sininen tuotekuvitus"],
  bg: ["Администратори", "Потребители", "Синя илюстрация на продукта"],
  sr: ["Администратори", "Корисници", "Плава илустрација производа"],
  sk: ["správcov", "používateľov", "Modrá ilustrácia produktu"],
  sl: ["skrbnikov", "uporabnikov", "Modra ilustracija izdelka"],
  id: ["Admin", "Pengguna", "Ilustrasi produk berwarna biru"],
  th: ["ผู้ดูแล", "ผู้ใช้", "ภาพประกอบสินค้าโทนสีน้ำเงิน"],
  vi: ["Quản trị viên", "Người dùng", "Hình minh họa màu xanh dương của sản phẩm"],
  ms: ["Pentadbir", "Pengguna", "Ilustrasi produk berwarna biru"],
  fil: ["Admin", "User", "Asul na ilustrasyon ng produkto"],
  hu: ["Adminisztrátorok", "Felhasználók", "A termék kék színű rajza"],
};

export function shopCoverLabels(locale) {
  const [admins, users, artwork] = Object.hasOwn(labels, locale) ? labels[locale] : labels.en;
  return { admins, users, artwork };
}
