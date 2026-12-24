// Loaded only for carts that need delivery. Each row contains the checkout
// title, contact fields, address fields and the three final order messages.
const labels = {
  en: [
    "Shipping details", "Contact details", "First name", "Last name", "Phone number", "Email",
    "Shipping address", "Country", "City or town", "Street and house number", "Apartment, floor or entrance", "State or region", "Postal code", "Delivery notes", "optional",
    "Confirm order and continue to WhatsApp", "Your shipping details will be saved with the order. Only the product list and order number will be sent to WhatsApp.", "We couldn't confirm your order. Please try again.",
  ],
  he: [
    "פרטי משלוח", "פרטי קשר", "שם פרטי", "שם משפחה", "מספר טלפון", "אימייל",
    "כתובת למשלוח", "מדינה", "עיר או יישוב", "רחוב ומספר בית", "דירה, קומה או כניסה", "מחוז או אזור", "מיקוד", "הערות למשלוח", "לא חובה",
    "אישור ההזמנה והמשך ל־WhatsApp", "פרטי המשלוח יישמרו בהזמנה. ל־WhatsApp יועברו רק רשימת המוצרים ומספר ההזמנה.", "לא הצלחנו לאשר את ההזמנה. נסו שוב.",
  ],
  ar: [
    "تفاصيل الشحن", "بيانات التواصل", "الاسم الأول", "اسم العائلة", "رقم الهاتف", "البريد الإلكتروني",
    "عنوان الشحن", "البلد", "المدينة", "الشارع ورقم المبنى", "الشقة أو الطابق أو المدخل", "المنطقة أو المحافظة", "الرمز البريدي", "ملاحظات التوصيل", "اختياري",
    "تأكيد الطلب والمتابعة إلى WhatsApp", "تُحفظ بيانات الشحن مع الطلب. تُرسل قائمة المنتجات ورقم الطلب فقط إلى WhatsApp.", "تعذّر تأكيد الطلب. حاول مرة أخرى.",
  ],
  es: [
    "Datos de envío", "Datos de contacto", "Nombre", "Apellidos", "Teléfono", "Correo electrónico",
    "Dirección de envío", "País", "Ciudad", "Calle y número", "Piso, puerta o entrada", "Estado o provincia", "Código postal", "Notas de entrega", "opcional",
    "Confirmar pedido y continuar en WhatsApp", "Los datos de envío se guardan con el pedido. Solo se envían a WhatsApp los productos y el número de pedido.", "No se pudo confirmar el pedido. Inténtalo de nuevo.",
  ],
  fr: [
    "Détails de livraison", "Coordonnées", "Prénom", "Nom", "Téléphone", "Adresse e-mail",
    "Adresse de livraison", "Pays", "Ville", "Numéro et rue", "Appartement, étage ou entrée", "Région", "Code postal", "Instructions de livraison", "facultatif",
    "Confirmer la commande et passer à WhatsApp", "Les coordonnées de livraison sont enregistrées avec la commande. Seuls les produits et le numéro de commande sont transmis à WhatsApp.", "Impossible de confirmer la commande. Veuillez réessayer.",
  ],
  de: [
    "Versanddetails", "Kontaktdaten", "Vorname", "Nachname", "Telefonnummer", "E-Mail",
    "Lieferadresse", "Land", "Ort", "Straße und Hausnummer", "Wohnung, Etage oder Eingang", "Bundesland oder Region", "Postleitzahl", "Lieferhinweise", "optional",
    "Bestellung bestätigen und weiter zu WhatsApp", "Die Lieferdaten werden mit der Bestellung gespeichert. Nur die Produkte und die Bestellnummer werden an WhatsApp übermittelt.", "Die Bestellung konnte nicht bestätigt werden. Bitte erneut versuchen.",
  ],
  nl: [
    "Verzendgegevens", "Contactgegevens", "Voornaam", "Achternaam", "Telefoonnummer", "E-mailadres",
    "Bezorgadres", "Land", "Plaats", "Straat en huisnummer", "Appartement, verdieping of ingang", "Provincie of regio", "Postcode", "Bezorginstructies", "optioneel",
    "Bestelling bevestigen en naar WhatsApp", "De bezorggegevens worden bij de bestelling opgeslagen. Alleen de producten en het bestelnummer gaan naar WhatsApp.", "De bestelling kon niet worden bevestigd. Probeer het opnieuw.",
  ],
  it: [
    "Dati di spedizione", "Contatti", "Nome", "Cognome", "Telefono", "Email",
    "Indirizzo di spedizione", "Paese", "Città", "Via e numero civico", "Interno, piano o ingresso", "Provincia o regione", "CAP", "Note per la consegna", "facoltativo",
    "Conferma l’ordine e continua su WhatsApp", "I dati di spedizione vengono salvati con l’ordine. A WhatsApp vengono inviati solo i prodotti e il numero d’ordine.", "Impossibile confermare l’ordine. Riprova.",
  ],
  pt: [
    "Dados de envio", "Contactos", "Nome", "Apelido", "Telefone", "E-mail",
    "Morada de entrega", "País", "Localidade", "Rua e número de porta", "Apartamento, andar ou entrada", "Distrito ou região", "Código postal", "Notas de entrega", "opcional",
    "Confirmar a encomenda e continuar no WhatsApp", "Os dados de entrega são guardados com a encomenda. Apenas os produtos e o número da encomenda são enviados para o WhatsApp.", "Não foi possível confirmar a encomenda. Tente novamente.",
  ],
  "pt-BR": [
    "Dados de entrega", "Contato", "Nome", "Sobrenome", "Telefone", "E-mail",
    "Endereço de entrega", "País", "Cidade", "Rua e número", "Apartamento, andar ou entrada", "Estado ou região", "CEP", "Instruções de entrega", "opcional",
    "Confirmar pedido e continuar no WhatsApp", "Os dados de entrega são salvos com o pedido. Apenas os produtos e o número do pedido são enviados ao WhatsApp.", "Não foi possível confirmar o pedido. Tente novamente.",
  ],
  pl: [
    "Dane do wysyłki", "Dane kontaktowe", "Imię", "Nazwisko", "Telefon", "E-mail",
    "Adres dostawy", "Kraj", "Miejscowość", "Ulica i numer domu", "Mieszkanie, piętro lub wejście", "Region", "Kod pocztowy", "Uwagi do dostawy", "opcjonalnie",
    "Potwierdź zamówienie i przejdź do WhatsApp", "Dane dostawy są zapisywane z zamówieniem. Do WhatsApp trafiają tylko produkty i numer zamówienia.", "Nie udało się potwierdzić zamówienia. Spróbuj ponownie.",
  ],
  no: [
    "Leveringsdetaljer", "Kontaktinformasjon", "Fornavn", "Etternavn", "Telefonnummer", "E-post",
    "Leveringsadresse", "Land", "Sted", "Gate og husnummer", "Leilighet, etasje eller inngang", "Fylke eller region", "Postnummer", "Leveringsmerknader", "valgfritt",
    "Bekreft bestilling og fortsett til WhatsApp", "Leveringsinformasjonen lagres med bestillingen. Bare produktene og ordrenummeret sendes til WhatsApp.", "Kunne ikke bekrefte bestillingen. Prøv igjen.",
  ],
  cs: [
    "Údaje o doručení", "Kontaktní údaje", "Jméno", "Příjmení", "Telefon", "E-mail",
    "Doručovací adresa", "Země", "Město", "Ulice a číslo domu", "Byt, patro nebo vchod", "Kraj", "PSČ", "Poznámky k doručení", "nepovinné",
    "Potvrdit objednávku a pokračovat do WhatsApp", "Doručovací údaje se uloží s objednávkou. Do WhatsApp se odešlou jen produkty a číslo objednávky.", "Objednávku se nepodařilo potvrdit. Zkuste to znovu.",
  ],
  ru: [
    "Данные для доставки", "Контактные данные", "Имя", "Фамилия", "Телефон", "Электронная почта",
    "Адрес доставки", "Страна", "Город", "Улица и номер дома", "Квартира, этаж или подъезд", "Область или регион", "Индекс", "Комментарий к доставке", "необязательно",
    "Подтвердить заказ и перейти в WhatsApp", "Данные доставки сохранятся в заказе. В WhatsApp передаются только список товаров и номер заказа.", "Не удалось подтвердить заказ. Попробуйте ещё раз.",
  ],
  uk: [
    "Дані для доставки", "Контактні дані", "Ім’я", "Прізвище", "Телефон", "Електронна пошта",
    "Адреса доставки", "Країна", "Місто", "Вулиця та номер будинку", "Квартира, поверх або під’їзд", "Область або регіон", "Індекс", "Примітки до доставки", "необов’язково",
    "Підтвердити замовлення та перейти в WhatsApp", "Дані доставки зберігаються із замовленням. У WhatsApp передаються лише товари та номер замовлення.", "Не вдалося підтвердити замовлення. Спробуйте ще раз.",
  ],
  tr: [
    "Teslimat bilgileri", "İletişim bilgileri", "Ad", "Soyad", "Telefon", "E-posta",
    "Teslimat adresi", "Ülke", "Şehir", "Sokak ve bina numarası", "Daire, kat veya giriş", "İl veya bölge", "Posta kodu", "Teslimat notları", "isteğe bağlı",
    "Siparişi onayla ve WhatsApp’a geç", "Teslimat bilgileri siparişle birlikte kaydedilir. WhatsApp’a yalnızca ürünler ve sipariş numarası gönderilir.", "Sipariş onaylanamadı. Tekrar deneyin.",
  ],
  hi: [
    "डिलीवरी का विवरण", "संपर्क विवरण", "नाम", "उपनाम", "फ़ोन नंबर", "ईमेल",
    "डिलीवरी का पता", "देश", "शहर", "गली और मकान नंबर", "फ़्लैट, मंज़िल या प्रवेश द्वार", "राज्य या क्षेत्र", "पिन कोड", "डिलीवरी के निर्देश", "वैकल्पिक",
    "ऑर्डर की पुष्टि करें और WhatsApp पर जाएँ", "डिलीवरी की जानकारी ऑर्डर के साथ सहेजी जाती है। WhatsApp पर सिर्फ़ उत्पाद और ऑर्डर नंबर भेजे जाते हैं।", "ऑर्डर की पुष्टि नहीं हो सकी। फिर कोशिश करें।",
  ],
  bn: [
    "ডেলিভারির তথ্য", "যোগাযোগের তথ্য", "নাম", "পদবি", "ফোন নম্বর", "ইমেল",
    "ডেলিভারির ঠিকানা", "দেশ", "শহর", "রাস্তা ও বাড়ির নম্বর", "ফ্ল্যাট, তলা বা প্রবেশপথ", "রাজ্য বা অঞ্চল", "পোস্ট কোড", "ডেলিভারির নির্দেশনা", "ঐচ্ছিক",
    "অর্ডার নিশ্চিত করে WhatsApp-এ যান", "ডেলিভারির তথ্য অর্ডারের সঙ্গে সংরক্ষণ করা হয়। WhatsApp-এ শুধু পণ্য ও অর্ডার নম্বর পাঠানো হয়।", "অর্ডার নিশ্চিত করা যায়নি। আবার চেষ্টা করুন।",
  ],
  mr: [
    "वितरणाची माहिती", "संपर्क तपशील", "नाव", "आडनाव", "फोन नंबर", "ईमेल",
    "वितरणाचा पत्ता", "देश", "शहर", "रस्ता आणि घर क्रमांक", "फ्लॅट, मजला किंवा प्रवेशद्वार", "राज्य किंवा प्रदेश", "पिन कोड", "वितरणाच्या सूचना", "ऐच्छिक",
    "ऑर्डरची पुष्टी करा आणि WhatsApp वर जा", "वितरणाची माहिती ऑर्डरसोबत जतन केली जाते. WhatsApp वर फक्त उत्पादने आणि ऑर्डर क्रमांक पाठवला जातो.", "ऑर्डरची पुष्टी झाली नाही. पुन्हा प्रयत्न करा.",
  ],
  te: [
    "డెలివరీ వివరాలు", "సంప్రదింపు వివరాలు", "పేరు", "ఇంటి పేరు", "ఫోన్ నంబర్", "ఇమెయిల్",
    "డెలివరీ చిరునామా", "దేశం", "నగరం", "వీధి, ఇంటి నంబర్", "ఫ్లాట్, అంతస్తు లేదా ప్రవేశద్వారం", "రాష్ట్రం లేదా ప్రాంతం", "పిన్ కోడ్", "డెలివరీ సూచనలు", "ఐచ్ఛికం",
    "ఆర్డర్‌ను నిర్ధారించి WhatsAppకి వెళ్లండి", "డెలివరీ వివరాలు ఆర్డర్‌తో సేవ్ అవుతాయి. ఉత్పత్తులు, ఆర్డర్ నంబర్ మాత్రమే WhatsAppకి పంపబడతాయి.", "ఆర్డర్‌ను నిర్ధారించలేకపోయాము. మళ్లీ ప్రయత్నించండి.",
  ],
  "zh-Hans": [
    "配送信息", "联系方式", "名字", "姓氏", "电话号码", "电子邮箱",
    "收货地址", "国家或地区", "城市", "街道和门牌号", "房号、楼层或入口", "省或州", "邮政编码", "配送备注", "选填",
    "确认订单并前往 WhatsApp", "配送信息会与订单一同保存。仅商品列表和订单号会发送至 WhatsApp。", "无法确认订单，请重试。",
  ],
  "zh-Hant": [
    "配送資訊", "聯絡方式", "名字", "姓氏", "電話號碼", "電子郵件",
    "收件地址", "國家或地區", "城市", "街道和門牌號碼", "房號、樓層或入口", "州或省", "郵遞區號", "配送備註", "選填",
    "確認訂單並前往 WhatsApp", "配送資訊會隨訂單一併儲存。只有商品清單和訂單編號會傳送至 WhatsApp。", "無法確認訂單，請再試一次。",
  ],
  ja: [
    "配送情報", "連絡先", "名", "姓", "電話番号", "メールアドレス",
    "お届け先", "国・地域", "市区町村", "町名・番地", "建物名・部屋番号・階", "都道府県", "郵便番号", "配送時の注意事項", "任意",
    "注文を確定してWhatsAppへ進む", "お届け先は注文と一緒に保存されます。WhatsAppに送信されるのは商品と注文番号のみです。", "注文を確定できませんでした。もう一度お試しください。",
  ],
  ko: [
    "배송 정보", "연락처", "이름", "성", "전화번호", "이메일",
    "배송지", "국가", "도시", "도로명 및 건물 번호", "동, 층 또는 호수", "시·도", "우편번호", "배송 요청 사항", "선택",
    "주문 확인 후 WhatsApp으로 이동", "배송 정보는 주문과 함께 저장됩니다. WhatsApp에는 상품과 주문 번호만 전송됩니다.", "주문을 확인할 수 없습니다. 다시 시도해 주세요.",
  ],
  da: [
    "Leveringsoplysninger", "Kontaktoplysninger", "Fornavn", "Efternavn", "Telefonnummer", "E-mail",
    "Leveringsadresse", "Land", "By", "Vej og husnummer", "Lejlighed, etage eller indgang", "Region", "Postnummer", "Besked til buddet", "valgfrit",
    "Bekræft ordre og fortsæt til WhatsApp", "Leveringsoplysningerne gemmes med ordren. Kun produkter og ordrenummer sendes til WhatsApp.", "Ordren kunne ikke bekræftes. Prøv igen.",
  ],
  sv: [
    "Leveransuppgifter", "Kontaktuppgifter", "Förnamn", "Efternamn", "Telefonnummer", "E-post",
    "Leveransadress", "Land", "Ort", "Gata och husnummer", "Lägenhet, våning eller port", "Region", "Postnummer", "Leveransanvisningar", "valfritt",
    "Bekräfta beställning och gå vidare till WhatsApp", "Leveransuppgifterna sparas med beställningen. Bara produkter och ordernummer skickas till WhatsApp.", "Det gick inte att bekräfta beställningen. Försök igen.",
  ],
  el: [
    "Στοιχεία αποστολής", "Στοιχεία επικοινωνίας", "Όνομα", "Επώνυμο", "Τηλέφωνο", "Email",
    "Διεύθυνση αποστολής", "Χώρα", "Πόλη", "Οδός και αριθμός", "Διαμέρισμα, όροφος ή είσοδος", "Περιφέρεια", "Τ.Κ.", "Οδηγίες παράδοσης", "προαιρετικό",
    "Επιβεβαίωση παραγγελίας και συνέχεια στο WhatsApp", "Τα στοιχεία αποστολής αποθηκεύονται με την παραγγελία. Στο WhatsApp αποστέλλονται μόνο τα προϊόντα και ο αριθμός παραγγελίας.", "Αδύνατη η επιβεβαίωση της παραγγελίας. Δοκιμάστε ξανά.",
  ],
  ro: [
    "Detalii de livrare", "Date de contact", "Prenume", "Nume de familie", "Telefon", "E-mail",
    "Adresă de livrare", "Țară", "Oraș", "Stradă și număr", "Apartament, etaj sau intrare", "Județ sau regiune", "Cod poștal", "Instrucțiuni de livrare", "opțional",
    "Confirmă comanda și continuă pe WhatsApp", "Datele de livrare se salvează cu comanda. Doar produsele și numărul comenzii sunt trimise pe WhatsApp.", "Comanda nu a putut fi confirmată. Încearcă din nou.",
  ],
  hr: [
    "Podaci za dostavu", "Podaci za kontakt", "Ime", "Prezime", "Telefon", "E-pošta",
    "Adresa dostave", "Država", "Grad", "Ulica i kućni broj", "Stan, kat ili ulaz", "Županija ili regija", "Poštanski broj", "Napomene za dostavu", "neobavezno",
    "Potvrdi narudžbu i prijeđi na WhatsApp", "Podaci za dostavu spremaju se uz narudžbu. Na WhatsApp se šalju samo proizvodi i broj narudžbe.", "Nije moguće potvrditi narudžbu. Pokušajte ponovno.",
  ],
  fi: [
    "Toimitustiedot", "Yhteystiedot", "Etunimi", "Sukunimi", "Puhelinnumero", "Sähköposti",
    "Toimitusosoite", "Maa", "Kaupunki", "Katu ja talon numero", "Asunto, kerros tai sisäänkäynti", "Alue", "Postinumero", "Toimitusohjeet", "valinnainen",
    "Vahvista tilaus ja jatka WhatsAppiin", "Toimitustiedot tallennetaan tilauksen yhteyteen. WhatsAppiin lähetetään vain tuotteet ja tilausnumero.", "Tilausta ei voitu vahvistaa. Yritä uudelleen.",
  ],
  bg: [
    "Данни за доставка", "Данни за контакт", "Име", "Фамилия", "Телефон", "Имейл",
    "Адрес за доставка", "Държава", "Град", "Улица и номер", "Апартамент, етаж или вход", "Област", "Пощенски код", "Бележки за доставка", "по избор",
    "Потвърждаване на поръчката и преминаване към WhatsApp", "Данните за доставка се запазват с поръчката. В WhatsApp се изпращат само продуктите и номерът на поръчката.", "Поръчката не бе потвърдена. Опитайте отново.",
  ],
  sr: [
    "Подаци за доставу", "Контакт подаци", "Име", "Презиме", "Телефон", "Имејл",
    "Адреса за доставу", "Држава", "Град", "Улица и број", "Стан, спрат или улаз", "Округ или регион", "Поштански број", "Напомене за доставу", "опционо",
    "Потврди поруџбину и настави на WhatsApp", "Подаци за доставу се чувају уз поруџбину. На WhatsApp се шаљу само производи и број поруџбине.", "Поруџбина није потврђена. Покушајте поново.",
  ],
  sk: [
    "Údaje o doručení", "Kontaktné údaje", "Meno", "Priezvisko", "Telefón", "E-mail",
    "Adresa doručenia", "Krajina", "Mesto", "Ulica a číslo domu", "Byt, poschodie alebo vchod", "Kraj", "PSČ", "Pokyny na doručenie", "nepovinné",
    "Potvrdiť objednávku a prejsť na WhatsApp", "Údaje o doručení sa uložia s objednávkou. Na WhatsApp sa odošlú len produkty a číslo objednávky.", "Objednávku sa nepodarilo potvrdiť. Skúste to znova.",
  ],
  sl: [
    "Podatki za dostavo", "Kontaktni podatki", "Ime", "Priimek", "Telefon", "E-pošta",
    "Naslov za dostavo", "Država", "Kraj", "Ulica in hišna številka", "Stanovanje, nadstropje ali vhod", "Regija", "Poštna številka", "Navodila za dostavo", "neobvezno",
    "Potrdi naročilo in nadaljuj v WhatsApp", "Podatki za dostavo se shranijo z naročilom. V WhatsApp se pošljejo samo izdelki in številka naročila.", "Naročila ni bilo mogoče potrditi. Poskusite znova.",
  ],
  id: [
    "Detail pengiriman", "Informasi kontak", "Nama depan", "Nama belakang", "Nomor telepon", "Email",
    "Alamat pengiriman", "Negara", "Kota", "Jalan dan nomor rumah", "Unit, lantai, atau pintu masuk", "Provinsi", "Kode pos", "Catatan pengiriman", "opsional",
    "Konfirmasi pesanan dan lanjutkan ke WhatsApp", "Detail pengiriman disimpan bersama pesanan. Hanya produk dan nomor pesanan yang dikirim ke WhatsApp.", "Pesanan tidak dapat dikonfirmasi. Coba lagi.",
  ],
  th: [
    "ข้อมูลการจัดส่ง", "ข้อมูลติดต่อ", "ชื่อ", "นามสกุล", "หมายเลขโทรศัพท์", "อีเมล",
    "ที่อยู่จัดส่ง", "ประเทศ", "เมือง", "ถนนและบ้านเลขที่", "ห้อง ชั้น หรือทางเข้า", "จังหวัดหรือภูมิภาค", "รหัสไปรษณีย์", "หมายเหตุการจัดส่ง", "ไม่บังคับ",
    "ยืนยันคำสั่งซื้อและไปที่ WhatsApp", "ข้อมูลจัดส่งจะถูกบันทึกไว้กับคำสั่งซื้อ โดยส่งเฉพาะรายการสินค้าและหมายเลขคำสั่งซื้อไปยัง WhatsApp", "ไม่สามารถยืนยันคำสั่งซื้อได้ โปรดลองอีกครั้ง",
  ],
  vi: [
    "Thông tin giao hàng", "Thông tin liên hệ", "Tên", "Họ", "Số điện thoại", "Email",
    "Địa chỉ giao hàng", "Quốc gia", "Thành phố", "Số nhà và tên đường", "Căn hộ, tầng hoặc lối vào", "Tỉnh hoặc khu vực", "Mã bưu chính", "Ghi chú giao hàng", "không bắt buộc",
    "Xác nhận đơn hàng và tiếp tục đến WhatsApp", "Thông tin giao hàng được lưu cùng đơn hàng. Chỉ danh sách sản phẩm và mã đơn hàng được gửi đến WhatsApp.", "Không thể xác nhận đơn hàng. Vui lòng thử lại.",
  ],
  ms: [
    "Butiran penghantaran", "Maklumat hubungan", "Nama pertama", "Nama keluarga", "Nombor telefon", "E-mel",
    "Alamat penghantaran", "Negara", "Bandar", "Jalan dan nombor rumah", "Unit, tingkat atau pintu masuk", "Negeri atau wilayah", "Poskod", "Nota penghantaran", "pilihan",
    "Sahkan pesanan dan teruskan ke WhatsApp", "Butiran penghantaran disimpan bersama pesanan. Hanya produk dan nombor pesanan dihantar ke WhatsApp.", "Pesanan tidak dapat disahkan. Cuba lagi.",
  ],
  fil: [
    "Mga detalye ng paghahatid", "Impormasyon sa pakikipag-ugnayan", "Pangalan", "Apelyido", "Numero ng telepono", "Email",
    "Address ng paghahatid", "Bansa", "Lungsod", "Kalye at numero ng bahay", "Unit, palapag o pasukan", "Probinsya o rehiyon", "Postal code", "Tagubilin sa paghahatid", "opsyonal",
    "Kumpirmahin ang order at magpatuloy sa WhatsApp", "Ise-save ang detalye ng paghahatid kasama ng order. Mga produkto at numero ng order lang ang ipapadala sa WhatsApp.", "Hindi makumpirma ang order. Pakisubukang muli.",
  ],
  hu: [
    "Szállítási adatok", "Elérhetőség", "Keresztnév", "Vezetéknév", "Telefonszám", "E-mail",
    "Szállítási cím", "Ország", "Település", "Utca és házszám", "Lakás, emelet vagy bejárat", "Megye vagy régió", "Irányítószám", "Megjegyzés a szállításhoz", "nem kötelező",
    "Rendelés megerősítése és továbblépés a WhatsAppra", "A szállítási adatok a rendeléssel együtt tárolódnak. A WhatsAppra csak a termékek és a rendelési szám kerül.", "A rendelést nem sikerült megerősíteni. Próbálja újra.",
  ],
};

export function shippingCopy(language) {
  const [title, contact, firstName, lastName, phone, email, address, country, city, street, addressLine2, region, postalCode, notes, optional, confirm, privacy, error] = labels[language] ?? labels.en;
  return { title, contact, firstName, lastName, phone, email, address, country, city, street, addressLine2, region, postalCode, notes, optional, confirm, privacy, error };
}
