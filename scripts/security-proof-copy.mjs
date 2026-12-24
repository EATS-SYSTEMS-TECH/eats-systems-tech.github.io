// The security panel copy follows the Hebrew structure: introduction, four
// layers, encryption standards, the manual-opening test, and its RF caveat.
// Controller icons and the names of the tested tools are shared by every locale.
const layerIcons = ["controller", "lock", "phone", "replay"];
const toolNames = ["Flipper Zero", "HackRF One", "Ubertooth One", "nRF52840"];

function translation(
  [eyebrow, title, layersTitle, layersText],
  layerCopy,
  [standardTitle, standardText],
  [testTitle, testText, expansionModule, result, outcome, note],
) {
  return Object.freeze({
    eyebrow, title, layersTitle, layersText,
    layers: Object.freeze(layerCopy.map(([title, text], index) => Object.freeze({ icon: layerIcons[index], title, text }))),
    standardTitle, standardText, testTitle, testText,
    tools: Object.freeze(toolNames.map((name, index) => Object.freeze({ name, detail: index === 0 ? expansionModule : "" }))),
    result, outcome, note,
  });
}

export const SECURITY_PROOF_COPY = Object.freeze({
  en: translation(
    ["Did you know?", "WIFIGATE is built to stand up to modern hacking tools.", "4 layers of protection", "Every manual opening from the app is protected by four layers, designed to prevent it from being read, forged or copied."],
    [
      ["Controller authentication", "The app verifies that it's connected to your controller."],
      ["Encryption", "The command is encrypted in transit."],
      ["Phone authentication", "The controller accepts commands only from an authorized phone."],
      ["Protection against copying", "Even if someone copies the opening command, they can't use it again."],
    ],
    ["International encryption standards", "The protection is built on well-known NIST algorithms, which are also widely used in financial and government systems."],
    [
      "We put the protection to the test.",
      "Our experts tested manual opening from the app against today's well-known copying and hacking tools:",
      "with expansion module", "Protected", "Opening from the app withstood every attempt.",
      "* The information in this section does not apply to the use of an RF remote (backup remote).",
    ],
  ),
  he: translation(
    ["הידעת?", "WIFI GATE נבנה לעמוד מול כלי פריצה מודרניים.", "4 שכבות הגנה", "כל פתיחה ידנית מהאפליקציה מוגנת בארבע שכבות, שנועדו למנוע קריאה, זיוף או העתקה שלה."],
    [
      ["אימות הבקר", "האפליקציה מוודאת שהחיבור הוא לבקר שלכם."],
      ["הצפנה", "הפקודה עוברת מוצפנת."],
      ["אימות הטלפון", "הבקר מקבל פקודה רק מטלפון מורשה."],
      ["הגנה מהעתקה", "גם אם מישהו יעתיק את פקודת הפתיחה, הוא לא יוכל להשתמש בה שוב."],
    ],
    ["תקני הצפנה בינלאומיים", "ההגנה בנויה על אלגוריתמים מוכרים של NIST, שנמצאים בשימוש נרחב גם במערכות פיננסיות וממשלתיות."],
    [
      "העמדנו את ההגנה למבחן.",
      "המומחים שלנו בדקו את הפתיחה הידנית מהאפליקציה מול כלי ההעתקה והפריצה המוכרים היום:",
      "עם מודול הרחבה", "מוגן", "הפתיחה מהאפליקציה עמדה בכל הניסיונות.",
      "* המידע בחלק הזה לא מתייחס לשימוש בשלט RF (שלט גיבוי).",
    ],
  ),
  es: translation(
    ["¿Sabías que…?", "WIFIGATE está diseñado para resistir herramientas de ataque modernas.", "4 capas de protección", "Cuatro capas protegen cada apertura manual desde la app contra la lectura, la falsificación y la copia del comando."],
    [
      ["Autenticación del controlador", "La app comprueba que está conectada a tu controlador."],
      ["Cifrado", "El comando se transmite cifrado."],
      ["Autenticación del teléfono", "El controlador solo acepta comandos de un teléfono autorizado."],
      ["Protección contra copias", "Un comando de apertura copiado no se puede volver a usar."],
    ],
    ["Estándares internacionales de cifrado", "El sistema usa algoritmos reconocidos del NIST, también muy utilizados en el sector financiero y en organismos públicos."],
    ["Pusimos la protección a prueba.", "Nuestros especialistas probaron la apertura manual desde la app frente a estas herramientas de copia y manipulación de comandos de acceso:", "con módulo de expansión", "Protegido", "La apertura desde la app resistió todos los intentos.", "* Esta sección no cubre el uso del mando RF de respaldo."],
  ),
  fr: translation(
    ["Le saviez-vous ?", "WIFIGATE est conçu pour résister aux outils de piratage modernes.", "4 couches de protection", "À chaque ouverture manuelle depuis l’application, quatre couches empêchent la lecture, la falsification ou la copie de la commande."],
    [
      ["Authentification du boîtier", "L’application vérifie qu’elle est connectée à votre boîtier."],
      ["Chiffrement", "La commande est chiffrée pendant sa transmission."],
      ["Authentification du téléphone", "Le boîtier n’accepte les commandes que d’un téléphone autorisé."],
      ["Protection contre la copie", "Une commande d’ouverture copiée ne peut pas être réutilisée."],
    ],
    ["Normes internationales de chiffrement", "Le système utilise des algorithmes reconnus du NIST, également très répandus dans la finance et les administrations publiques."],
    ["Nous avons mis cette protection à l’épreuve.", "Nos spécialistes ont testé l’ouverture manuelle depuis l’application face à ces outils de copie et de manipulation des commandes d’accès :", "avec module d’extension", "Protégé", "L’ouverture depuis l’application a résisté à toutes les tentatives.", "* Cette section ne concerne pas la télécommande RF de secours."],
  ),
  de: translation(
    ["Schon gewusst?", "WIFIGATE ist darauf ausgelegt, modernen Angriffswerkzeugen standzuhalten.", "4 Schutzebenen", "Vier Schutzebenen sichern jede manuelle Öffnung per App gegen Auslesen, Fälschen und Kopieren des Befehls."],
    [
      ["Authentifizierung des Steuergeräts", "Die App prüft, ob sie mit Ihrem Steuergerät verbunden ist."],
      ["Verschlüsselung", "Der Befehl wird verschlüsselt übertragen."],
      ["Authentifizierung des Smartphones", "Das Steuergerät akzeptiert Befehle nur von einem berechtigten Smartphone."],
      ["Schutz vor Kopieren", "Ein kopierter Öffnungsbefehl lässt sich nicht erneut verwenden."],
    ],
    ["Internationale Verschlüsselungsstandards", "Das System nutzt etablierte NIST-Algorithmen, die auch im Finanzwesen und bei Behörden weit verbreitet sind."],
    ["Wir haben den Schutz auf die Probe gestellt.", "Unsere Fachleute haben das manuelle Öffnen per App mit diesen Werkzeugen zum Kopieren und Manipulieren von Zugangsbefehlen getestet:", "mit Erweiterungsmodul", "Geschützt", "Das Öffnen per App hat allen Versuchen standgehalten.", "* Dieser Abschnitt gilt nicht für die RF-Ersatzfernbedienung."],
  ),
  nl: translation(
    ["Wist je dat?", "WIFIGATE is ontworpen om moderne aanvalstools te weerstaan.", "4 beschermingslagen", "Vier lagen beschermen elke handmatige opening via de app tegen het uitlezen, vervalsen of kopiëren van de opdracht."],
    [
      ["Verificatie van de controller", "De app controleert of hij met je controller verbonden is."],
      ["Versleuteling", "De opdracht wordt versleuteld verzonden."],
      ["Verificatie van de telefoon", "De controller accepteert alleen opdrachten van een bevoegde telefoon."],
      ["Bescherming tegen kopiëren", "Een gekopieerde openingsopdracht kan niet opnieuw worden gebruikt."],
    ],
    ["Internationale versleutelingsstandaarden", "Het systeem gebruikt beproefde NIST-algoritmen, die ook veel in de financiële sector en bij de overheid worden gebruikt."],
    ["We hebben die bescherming getest.", "Onze specialisten hebben handmatig openen via de app getest met deze tools om toegangsopdrachten te kopiëren of te manipuleren:", "met uitbreidingsmodule", "Beschermd", "Openen via de app hield bij elke poging stand.", "* Dit onderdeel gaat niet over het gebruik van de RF-reserveafstandsbediening."],
  ),
  it: translation(
    ["Lo sapevi?", "WIFIGATE è progettato per resistere ai moderni strumenti di attacco.", "4 livelli di protezione", "Quattro livelli proteggono ogni apertura manuale dall’app dalla lettura, dalla falsificazione o dalla copia del comando."],
    [
      ["Autenticazione del controller", "L’app verifica di essere connessa al tuo controller."],
      ["Cifratura", "Il comando viene trasmesso in forma cifrata."],
      ["Autenticazione del telefono", "Il controller accetta comandi solo da un telefono autorizzato."],
      ["Protezione dalla copia", "Un comando di apertura copiato non può essere riutilizzato."],
    ],
    ["Standard internazionali di cifratura", "Il sistema utilizza algoritmi consolidati del NIST, ampiamente adottati anche nel settore finanziario e nella pubblica amministrazione."],
    ["Abbiamo messo alla prova la protezione.", "I nostri specialisti hanno testato l’apertura manuale dall’app con questi strumenti per copiare o manipolare i comandi di accesso:", "con modulo di espansione", "Protetto", "L’apertura dall’app ha resistito a tutti i tentativi.", "* Questa sezione non riguarda l’uso del telecomando RF di riserva."],
  ),
  pt: translation(
    ["Sabia que…?", "O WIFIGATE foi concebido para resistir a ferramentas de ataque modernas.", "4 camadas de proteção", "Quatro camadas protegem cada abertura manual pela aplicação contra a leitura, a falsificação ou a cópia do comando."],
    [
      ["Autenticação do controlador", "A aplicação verifica se está ligada ao seu controlador."],
      ["Encriptação", "O comando é transmitido de forma encriptada."],
      ["Autenticação do telemóvel", "O controlador só aceita comandos de um telemóvel autorizado."],
      ["Proteção contra cópias", "Não é possível reutilizar um comando de abertura copiado."],
    ],
    ["Normas internacionais de encriptação", "O sistema utiliza algoritmos reconhecidos do NIST, também muito usados no setor financeiro e na administração pública."],
    ["Pusemos a proteção à prova.", "Os nossos especialistas testaram a abertura manual pela aplicação com estas ferramentas de cópia ou manipulação de comandos de acesso:", "com módulo de expansão", "Protegido", "A abertura pela aplicação resistiu a todas as tentativas.", "* Esta secção não abrange a utilização do comando RF de reserva."],
  ),
  "pt-BR": translation(
    ["Você sabia?", "O WIFIGATE foi projetado para resistir a ferramentas modernas de ataque.", "4 camadas de proteção", "Quatro camadas protegem cada abertura manual pelo aplicativo contra a leitura, a falsificação ou a cópia do comando."],
    [
      ["Autenticação do controlador", "O aplicativo verifica se está conectado ao seu controlador."],
      ["Criptografia", "O comando é transmitido de forma criptografada."],
      ["Autenticação do celular", "O controlador só aceita comandos de um celular autorizado."],
      ["Proteção contra cópias", "Um comando de abertura copiado não pode ser reutilizado."],
    ],
    ["Padrões internacionais de criptografia", "O sistema utiliza algoritmos reconhecidos do NIST, muito usados também no setor financeiro e em órgãos públicos."],
    ["Colocamos a proteção à prova.", "Nossos especialistas testaram a abertura manual pelo aplicativo com estas ferramentas para copiar ou manipular comandos de acesso:", "com módulo de expansão", "Protegido", "A abertura pelo aplicativo resistiu a todas as tentativas.", "* Esta seção não abrange o uso do controle remoto RF de reserva."],
  ),
  pl: translation(
    ["Czy wiesz, że…?", "WIFIGATE zaprojektowano z myślą o ochronie przed nowoczesnymi narzędziami hakerskimi.", "4 warstwy ochrony", "Przy każdym ręcznym otwarciu z aplikacji cztery warstwy chronią polecenie przed odczytaniem, sfałszowaniem lub skopiowaniem."],
    [["Uwierzytelnianie sterownika", "Aplikacja sprawdza, czy łączy się z Twoim sterownikiem."], ["Szyfrowanie", "Polecenie jest przesyłane w postaci zaszyfrowanej."], ["Uwierzytelnianie telefonu", "Sterownik przyjmuje polecenia tylko z uprawnionego telefonu."], ["Ochrona przed kopiowaniem", "Skopiowanego polecenia otwarcia nie można użyć ponownie."]],
    ["Międzynarodowe standardy szyfrowania", "System wykorzystuje uznane algorytmy NIST, powszechnie używane także w instytucjach finansowych i administracji publicznej."],
    ["Sprawdziliśmy skuteczność ochrony.", "Nasi specjaliści przetestowali ręczne otwieranie z aplikacji za pomocą tych narzędzi do kopiowania lub modyfikowania poleceń dostępu:", "z modułem rozszerzeń", "Chronione", "Otwieranie z aplikacji oparło się wszystkim próbom.", "* Ta sekcja nie dotyczy używania zapasowego pilota RF."],
  ),
  no: translation(
    ["Visste du det?", "WIFIGATE er utviklet for å motstå moderne angrepsverktøy.", "4 lag med beskyttelse", "Fire lag beskytter kommandoen mot avlesing, forfalskning og kopiering hver gang du åpner manuelt i appen."],
    [["Autentisering av styreenheten", "Appen sjekker at den er koblet til styreenheten din."], ["Kryptering", "Kommandoen er kryptert under overføring."], ["Autentisering av telefonen", "Styreenheten godtar bare kommandoer fra en autorisert telefon."], ["Beskyttelse mot kopiering", "En kopiert åpningskommando kan ikke brukes på nytt."]],
    ["Internasjonale krypteringsstandarder", "Systemet bruker anerkjente NIST-algoritmer, som også er mye brukt i finanssektoren og offentlig forvaltning."],
    ["Vi satte beskyttelsen på prøve.", "Ekspertene våre testet manuell åpning via appen mot disse verktøyene for kopiering og manipulering av adgangskommandoer:", "med utvidelsesmodul", "Beskyttet", "Åpning fra appen motsto alle forsøk.", "* Denne delen omfatter ikke bruk av reservefjernkontrollen med RF."],
  ),
  cs: translation(
    ["Věděli jste, že…?", "WIFIGATE je navržen tak, aby odolal moderním nástrojům pro útoky.", "4 vrstvy ochrany", "Při každém ručním otevření z aplikace chrání příkaz čtyři vrstvy před přečtením, paděláním nebo zkopírováním."],
    [["Ověření řídicí jednotky", "Aplikace ověřuje, že se připojuje k vaší řídicí jednotce."], ["Šifrování", "Příkaz je při přenosu zašifrovaný."], ["Ověření telefonu", "Řídicí jednotka přijímá příkazy pouze z autorizovaného telefonu."], ["Ochrana před kopírováním", "Zkopírovaný příkaz k otevření nelze použít znovu."]],
    ["Mezinárodní standardy šifrování", "Systém využívá zavedené algoritmy NIST, široce používané také ve finančním sektoru a ve veřejné správě."],
    ["Ochranu jsme prověřili.", "Naši specialisté otestovali ruční otevírání z aplikace s těmito nástroji pro kopírování nebo úpravu příkazů k přístupu:", "s rozšiřujícím modulem", "Chráněno", "Otevírání z aplikace odolalo všem pokusům.", "* Tato část se nevztahuje na používání záložního ovladače RF."],
  ),
  ru: translation(
    ["Знаете ли вы?", "WIFIGATE разработан для противодействия современным инструментам взлома.", "4 уровня защиты", "При каждом ручном открытии из приложения четыре уровня защищают команду от считывания, подделки и копирования."],
    [["Проверка контроллера", "Приложение проверяет, что подключено именно к вашему контроллеру."], ["Шифрование", "Команда передаётся в зашифрованном виде."], ["Проверка телефона", "Контроллер принимает команды только с авторизованного телефона."], ["Защита от копирования", "Скопированную команду открытия нельзя использовать повторно."]],
    ["Международные стандарты шифрования", "Система использует признанные алгоритмы NIST, которые также широко применяются в финансовых и государственных системах."],
    ["Мы проверили защиту на практике.", "Наши специалисты проверили ручное открытие из приложения с помощью этих инструментов для копирования и изменения команд доступа:", "с модулем расширения", "Под защитой", "Открытие из приложения выдержало все попытки.", "* Этот раздел не касается использования резервного радиопульта RF."],
  ),
  uk: translation(
    ["Чи знали ви?", "WIFIGATE створено, щоб протистояти сучасним інструментам злому.", "4 рівні захисту", "Під час кожного ручного відкривання з застосунку чотири рівні захищають команду від зчитування, підроблення та копіювання."],
    [["Перевірка контролера", "Застосунок перевіряє, що під’єднаний саме до вашого контролера."], ["Шифрування", "Команда передається в зашифрованому вигляді."], ["Перевірка телефона", "Контролер приймає команди лише з авторизованого телефона."], ["Захист від копіювання", "Скопійовану команду відкривання неможливо використати повторно."]],
    ["Міжнародні стандарти шифрування", "Система використовує визнані алгоритми NIST, поширені також у фінансових та державних системах."],
    ["Ми випробували цей захист.", "Наші фахівці перевірили ручне відкривання з застосунку за допомогою цих інструментів для копіювання чи зміни команд доступу:", "з модулем розширення", "Захищено", "Відкривання з застосунку витримало всі спроби.", "* Цей розділ не стосується використання резервного радіопульта RF."],
  ),
  tr: translation(
    ["Biliyor muydunuz?", "WIFIGATE, modern saldırı araçlarına karşı dayanıklı olacak şekilde tasarlandı.", "4 koruma katmanı", "Uygulamadan elle yapılan her açma işleminde dört katman, komutu okunmaya, taklit edilmeye ve kopyalanmaya karşı korur."],
    [["Kontrol ünitesini doğrulama", "Uygulama, sizin kontrol ünitenize bağlandığını doğrular."], ["Şifreleme", "Komut şifrelenmiş olarak iletilir."], ["Telefonu doğrulama", "Kontrol ünitesi yalnızca yetkili bir telefondan gelen komutları kabul eder."], ["Kopyalamaya karşı koruma", "Kopyalanan bir açma komutu yeniden kullanılamaz."]],
    ["Uluslararası şifreleme standartları", "Sistem, finans sektöründe ve kamu kurumlarında da yaygın olarak kullanılan yerleşik NIST algoritmalarını kullanır."],
    ["Bu korumayı test ettik.", "Uzmanlarımız, uygulamadan elle açmayı erişim komutlarını kopyalamaya ya da değiştirmeye yarayan şu araçlarla test etti:", "genişletme modülüyle", "Korumalı", "Uygulamadan açma tüm denemelere karşı dayanıklı çıktı.", "* Bu bölüm, yedek RF kumandanın kullanımını kapsamaz."],
  ),
  ar: translation(
    ["هل تعلم؟", "صُمّم WIFIGATE لمقاومة أدوات الاختراق الحديثة.", "4 طبقات من الحماية", "عند كل فتح يدوي من التطبيق، تحمي أربع طبقات أمر الفتح من القراءة أو التزوير أو النسخ."],
    [["التحقق من وحدة التحكّم", "يتأكد التطبيق من اتصاله بوحدة التحكّم الخاصة بك."], ["التشفير", "يُنقل الأمر بصورة مشفّرة."], ["التحقق من الهاتف", "لا تقبل وحدة التحكّم الأوامر إلا من هاتف مصرح له."], ["الحماية من النسخ", "لا يمكن استخدام أمر فتح منسوخ مرة أخرى."]],
    ["معايير تشفير دولية", "يستخدم النظام خوارزميات NIST المعروفة، والتي تُستخدم أيضًا على نطاق واسع في الأنظمة المالية والحكومية."],
    ["اختبرنا فعالية هذه الحماية.", "اختبر خبراؤنا الفتح اليدوي من التطبيق باستخدام الأدوات التالية المخصّصة لنسخ أو تعديل أوامر الدخول:", "مع وحدة توسعة", "محمي", "صمد الفتح من التطبيق أمام جميع المحاولات.", "* لا يتناول هذا القسم استخدام جهاز التحكّم الاحتياطي بترددات RF."],
  ),
  hi: translation(
    ["क्या आप जानते हैं?", "WIFIGATE को आधुनिक हैकिंग टूल का सामना करने के लिए डिज़ाइन किया गया है।", "सुरक्षा की 4 परतें", "ऐप से हर बार मैन्युअल रूप से खोलने पर चार परतें कमांड को पढ़े जाने, उसमें जालसाज़ी होने या उसकी नकल किए जाने से बचाती हैं।"],
    [["कंट्रोलर की पुष्टि", "ऐप जाँचता है कि वह आपके ही कंट्रोलर से जुड़ा है।"], ["एन्क्रिप्शन", "कमांड भेजते समय एन्क्रिप्टेड रहती है।"], ["फ़ोन की पुष्टि", "कंट्रोलर केवल अधिकृत फ़ोन से कमांड स्वीकार करता है।"], ["नकल से सुरक्षा", "खोलने के लिए इस्तेमाल की गई कमांड की नकल दोबारा इस्तेमाल नहीं की जा सकती।"]],
    ["अंतरराष्ट्रीय एन्क्रिप्शन मानक", "सिस्टम NIST के स्थापित एल्गोरिदम इस्तेमाल करता है, जिनका उपयोग वित्तीय और सरकारी प्रणालियों में भी व्यापक है।"],
    ["हमने इस सुरक्षा को परखा।", "हमारे विशेषज्ञों ने प्रवेश की कमांड की नकल करने या उन्हें बदलने वाले इन टूल के सामने ऐप से मैन्युअल रूप से खोलने की सुविधा की जाँच की:", "एक्सपैंशन मॉड्यूल के साथ", "सुरक्षित", "ऐप से खोलने की सुविधा सभी प्रयासों के सामने सुरक्षित रही।", "* इस अनुभाग में बैकअप RF रिमोट का इस्तेमाल शामिल नहीं है।"],
  ),
  bn: translation(
    ["জানেন কি?", "আধুনিক হ্যাকিং টুলের হামলা প্রতিরোধ করার জন্য WIFIGATE তৈরি করা হয়েছে।", "সুরক্ষার ৪টি স্তর", "অ্যাপ থেকে প্রতিবার নিজে খুললে চারটি স্তর কমান্ডটি পড়া, জাল করা বা কপি করা থেকে রক্ষা করে।"],
    [["কন্ট্রোলার যাচাই", "অ্যাপটি আপনার কন্ট্রোলারের সঙ্গেই যুক্ত হয়েছে কি না, তা যাচাই করে।"], ["এনক্রিপশন", "পাঠানোর সময় কমান্ডটি এনক্রিপ্ট করা থাকে।"], ["ফোন যাচাই", "কন্ট্রোলার শুধু অনুমোদিত ফোন থেকে কমান্ড গ্রহণ করে।"], ["কপি থেকে সুরক্ষা", "খোলার কমান্ড কপি করলেও তা আবার ব্যবহার করা যায় না।"]],
    ["আন্তর্জাতিক এনক্রিপশন মান", "সিস্টেমটি NIST-এর প্রতিষ্ঠিত অ্যালগরিদম ব্যবহার করে, যা আর্থিক ও সরকারি ব্যবস্থাতেও ব্যাপকভাবে ব্যবহৃত হয়।"],
    ["এই সুরক্ষা আমরা পরীক্ষা করেছি।", "প্রবেশের কমান্ড কপি বা পরিবর্তন করার এই টুলগুলোর বিরুদ্ধে আমাদের বিশেষজ্ঞরা অ্যাপ থেকে নিজে খোলার সুবিধাটি পরীক্ষা করেছেন:", "এক্সপ্যানশন মডিউলসহ", "সুরক্ষিত", "অ্যাপ থেকে খোলার সুবিধাটি প্রতিটি প্রচেষ্টা প্রতিহত করেছে।", "* এই অংশে ব্যাকআপ RF রিমোটের ব্যবহার অন্তর্ভুক্ত নয়।"],
  ),
  mr: translation(
    ["तुम्हाला माहीत आहे का?", "आधुनिक हॅकिंग साधनांचा सामना करण्यासाठी WIFIGATE तयार केले आहे.", "सुरक्षेचे ४ स्तर", "अ‍ॅपमधून प्रत्येक वेळी स्वतः उघडताना आदेश वाचला, बनावट तयार केला किंवा कॉपी केला जाऊ नये यासाठी चार स्तर त्याचे संरक्षण करतात."],
    [["कंट्रोलरची पडताळणी", "अ‍ॅप तुमच्याच कंट्रोलरशी जोडले आहे याची खात्री करते."], ["एन्क्रिप्शन", "आदेश पाठवताना तो एन्क्रिप्ट केलेला असतो."], ["फोनची पडताळणी", "कंट्रोलर केवळ परवानगी असलेल्या फोनकडून आदेश स्वीकारतो."], ["कॉपीपासून संरक्षण", "उघडण्याचा आदेश कॉपी केला तरी तो पुन्हा वापरता येत नाही."]],
    ["आंतरराष्ट्रीय एन्क्रिप्शन मानके", "ही प्रणाली NIST चे प्रस्थापित अल्गोरिदम वापरते. त्यांचा वापर आर्थिक आणि सरकारी प्रणालींमध्येही मोठ्या प्रमाणावर होतो."],
    ["आम्ही या संरक्षणाची चाचणी घेतली.", "प्रवेशाचे आदेश कॉपी करणाऱ्या किंवा बदलणाऱ्या या साधनांविरुद्ध आमच्या तज्ज्ञांनी अ‍ॅपमधून स्वतः उघडण्याची चाचणी घेतली:", "विस्तार मॉड्यूलसह", "संरक्षित", "अ‍ॅपमधून उघडण्याची सुविधा सर्व प्रयत्नांना तोंड देऊ शकली.", "* या भागात बॅकअप RF रिमोटचा वापर समाविष्ट नाही."],
  ),
  te: translation(
    ["మీకు తెలుసా?", "ఆధునిక హ్యాకింగ్ సాధనాలను ఎదుర్కొనేలా WIFIGATE రూపొందించబడింది.", "4 రక్షణ పొరలు", "యాప్ ద్వారా చేతితో తెరిచిన ప్రతిసారీ ఆదేశాన్ని చదవడం, నకిలీ చేయడం లేదా కాపీ చేయడం నుంచి నాలుగు పొరలు రక్షిస్తాయి."],
    [["కంట్రోలర్ ధ్రువీకరణ", "మీ కంట్రోలర్‌కే కనెక్ట్ అయ్యిందని యాప్ నిర్ధారిస్తుంది."], ["ఎన్‌క్రిప్షన్", "పంపేటప్పుడు ఆదేశం ఎన్‌క్రిప్ట్ అయి ఉంటుంది."], ["ఫోన్ ధ్రువీకరణ", "అనుమతి ఉన్న ఫోన్ నుంచి వచ్చే ఆదేశాలను మాత్రమే కంట్రోలర్ స్వీకరిస్తుంది."], ["కాపీ చేయడం నుంచి రక్షణ", "కాపీ చేసిన తెరిచే ఆదేశాన్ని మళ్లీ ఉపయోగించలేరు."]],
    ["అంతర్జాతీయ ఎన్‌క్రిప్షన్ ప్రమాణాలు", "ఈ వ్యవస్థ ఆర్థిక, ప్రభుత్వ వ్యవస్థల్లో కూడా విస్తృతంగా ఉపయోగించే స్థిరపడిన NIST అల్గారిథమ్‌లను ఉపయోగిస్తుంది."],
    ["ఈ రక్షణను మేము పరీక్షించాము.", "ప్రవేశ ఆదేశాలను కాపీ చేయడానికి లేదా మార్చడానికి వాడే ఈ సాధనాలతో యాప్ ద్వారా చేతితో తెరవడాన్ని మా నిపుణులు పరీక్షించారు:", "ఎక్స్‌పాన్షన్ మాడ్యూల్‌తో", "రక్షణ ఉంది", "యాప్ ద్వారా తెరవడం ప్రతి ప్రయత్నాన్నీ తట్టుకుంది.", "* ఈ విభాగం బ్యాకప్ RF రిమోట్ వినియోగాన్ని సూచించదు."],
  ),
  "zh-Hans": translation(
    ["你知道吗？", "WIFIGATE 的设计可以抵御现代入侵工具。", "4 层保护", "每次从应用手动开启入口时，四层防护可防止指令被读取、伪造或复制。"],
    [["验证控制器", "应用会核实所连接的是你的控制器。"], ["加密", "指令在传输过程中经过加密。"], ["验证手机", "控制器只接受已授权手机发出的指令。"], ["防止复制指令重用", "复制的开启指令无法再次使用。"]],
    ["国际加密标准", "系统采用成熟的 NIST 算法，这些算法也广泛应用于金融和政府系统。"],
    ["我们对这些防护措施进行了实测。", "我们的专家使用以下可复制或篡改出入指令的工具，对应用中的手动开启功能进行了测试：", "带扩展模块", "已防护", "应用的开启功能抵御了每一次尝试。", "* 本节不涉及备用射频（RF）遥控器的使用。"],
  ),
  "zh-Hant": translation(
    ["你知道嗎？", "WIFIGATE 的設計可抵禦現代駭客工具。", "4 層防護", "每次透過 App 手動開啟入口時，四層防護可防止指令遭讀取、偽造或複製。"],
    [["驗證控制器", "App 會確認目前連線的是你的控制器。"], ["加密", "指令在傳輸過程中會加密。"], ["驗證手機", "控制器只接受已授權手機發出的指令。"], ["防止複製指令重複使用", "複製的開啟指令無法再次使用。"]],
    ["國際加密標準", "系統採用成熟的 NIST 演算法，這些演算法也廣泛應用於金融及政府系統。"],
    ["我們實測了這些防護措施。", "我們的專家用以下可複製或竄改出入指令的工具，測試 App 的手動開啟功能：", "附擴充模組", "受到防護", "App 的開啟功能抵禦了每一次嘗試。", "* 本節不涵蓋備用射頻（RF）遙控器的使用。"],
  ),
  ja: translation(
    ["ご存じですか？", "WIFIGATEは、最新のハッキングツールによる攻撃に耐えられるよう設計されています。", "4層の保護", "アプリから手動で開けるたびに、4層の保護が開放コマンドの読み取り、偽造、コピーを防ぎます。"],
    [["コントローラーの認証", "アプリは、お使いのコントローラーに接続していることを確認します。"], ["暗号化", "コマンドは暗号化して送信されます。"], ["スマートフォンの認証", "コントローラーは、許可されたスマートフォンからのコマンドだけを受け付けます。"], ["コピー対策", "コピーされた開放コマンドは再利用できません。"]],
    ["国際的な暗号化規格", "システムは、金融機関や行政機関でも広く使われているNISTの確立されたアルゴリズムを採用しています。"],
    ["保護機能の実証テストを行いました。", "専門チームは、アクセスコマンドのコピーや改ざんに使われる次のツールで、アプリからの手動開放をテストしました。", "拡張モジュール付き", "防御を確認", "アプリからの開放は、すべての試行に耐えました。", "* このセクションは予備のRFリモコンの使用を対象としていません。"],
  ),
  ko: translation(
    ["알고 계셨나요?", "WIFIGATE는 최신 해킹 도구를 이용한 공격에 견디도록 설계되었습니다.", "4단계 보호", "앱에서 수동으로 열 때마다 4개의 보호 계층이 열기 명령의 열람, 위조 또는 복제를 방지합니다."],
    [["컨트롤러 인증", "앱은 사용자의 컨트롤러에 연결되었는지 확인합니다."], ["암호화", "명령은 전송 중에 암호화됩니다."], ["휴대폰 인증", "컨트롤러는 권한이 있는 휴대폰의 명령만 받습니다."], ["복제 방지", "복제한 열기 명령은 다시 사용할 수 없습니다."]],
    ["국제 암호화 표준", "금융 기관과 정부 기관에서도 널리 쓰이는 검증된 NIST 알고리즘을 사용합니다."],
    ["이 보호 기능을 시험했습니다.", "전문가들이 출입 명령을 복제하거나 조작하는 데 쓰이는 다음 도구로 앱의 수동 열기 기능을 시험했습니다.", "확장 모듈 포함", "보호 확인", "앱의 열기 기능은 모든 시도를 견뎠습니다.", "* 이 항목은 백업 RF 리모컨 사용에 적용되지 않습니다."],
  ),
  da: translation(
    ["Vidste du det?", "WIFIGATE er designet til at modstå moderne angrebsværktøjer.", "4 lag af beskyttelse", "Fire lag beskytter kommandoen mod aflæsning, forfalskning og kopiering, hver gang du åbner manuelt fra appen."],
    [["Godkendelse af styreenheden", "Appen kontrollerer, at den er forbundet til din styreenhed."], ["Kryptering", "Kommandoen er krypteret under overførslen."], ["Godkendelse af telefonen", "Styreenheden accepterer kun kommandoer fra en godkendt telefon."], ["Beskyttelse mod kopiering", "En kopieret åbningskommando kan ikke bruges igen."]],
    ["Internationale krypteringsstandarder", "Systemet bruger etablerede NIST-algoritmer, der også anvendes bredt i den finansielle og offentlige sektor."],
    ["Vi har testet beskyttelsen.", "Vores eksperter testede manuel åbning fra appen med disse værktøjer til at kopiere eller manipulere adgangskommandoer:", "med udvidelsesmodul", "Beskyttet", "Åbning fra appen modstod alle forsøg.", "* Dette afsnit omhandler ikke brug af reservefjernbetjeningen med RF."],
  ),
  sv: translation(
    ["Visste du det?", "WIFIGATE har utformats för att stå emot moderna verktyg för intrång.", "4 skyddslager", "Fyra lager skyddar kommandot mot avläsning, förfalskning och kopiering varje gång du öppnar manuellt från appen."],
    [["Verifiering av styrenheten", "Appen kontrollerar att den är ansluten till din styrenhet."], ["Kryptering", "Kommandot är krypterat under överföringen."], ["Verifiering av telefonen", "Styrenheten tar bara emot kommandon från en behörig telefon."], ["Skydd mot kopiering", "Ett kopierat öppningskommando kan inte användas igen."]],
    ["Internationella krypteringsstandarder", "Systemet använder etablerade NIST-algoritmer, som även används i stor utsträckning inom finans och offentlig förvaltning."],
    ["Vi satte skyddet på prov.", "Våra experter testade manuell öppning från appen med följande verktyg för att kopiera eller manipulera åtkomstkommandon:", "med expansionsmodul", "Skyddad", "Öppning från appen stod emot varje försök.", "* Det här avsnittet gäller inte användning av RF-reservfjärrkontrollen."],
  ),
  el: translation(
    ["Το γνωρίζατε;", "Το WIFIGATE έχει σχεδιαστεί για να αντέχει σε σύγχρονα εργαλεία παραβίασης.", "4 επίπεδα προστασίας", "Σε κάθε χειροκίνητο άνοιγμα από την εφαρμογή, τέσσερα επίπεδα προστατεύουν την εντολή από ανάγνωση, πλαστογράφηση ή αντιγραφή."],
    [["Ταυτοποίηση του ελεγκτή", "Η εφαρμογή επαληθεύει ότι είναι συνδεδεμένη με τον δικό σας ελεγκτή."], ["Κρυπτογράφηση", "Η εντολή μεταδίδεται κρυπτογραφημένη."], ["Ταυτοποίηση του τηλεφώνου", "Ο ελεγκτής δέχεται εντολές μόνο από εξουσιοδοτημένο τηλέφωνο."], ["Προστασία από αντιγραφή", "Μια αντιγραμμένη εντολή ανοίγματος δεν μπορεί να χρησιμοποιηθεί ξανά."]],
    ["Διεθνή πρότυπα κρυπτογράφησης", "Το σύστημα χρησιμοποιεί καθιερωμένους αλγορίθμους του NIST, που χρησιμοποιούνται ευρέως και σε χρηματοοικονομικά και κρατικά συστήματα."],
    ["Δοκιμάσαμε την προστασία στην πράξη.", "Οι ειδικοί μας δοκίμασαν το χειροκίνητο άνοιγμα από την εφαρμογή με τα ακόλουθα εργαλεία αντιγραφής ή αλλοίωσης εντολών πρόσβασης:", "με μονάδα επέκτασης", "Προστατευμένο", "Το άνοιγμα από την εφαρμογή άντεξε σε κάθε απόπειρα.", "* Αυτή η ενότητα δεν καλύπτει τη χρήση του εφεδρικού τηλεχειριστηρίου RF."],
  ),
  ro: translation(
    ["Știați că…?", "WIFIGATE este proiectat să reziste instrumentelor moderne de atac informatic.", "4 straturi de protecție", "Patru straturi protejează comanda de citire, falsificare sau copiere la fiecare deschidere manuală din aplicație."],
    [["Autentificarea controlerului", "Aplicația verifică dacă este conectată la controlerul dvs."], ["Criptare", "Comanda este criptată în timpul transmiterii."], ["Autentificarea telefonului", "Controlerul acceptă comenzi doar de la un telefon autorizat."], ["Protecție împotriva copierii", "O comandă de deschidere copiată nu poate fi refolosită."]],
    ["Standarde internaționale de criptare", "Sistemul folosește algoritmi consacrați ai NIST, utilizați pe scară largă și în sistemele financiare și guvernamentale."],
    ["Am pus protecția la încercare.", "Specialiștii noștri au testat deschiderea manuală din aplicație cu aceste instrumente de copiere sau manipulare a comenzilor de acces:", "cu modul de extensie", "Protejat", "Deschiderea din aplicație a rezistat tuturor încercărilor.", "* Această secțiune nu se referă la utilizarea telecomenzii RF de rezervă."],
  ),
  hr: translation(
    ["Jeste li znali?", "WIFIGATE je osmišljen kako bi odolio modernim alatima za hakiranje.", "4 sloja zaštite", "Pri svakom ručnom otvaranju iz aplikacije četiri sloja štite naredbu od čitanja, krivotvorenja ili kopiranja."],
    [["Provjera upravljačke jedinice", "Aplikacija provjerava je li povezana s vašom upravljačkom jedinicom."], ["Šifriranje", "Naredba je tijekom prijenosa šifrirana."], ["Provjera telefona", "Upravljačka jedinica prihvaća naredbe samo s ovlaštenog telefona."], ["Zaštita od kopiranja", "Kopirana naredba za otvaranje ne može se ponovno upotrijebiti."]],
    ["Međunarodni standardi šifriranja", "Sustav koristi priznate algoritme NIST-a, koji se široko primjenjuju i u financijskim i državnim sustavima."],
    ["Isprobali smo tu zaštitu.", "Naši su stručnjaci ispitali ručno otvaranje iz aplikacije ovim alatima za kopiranje ili izmjenu naredbi za pristup:", "s modulom za proširenje", "Zaštićeno", "Otvaranje iz aplikacije odoljelo je svim pokušajima.", "* Ovaj se odjeljak ne odnosi na upotrebu rezervnog daljinskog upravljača RF."],
  ),
  fi: translation(
    ["Tiesitkö?", "WIFIGATE on suunniteltu kestämään nykyaikaisia murtautumistyökaluja.", "4 suojauskerrosta", "Neljä kerrosta estää komennon lukemisen, väärentämisen ja kopioinnin aina, kun avaat kulkuväylän sovelluksella manuaalisesti."],
    [["Ohjaimen todentaminen", "Sovellus varmistaa, että se on yhteydessä omaan ohjaimeesi."], ["Salaus", "Komento salataan siirron ajaksi."], ["Puhelimen todentaminen", "Ohjain hyväksyy komennot vain valtuutetulta puhelimelta."], ["Kopiointisuojaus", "Kopioitua avauskomentoa ei voi käyttää uudelleen."]],
    ["Kansainväliset salausstandardit", "Järjestelmä käyttää vakiintuneita NIST-algoritmeja, joita käytetään laajasti myös rahoitusalalla ja julkishallinnossa."],
    ["Testasimme suojauksen.", "Asiantuntijamme testasivat sovelluksen manuaalista avaustoimintoa näillä kulkukomentojen kopiointi- ja muokkaustyökaluilla:", "laajennusmoduulin kanssa", "Suojattu", "Sovelluksella avaaminen kesti jokaisen yrityksen.", "* Tämä osio ei koske vara-RF-kaukosäätimen käyttöä."],
  ),
  bg: translation(
    ["Знаете ли, че…?", "WIFIGATE е проектиран да устоява на съвременни инструменти за пробив.", "4 слоя защита", "При всяко ръчно отваряне от приложението четири слоя защитават командата от прочитане, подправяне или копиране."],
    [["Проверка на контролера", "Приложението проверява дали е свързано с вашия контролер."], ["Криптиране", "Командата се предава в криптиран вид."], ["Проверка на телефона", "Контролерът приема команди само от оторизиран телефон."], ["Защита от копиране", "Копирана команда за отваряне не може да се използва повторно."]],
    ["Международни стандарти за криптиране", "Системата използва утвърдени алгоритми на NIST, широко прилагани и във финансовите и държавните системи."],
    ["Подложихме защитата на изпитание.", "Нашите специалисти провериха ръчното отваряне от приложението със следните инструменти за копиране или манипулиране на команди за достъп:", "с разширителен модул", "Защитено", "Отварянето от приложението устоя на всички опити.", "* Този раздел не обхваща използването на резервното RF дистанционно управление."],
  ),
  sr: translation(
    ["Да ли сте знали?", "WIFIGATE је пројектован да одоли савременим алатима за хаковање.", "4 слоја заштите", "При сваком ручном отварању из апликације четири слоја штите команду од читања, фалсификовања или копирања."],
    [["Провера контролера", "Апликација проверава да ли је повезана баш са вашим контролером."], ["Шифровање", "Команда се преноси у шифрованом облику."], ["Провера телефона", "Контролер прихвата команде само са овлашћеног телефона."], ["Заштита од копирања", "Копирана команда за отварање не може поново да се употреби."]],
    ["Међународни стандарди шифровања", "Систем користи признате NIST алгоритме, који се широко примењују и у финансијским и државним системима."],
    ["Проверили смо заштиту у пракси.", "Наши стручњаци тестирали су ручно отварање из апликације овим алатима за копирање или мењање команди за приступ:", "са модулом за проширење", "Заштићено", "Отварање из апликације одолело је свим покушајима.", "* Овај одељак се не односи на употребу резервног RF даљинског управљача."],
  ),
  sk: translation(
    ["Vedeli ste, že…?", "WIFIGATE je navrhnutý tak, aby odolal moderným nástrojom na preniknutie do systému.", "4 vrstvy ochrany", "Pri každom ručnom otvorení z aplikácie chránia príkaz štyri vrstvy pred prečítaním, sfalšovaním alebo skopírovaním."],
    [["Overenie riadiacej jednotky", "Aplikácia overuje, že je pripojená k vašej riadiacej jednotke."], ["Šifrovanie", "Príkaz je počas prenosu zašifrovaný."], ["Overenie telefónu", "Riadiaca jednotka prijíma príkazy len z autorizovaného telefónu."], ["Ochrana proti kopírovaniu", "Skopírovaný príkaz na otvorenie nemožno použiť znova."]],
    ["Medzinárodné štandardy šifrovania", "Systém využíva zavedené algoritmy NIST, ktoré sa široko používajú aj vo finančných a štátnych systémoch."],
    ["Ochranu sme otestovali.", "Naši odborníci otestovali ručné otváranie z aplikácie pomocou týchto nástrojov na kopírovanie alebo úpravu príkazov na prístup:", "s rozširujúcim modulom", "Chránené", "Otváranie z aplikácie odolalo všetkým pokusom.", "* Táto časť sa nevzťahuje na používanie záložného diaľkového ovládača RF."],
  ),
  sl: translation(
    ["Ali ste vedeli?", "WIFIGATE je zasnovan tako, da kljubuje sodobnim orodjem za vdore.", "4 plasti zaščite", "Ob vsakem ročnem odpiranju iz aplikacije štiri plasti ščitijo ukaz pred branjem, ponarejanjem ali kopiranjem."],
    [["Preverjanje krmilnika", "Aplikacija preveri, ali je povezana z vašim krmilnikom."], ["Šifriranje", "Ukaz je med prenosom šifriran."], ["Preverjanje telefona", "Krmilnik sprejme ukaze samo s pooblaščenega telefona."], ["Zaščita pred kopiranjem", "Kopiranega ukaza za odpiranje ni mogoče znova uporabiti."]],
    ["Mednarodni standardi šifriranja", "Sistem uporablja uveljavljene algoritme NIST, ki se pogosto uporabljajo tudi v finančnih in državnih sistemih."],
    ["Zaščito smo preizkusili.", "Naši strokovnjaki so ročno odpiranje iz aplikacije preizkusili z naslednjimi orodji za kopiranje ali spreminjanje ukazov za dostop:", "z razširitvenim modulom", "Zaščiteno", "Odpiranje iz aplikacije je prestalo vse poskuse.", "* Ta razdelek ne obravnava uporabe rezervnega daljinskega upravljalnika RF."],
  ),
  id: translation(
    ["Tahukah Anda?", "WIFIGATE dirancang untuk menghadapi perangkat peretasan modern.", "4 lapisan perlindungan", "Empat lapisan melindungi perintah dari pembacaan, pemalsuan, atau penyalinan setiap kali Anda membuka akses secara manual dari aplikasi."],
    [["Autentikasi pengontrol", "Aplikasi memastikan bahwa ia terhubung ke pengontrol Anda."], ["Enkripsi", "Perintah dienkripsi selama dikirim."], ["Autentikasi ponsel", "Pengontrol hanya menerima perintah dari ponsel yang diberi izin."], ["Perlindungan dari penyalinan", "Perintah buka yang disalin tidak dapat digunakan kembali."]],
    ["Standar enkripsi internasional", "Sistem menggunakan algoritma NIST yang telah diakui dan juga banyak dipakai di sektor keuangan serta pemerintahan."],
    ["Kami menguji perlindungan ini.", "Para ahli kami menguji pembukaan manual dari aplikasi dengan alat berikut yang digunakan untuk menyalin atau memanipulasi perintah akses:", "dengan modul ekspansi", "Terlindungi", "Pembukaan dari aplikasi berhasil menahan semua percobaan.", "* Bagian ini tidak mencakup penggunaan remote RF cadangan."],
  ),
  th: translation(
    ["รู้หรือไม่?", "WIFIGATE ออกแบบมาให้ต้านทานเครื่องมือแฮ็กสมัยใหม่", "การป้องกัน 4 ชั้น", "ทุกครั้งที่สั่งเปิดด้วยตนเองจากแอป การป้องกันสี่ชั้นจะช่วยป้องกันไม่ให้คำสั่งถูกอ่าน ปลอมแปลง หรือคัดลอก"],
    [["ยืนยันตัวควบคุม", "แอปตรวจสอบว่าเชื่อมต่อกับตัวควบคุมของคุณจริง"], ["เข้ารหัส", "คำสั่งได้รับการเข้ารหัสขณะส่ง"], ["ยืนยันโทรศัพท์", "ตัวควบคุมรับคำสั่งจากโทรศัพท์ที่ได้รับอนุญาตเท่านั้น"], ["ป้องกันการคัดลอก", "คำสั่งเปิดที่ถูกคัดลอกไม่สามารถนำกลับมาใช้ได้"]],
    ["มาตรฐานการเข้ารหัสสากล", "ระบบใช้อัลกอริทึมของ NIST ที่เป็นที่ยอมรับและใช้กันอย่างแพร่หลายในระบบการเงินและภาครัฐ"],
    ["เราทดสอบการป้องกันนี้แล้ว", "ผู้เชี่ยวชาญของเราทดสอบการสั่งเปิดด้วยตนเองจากแอปด้วยเครื่องมือต่อไปนี้ ซึ่งใช้คัดลอกหรือดัดแปลงคำสั่งเข้าใช้งาน:", "พร้อมโมดูลเสริม", "ได้รับการป้องกัน", "การเปิดจากแอปต้านทานได้ทุกครั้งที่ทดสอบ", "* ส่วนนี้ไม่ครอบคลุมการใช้รีโมต RF สำรอง"],
  ),
  vi: translation(
    ["Bạn có biết?", "WIFIGATE được thiết kế để chống lại các công cụ tấn công hiện đại.", "4 lớp bảo vệ", "Mỗi lần bạn mở thủ công từ ứng dụng, bốn lớp bảo vệ giúp ngăn lệnh bị đọc, giả mạo hoặc sao chép."],
    [["Xác thực bộ điều khiển", "Ứng dụng kiểm tra xem có đang kết nối đúng bộ điều khiển của bạn không."], ["Mã hóa", "Lệnh được mã hóa trong quá trình truyền."], ["Xác thực điện thoại", "Bộ điều khiển chỉ chấp nhận lệnh từ điện thoại được cấp quyền."], ["Chống sao chép", "Lệnh mở đã bị sao chép không thể dùng lại."]],
    ["Tiêu chuẩn mã hóa quốc tế", "Hệ thống sử dụng các thuật toán đã được công nhận của NIST, cũng được dùng rộng rãi trong các hệ thống tài chính và cơ quan nhà nước."],
    ["Chúng tôi đã thử nghiệm cơ chế bảo vệ này.", "Các chuyên gia của chúng tôi đã thử tính năng mở thủ công từ ứng dụng với những công cụ sao chép hoặc sửa đổi lệnh ra vào sau:", "kèm mô-đun mở rộng", "Được bảo vệ", "Tính năng mở từ ứng dụng đã chống được mọi lần thử.", "* Phần này không đề cập đến việc dùng điều khiển từ xa RF dự phòng."],
  ),
  ms: translation(
    ["Tahukah anda?", "WIFIGATE direka untuk menahan serangan dengan alat penggodaman moden.", "4 lapisan perlindungan", "Setiap kali anda membuka pintu masuk secara manual melalui aplikasi, empat lapisan melindungi arahan daripada dibaca, dipalsukan atau disalin."],
    [["Pengesahan pengawal", "Aplikasi menyemak bahawa ia disambungkan kepada pengawal anda."], ["Penyulitan", "Arahan disulitkan semasa penghantaran."], ["Pengesahan telefon", "Pengawal hanya menerima arahan daripada telefon yang dibenarkan."], ["Perlindungan daripada penyalinan", "Arahan buka yang disalin tidak boleh digunakan semula."]],
    ["Piawaian penyulitan antarabangsa", "Sistem menggunakan algoritma NIST yang mantap dan turut digunakan secara meluas dalam sektor kewangan dan kerajaan."],
    ["Kami menguji perlindungan ini.", "Pakar kami menguji pembukaan manual melalui aplikasi dengan alat berikut yang digunakan untuk menyalin atau mengubah arahan akses:", "dengan modul tambahan", "Dilindungi", "Pembukaan melalui aplikasi berjaya menahan setiap percubaan.", "* Bahagian ini tidak meliputi penggunaan alat kawalan jauh RF sandaran."],
  ),
  fil: translation(
    ["Alam mo ba?", "Idinisenyo ang WIFIGATE para makayanan ang mga modernong tool sa pag-hack.", "4 na layer ng proteksyon", "Tuwing magbubukas ka nang mano-mano sa app, apat na layer ang pumipigil sa pagbasa, pamemeke o pagkopya sa command."],
    [["Pag-verify sa controller", "Tinitiyak ng app na nakakonekta ito sa controller mo."], ["Encryption", "Naka-encrypt ang command habang ipinapadala."], ["Pag-verify sa telepono", "Tumatanggap lang ang controller ng mga command mula sa awtorisadong telepono."], ["Proteksyon laban sa pagkopya", "Hindi magagamit muli ang nakopyang command sa pagbubukas."]],
    ["Mga internasyonal na pamantayan sa encryption", "Gumagamit ang system ng mga kilalang algorithm ng NIST na malawak ding ginagamit sa mga sistemang pinansyal at panggobyerno."],
    ["Sinubok namin ang proteksyong ito.", "Sinubok ng mga eksperto namin ang manwal na pagbubukas sa app gamit ang mga sumusunod na tool na pangkopya o pangmanipula ng mga access command:", "na may expansion module", "Protektado", "Nakatiis ang pagbubukas sa app sa bawat pagsubok.", "* Hindi saklaw ng seksyong ito ang paggamit ng backup na RF remote."],
  ),
  hu: translation(
    ["Tudta?", "A WIFIGATE-et úgy terveztük, hogy ellenálljon a korszerű támadóeszközöknek.", "4 védelmi réteg", "Az alkalmazásból indított minden kézi nyitásnál négy réteg védi a parancsot a kiolvasástól, hamisítástól és másolástól."],
    [["A vezérlő hitelesítése", "Az alkalmazás ellenőrzi, hogy az Ön vezérlőjéhez csatlakozik-e."], ["Titkosítás", "A parancs továbbítása titkosítva történik."], ["A telefon hitelesítése", "A vezérlő csak jogosult telefonról fogad el parancsokat."], ["Másolás elleni védelem", "A lemásolt nyitási parancs nem használható fel újra."]],
    ["Nemzetközi titkosítási szabványok", "A rendszer bevált NIST-algoritmusokat használ, amelyek a pénzügyi és állami rendszerekben is széles körben elterjedtek."],
    ["Próbára tettük a védelmet.", "Szakértőink a hozzáférési parancsok másolására vagy módosítására használt alábbi eszközökkel tesztelték a kézi nyitást az alkalmazásból:", "bővítőmodullal", "Védett", "Az alkalmazásból indított nyitás minden kísérletnek ellenállt.", "* Ez a rész nem vonatkozik a tartalék RF-távirányító használatára."],
  ),
});
