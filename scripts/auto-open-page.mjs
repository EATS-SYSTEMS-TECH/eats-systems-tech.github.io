// Public Auto Open copy describes the arrival experience only. Every locale
// has its own copy; unsupported or incomplete locales never fall back.
import { featurePageFaq } from "./feature-page-faq.mjs";

export const AUTO_OPEN_PAGE_KEY = "auto-open";

// Headline, page lead, and three title/text pairs: phone in pocket, no stop, rain and darkness.
const COPY = {
  en: ["Auto Open: a seamless entry experience", "You arrive, and the entrance opens on its own. No stopping, no touching your phone.", "Your phone stays in your pocket", "No searching for it, no opening an app. You arrive, and the entrance opens.", "No stopping on the way", "No waiting at the entrance. You go in and get on with your day.", "Even in the rain, even in the dark", "No camera that needs to read your license plate, and no weather-related glitches."],
  he: ["פתיחה אוטומטית, חוויית כניסה חלקה", "מגיעים, והכניסה נפתחת לבד. בלי לעצור ובלי לגעת בטלפון.", "הטלפון נשאר בכיס", "לא מחפשים אותו ולא פותחים אפליקציה. מגיעים, והכניסה נפתחת.", "בלי לעצור בדרך", "לא מחכים מול הכניסה. נכנסים וממשיכים ביום.", "גם בגשם, גם בחושך", "בלי מצלמה שצריכה לזהות לוחית רישוי, ובלי תקלות בגלל מזג האוויר."],
  es: ["Apertura automática: entra sin complicaciones", "Llegas y la entrada se abre sola. Sin detenerte y sin tocar el teléfono.", "El teléfono se queda en el bolsillo", "Ni buscas el teléfono ni abres la aplicación. Llegas y la entrada se abre.", "Sin parar en el camino", "No esperas frente a la entrada. Entras y sigues con tu día.", "Aunque llueva, aunque esté oscuro", "Sin cámaras que tengan que leer la matrícula y sin fallos por el mal tiempo."],
  fr: ["Ouverture automatique : une entrée tout en fluidité", "Vous arrivez, et l’entrée s’ouvre toute seule. Vous n’avez ni à vous arrêter, ni à toucher à votre téléphone.", "Le téléphone reste dans votre poche", "Pas besoin de le chercher ni d’ouvrir une application. Vous arrivez, et l’entrée s’ouvre.", "Sans vous arrêter en chemin", "Pas d’attente devant l’entrée. Vous entrez, et votre journée continue.", "Même sous la pluie, même dans le noir", "Pas de caméra pour lire votre plaque d’immatriculation, et pas de ratés à cause de la météo."],
  de: ["Automatisches Öffnen: ankommen und einfach hinein", "Sie kommen an, und der Eingang öffnet sich von selbst. Ohne anzuhalten und ohne das Smartphone zu berühren.", "Das Smartphone bleibt in der Tasche", "Sie müssen weder danach suchen noch eine App öffnen. Sie kommen an, und der Eingang öffnet sich.", "Ohne Zwischenstopp", "Kein Warten vor dem Eingang. Sie sind gleich drin, und Ihr Tag geht weiter.", "Auch bei Regen, auch im Dunkeln", "Ohne Kamera, die Ihr Kennzeichen erkennen muss, und ohne Störungen durch das Wetter."],
  nl: ["Automatisch openen: soepel naar binnen", "Je komt aan en de ingang gaat vanzelf open. Zonder te stoppen en zonder je telefoon aan te raken.", "Je telefoon blijft in je zak", "Je hoeft hem niet te zoeken en ook geen app te openen. Je komt aan en de ingang gaat open.", "Zonder te stoppen", "Je staat niet te wachten voor de ingang. Je gaat naar binnen en verder met je dag.", "Ook in de regen, ook in het donker", "Geen camera die je kenteken moet herkennen, en geen storingen door het weer."],
  it: ["Apertura automatica: entri senza intoppi", "Arrivi e l’ingresso si apre da solo. Senza fermarti e senza toccare il telefono.", "Il telefono resta in tasca", "Non devi cercarlo né aprire l’app. Arrivi e l’ingresso si apre.", "Senza doverti fermare", "Niente attese davanti all’ingresso. Entri e continui la tua giornata.", "Anche con la pioggia, anche al buio", "Niente telecamere che devono leggere la targa e niente problemi dovuti al maltempo."],
  pt: ["Abertura automática, para uma entrada fluida", "É só chegar e a entrada abre-se sozinha. Sem parar e sem tocar no telemóvel.", "O telemóvel fica no bolso", "Não precisa de o procurar nem de abrir a aplicação. É só chegar e a entrada abre-se.", "Sem paragens pelo caminho", "Sem esperas em frente à entrada. Entre e siga com o seu dia.", "Mesmo à chuva, mesmo às escuras", "Sem câmaras que tenham de ler a matrícula e sem falhas causadas pelo mau tempo."],
  "pt-BR": ["Abertura automática: uma entrada fluida", "Você chega, e a entrada abre sozinha. Sem parar e sem tocar no celular.", "O celular fica no bolso", "Nada de procurar o celular ou abrir o aplicativo. Você chega, e a entrada abre.", "Sem parar no caminho", "Nada de esperar na frente da entrada. Você entra e segue com o seu dia.", "Na chuva e no escuro também", "Sem câmera que precise ler a placa do carro e sem falhas por causa do mau tempo."],
  pl: ["Automatyczne otwieranie: wchodzisz bez przeszkód", "Zbliżasz się, a wejście samo się otwiera. Bez zatrzymywania się i bez dotykania telefonu.", "Telefon zostaje w kieszeni", "Nie szukasz go i nie otwierasz aplikacji. Jesteś na miejscu, a wejście się otwiera.", "Bez zatrzymywania się", "Nie czekasz przed wejściem. Wchodzisz i wracasz do swoich spraw.", "Także w deszczu i po zmroku", "Bez kamery, która musi odczytać tablicę rejestracyjną, i bez usterek z powodu pogody."],
  no: ["Kom smidig inn med automatisk åpning", "Du kommer frem, og inngangen åpnes av seg selv. Uten å stoppe og uten å røre telefonen.", "Telefonen blir liggende i lomma", "Du trenger verken å lete etter den eller åpne en app. Du kommer frem, og inngangen åpnes.", "Ingen stopp på veien", "Du slipper å vente foran inngangen. Du kommer deg inn og videre med dagen.", "Både i regn og i mørke", "Uten et kamera som må lese bilskiltet, og uten feil på grunn av været."],
  cs: ["Automatické otevírání pro plynulý vstup", "Dorazíte a vstup se otevře sám. Nemusíte zastavovat ani sahat na telefon.", "Telefon zůstává v kapse", "Nemusíte ho hledat ani otevírat aplikaci. Dorazíte a vstup se otevře.", "Bez zastavování cestou", "U vstupu nečekáte. Projdete a jdete si dál po svém.", "V dešti i za tmy", "Bez kamery, která musí rozpoznat registrační značku, a bez výpadků kvůli počasí."],
  ru: ["Автооткрытие: входите и въезжайте без задержек", "Вы на месте, и вход открывается сам. Не нужно ни останавливаться, ни трогать телефон.", "Телефон остаётся в кармане", "Не нужно ни искать его, ни открывать приложение. Вы подходите или подъезжаете, и вход открывается.", "Без остановок по пути", "Не нужно ждать у входа. Проходите и занимайтесь своими делами.", "И в дождь, и в темноте", "Без камеры, которой нужно распознать номер автомобиля, и без сбоев из-за погоды."],
  uk: ["Автовідкриття: вхід без зайвих рухів", "Ви підходите чи під’їжджаєте, і вхід відчиняється сам. Не треба ні зупинятися, ні торкатися телефона.", "Телефон залишається в кишені", "Не треба ні шукати його, ні відкривати застосунок. Ви на місці, і вхід відчиняється.", "Без зупинок на шляху", "Не треба чекати перед входом. Заходьте й займайтеся своїми справами.", "І в дощ, і в темряві", "Без камери, яка має розпізнати номерний знак, і без збоїв через погоду."],
  tr: ["Otomatik açılış: zahmetsiz bir giriş deneyimi", "Siz gelirsiniz, giriş kendiliğinden açılır. Durmadan, telefonunuza dokunmadan.", "Telefonunuz cebinizde kalır", "Telefonunuzu bulmakla, uygulama açmakla uğraşmazsınız. Siz gelirsiniz, giriş açılır.", "Yolda durmak yok", "Girişin önünde beklemezsiniz. İçeri girer, gününüze devam edersiniz.", "Yağmurda da karanlıkta da", "Plaka tanıması gereken bir kamera yok, hava koşulları yüzünden aksama da yok."],
  ar: ["الفتح التلقائي: تجربة دخول سلسة", "تصل، فيُفتح المدخل تلقائيًا. دون أن تتوقف ودون أن تلمس هاتفك.", "هاتفك يبقى في جيبك", "لا حاجة إلى البحث عنه أو فتح أي تطبيق. تصل، فيُفتح المدخل.", "بلا توقف في الطريق", "بلا انتظار أمام المدخل. تدخل وتواصل يومك.", "حتى في المطر، وحتى في الظلام", "لا حاجة إلى كاميرا تتعرّف على لوحة السيارة، ولا أعطال بسبب الطقس."],
  hi: ["ऑटो ओपन: बिना रुकावट अंदर आने का अनुभव", "आप पहुँचते हैं और प्रवेश द्वार अपने-आप खुल जाता है। न रुकना, न फ़ोन को हाथ लगाना।", "फ़ोन जेब में ही रहता है", "न फ़ोन ढूँढना, न ऐप खोलना। आप पहुँचते हैं और प्रवेश द्वार खुल जाता है।", "रास्ते में रुकने की ज़रूरत नहीं", "प्रवेश द्वार पर कोई इंतज़ार नहीं। अंदर जाएँ और अपने दिन के काम में लग जाएँ।", "बारिश में भी, अँधेरे में भी", "न नंबर प्लेट पहचानने वाले कैमरे की ज़रूरत, न मौसम की वजह से कोई गड़बड़ी।"],
  bn: ["অটো ওপেন, নির্বিঘ্ন প্রবেশের অভিজ্ঞতা", "আপনি পৌঁছান, আর প্রবেশপথ নিজে থেকেই খুলে যায়। থামতে হয় না, ফোনে হাতও দিতে হয় না।", "ফোন পকেটেই থাকে", "ফোন খুঁজতে হয় না, অ্যাপও খুলতে হয় না। আপনি পৌঁছালেই প্রবেশপথ খুলে যায়।", "পথে থামতে হয় না", "প্রবেশপথের সামনে অপেক্ষা নেই। ঢুকে পড়ুন আর নিজের কাজে এগিয়ে যান।", "বৃষ্টিতেও, অন্ধকারেও", "নম্বর প্লেট চেনার জন্য কোনো ক্যামেরা লাগে না, আবহাওয়ার কারণে গোলমালও হয় না।"],
  mr: ["ऑटो ओपन: प्रवेशाचा सहज अनुभव", "तुम्ही पोहोचताच प्रवेशद्वार आपोआप उघडते. थांबावे लागत नाही आणि फोनला हातही लावावा लागत नाही.", "फोन खिशातच राहतो", "फोन शोधायची किंवा ॲप उघडायची गरज नाही. तुम्ही पोहोचताच प्रवेशद्वार उघडते.", "वाटेत थांबायची गरज नाही", "प्रवेशद्वारासमोर वाट पाहावी लागत नाही. आत जा आणि पुढच्या कामाला लागा.", "पावसातही, अंधारातही", "नंबर प्लेट ओळखणारा कॅमेरा लागत नाही आणि हवामानामुळे बिघाडही होत नाही."],
  te: ["ఆటో ఓపెన్‌తో సాఫీగా ప్రవేశం", "మీరు రాగానే ప్రవేశ ద్వారం దానంతట అదే తెరుచుకుంటుంది. ఆగనక్కర్లేదు, ఫోన్‌ను తాకనక్కర్లేదు.", "ఫోన్ జేబులోనే ఉంటుంది", "ఫోన్ కోసం వెతకనక్కర్లేదు, యాప్ తెరవనక్కర్లేదు. మీరు రాగానే ప్రవేశ ద్వారం తెరుచుకుంటుంది.", "దారిలో ఆగాల్సిన పని లేదు", "ప్రవేశ ద్వారం ముందు వేచి ఉండనక్కర్లేదు. నేరుగా లోపలికి వెళ్లి మీ పనులు చూసుకోవచ్చు.", "వర్షంలోనూ, చీకట్లోనూ", "నంబర్ ప్లేట్‌ను గుర్తించాల్సిన కెమెరా లేదు, వాతావరణం వల్ల వచ్చే సమస్యలూ లేవు."],
  "zh-Hans": ["自动开门，顺畅通行", "人一到，门就自动打开。不用停下，也不用碰手机。", "手机留在口袋里", "不用找手机，也不用打开 App。人一到，门就开。", "一路不用停", "不用在门口等，直接进门，接着忙您的事。", "下雨也行，天黑也行", "不用靠摄像头识别车牌，也不会因为天气出故障。"],
  "zh-Hant": ["自動開門，順暢通行", "人一到，入口就自動開啟。不用停下，也不用碰手機。", "手機留在口袋裡", "不用找手機，也不用開 App。人到了，入口就開了。", "一路不必停下", "不用在入口前等候。直接進去，繼續忙您的事。", "下雨、天黑都一樣", "不必靠攝影機辨識車牌，也不會因為天氣而出狀況。"],
  ja: ["自動オープンでスムーズに入場", "到着すると入口が自動で開きます。立ち止まらず、スマートフォンに触れずにそのまま進めます。", "スマートフォンはポケットに入れたまま", "スマートフォンを探したり、アプリを開いたりする必要はありません。到着すると入口が開きます。", "立ち止まらずに入場", "入口の前で待つことはありません。そのまま中へ入れて、一日の流れが途切れません。", "雨の日も暗い時間帯も", "ナンバープレートを読み取るカメラは不要。天候による不具合もありません。"],
  ko: ["자동 열림, 막힘없는 출입 경험", "도착하면 출입구가 저절로 열립니다. 멈출 필요도, 스마트폰을 만질 필요도 없습니다.", "스마트폰은 주머니에 그대로", "스마트폰을 찾거나 앱을 열 필요가 없습니다. 도착하면 출입구가 열립니다.", "가던 길 멈추지 않고", "출입구 앞에서 기다리지 않습니다. 바로 들어가 하루를 이어 가세요.", "비가 와도, 어두워도", "차량 번호판을 인식해야 하는 카메라도, 날씨로 인한 오류도 없습니다."],
  da: ["Automatisk åbning og ubesværet adgang", "Når du kommer, åbner indgangen af sig selv. Du behøver hverken at stoppe eller røre ved telefonen.", "Telefonen bliver i lommen", "Du skal ikke lede efter den eller åbne en app. Du kommer, og indgangen åbner.", "Uden at stoppe op", "Du venter ikke foran indgangen. Du kommer ind og videre med din dag.", "Også i regnvejr og mørke", "Intet kamera, der skal aflæse nummerpladen, og ingen fejl på grund af vejret."],
  sv: ["Automatisk öppning för smidig passage", "Du kommer fram och ingången öppnas av sig själv. Du behöver varken stanna eller röra mobilen.", "Mobilen ligger kvar i fickan", "Du behöver inte leta fram den eller öppna någon app. Ingången öppnas när du kommer fram.", "Utan att stanna på vägen", "Ingen väntan vid ingången. Du kommer in och kan gå vidare med dagen.", "Även i regn och mörker", "Ingen kamera som måste läsa av registreringsskylten, och inga störningar på grund av vädret."],
  hu: ["Automatikus nyitás, gördülékeny belépés", "Megérkezik, és a bejárat magától kinyílik. Nem kell megállnia, és a telefonjához sem kell nyúlnia.", "A telefon a zsebében marad", "Nem kell előkeresnie, és az alkalmazást sem kell megnyitnia. Megérkezik, és a bejárat kinyílik.", "Megállás nélkül", "Nem kell a bejárat előtt várakoznia. Bejut, és folytatja a napját.", "Esőben is, sötétben is", "Nincs szükség rendszámfelismerő kamerára, és az időjárás sem okoz hibát."],
  el: ["Αυτόματο άνοιγμα, για εύκολη και απρόσκοπτη είσοδο", "Φτάνετε και η είσοδος ανοίγει μόνη της. Χωρίς να σταματήσετε και χωρίς να αγγίξετε το κινητό.", "Το κινητό μένει στην τσέπη", "Δεν το ψάχνετε και δεν ανοίγετε εφαρμογή. Φτάνετε και η είσοδος ανοίγει.", "Χωρίς να σταματάτε", "Δεν περιμένετε μπροστά στην είσοδο. Μπαίνετε και συνεχίζετε τη μέρα σας.", "Και στη βροχή, και στο σκοτάδι", "Χωρίς κάμερα που πρέπει να αναγνωρίσει την πινακίδα σας και χωρίς προβλήματα λόγω καιρού."],
  ro: ["Deschidere automată, intrare fără efort", "Ajungeți, iar intrarea se deschide singură. Fără să vă opriți și fără să atingeți telefonul.", "Telefonul rămâne în buzunar", "Nu îl mai căutați și nu mai deschideți nicio aplicație. Ajungeți, iar intrarea se deschide.", "Fără să vă opriți din drum", "Nu mai așteptați în fața intrării. Intrați și vă continuați ziua.", "Și pe ploaie, și pe întuneric", "Fără o cameră care trebuie să recunoască numărul de înmatriculare și fără probleme din cauza vremii."],
  hr: ["Automatsko otvaranje, ulazak bez zastoja", "Stignete, a ulaz se otvori sam. Bez zaustavljanja i bez diranja telefona.", "Telefon ostaje u džepu", "Ne tražite ga i ne otvarate aplikaciju. Stignete, a ulaz se otvori.", "Bez zaustavljanja na putu", "Ne čekate pred ulazom. Uđete i nastavite svoj dan.", "I po kiši i u mraku", "Bez kamere koja mora prepoznati registarsku pločicu i bez smetnji zbog vremenskih prilika."],
  fi: ["Automaattinen avaus, sujuva sisäänpääsy", "Kun saavut, sisäänkäynti avautuu itsestään. Sinun ei tarvitse pysähtyä eikä koskea puhelimeen.", "Puhelin pysyy taskussa", "Puhelinta ei tarvitse etsiä eikä sovellusta avata. Saavut paikalle, ja sisäänkäynti avautuu.", "Ei pysähdyksiä matkalla", "Ei odottelua sisäänkäynnin edessä. Menet sisään ja jatkat päivääsi.", "Myös sateella, myös pimeässä", "Ei kameraa, jonka pitäisi tunnistaa rekisterikilpi, eikä sään aiheuttamia häiriöitä."],
  bg: ["Автоматично отваряне, безпроблемно влизане", "Пристигате и входът се отваря сам. Без да спирате и без да докосвате телефона.", "Телефонът си остава в джоба", "Не го търсите и не отваряте приложение. Пристигате и входът се отваря.", "Без спиране по пътя", "Не чакате пред входа. Влизате и продължавате деня си.", "И в дъжд, и на тъмно", "Без камера, която трябва да разпознае регистрационния номер, и без проблеми заради лошо време."],
  sr: ["Аутоматско отварање, улазак без застоја", "Стигнете, а улаз се отвори сам. Без заустављања и без додиривања телефона.", "Телефон остаје у џепу", "Не тражите га и не отварате апликацију. Стигнете, и улаз се отвори.", "Без заустављања", "Не чекате пред улазом. Уђете и настављате свој дан.", "И по киши и по мраку", "Без камере која мора да препозна регистарску таблицу и без сметњи због временских прилика."],
  sk: ["Automatické otváranie pre plynulý vstup", "Prídete a vstup sa otvorí sám. Nemusíte zastaviť ani sa dotknúť telefónu.", "Telefón zostáva vo vrecku", "Nehľadáte ho a neotvárate aplikáciu. Prídete a vstup sa otvorí.", "Bez zastavovania", "Pred vstupom nečakáte. Vojdete a deň môže pokračovať.", "V daždi aj potme", "Bez kamery, ktorá musí prečítať evidenčné číslo, a bez porúch kvôli počasiu."],
  sl: ["Samodejno odpiranje, nemoten vstop", "Ko prispete, se vhod odpre sam. Brez ustavljanja in brez seganja po telefonu.", "Telefon ostane v žepu", "Ne iščete ga in ne odpirate aplikacije. Prispete in vhod se odpre.", "Brez ustavljanja na poti", "Ne čakate pred vhodom. Vstopite in nadaljujete svoj dan.", "Tudi v dežju, tudi v temi", "Brez kamere, ki bi morala prepoznati registrsko tablico, in brez težav zaradi vremena."],
  id: ["Buka Otomatis, pengalaman masuk yang lancar", "Anda tiba, dan pintu masuk terbuka sendiri. Tanpa berhenti dan tanpa menyentuh ponsel.", "Ponsel tetap di saku", "Tidak perlu mencari ponsel atau membuka aplikasi. Anda tiba, dan pintu masuk terbuka.", "Tanpa perlu berhenti", "Tidak perlu menunggu di depan pintu masuk. Langsung masuk dan lanjutkan aktivitas Anda.", "Saat hujan maupun saat gelap", "Tanpa kamera yang harus mengenali pelat nomor, dan tanpa gangguan akibat cuaca."],
  th: ["เปิดอัตโนมัติ เข้าออกได้อย่างราบรื่น", "พอคุณมาถึง ประตูก็เปิดเอง ไม่ต้องหยุดและไม่ต้องแตะโทรศัพท์", "โทรศัพท์อยู่ในกระเป๋าได้เลย", "ไม่ต้องหาโทรศัพท์ ไม่ต้องเปิดแอป พอมาถึง ประตูก็เปิด", "ไม่ต้องหยุดระหว่างทาง", "ไม่ต้องรออยู่หน้าประตู ผ่านเข้าไปแล้วไปทำธุระต่อได้เลย", "ใช้ได้ทั้งตอนฝนตกและตอนมืด", "ไม่ต้องพึ่งกล้องอ่านป้ายทะเบียนรถ และไม่ขัดข้องเพราะสภาพอากาศ"],
  vi: ["Tự động mở, ra vào thật nhẹ nhàng", "Bạn đến nơi, lối vào tự mở. Không phải dừng lại, không phải chạm vào điện thoại.", "Điện thoại vẫn ở trong túi", "Không phải lục tìm điện thoại, không phải mở ứng dụng. Bạn đến nơi là lối vào tự mở.", "Không phải dừng lại", "Không phải chờ trước lối vào. Bạn cứ đi thẳng vào và tiếp tục một ngày của mình.", "Dù trời mưa hay trời tối", "Không cần camera nhận diện biển số, không trục trặc vì thời tiết."],
  ms: ["Buka Automatik, masuk dengan lancar", "Anda tiba, dan pintu masuk terbuka sendiri. Tanpa berhenti dan tanpa menyentuh telefon.", "Telefon kekal di dalam poket", "Tidak perlu mencari telefon atau membuka aplikasi. Anda tiba, dan pintu masuk terbuka.", "Tanpa perlu berhenti", "Tidak perlu menunggu di depan pintu masuk. Masuk sahaja dan teruskan hari anda.", "Walaupun hujan, walaupun gelap", "Tiada kamera yang perlu mengecam nombor plat, dan tiada masalah akibat cuaca."],
  fil: ["Awtomatikong Pagbukas, para sa tuloy-tuloy na pagpasok", "Pagdating ninyo, kusang bumubukas ang pasukan. Hindi kailangang huminto o hawakan ang telepono.", "Nasa bulsa lang ang telepono", "Hindi na kailangang hanapin ang telepono o magbukas ng app. Pagdating ninyo, bumubukas ang pasukan.", "Tuloy-tuloy, walang hinto", "Hindi na kailangang maghintay sa harap ng pasukan. Pasok lang, at tuloy ang araw ninyo.", "Umuulan man o madilim", "Walang kamerang kailangang bumasa ng plaka, at walang aberya dahil sa panahon."],
};

const NONEMPTY = value => typeof value === "string" && value.trim().length > 0;
const BRAND_ONLY = /^(?:WIFIGATE|Auto Open|[\s·|.,:])+$/;
// These words describe implementation, rather than the user's arrival.
const TECHNICAL = /\b(?:BLE|Bluetooth|Wi[ -]?Fi|RF|RSSI|GPS|geofenc\w*|protocols?|algorithms?|sensors?|beacons?|firmware|encryption|encrypt\w*|triggers?|detection|detect\w*|radio|range|meters?|metres?|radius)\b|בלוטות|בלוטוס|פרוטוקול|הצפנ|זיהוי|חיישנ|טווח|תדר/iu;

export function getAutoOpenPageContent(locale, homepageCopy) {
  if (typeof locale !== "string" || !Object.hasOwn(COPY, locale)) throw new Error(`Missing Auto Open page locale: ${locale}`);
  const local = COPY[locale];
  const feature = homepageCopy?.platform?.features?.[4];
  if (!NONEMPTY(feature?.title) || !NONEMPTY(feature?.text)) throw new Error(`Missing localized homepage Auto Open feature: ${locale}`);
  const [title, lead, handsFreeTitle, handsFreeText, arrivalTitle, arrivalText, weatherTitle, weatherText] = local;
  return {
    label: feature.title,
    eyebrow: "WIFIGATE · Auto Open",
    title,
    heroLead: lead,
    highlights: [
      { icon: "handsfree", title: handsFreeTitle, text: handsFreeText },
      { icon: "arrival", title: arrivalTitle, text: arrivalText },
      { icon: "weather", title: weatherTitle, text: weatherText },
    ],
    benefits: [],
    // Questions and answers are provided by scripts/feature-page-faq.mjs.
    faq: featurePageFaq(AUTO_OPEN_PAGE_KEY, locale),
    seoTitle: `${feature.title} | WIFIGATE`,
    seoDescription: lead,
    imageAlt: lead,
  };
}

export function validateAutoOpenPageLocales(localeCodes, homepageCopies) {
  const problems = [];
  let english;
  try { english = getAutoOpenPageContent("en", homepageCopies?.en); }
  catch (error) { problems.push(error.message); }
  for (const locale of localeCodes) {
    let content;
    try { content = getAutoOpenPageContent(locale, homepageCopies?.[locale]); }
    catch (error) { problems.push(error.message); continue; }
    if (!Array.isArray(COPY[locale]) || COPY[locale].length !== 8 || !COPY[locale].every(NONEMPTY)) problems.push(`${locale}: Auto Open requires a headline, a lead, and three complete highlights`);
    const inspect = (value, reference, at) => {
      if (typeof value === "string") {
        if (!NONEMPTY(value)) problems.push(`${locale}: Auto Open ${at} is empty`);
        if (at.endsWith(".icon")) return;
        if (TECHNICAL.test(value)) problems.push(`${locale}: Auto Open ${at} contains implementation details`);
        if (locale !== "en" && value === reference && !BRAND_ONLY.test(value)) problems.push(`${locale}: Auto Open ${at} is still the English text`);
      } else if (Array.isArray(value)) value.forEach((item, index) => inspect(item, reference?.[index], `${at}.${index}`));
      else if (value && typeof value === "object") for (const [key, item] of Object.entries(value)) inspect(item, reference?.[key], at ? `${at}.${key}` : key);
    };
    inspect(content, english, "");
    // The homepage card text stays published even when the page has a lead of its own.
    inspect(homepageCopies[locale].platform.features[4].text, homepageCopies?.en?.platform?.features?.[4]?.text, "homepage card text");
  }
  return problems;
}
