// Public Auto Open copy describes the arrival experience only. Every locale
// has its own copy; unsupported or incomplete locales never fall back.
import { featurePageFaq } from "./feature-page-faq.mjs";

export const AUTO_OPEN_PAGE_KEY = "auto-open";

// Headline, page lead, and three title/text pairs: phone in pocket, no stop, rain and darkness.
const COPY = {
  en: ["Auto Open: a seamless entry experience", "You arrive, and the entrance opens on its own. No stopping, no touching your phone.", "Your phone stays in your pocket", "No searching for it, no opening an app. You arrive, and the entrance opens.", "No stopping on the way", "No waiting at the entrance. You go in and get on with your day.", "Even in the rain, even in the dark", "No camera that needs to read your license plate, and no weather-related glitches."],
  he: ["פתיחה אוטומטית, חוויית כניסה חלקה", "מגיעים, והכניסה נפתחת לבד. בלי לעצור ובלי לגעת בטלפון.", "הטלפון נשאר בכיס", "לא מחפשים אותו ולא פותחים אפליקציה. מגיעים, והכניסה נפתחת.", "בלי לעצור בדרך", "לא מחכים מול הכניסה. נכנסים וממשיכים ביום.", "גם בגשם, גם בחושך", "בלי מצלמה שצריכה לזהות לוחית רישוי, ובלי תקלות בגלל מזג האוויר."],
  es: ["Entrada fluida con apertura automática", "La entrada se abre automáticamente al llegar. Sigue adelante sin detenerte ni tocar el teléfono.", "El teléfono se queda en el bolsillo", "No hace falta buscar el teléfono ni abrir la aplicación. La entrada se abre al llegar.", "Sin detenerte", "Entra directamente, sin esperar delante de la entrada.", "También con lluvia o de noche", "No dependes de una cámara que lea la matrícula, ni siquiera con lluvia o de noche."],
  fr: ["Une entrée fluide grâce à l’ouverture automatique", "L’accès s’ouvre automatiquement à votre arrivée. Vous continuez sans vous arrêter ni toucher à votre téléphone.", "Le téléphone reste dans votre poche", "Inutile de chercher votre téléphone ou de lancer l’application. L’accès s’ouvre dès que vous arrivez.", "Sans vous arrêter", "Entrez directement, sans attendre devant l’accès.", "Même sous la pluie ou dans le noir", "Vous ne dépendez pas d’une caméra de lecture des plaques, même sous la pluie ou dans le noir."],
  de: ["Bequem hineinkommen mit automatischer Öffnung", "Der Zugang öffnet sich automatisch, wenn Sie ankommen. Sie gehen weiter, ohne anzuhalten oder das Handy zu berühren.", "Das Handy bleibt in der Tasche", "Sie brauchen Ihr Handy nicht herauszuholen und keine App zu öffnen. Der Zugang öffnet sich bei Ihrer Ankunft.", "Ohne anzuhalten", "Gehen oder fahren Sie direkt hinein, ohne vor dem Eingang zu warten.", "Auch bei Regen und Dunkelheit", "Sie sind auch bei Regen oder Dunkelheit nicht auf eine Kamera zur Nummernschilderkennung angewiesen."],
  nl: ["Vlot naar binnen met automatisch openen", "De toegang gaat vanzelf open zodra je aankomt. Je hoeft niet te stoppen of je telefoon aan te raken.", "Je telefoon blijft in je zak", "Je hoeft je telefoon niet te pakken of de app te openen. De toegang gaat open zodra je aankomt.", "Zonder te stoppen", "Ga meteen naar binnen, zonder bij de ingang te wachten.", "Ook in de regen of in het donker", "Je bent ook in de regen of in het donker niet afhankelijk van een camera die je kenteken leest."],
  it: ["Entra senza attese con l’apertura automatica", "L’ingresso si apre automaticamente al tuo arrivo. Non devi fermarti né toccare il telefono.", "Il telefono resta in tasca", "Non serve cercare il telefono o aprire l’app. L’ingresso si apre quando arrivi.", "Senza fermarti", "Entra direttamente senza aspettare davanti all’ingresso.", "Anche con la pioggia o al buio", "Non dipendi da una telecamera che legge le targhe, neanche con la pioggia o al buio."],
  pt: ["Uma entrada sem esperas com a abertura automática", "O acesso abre automaticamente à sua chegada. Não precisa de parar nem de tocar no telemóvel.", "O telemóvel fica no bolso", "Não precisa de procurar o telemóvel nem de abrir a aplicação. O acesso abre quando chega.", "Sem parar", "Entre diretamente, sem ficar à espera à entrada.", "Mesmo à chuva ou no escuro", "Não depende de uma câmara de leitura de matrículas, mesmo à chuva ou no escuro."],
  "pt-BR": ["Entre sem esperar com a abertura automática", "O acesso abre automaticamente quando você chega. Não precisa parar nem tocar no celular.", "O celular fica no bolso", "Não precisa procurar o celular ou abrir o aplicativo. O acesso abre na sua chegada.", "Sem precisar parar", "Entre direto, sem ficar esperando na entrada.", "Mesmo com chuva ou no escuro", "Você não depende de uma câmera de leitura de placas, nem na chuva nem no escuro."],
  pl: ["Płynny wjazd dzięki automatycznemu otwieraniu", "Wjazd otwiera się automatycznie, gdy się zbliżasz. Nie musisz się zatrzymywać ani dotykać telefonu.", "Telefon zostaje w kieszeni", "Nie musisz sięgać po telefon ani otwierać aplikacji. Wjazd otwiera się, gdy docierasz na miejsce.", "Bez zatrzymywania się", "Wjeżdżasz od razu, bez czekania przy wjeździe.", "Także w deszczu i po zmroku", "Nie musisz polegać na kamerze odczytującej tablice rejestracyjne, nawet w deszczu czy po zmroku."],
  no: ["Kom rett inn med automatisk åpning", "Inngangen åpner seg automatisk når du kommer frem. Du trenger ikke å stoppe eller røre telefonen.", "Telefonen blir i lomma", "Du trenger ikke å finne frem telefonen eller åpne appen. Inngangen åpner seg når du kommer frem.", "Uten å stoppe", "Gå eller kjør rett inn uten å vente ved inngangen.", "Også i regn og mørke", "Du er ikke avhengig av et kamera som leser bilskiltet, selv i regn eller mørke."],
  cs: ["Plynulý vstup díky automatickému otevírání", "Vstup se po vašem příchodu automaticky otevře. Nemusíte zastavovat ani sahat na telefon.", "Telefon zůstává v kapse", "Nemusíte hledat telefon ani otevírat aplikaci. Vstup se otevře, jakmile dorazíte.", "Bez zastavení", "Vstupte rovnou, bez čekání před vchodem.", "I za deště a za tmy", "Ani za deště nebo za tmy nejste odkázáni na kameru, která čte registrační značky."],
  ru: ["Автоматическое открытие для входа без остановок", "Вход открывается автоматически по прибытии. Останавливаться и доставать телефон не нужно.", "Телефон остаётся в кармане", "Не нужно искать телефон или открывать приложение. Вход откроется, когда вы подойдёте или подъедете.", "Без остановки", "Заходите или заезжайте сразу, без ожидания у входа.", "Даже в дождь и в темноте", "Вам не нужно полагаться на камеру, которая считывает автомобильные номера, даже в дождь и в темноте."],
  uk: ["Автоматичне відкривання для входу без зупинок", "Вхід відкривається автоматично, коли ви прибуваєте. Зупинятися й торкатися телефона не потрібно.", "Телефон залишається в кишені", "Не потрібно шукати телефон чи відкривати застосунок. Вхід відкривається, коли ви підходите або під’їжджаєте.", "Без зупинок", "Заходьте чи заїжджайте одразу, без очікування біля входу.", "Навіть у дощ і в темряві", "Вам не потрібно покладатися на камеру, яка зчитує номерні знаки, навіть у дощ чи в темряві."],
  tr: ["Otomatik açılmayla beklemeden içeri girin", "Vardığınızda giriş kendiliğinden açılır. Durmanıza veya telefonunuza dokunmanıza gerek yok.", "Telefonunuz cebinizde kalır", "Telefonunuzu aramanıza veya uygulamayı açmanıza gerek yok. Vardığınızda giriş açılır.", "Durmadan devam edin", "Girişte beklemeden doğrudan içeri girin.", "Yağmurda ve karanlıkta da", "Yağmurda veya karanlıkta bile plakayı okuyan bir kameraya güvenmeniz gerekmez."],
  ar: ["دخول سلس مع الفتح التلقائي", "يُفتح المدخل تلقائيًا عند وصولك. واصل طريقك من دون توقف أو لمس الهاتف.", "هاتفك يبقى في جيبك", "لا حاجة للبحث عن هاتفك أو فتح التطبيق. يُفتح المدخل عند وصولك.", "من دون توقف", "ادخل مباشرة من دون الانتظار عند المدخل.", "حتى في المطر أو الظلام", "لا تعتمد على كاميرا لقراءة لوحة السيارة، حتى في المطر أو الظلام."],
  hi: ["अपने-आप खुलने वाले प्रवेश से आसानी से अंदर आएँ", "पहुँचते ही प्रवेश द्वार अपने-आप खुल जाता है। बिना रुके या फ़ोन छुए आगे बढ़ें।", "फ़ोन जेब में ही रहता है", "फ़ोन ढूँढने या ऐप खोलने की ज़रूरत नहीं। आपके पहुँचते ही प्रवेश द्वार खुल जाता है।", "रुकने की ज़रूरत नहीं", "प्रवेश द्वार पर इंतज़ार किए बिना सीधे अंदर आएँ।", "बारिश या अँधेरे में भी", "बारिश या अँधेरे में भी नंबर प्लेट पढ़ने वाले कैमरे पर निर्भर नहीं रहना पड़ता।"],
  bn: ["স্বয়ংক্রিয়ভাবে খুলে যায়, নির্বিঘ্নে প্রবেশ করুন", "পৌঁছালেই প্রবেশদ্বার নিজে থেকে খুলে যায়। থামতে বা ফোনে হাত দিতে হয় না।", "ফোন পকেটেই থাকে", "ফোন খুঁজতে বা অ্যাপ খুলতে হয় না। আপনি পৌঁছালেই প্রবেশদ্বার খুলে যায়।", "থামার প্রয়োজন নেই", "প্রবেশদ্বারে অপেক্ষা না করে সরাসরি ঢুকে পড়ুন।", "বৃষ্টিতে বা অন্ধকারেও", "বৃষ্টিতে বা অন্ধকারেও নম্বর প্লেট পড়ার ক্যামেরার ওপর নির্ভর করতে হয় না।"],
  mr: ["आपोआप उघडणाऱ्या प्रवेशद्वारातून सहज आत या", "तुम्ही पोहोचताच प्रवेशद्वार आपोआप उघडते. न थांबता आणि फोनला हात न लावता पुढे जा.", "फोन खिशातच राहतो", "फोन शोधायची किंवा ॲप उघडायची गरज नाही. तुम्ही पोहोचताच प्रवेशद्वार उघडते.", "थांबण्याची गरज नाही", "प्रवेशद्वाराजवळ वाट न पाहता थेट आत जा.", "पावसात किंवा अंधारातही", "पावसात किंवा अंधारातही नंबर प्लेट वाचणाऱ्या कॅमेऱ्यावर अवलंबून राहावे लागत नाही."],
  te: ["ఆటోమేటిక్‌గా తెరుచుకునే ద్వారం ద్వారా సులభంగా ప్రవేశించండి", "మీరు చేరుకోగానే ప్రవేశ ద్వారం దానంతట అదే తెరుచుకుంటుంది. ఆగకుండా, ఫోన్‌ను తాకకుండా ముందుకు వెళ్లండి.", "ఫోన్ జేబులోనే ఉంటుంది", "ఫోన్ కోసం వెతకాల్సిన లేదా యాప్ తెరవాల్సిన అవసరం లేదు. మీరు చేరుకోగానే ప్రవేశ ద్వారం తెరుచుకుంటుంది.", "ఆగాల్సిన అవసరం లేదు", "ప్రవేశ ద్వారం ముందు వేచి ఉండకుండానే నేరుగా లోపలికి వెళ్లండి.", "వర్షంలోనూ, చీకట్లోనూ", "వర్షంలో లేదా చీకట్లో కూడా వాహనం నంబర్ ప్లేట్‌ను చదివే కెమెరాపై ఆధారపడాల్సిన అవసరం లేదు."],
  "zh-Hans": ["自动开启，顺畅通行", "您一到，入口就会自动打开。不用停下，也不用碰手机。", "手机留在口袋里", "不用找手机，也不用打开应用。到达时，入口就会打开。", "无需停下", "直接进去，不用在入口处等待。", "下雨天、天黑后也一样", "即使下雨或天黑，也不必依赖车牌识别摄像头。"],
  "zh-Hant": ["自動開啟，順暢通行", "您一到，入口就會自動打開。不用停下，也不用碰手機。", "手機留在口袋裡", "不用找手機，也不用開啟應用程式。抵達時，入口就會打開。", "無須停下", "直接進去，不用在入口處等候。", "下雨天、天黑後也一樣", "即使下雨或天黑，也不必依賴車牌辨識攝影機。"],
  ja: ["自動オープンでスムーズに入場", "到着すると入口が自動で開きます。立ち止まらず、スマートフォンに触れずにそのまま進めます。", "スマートフォンはポケットに入れたまま", "スマートフォンを探したり、アプリを開いたりする必要はありません。到着すると入口が開きます。", "立ち止まらずに入場", "入口の前で待たず、そのまま入れます。", "雨の日も暗い時間帯も", "雨の日や暗い時間帯でも、ナンバープレートを読み取るカメラに頼る必要はありません。"],
  ko: ["자동 열림으로 매끄럽게 출입", "도착하면 출입구가 자동으로 열립니다. 멈추거나 휴대폰을 만지지 않고 그대로 들어가세요.", "휴대폰은 주머니에 그대로", "휴대폰을 찾거나 앱을 열 필요가 없습니다. 도착하면 출입구가 열립니다.", "멈출 필요 없이", "출입구 앞에서 기다리지 않고 바로 들어가세요.", "비가 오거나 어두워도", "비가 오거나 어두워도 차량 번호판을 읽는 카메라에 의존할 필요가 없습니다."],
  da: ["Kom lige ind med automatisk åbning", "Adgangen åbner automatisk, når du ankommer. Du behøver ikke at stoppe eller røre telefonen.", "Telefonen bliver i lommen", "Du behøver ikke at finde telefonen frem eller åbne appen. Adgangen åbner, når du ankommer.", "Uden at stoppe", "Gå eller kør lige ind uden at vente ved indgangen.", "Også i regn eller mørke", "Selv i regn eller mørke er du ikke afhængig af et kamera, der aflæser nummerpladen."],
  sv: ["Smidig passage med automatisk öppning", "Grinden eller dörren öppnas automatiskt när du kommer fram. Du behöver inte stanna eller röra telefonen.", "Telefonen ligger kvar i fickan", "Du behöver inte leta fram telefonen eller öppna appen. Passagen öppnas när du kommer fram.", "Utan att stanna", "Gå eller kör rakt in utan att vänta vid ingången.", "Även i regn och mörker", "Du behöver inte förlita dig på en kamera som läser av registreringsskylten, inte ens i regn eller mörker."],
  hu: ["Zökkenőmentes belépés automatikus nyitással", "A bejárat az érkezésekor automatikusan kinyílik. Nem kell megállnia vagy a telefonjához nyúlnia.", "A telefon a zsebében marad", "Nem kell elővennie a telefonját vagy megnyitnia az alkalmazást. A bejárat kinyílik, amikor megérkezik.", "Megállás nélkül", "Menjen be egyenesen, várakozás nélkül.", "Esőben és sötétben is", "Még esőben vagy sötétben sem kell rendszámfelismerő kamerára hagyatkoznia."],
  el: ["Ομαλή είσοδος με αυτόματο άνοιγμα", "Η είσοδος ανοίγει αυτόματα μόλις φτάσετε. Συνεχίζετε χωρίς να σταματήσετε ή να αγγίξετε το τηλέφωνο.", "Το τηλέφωνο μένει στην τσέπη", "Δεν χρειάζεται να ψάξετε το τηλέφωνό σας ή να ανοίξετε την εφαρμογή. Η είσοδος ανοίγει μόλις φτάσετε.", "Χωρίς στάση", "Μπαίνετε απευθείας, χωρίς να περιμένετε στην είσοδο.", "Ακόμη και στη βροχή ή στο σκοτάδι", "Δεν εξαρτάστε από κάμερα ανάγνωσης πινακίδων, ακόμη και στη βροχή ή στο σκοτάδι."],
  ro: ["Intrare fără oprire cu deschiderea automată", "Accesul se deschide automat când ajungeți. Nu trebuie să vă opriți sau să atingeți telefonul.", "Telefonul rămâne în buzunar", "Nu trebuie să căutați telefonul sau să deschideți aplicația. Accesul se deschide când ajungeți.", "Fără să vă opriți", "Intrați direct, fără să așteptați la intrare.", "Chiar și pe ploaie sau pe întuneric", "Nu depindeți de o cameră care citește numerele de înmatriculare, nici pe ploaie, nici pe întuneric."],
  hr: ["Nesmetan ulazak uz automatsko otvaranje", "Ulaz se otvara automatski čim stignete. Ne morate se zaustavljati ni dodirivati telefon.", "Telefon ostaje u džepu", "Ne morate tražiti telefon niti otvarati aplikaciju. Ulaz se otvara kad stignete.", "Bez zaustavljanja", "Uđite odmah, bez čekanja pred ulazom.", "I po kiši i u mraku", "Ni po kiši ni u mraku ne morate se oslanjati na kameru koja očitava registarske pločice."],
  fi: ["Sujuva sisäänpääsy automaattisella avauksella", "Sisäänkäynti avautuu automaattisesti, kun saavut. Voit jatkaa pysähtymättä ja koskematta puhelimeen.", "Puhelin pysyy taskussa", "Puhelinta ei tarvitse etsiä eikä sovellusta avata. Sisäänkäynti avautuu, kun saavut.", "Pysähtymättä", "Mene suoraan sisään odottamatta sisäänkäynnillä.", "Myös sateella tai pimeässä", "Sisäänpääsy ei ole rekisterikilpeä lukevan kameran varassa sateellakaan tai pimeässä."],
  bg: ["Плавно влизане с автоматично отваряне", "Входът се отваря автоматично, щом пристигнете. Не е нужно да спирате или да докосвате телефона.", "Телефонът остава в джоба", "Не е нужно да търсите телефона си или да отваряте приложението. Входът се отваря, когато пристигнете.", "Без спиране", "Влизате направо, без да чакате пред входа.", "Дори в дъжд или на тъмно", "Не разчитате на камера, която чете регистрационния номер, дори в дъжд или на тъмно."],
  sr: ["Несметан улазак уз аутоматско отварање", "Улаз се отвара аутоматски кад стигнете. Не морате да стајете ни да додирујете телефон.", "Телефон остаје у џепу", "Не морате да тражите телефон или да отварате апликацију. Улаз се отвара кад стигнете.", "Без заустављања", "Уђите право, без чекања испред улаза.", "И по киши и по мраку", "Не ослањате се на камеру која чита регистарске таблице, чак ни по киши или мраку."],
  sk: ["Plynulý vstup s automatickým otváraním", "Vstup sa otvorí automaticky, keď prídete. Nemusíte zastaviť ani sa dotknúť telefónu.", "Telefón ostáva vo vrecku", "Telefón nemusíte hľadať ani otvárať aplikáciu. Vstup sa otvorí po vašom príchode.", "Bez zastavenia", "Vstúpte rovno, bez čakania pred vchodom.", "Aj v daždi alebo v tme", "Ani v daždi či v tme sa nemusíte spoliehať na kameru, ktorá číta evidenčné čísla vozidiel."],
  sl: ["Nemoten vstop s samodejnim odpiranjem", "Vhod se odpre samodejno, ko prispete. Ni se vam treba ustaviti ali se dotakniti telefona.", "Telefon ostane v žepu", "Ni vam treba iskati telefona ali odpreti aplikacije. Vhod se odpre, ko prispete.", "Brez ustavljanja", "Vstopite naravnost, brez čakanja pri vhodu.", "Tudi v dežju ali temi", "Tudi v dežju ali temi se vam ni treba zanašati na kamero, ki bere registrske tablice."],
  id: ["Masuk dengan lancar saat akses terbuka otomatis", "Pintu masuk terbuka otomatis saat Anda tiba. Anda bisa langsung masuk tanpa berhenti atau menyentuh ponsel.", "Ponsel tetap di saku", "Tak perlu mencari ponsel atau membuka aplikasi. Pintu masuk terbuka saat Anda tiba.", "Tanpa perlu berhenti", "Langsung masuk tanpa menunggu di depan pintu masuk.", "Bahkan saat hujan atau gelap", "Anda tidak perlu mengandalkan kamera pembaca pelat nomor, bahkan saat hujan atau gelap."],
  th: ["เข้าได้อย่างราบรื่นด้วยการเปิดอัตโนมัติ", "เมื่อคุณมาถึง ทางเข้าเปิดเองโดยอัตโนมัติ เดินทางต่อได้โดยไม่ต้องหยุดหรือแตะโทรศัพท์", "โทรศัพท์อยู่ในกระเป๋าได้เลย", "ไม่ต้องหาโทรศัพท์หรือเปิดแอป ทางเข้าเปิดทันทีที่คุณมาถึง", "ไม่ต้องหยุด", "เข้าไปได้เลยโดยไม่ต้องรอที่ทางเข้า", "ทั้งตอนฝนตกและตอนมืด", "ไม่ต้องพึ่งกล้องอ่านป้ายทะเบียนรถ แม้ฝนตกหรือมืดแล้ว"],
  vi: ["Ra vào thuận tiện với tính năng mở tự động", "Lối vào tự mở khi bạn tới. Bạn có thể đi tiếp mà không cần dừng lại hay chạm vào điện thoại.", "Điện thoại vẫn ở trong túi", "Không cần tìm điện thoại hay mở ứng dụng. Lối vào sẽ mở khi bạn đến.", "Không cần dừng lại", "Đi thẳng vào mà không phải đợi trước lối vào.", "Ngay cả khi trời mưa hoặc trời tối", "Bạn không phải phụ thuộc vào camera đọc biển số, ngay cả khi trời mưa hoặc trời tối."],
  ms: ["Masuk dengan lancar dengan bukaan automatik", "Pintu masuk dibuka secara automatik apabila anda tiba. Anda boleh terus masuk tanpa berhenti atau menyentuh telefon.", "Telefon kekal di dalam poket", "Anda tidak perlu mencari telefon atau membuka aplikasi. Pintu masuk dibuka apabila anda tiba.", "Tanpa perlu berhenti", "Terus masuk tanpa menunggu di hadapan pintu masuk.", "Walaupun hujan atau gelap", "Anda tidak perlu bergantung pada kamera pembaca nombor plat walaupun ketika hujan atau gelap."],
  fil: ["Diretsong pasok sa awtomatikong pagbukas", "Awtomatikong bumubukas ang pasukan pagdating mo. Makakatuloy ka nang hindi humihinto o hinahawakan ang telepono.", "Nasa bulsa lang ang telepono", "Hindi mo kailangang hanapin ang telepono o buksan ang app. Bubukas ang pasukan pagdating mo.", "Hindi kailangang huminto", "Dumiretso sa loob nang hindi naghihintay sa pasukan.", "Kahit umuulan o madilim", "Hindi mo kailangang umasa sa kamerang nagbabasa ng plaka, kahit umuulan o madilim."],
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
