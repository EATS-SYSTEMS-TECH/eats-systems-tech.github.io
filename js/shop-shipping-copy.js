// Loaded only for carts that need delivery. Each row contains the checkout
// title, contact fields, address fields and the three final order messages.
const labels = {
  en: [
    "Shipping details", "Contact details", "First name", "Last name", "Phone number", "Email",
    "Shipping address", "Country", "City or town", "Street and house number", "Apartment, floor, or entrance", "State or region", "Postal code", "Delivery notes", "optional",
    "Send order request and continue to WhatsApp", "Your shipping details will be saved with the order. Only the product list and order number will be sent to WhatsApp.", "We couldn't send your order request. Please try again.",
  ],
  he: [
    "פרטי משלוח", "פרטי קשר", "שם פרטי", "שם משפחה", "מספר טלפון", "אימייל",
    "כתובת למשלוח", "מדינה", "עיר או יישוב", "רחוב ומספר בית", "דירה, קומה או כניסה", "מחוז או אזור", "מיקוד", "הערות למשלוח", "לא חובה",
    "שליחת בקשת הזמנה והמשך ל־WhatsApp", "פרטי המשלוח יישמרו בהזמנה. ל־WhatsApp יועברו רק רשימת המוצרים ומספר ההזמנה.", "לא הצלחנו לשלוח את בקשת ההזמנה. נסו שוב.",
  ],
  ar: [
    "بيانات التوصيل", "بيانات التواصل", "الاسم الأول", "اسم العائلة", "رقم الهاتف", "البريد الإلكتروني",
    "عنوان التوصيل", "البلد", "المدينة أو البلدة", "الشارع ورقم المبنى", "الشقة أو الطابق أو المدخل", "المنطقة أو المحافظة", "الرمز البريدي", "ملاحظات التوصيل", "اختياري",
    "إرسال الطلب المبدئي والمتابعة إلى WhatsApp", "تُحفظ بيانات التوصيل مع الطلب. ولا يُنقل إلى WhatsApp سوى قائمة المنتجات ورقم الطلب.", "تعذّر إرسال طلبك المبدئي. حاول مرة أخرى.",
  ],
  es: [
    "Datos de envío", "Datos de contacto", "Nombre", "Apellidos", "Número de teléfono", "Correo electrónico",
    "Dirección de envío", "País", "Ciudad o localidad", "Calle y número", "Apartamento, piso o entrada", "Estado, provincia o región", "Código postal", "Notas para la entrega", "opcional",
    "Enviar solicitud de pedido y continuar en WhatsApp", "Tus datos de envío se guardarán con el pedido. A WhatsApp solo se enviarán la lista de productos y el número de pedido.", "No pudimos enviar tu solicitud de pedido. Inténtalo de nuevo.",
  ],
  fr: [
    "Informations de livraison", "Coordonnées", "Prénom", "Nom", "Numéro de téléphone", "Adresse e-mail",
    "Adresse de livraison", "Pays", "Ville ou commune", "Numéro et rue", "Appartement, étage ou entrée", "Province ou région", "Code postal", "Instructions de livraison", "facultatif",
    "Envoyer la demande de commande et continuer sur WhatsApp", "Les informations de livraison seront enregistrées avec la commande. Seuls la liste des produits et le numéro de commande seront transmis à WhatsApp.", "Impossible d’envoyer votre demande de commande. Veuillez réessayer.",
  ],
  de: [
    "Lieferdaten", "Kontaktdaten", "Vorname", "Nachname", "Telefonnummer", "E-Mail",
    "Lieferadresse", "Land", "Ort", "Straße und Hausnummer", "Wohnung, Etage oder Eingang", "Bundesland oder Region", "Postleitzahl", "Hinweise zur Lieferung", "optional",
    "Bestellanfrage senden und weiter zu WhatsApp", "Ihre Lieferdaten werden mit der Bestellung gespeichert. An WhatsApp werden nur die Produktliste und die Bestellnummer übermittelt.", "Ihre Bestellanfrage konnte nicht gesendet werden. Bitte versuchen Sie es erneut.",
  ],
  nl: [
    "Bezorggegevens", "Contactgegevens", "Voornaam", "Achternaam", "Telefoonnummer", "E-mailadres",
    "Bezorgadres", "Land", "Plaats", "Straat en huisnummer", "Appartement, verdieping of ingang", "Provincie of regio", "Postcode", "Opmerkingen voor de bezorging", "optioneel",
    "Bestelaanvraag versturen en verder naar WhatsApp", "Je bezorggegevens worden bij de bestelling opgeslagen. Alleen de productlijst en het bestelnummer gaan naar WhatsApp.", "We konden je bestelaanvraag niet versturen. Probeer het opnieuw.",
  ],
  it: [
    "Dati di spedizione", "Dati di contatto", "Nome", "Cognome", "Numero di telefono", "Email",
    "Indirizzo di spedizione", "Paese", "Città o località", "Via e numero civico", "Interno, piano o scala", "Provincia o regione", "CAP", "Note per la consegna", "facoltativo",
    "Invia la richiesta d’ordine e continua su WhatsApp", "I dati di spedizione vengono salvati con l’ordine. A WhatsApp vengono inviati solo l’elenco dei prodotti e il numero d’ordine.", "Non siamo riusciti a inviare la richiesta d’ordine. Riprova.",
  ],
  pt: [
    "Dados de envio", "Dados de contacto", "Nome", "Apelido", "Número de telefone", "E-mail",
    "Morada de envio", "País", "Cidade ou localidade", "Rua e número de porta", "Apartamento, andar ou entrada", "Distrito ou região", "Código postal", "Observações para o envio", "opcional",
    "Enviar pedido de encomenda e continuar no WhatsApp", "Os dados de envio ficam guardados com a encomenda. Para o WhatsApp seguem apenas a lista de produtos e o número da encomenda.", "Não foi possível enviar o pedido de encomenda. Tente novamente.",
  ],
  "pt-BR": [
    "Dados de entrega", "Dados de contato", "Nome", "Sobrenome", "Número de telefone", "E-mail",
    "Endereço de entrega", "País", "Cidade", "Rua e número", "Apartamento, andar ou bloco", "Estado ou região", "CEP", "Observações para a entrega", "opcional",
    "Enviar solicitação de pedido e continuar no WhatsApp", "Os dados de entrega ficam salvos no pedido. Só a lista de produtos e o número do pedido são enviados ao WhatsApp.", "Não foi possível enviar sua solicitação de pedido. Tente novamente.",
  ],
  pl: [
    "Dane do wysyłki", "Dane kontaktowe", "Imię", "Nazwisko", "Numer telefonu", "E-mail",
    "Adres dostawy", "Kraj", "Miejscowość", "Ulica i numer domu", "Mieszkanie, piętro lub klatka", "Województwo lub region", "Kod pocztowy", "Uwagi do dostawy", "opcjonalnie",
    "Wyślij zapytanie ofertowe i przejdź do WhatsApp", "Dane do wysyłki zapiszemy w zamówieniu. Do WhatsApp trafią tylko lista produktów i numer zamówienia.", "Nie udało się wysłać zapytania ofertowego. Spróbuj ponownie.",
  ],
  no: [
    "Leveringsinformasjon", "Kontaktinformasjon", "Fornavn", "Etternavn", "Telefonnummer", "E-post",
    "Leveringsadresse", "Land", "By eller sted", "Gate og husnummer", "Leilighet, etasje eller inngang", "Fylke eller region", "Postnummer", "Merknader til leveringen", "valgfritt",
    "Send bestillingsforespørsel og fortsett til WhatsApp", "Leveringsinformasjonen lagres med bestillingen. Bare produktlisten og ordrenummeret sendes til WhatsApp.", "Vi kunne ikke sende bestillingsforespørselen. Prøv igjen.",
  ],
  cs: [
    "Údaje o doručení", "Kontaktní údaje", "Jméno", "Příjmení", "Telefonní číslo", "E-mail",
    "Doručovací adresa", "Země", "Město nebo obec", "Ulice a číslo domu", "Byt, patro nebo vchod", "Kraj nebo region", "PSČ", "Poznámky k doručení", "nepovinné",
    "Odeslat poptávku a pokračovat na WhatsApp", "Doručovací údaje uložíme k objednávce. Do WhatsAppu se předá jen seznam produktů a číslo objednávky.", "Poptávku se nepodařilo odeslat. Zkuste to znovu.",
  ],
  ru: [
    "Данные для доставки", "Контактные данные", "Имя", "Фамилия", "Номер телефона", "Электронная почта",
    "Адрес доставки", "Страна", "Город или населённый пункт", "Улица и номер дома", "Квартира, этаж или подъезд", "Область или регион", "Почтовый индекс", "Комментарий к доставке", "необязательно",
    "Отправить заявку на заказ и перейти в WhatsApp", "Данные для доставки сохранятся в заказе. В WhatsApp передаются только список товаров и номер заказа.", "Не удалось отправить заявку на заказ. Попробуйте ещё раз.",
  ],
  uk: [
    "Дані для доставки", "Контактні дані", "Ім’я", "Прізвище", "Номер телефону", "Електронна пошта",
    "Адреса доставки", "Країна", "Населений пункт", "Вулиця та номер будинку", "Квартира, поверх або під’їзд", "Область або регіон", "Поштовий індекс", "Примітки до доставки", "необов’язково",
    "Надіслати заявку на замовлення та перейти у WhatsApp", "Дані для доставки буде збережено в замовленні. У WhatsApp передамо лише список товарів і номер замовлення.", "Не вдалося надіслати заявку на замовлення. Спробуйте ще раз.",
  ],
  tr: [
    "Teslimat bilgileri", "İletişim bilgileri", "Ad", "Soyad", "Telefon numarası", "E-posta",
    "Teslimat adresi", "Ülke", "İlçe veya şehir", "Sokak ve bina numarası", "Daire, kat veya giriş", "İl veya bölge", "Posta kodu", "Teslimat notları", "isteğe bağlı",
    "Sipariş talebini gönder ve WhatsApp'a geç", "Teslimat bilgileriniz siparişle birlikte kaydedilir. WhatsApp'a yalnızca ürün listesi ve sipariş numarası aktarılır.", "Sipariş talebiniz gönderilemedi. Lütfen tekrar deneyin.",
  ],
  hi: [
    "डिलीवरी की जानकारी", "संपर्क की जानकारी", "पहला नाम", "उपनाम", "फ़ोन नंबर", "ईमेल",
    "डिलीवरी का पता", "देश", "शहर या क़स्बा", "गली और मकान नंबर", "फ़्लैट, मंज़िल या प्रवेश द्वार", "राज्य या क्षेत्र", "पिन कोड", "डिलीवरी के निर्देश", "वैकल्पिक",
    "ऑर्डर का अनुरोध भेजें और WhatsApp पर जाएँ", "डिलीवरी की जानकारी ऑर्डर के साथ सेव होगी। WhatsApp पर सिर्फ़ प्रोडक्ट की सूची और ऑर्डर नंबर भेजे जाएँगे।", "ऑर्डर का अनुरोध नहीं भेजा जा सका। फिर से कोशिश करें।",
  ],
  bn: [
    "ডেলিভারির তথ্য", "যোগাযোগের তথ্য", "নাম", "পদবি", "ফোন নম্বর", "ইমেল",
    "ডেলিভারির ঠিকানা", "দেশ", "শহর বা এলাকা", "রাস্তা ও বাড়ির নম্বর", "ফ্ল্যাট, তলা বা প্রবেশপথ", "জেলা বা অঞ্চল", "পোস্ট কোড", "ডেলিভারির জন্য নোট", "ঐচ্ছিক",
    "অর্ডারের অনুরোধ পাঠিয়ে WhatsApp-এ এগিয়ে যান", "ডেলিভারির তথ্য অর্ডারের সঙ্গে সংরক্ষণ করা হবে। WhatsApp-এ যাবে শুধু পণ্যের তালিকা ও অর্ডার নম্বর।", "অর্ডারের অনুরোধ পাঠানো যায়নি। আবার চেষ্টা করুন।",
  ],
  mr: [
    "डिलिव्हरीची माहिती", "संपर्क माहिती", "नाव", "आडनाव", "फोन नंबर", "ईमेल",
    "डिलिव्हरीचा पत्ता", "देश", "शहर किंवा गाव", "रस्ता आणि घर क्रमांक", "फ्लॅट, मजला किंवा विंग", "राज्य किंवा प्रदेश", "पिन कोड", "डिलिव्हरीसाठी सूचना", "ऐच्छिक",
    "ऑर्डरची विनंती पाठवा आणि WhatsApp वर जा", "डिलिव्हरीची माहिती ऑर्डरसोबत जतन केली जाईल. WhatsApp वर फक्त उत्पादनांची यादी आणि ऑर्डर क्रमांक पाठवला जाईल.", "ऑर्डरची विनंती पाठवता आली नाही. पुन्हा प्रयत्न करा.",
  ],
  te: [
    "డెలివరీ వివరాలు", "సంప్రదింపు వివరాలు", "పేరు", "ఇంటి పేరు", "ఫోన్ నంబర్", "ఇమెయిల్",
    "డెలివరీ చిరునామా", "దేశం", "నగరం లేదా ఊరు", "వీధి, ఇంటి నంబర్", "ఫ్లాట్, అంతస్తు లేదా ప్రవేశ ద్వారం", "రాష్ట్రం లేదా ప్రాంతం", "పిన్ కోడ్", "డెలివరీ సూచనలు", "తప్పనిసరి కాదు",
    "ఆర్డర్ అభ్యర్థన పంపి WhatsAppకు వెళ్లండి", "డెలివరీ వివరాలు ఆర్డర్‌తో పాటు సేవ్ అవుతాయి. WhatsAppకు ఉత్పత్తుల జాబితా, ఆర్డర్ నంబర్ మాత్రమే వెళ్తాయి.", "మీ ఆర్డర్ అభ్యర్థనను పంపలేకపోయాము. మళ్లీ ప్రయత్నించండి.",
  ],
  "zh-Hans": [
    "配送信息", "联系方式", "名", "姓", "电话号码", "电子邮箱",
    "收货地址", "国家或地区", "城市或乡镇", "街道和门牌号", "房号、楼层或单元", "省、州或地区", "邮政编码", "配送备注", "选填",
    "发送订购申请并前往 WhatsApp", "配送信息会随订单一同保存。只有商品列表和订单号会发送至 WhatsApp。", "无法发送订购申请，请重试。",
  ],
  "zh-Hant": [
    "配送資訊", "聯絡方式", "名字", "姓氏", "電話號碼", "電子郵件",
    "收件地址", "國家或地區", "城市或鄉鎮", "街道和門牌號碼", "室號、樓層或棟別", "州、省或地區", "郵遞區號", "配送備註", "選填",
    "送出訂購申請並前往 WhatsApp", "配送資訊會隨訂單一併儲存。只有商品清單和訂單編號會傳送至 WhatsApp。", "無法送出訂購申請，請再試一次。",
  ],
  ja: [
    "配送情報", "連絡先", "名", "姓", "電話番号", "メールアドレス",
    "お届け先", "国・地域", "市区町村", "町名・番地", "建物名・部屋番号・階", "都道府県", "郵便番号", "配送に関する備考", "任意",
    "注文リクエストを送信して WhatsApp へ進む", "配送情報はご注文とともに保存されます。WhatsApp に送信されるのは、商品リストと注文番号のみです。", "注文リクエストを送信できませんでした。もう一度お試しください。",
  ],
  ko: [
    "배송 정보", "연락처", "이름", "성", "전화번호", "이메일",
    "배송지", "국가", "시·군·구", "도로명 및 건물 번호", "동·호수, 층 또는 출입구", "시·도", "우편번호", "배송 요청 사항", "선택",
    "주문 요청 보내고 WhatsApp으로 이동", "배송 정보는 주문과 함께 저장됩니다. WhatsApp에는 상품 목록과 주문 번호만 전달됩니다.", "주문 요청을 보내지 못했습니다. 다시 시도해 주세요.",
  ],
  da: [
    "Leveringsoplysninger", "Kontaktoplysninger", "Fornavn", "Efternavn", "Telefonnummer", "E-mail",
    "Leveringsadresse", "Land", "By", "Vej og husnummer", "Lejlighed, etage eller opgang", "Region", "Postnummer", "Bemærkninger til leveringen", "valgfrit",
    "Send ordreforespørgsel, og fortsæt til WhatsApp", "Leveringsoplysningerne gemmes med ordren. Kun produktlisten og ordrenummeret sendes til WhatsApp.", "Vi kunne ikke sende din ordreforespørgsel. Prøv igen.",
  ],
  sv: [
    "Leveransuppgifter", "Kontaktuppgifter", "Förnamn", "Efternamn", "Telefonnummer", "E-post",
    "Leveransadress", "Land", "Ort", "Gata och husnummer", "Lägenhet, våning eller uppgång", "Län eller region", "Postnummer", "Leveransanvisningar", "valfritt",
    "Skicka beställningsförfrågan och gå vidare till WhatsApp", "Leveransuppgifterna sparas med beställningen. Bara produktlistan och ordernumret skickas till WhatsApp.", "Det gick inte att skicka din beställningsförfrågan. Försök igen.",
  ],
  el: [
    "Στοιχεία αποστολής", "Στοιχεία επικοινωνίας", "Όνομα", "Επώνυμο", "Αριθμός τηλεφώνου", "Email",
    "Διεύθυνση αποστολής", "Χώρα", "Πόλη ή οικισμός", "Οδός και αριθμός", "Διαμέρισμα, όροφος ή είσοδος", "Νομός ή περιοχή", "Τ.Κ.", "Σχόλια για την αποστολή", "προαιρετικό",
    "Αποστολή αιτήματος παραγγελίας και συνέχεια στο WhatsApp", "Τα στοιχεία αποστολής θα αποθηκευτούν με την παραγγελία. Στο WhatsApp θα σταλούν μόνο η λίστα των προϊόντων και ο αριθμός παραγγελίας.", "Δεν μπορέσαμε να στείλουμε το αίτημα παραγγελίας. Δοκιμάστε ξανά.",
  ],
  ro: [
    "Date de livrare", "Date de contact", "Prenume", "Nume de familie", "Număr de telefon", "E-mail",
    "Adresă de livrare", "Țară", "Localitate", "Stradă și număr", "Apartament, etaj sau scară", "Județ sau regiune", "Cod poștal", "Observații pentru livrare", "opțional",
    "Trimiteți cererea de comandă și continuați pe WhatsApp", "Datele de livrare se salvează împreună cu comanda. Pe WhatsApp se trimit doar lista de produse și numărul comenzii.", "Nu am putut trimite cererea de comandă. Încercați din nou.",
  ],
  hr: [
    "Podaci za dostavu", "Podaci za kontakt", "Ime", "Prezime", "Broj telefona", "E-pošta",
    "Adresa za dostavu", "Država", "Grad ili mjesto", "Ulica i kućni broj", "Stan, kat ili ulaz", "Županija ili regija", "Poštanski broj", "Napomene za dostavu", "neobavezno",
    "Pošaljite zahtjev za narudžbu i nastavite na WhatsApp", "Podaci za dostavu spremit će se uz narudžbu. Na WhatsApp se šalju samo popis proizvoda i broj narudžbe.", "Nismo uspjeli poslati zahtjev za narudžbu. Pokušajte ponovno.",
  ],
  fi: [
    "Toimitustiedot", "Yhteystiedot", "Etunimi", "Sukunimi", "Puhelinnumero", "Sähköposti",
    "Toimitusosoite", "Maa", "Paikkakunta", "Katu ja talonumero", "Asunto, kerros tai porras", "Maakunta tai alue", "Postinumero", "Lisätietoja toimitusta varten", "valinnainen",
    "Lähetä tilauspyyntö ja jatka WhatsAppiin", "Toimitustietosi tallennetaan tilaukseen. WhatsAppiin välitetään vain tuoteluettelo ja tilausnumero.", "Tilauspyyntöä ei voitu lähettää. Yritä uudelleen.",
  ],
  bg: [
    "Данни за доставка", "Данни за контакт", "Име", "Фамилия", "Телефонен номер", "Имейл",
    "Адрес за доставка", "Държава", "Град или село", "Улица и номер", "Апартамент, етаж или вход", "Област", "Пощенски код", "Бележки за доставката", "по избор",
    "Изпратете заявка за поръчка и продължете към WhatsApp", "Данните за доставка ще се запазят с поръчката. В WhatsApp ще се изпратят само списъкът с продуктите и номерът на поръчката.", "Не успяхме да изпратим заявката за поръчка. Опитайте отново.",
  ],
  sr: [
    "Подаци за испоруку", "Подаци за контакт", "Име", "Презиме", "Број телефона", "Имејл",
    "Адреса за испоруку", "Држава", "Град или место", "Улица и број", "Стан, спрат или улаз", "Округ или регион", "Поштански број", "Напомене за испоруку", "није обавезно",
    "Пошаљи захтев за поруџбину и настави на WhatsApp", "Подаци за испоруку биће сачувани уз поруџбину. На WhatsApp прослеђујемо само списак производа и број поруџбине.", "Нисмо успели да пошаљемо захтев за поруџбину. Покушајте поново.",
  ],
  sk: [
    "Dodacie údaje", "Kontaktné údaje", "Meno", "Priezvisko", "Telefónne číslo", "E-mail",
    "Adresa doručenia", "Krajina", "Mesto alebo obec", "Ulica a číslo domu", "Byt, poschodie alebo vchod", "Kraj alebo región", "PSČ", "Poznámky k doručeniu", "nepovinné",
    "Odoslať dopyt a prejsť na WhatsApp", "Dodacie údaje sa uložia k objednávke. Na WhatsApp sa odošle iba zoznam produktov a číslo objednávky.", "Dopyt sa nepodarilo odoslať. Skúste to znova.",
  ],
  sl: [
    "Podatki za dostavo", "Kontaktni podatki", "Ime", "Priimek", "Telefonska številka", "E-pošta",
    "Naslov za dostavo", "Država", "Kraj", "Ulica in hišna številka", "Stanovanje, nadstropje ali vhod", "Regija", "Poštna številka", "Opombe za dostavo", "neobvezno",
    "Pošlji povpraševanje za naročilo in nadaljuj v WhatsAppu", "Podatki za dostavo se shranijo z naročilom. V WhatsApp se pošljeta samo seznam izdelkov in številka naročila.", "Povpraševanja za naročilo ni bilo mogoče poslati. Poskusite znova.",
  ],
  id: [
    "Detail pengiriman", "Informasi kontak", "Nama depan", "Nama belakang", "Nomor telepon", "Email",
    "Alamat pengiriman", "Negara", "Kota atau kabupaten", "Jalan dan nomor rumah", "Unit, lantai, atau pintu masuk", "Provinsi atau wilayah", "Kode pos", "Catatan pengiriman", "opsional",
    "Kirim permintaan pesanan dan lanjutkan ke WhatsApp", "Detail pengiriman disimpan bersama pesanan. Hanya daftar produk dan nomor pesanan yang dikirim ke WhatsApp.", "Permintaan pesanan tidak dapat dikirim. Coba lagi.",
  ],
  th: [
    "ข้อมูลการจัดส่ง", "ข้อมูลติดต่อ", "ชื่อ", "นามสกุล", "หมายเลขโทรศัพท์", "อีเมล",
    "ที่อยู่จัดส่ง", "ประเทศ", "เมืองหรืออำเภอ", "ถนนและบ้านเลขที่", "ห้อง ชั้น หรือทางเข้า", "จังหวัดหรือภูมิภาค", "รหัสไปรษณีย์", "หมายเหตุการจัดส่ง", "ไม่บังคับ",
    "ส่งคำขอสั่งซื้อและไปที่ WhatsApp", "ข้อมูลการจัดส่งจะถูกบันทึกไว้กับคำสั่งซื้อ ส่วนที่ส่งไปยัง WhatsApp มีเพียงรายการสินค้าและหมายเลขคำสั่งซื้อเท่านั้น", "ไม่สามารถส่งคำขอสั่งซื้อได้ โปรดลองอีกครั้ง",
  ],
  vi: [
    "Thông tin giao hàng", "Thông tin liên hệ", "Tên", "Họ", "Số điện thoại", "Email",
    "Địa chỉ giao hàng", "Quốc gia", "Thành phố hoặc thị trấn", "Số nhà và tên đường", "Số căn hộ, tầng hoặc sảnh", "Tỉnh hoặc khu vực", "Mã bưu chính", "Ghi chú giao hàng", "không bắt buộc",
    "Gửi yêu cầu đặt hàng và tiếp tục trên WhatsApp", "Thông tin giao hàng sẽ được lưu cùng đơn hàng. Chỉ danh sách sản phẩm và mã đơn hàng được chuyển sang WhatsApp.", "Không gửi được yêu cầu đặt hàng. Vui lòng thử lại.",
  ],
  ms: [
    "Butiran penghantaran", "Maklumat hubungan", "Nama pertama", "Nama keluarga", "Nombor telefon", "E-mel",
    "Alamat penghantaran", "Negara", "Bandar atau pekan", "Jalan dan nombor rumah", "Unit, tingkat atau pintu masuk", "Negeri atau wilayah", "Poskod", "Catatan untuk penghantaran", "tidak wajib",
    "Hantar permintaan pesanan dan teruskan ke WhatsApp", "Butiran penghantaran akan disimpan bersama pesanan. Hanya senarai produk dan nombor pesanan dihantar ke WhatsApp.", "Permintaan pesanan tidak dapat dihantar. Sila cuba lagi.",
  ],
  fil: [
    "Mga detalye ng delivery", "Mga contact detail", "Pangalan", "Apelyido", "Numero ng telepono", "Email",
    "Address para sa delivery", "Bansa", "Lungsod o bayan", "Kalye at numero ng bahay", "Unit, palapag o pasukan", "Probinsya o rehiyon", "Postal code", "Mga tala para sa delivery", "opsyonal",
    "Ipadala ang order request at magpatuloy sa WhatsApp", "Mase-save sa order ang mga detalye ng delivery. Listahan ng mga produkto at order number lang ang ipapadala sa WhatsApp.", "Hindi namin naipadala ang order request. Pakisubukang muli.",
  ],
  hu: [
    "Szállítási adatok", "Elérhetőség", "Keresztnév", "Vezetéknév", "Telefonszám", "E-mail-cím",
    "Szállítási cím", "Ország", "Település", "Utca és házszám", "Lakás, emelet vagy bejárat", "Megye vagy régió", "Irányítószám", "Megjegyzés a szállításhoz", "nem kötelező",
    "Rendelési igény küldése és tovább a WhatsAppra", "A szállítási adatokat a rendeléssel együtt mentjük. A WhatsAppra csak a terméklista és a rendelésszám kerül.", "Nem sikerült elküldeni a rendelési igényt. Próbálja újra.",
  ],
};

export function shippingCopy(language) {
  const [title, contact, firstName, lastName, phone, email, address, country, city, street, addressLine2, region, postalCode, notes, optional, confirm, privacy, error] = labels[language] ?? labels.en;
  return { title, contact, firstName, lastName, phone, email, address, country, city, street, addressLine2, region, postalCode, notes, optional, confirm, privacy, error };
}
