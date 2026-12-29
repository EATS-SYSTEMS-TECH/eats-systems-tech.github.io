// Loaded only for carts that need delivery. Each row contains the checkout
// title, contact fields, address fields with the notes hint, the confirm button
// and the order error. The privacy notice is in js/shop-order-copy.js.
const labels = {
  en: [
    "Shipping details", "Contact details", "First name", "Last name", "Phone number", "Email",
    "Shipping address", "Country", "City or town", "Street and house number", "Apartment, floor, or entrance", "State or region", "Postal code", "Delivery notes", "optional", "Do not write a gate or door code here.",
    "Send order request and continue to WhatsApp", "We couldn't send your order request. Please try again.",
  ],
  he: [
    "פרטי משלוח", "פרטי קשר", "שם פרטי", "שם משפחה", "מספר טלפון", "אימייל",
    "כתובת למשלוח", "מדינה", "עיר או יישוב", "רחוב ומספר בית", "דירה, קומה או כניסה", "מחוז או אזור", "מיקוד", "הערות למשלוח", "לא חובה", "אל תכתבו כאן קוד כניסה לשער או לדלת.",
    "שליחת בקשת הזמנה והמשך ל־WhatsApp", "לא הצלחנו לשלוח את בקשת ההזמנה. נסו שוב.",
  ],
  ar: [
    "بيانات التوصيل", "بيانات التواصل", "الاسم الأول", "اسم العائلة", "رقم الهاتف", "البريد الإلكتروني",
    "عنوان التوصيل", "البلد", "المدينة أو البلدة", "الشارع ورقم المبنى", "الشقة أو الطابق أو المدخل", "المنطقة أو المحافظة", "الرمز البريدي", "ملاحظات التوصيل", "اختياري", "لا تكتب هنا رمز الدخول الخاص بالبوابة أو الباب.",
    "إرسال الطلب المبدئي والمتابعة إلى WhatsApp", "تعذّر إرسال طلبك المبدئي. حاول مرة أخرى.",
  ],
  es: [
    "Datos de envío", "Datos de contacto", "Nombre", "Apellidos", "Número de teléfono", "Correo electrónico",
    "Dirección de envío", "País", "Ciudad o localidad", "Calle y número", "Apartamento, piso o entrada", "Estado, provincia o región", "Código postal", "Notas para la entrega", "opcional", "No escribas aquí el código de acceso de un portón o una puerta.",
    "Enviar solicitud de pedido y continuar en WhatsApp", "No pudimos enviar tu solicitud de pedido. Inténtalo de nuevo.",
  ],
  fr: [
    "Informations de livraison", "Coordonnées", "Prénom", "Nom", "Numéro de téléphone", "Adresse e-mail",
    "Adresse de livraison", "Pays", "Ville ou commune", "Numéro et rue", "Appartement, étage ou entrée", "Province ou région", "Code postal", "Instructions de livraison", "facultatif", "N’indiquez pas ici le code d’un portail ou d’une porte.",
    "Envoyer la demande de commande et continuer sur WhatsApp", "Impossible d’envoyer votre demande de commande. Veuillez réessayer.",
  ],
  de: [
    "Lieferdaten", "Kontaktdaten", "Vorname", "Nachname", "Telefonnummer", "E-Mail",
    "Lieferadresse", "Land", "Ort", "Straße und Hausnummer", "Wohnung, Etage oder Eingang", "Bundesland oder Region", "Postleitzahl", "Hinweise zur Lieferung", "optional", "Geben Sie hier keinen Zugangscode für ein Tor oder eine Tür an.",
    "Bestellanfrage senden und weiter zu WhatsApp", "Ihre Bestellanfrage konnte nicht gesendet werden. Bitte versuchen Sie es erneut.",
  ],
  nl: [
    "Bezorggegevens", "Contactgegevens", "Voornaam", "Achternaam", "Telefoonnummer", "E-mailadres",
    "Bezorgadres", "Land", "Plaats", "Straat en huisnummer", "Appartement, verdieping of ingang", "Provincie of regio", "Postcode", "Opmerkingen voor de bezorging", "optioneel", "Vermeld hier geen toegangscode van een poort of deur.",
    "Bestelaanvraag versturen en verder naar WhatsApp", "We konden je bestelaanvraag niet versturen. Probeer het opnieuw.",
  ],
  it: [
    "Dati di spedizione", "Dati di contatto", "Nome", "Cognome", "Numero di telefono", "Email",
    "Indirizzo di spedizione", "Paese", "Città o località", "Via e numero civico", "Interno, piano o scala", "Provincia o regione", "CAP", "Note per la consegna", "facoltativo", "Non scrivere qui il codice di accesso di un cancello o di una porta.",
    "Invia la richiesta d’ordine e continua su WhatsApp", "Non siamo riusciti a inviare la richiesta d’ordine. Riprova.",
  ],
  pt: [
    "Dados de envio", "Dados de contacto", "Nome", "Apelido", "Número de telefone", "E-mail",
    "Morada de envio", "País", "Cidade ou localidade", "Rua e número de porta", "Apartamento, andar ou entrada", "Distrito ou região", "Código postal", "Observações para o envio", "opcional", "Não escreva aqui o código de acesso de um portão ou de uma porta.",
    "Enviar pedido de encomenda e continuar no WhatsApp", "Não foi possível enviar o pedido de encomenda. Tente novamente.",
  ],
  "pt-BR": [
    "Dados de entrega", "Dados de contato", "Nome", "Sobrenome", "Número de telefone", "E-mail",
    "Endereço de entrega", "País", "Cidade", "Rua e número", "Apartamento, andar ou bloco", "Estado ou região", "CEP", "Observações para a entrega", "opcional", "Não escreva aqui o código de acesso de um portão ou de uma porta.",
    "Enviar solicitação de pedido e continuar no WhatsApp", "Não foi possível enviar sua solicitação de pedido. Tente novamente.",
  ],
  pl: [
    "Dane do wysyłki", "Dane kontaktowe", "Imię", "Nazwisko", "Numer telefonu", "E-mail",
    "Adres dostawy", "Kraj", "Miejscowość", "Ulica i numer domu", "Mieszkanie, piętro lub klatka", "Województwo lub region", "Kod pocztowy", "Uwagi do dostawy", "opcjonalnie", "Nie wpisuj tutaj kodu do bramy ani drzwi.",
    "Wyślij zapytanie ofertowe i przejdź do WhatsApp", "Nie udało się wysłać zapytania ofertowego. Spróbuj ponownie.",
  ],
  no: [
    "Leveringsinformasjon", "Kontaktinformasjon", "Fornavn", "Etternavn", "Telefonnummer", "E-post",
    "Leveringsadresse", "Land", "By eller sted", "Gate og husnummer", "Leilighet, etasje eller inngang", "Fylke eller region", "Postnummer", "Merknader til leveringen", "valgfritt", "Ikke skriv koden til en port eller dør her.",
    "Send bestillingsforespørsel og fortsett til WhatsApp", "Vi kunne ikke sende bestillingsforespørselen. Prøv igjen.",
  ],
  cs: [
    "Údaje o doručení", "Kontaktní údaje", "Jméno", "Příjmení", "Telefonní číslo", "E-mail",
    "Doručovací adresa", "Země", "Město nebo obec", "Ulice a číslo domu", "Byt, patro nebo vchod", "Kraj nebo region", "PSČ", "Poznámky k doručení", "nepovinné", "Nepište sem kód k bráně ani ke dveřím.",
    "Odeslat poptávku a pokračovat na WhatsApp", "Poptávku se nepodařilo odeslat. Zkuste to znovu.",
  ],
  ru: [
    "Данные для доставки", "Контактные данные", "Имя", "Фамилия", "Номер телефона", "Электронная почта",
    "Адрес доставки", "Страна", "Город или населённый пункт", "Улица и номер дома", "Квартира, этаж или подъезд", "Область или регион", "Почтовый индекс", "Комментарий к доставке", "необязательно", "Не указывайте здесь код от ворот или двери.",
    "Отправить заявку на заказ и перейти в WhatsApp", "Не удалось отправить заявку на заказ. Попробуйте ещё раз.",
  ],
  uk: [
    "Дані для доставки", "Контактні дані", "Ім’я", "Прізвище", "Номер телефону", "Електронна пошта",
    "Адреса доставки", "Країна", "Населений пункт", "Вулиця та номер будинку", "Квартира, поверх або під’їзд", "Область або регіон", "Поштовий індекс", "Примітки до доставки", "необов’язково", "Не вказуйте тут код від воріт або дверей.",
    "Надіслати заявку на замовлення та перейти у WhatsApp", "Не вдалося надіслати заявку на замовлення. Спробуйте ще раз.",
  ],
  tr: [
    "Teslimat bilgileri", "İletişim bilgileri", "Ad", "Soyad", "Telefon numarası", "E-posta",
    "Teslimat adresi", "Ülke", "İlçe veya şehir", "Sokak ve bina numarası", "Daire, kat veya giriş", "İl veya bölge", "Posta kodu", "Teslimat notları", "isteğe bağlı", "Buraya bahçe kapısı veya kapı giriş kodu yazmayın.",
    "Sipariş talebini gönder ve WhatsApp'a geç", "Sipariş talebiniz gönderilemedi. Lütfen tekrar deneyin.",
  ],
  hi: [
    "डिलीवरी की जानकारी", "संपर्क की जानकारी", "पहला नाम", "उपनाम", "फ़ोन नंबर", "ईमेल",
    "डिलीवरी का पता", "देश", "शहर या क़स्बा", "गली और मकान नंबर", "फ़्लैट, मंज़िल या प्रवेश द्वार", "राज्य या क्षेत्र", "पिन कोड", "डिलीवरी के निर्देश", "वैकल्पिक", "यहाँ गेट या दरवाज़े का कोड न लिखें।",
    "ऑर्डर का अनुरोध भेजें और WhatsApp पर जाएँ", "ऑर्डर का अनुरोध नहीं भेजा जा सका। फिर से कोशिश करें।",
  ],
  bn: [
    "ডেলিভারির তথ্য", "যোগাযোগের তথ্য", "নাম", "পদবি", "ফোন নম্বর", "ইমেল",
    "ডেলিভারির ঠিকানা", "দেশ", "শহর বা এলাকা", "রাস্তা ও বাড়ির নম্বর", "ফ্ল্যাট, তলা বা প্রবেশপথ", "জেলা বা অঞ্চল", "পোস্ট কোড", "ডেলিভারির জন্য নোট", "ঐচ্ছিক", "এখানে গেট বা দরজার কোড লিখবেন না।",
    "অর্ডারের অনুরোধ পাঠিয়ে WhatsApp-এ এগিয়ে যান", "অর্ডারের অনুরোধ পাঠানো যায়নি। আবার চেষ্টা করুন।",
  ],
  mr: [
    "डिलिव्हरीची माहिती", "संपर्क माहिती", "नाव", "आडनाव", "फोन नंबर", "ईमेल",
    "डिलिव्हरीचा पत्ता", "देश", "शहर किंवा गाव", "रस्ता आणि घर क्रमांक", "फ्लॅट, मजला किंवा विंग", "राज्य किंवा प्रदेश", "पिन कोड", "डिलिव्हरीसाठी सूचना", "ऐच्छिक", "इथे गेट किंवा दरवाजाचा कोड लिहू नका.",
    "ऑर्डरची विनंती पाठवा आणि WhatsApp वर जा", "ऑर्डरची विनंती पाठवता आली नाही. पुन्हा प्रयत्न करा.",
  ],
  te: [
    "డెలివరీ వివరాలు", "సంప్రదింపు వివరాలు", "పేరు", "ఇంటి పేరు", "ఫోన్ నంబర్", "ఇమెయిల్",
    "డెలివరీ చిరునామా", "దేశం", "నగరం లేదా ఊరు", "వీధి, ఇంటి నంబర్", "ఫ్లాట్, అంతస్తు లేదా ప్రవేశ ద్వారం", "రాష్ట్రం లేదా ప్రాంతం", "పిన్ కోడ్", "డెలివరీ సూచనలు", "తప్పనిసరి కాదు", "గేటు లేదా తలుపు కోడ్‌ను ఇక్కడ రాయవద్దు.",
    "ఆర్డర్ అభ్యర్థన పంపి WhatsAppకు వెళ్లండి", "మీ ఆర్డర్ అభ్యర్థనను పంపలేకపోయాము. మళ్లీ ప్రయత్నించండి.",
  ],
  "zh-Hans": [
    "配送信息", "联系方式", "名", "姓", "电话号码", "电子邮箱",
    "收货地址", "国家或地区", "城市或乡镇", "街道和门牌号", "房号、楼层或单元", "省、州或地区", "邮政编码", "配送备注", "选填", "请勿在此填写大门或房门的密码。",
    "发送订购申请并前往 WhatsApp", "无法发送订购申请，请重试。",
  ],
  "zh-Hant": [
    "配送資訊", "聯絡方式", "名字", "姓氏", "電話號碼", "電子郵件",
    "收件地址", "國家或地區", "城市或鄉鎮", "街道和門牌號碼", "室號、樓層或棟別", "州、省或地區", "郵遞區號", "配送備註", "選填", "請勿在此填寫大門或門鎖的密碼。",
    "送出訂購申請並前往 WhatsApp", "無法送出訂購申請，請再試一次。",
  ],
  ja: [
    "配送情報", "連絡先", "名", "姓", "電話番号", "メールアドレス",
    "お届け先", "国・地域", "市区町村", "町名・番地", "建物名・部屋番号・階", "都道府県", "郵便番号", "配送に関する備考", "任意", "門やドアの暗証番号は、ここに記入しないでください。",
    "注文リクエストを送信して WhatsApp へ進む", "注文リクエストを送信できませんでした。もう一度お試しください。",
  ],
  ko: [
    "배송 정보", "연락처", "이름", "성", "전화번호", "이메일",
    "배송지", "국가", "시·군·구", "도로명 및 건물 번호", "동·호수, 층 또는 출입구", "시·도", "우편번호", "배송 요청 사항", "선택", "대문이나 현관문 비밀번호는 여기에 적지 마세요.",
    "주문 요청 보내고 WhatsApp으로 이동", "주문 요청을 보내지 못했습니다. 다시 시도해 주세요.",
  ],
  da: [
    "Leveringsoplysninger", "Kontaktoplysninger", "Fornavn", "Efternavn", "Telefonnummer", "E-mail",
    "Leveringsadresse", "Land", "By", "Vej og husnummer", "Lejlighed, etage eller opgang", "Region", "Postnummer", "Bemærkninger til leveringen", "valgfrit", "Skriv ikke koden til en port eller dør her.",
    "Send ordreforespørgsel, og fortsæt til WhatsApp", "Vi kunne ikke sende din ordreforespørgsel. Prøv igen.",
  ],
  sv: [
    "Leveransuppgifter", "Kontaktuppgifter", "Förnamn", "Efternamn", "Telefonnummer", "E-post",
    "Leveransadress", "Land", "Ort", "Gata och husnummer", "Lägenhet, våning eller uppgång", "Län eller region", "Postnummer", "Leveransanvisningar", "valfritt", "Skriv inte koden till en grind eller dörr här.",
    "Skicka beställningsförfrågan och gå vidare till WhatsApp", "Det gick inte att skicka din beställningsförfrågan. Försök igen.",
  ],
  el: [
    "Στοιχεία αποστολής", "Στοιχεία επικοινωνίας", "Όνομα", "Επώνυμο", "Αριθμός τηλεφώνου", "Email",
    "Διεύθυνση αποστολής", "Χώρα", "Πόλη ή οικισμός", "Οδός και αριθμός", "Διαμέρισμα, όροφος ή είσοδος", "Νομός ή περιοχή", "Τ.Κ.", "Σχόλια για την αποστολή", "προαιρετικό", "Μη γράψετε εδώ κωδικό πύλης ή πόρτας.",
    "Αποστολή αιτήματος παραγγελίας και συνέχεια στο WhatsApp", "Δεν μπορέσαμε να στείλουμε το αίτημα παραγγελίας. Δοκιμάστε ξανά.",
  ],
  ro: [
    "Date de livrare", "Date de contact", "Prenume", "Nume de familie", "Număr de telefon", "E-mail",
    "Adresă de livrare", "Țară", "Localitate", "Stradă și număr", "Apartament, etaj sau scară", "Județ sau regiune", "Cod poștal", "Observații pentru livrare", "opțional", "Nu scrieți aici codul de la poartă sau de la ușă.",
    "Trimiteți cererea de comandă și continuați pe WhatsApp", "Nu am putut trimite cererea de comandă. Încercați din nou.",
  ],
  hr: [
    "Podaci za dostavu", "Podaci za kontakt", "Ime", "Prezime", "Broj telefona", "E-pošta",
    "Adresa za dostavu", "Država", "Grad ili mjesto", "Ulica i kućni broj", "Stan, kat ili ulaz", "Županija ili regija", "Poštanski broj", "Napomene za dostavu", "neobavezno", "Ovdje nemojte upisivati šifru za kapiju ili vrata.",
    "Pošaljite zahtjev za narudžbu i nastavite na WhatsApp", "Nismo uspjeli poslati zahtjev za narudžbu. Pokušajte ponovno.",
  ],
  fi: [
    "Toimitustiedot", "Yhteystiedot", "Etunimi", "Sukunimi", "Puhelinnumero", "Sähköposti",
    "Toimitusosoite", "Maa", "Paikkakunta", "Katu ja talonumero", "Asunto, kerros tai porras", "Maakunta tai alue", "Postinumero", "Lisätietoja toimitusta varten", "valinnainen", "Älä kirjoita tähän portin tai oven koodia.",
    "Lähetä tilauspyyntö ja jatka WhatsAppiin", "Tilauspyyntöä ei voitu lähettää. Yritä uudelleen.",
  ],
  bg: [
    "Данни за доставка", "Данни за контакт", "Име", "Фамилия", "Телефонен номер", "Имейл",
    "Адрес за доставка", "Държава", "Град или село", "Улица и номер", "Апартамент, етаж или вход", "Област", "Пощенски код", "Бележки за доставката", "по избор", "Не пишете тук код за портал или врата.",
    "Изпратете заявка за поръчка и продължете към WhatsApp", "Не успяхме да изпратим заявката за поръчка. Опитайте отново.",
  ],
  sr: [
    "Подаци за испоруку", "Подаци за контакт", "Име", "Презиме", "Број телефона", "Имејл",
    "Адреса за испоруку", "Држава", "Град или место", "Улица и број", "Стан, спрат или улаз", "Округ или регион", "Поштански број", "Напомене за испоруку", "није обавезно", "Немојте овде уписивати шифру за капију или врата.",
    "Пошаљи захтев за поруџбину и настави на WhatsApp", "Нисмо успели да пошаљемо захтев за поруџбину. Покушајте поново.",
  ],
  sk: [
    "Dodacie údaje", "Kontaktné údaje", "Meno", "Priezvisko", "Telefónne číslo", "E-mail",
    "Adresa doručenia", "Krajina", "Mesto alebo obec", "Ulica a číslo domu", "Byt, poschodie alebo vchod", "Kraj alebo región", "PSČ", "Poznámky k doručeniu", "nepovinné", "Nepíšte sem kód od brány ani od dverí.",
    "Odoslať dopyt a prejsť na WhatsApp", "Dopyt sa nepodarilo odoslať. Skúste to znova.",
  ],
  sl: [
    "Podatki za dostavo", "Kontaktni podatki", "Ime", "Priimek", "Telefonska številka", "E-pošta",
    "Naslov za dostavo", "Država", "Kraj", "Ulica in hišna številka", "Stanovanje, nadstropje ali vhod", "Regija", "Poštna številka", "Opombe za dostavo", "neobvezno", "Sem ne vpisujte kode za dvoriščna ali vhodna vrata.",
    "Pošlji povpraševanje za naročilo in nadaljuj v WhatsAppu", "Povpraševanja za naročilo ni bilo mogoče poslati. Poskusite znova.",
  ],
  id: [
    "Detail pengiriman", "Informasi kontak", "Nama depan", "Nama belakang", "Nomor telepon", "Email",
    "Alamat pengiriman", "Negara", "Kota atau kabupaten", "Jalan dan nomor rumah", "Unit, lantai, atau pintu masuk", "Provinsi atau wilayah", "Kode pos", "Catatan pengiriman", "opsional", "Jangan tulis kode gerbang atau pintu di sini.",
    "Kirim permintaan pesanan dan lanjutkan ke WhatsApp", "Permintaan pesanan tidak dapat dikirim. Coba lagi.",
  ],
  th: [
    "ข้อมูลการจัดส่ง", "ข้อมูลติดต่อ", "ชื่อ", "นามสกุล", "หมายเลขโทรศัพท์", "อีเมล",
    "ที่อยู่จัดส่ง", "ประเทศ", "เมืองหรืออำเภอ", "ถนนและบ้านเลขที่", "ห้อง ชั้น หรือทางเข้า", "จังหวัดหรือภูมิภาค", "รหัสไปรษณีย์", "หมายเหตุการจัดส่ง", "ไม่บังคับ", "โปรดอย่าเขียนรหัสประตูรั้วหรือรหัสประตูไว้ที่นี่",
    "ส่งคำขอสั่งซื้อและไปที่ WhatsApp", "ไม่สามารถส่งคำขอสั่งซื้อได้ โปรดลองอีกครั้ง",
  ],
  vi: [
    "Thông tin giao hàng", "Thông tin liên hệ", "Tên", "Họ", "Số điện thoại", "Email",
    "Địa chỉ giao hàng", "Quốc gia", "Thành phố hoặc thị trấn", "Số nhà và tên đường", "Số căn hộ, tầng hoặc sảnh", "Tỉnh hoặc khu vực", "Mã bưu chính", "Ghi chú giao hàng", "không bắt buộc", "Vui lòng không ghi mã mở cổng hoặc mã mở cửa ở đây.",
    "Gửi yêu cầu đặt hàng và tiếp tục trên WhatsApp", "Không gửi được yêu cầu đặt hàng. Vui lòng thử lại.",
  ],
  ms: [
    "Butiran penghantaran", "Maklumat hubungan", "Nama pertama", "Nama keluarga", "Nombor telefon", "E-mel",
    "Alamat penghantaran", "Negara", "Bandar atau pekan", "Jalan dan nombor rumah", "Unit, tingkat atau pintu masuk", "Negeri atau wilayah", "Poskod", "Catatan untuk penghantaran", "tidak wajib", "Jangan tulis kod pintu pagar atau kod pintu di sini.",
    "Hantar permintaan pesanan dan teruskan ke WhatsApp", "Permintaan pesanan tidak dapat dihantar. Sila cuba lagi.",
  ],
  fil: [
    "Mga detalye ng delivery", "Mga contact detail", "Pangalan", "Apelyido", "Numero ng telepono", "Email",
    "Address para sa delivery", "Bansa", "Lungsod o bayan", "Kalye at numero ng bahay", "Unit, palapag o pasukan", "Probinsya o rehiyon", "Postal code", "Mga tala para sa delivery", "opsyonal", "Huwag isulat dito ang code ng gate o pinto.",
    "Ipadala ang order request at magpatuloy sa WhatsApp", "Hindi namin naipadala ang order request. Pakisubukang muli.",
  ],
  hu: [
    "Szállítási adatok", "Elérhetőség", "Keresztnév", "Vezetéknév", "Telefonszám", "E-mail-cím",
    "Szállítási cím", "Ország", "Település", "Utca és házszám", "Lakás, emelet vagy bejárat", "Megye vagy régió", "Irányítószám", "Megjegyzés a szállításhoz", "nem kötelező", "Ne írjon ide kapukódot vagy ajtókódot.",
    "Rendelési igény küldése és tovább a WhatsAppra", "Nem sikerült elküldeni a rendelési igényt. Próbálja újra.",
  ],
};

export function shippingCopy(language) {
  const [title, contact, firstName, lastName, phone, email, address, country, city, street, addressLine2, region, postalCode, notes, optional, notesHint, confirm, error] = labels[language] ?? labels.en;
  return { title, contact, firstName, lastName, phone, email, address, country, city, street, addressLine2, region, postalCode, notes, optional, notesHint, confirm, error };
}
