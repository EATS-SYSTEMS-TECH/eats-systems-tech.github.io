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
    ["Did you know?", "WIFIGATE is built to stand up to modern hacking tools.", "4 layers of protection", "Every manual opening from the app is protected by four layers, designed to prevent it from being read, forged, or copied."],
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
      "* The information in this section doesn't apply to the use of an RF remote (backup remote).",
    ],
  ),
  he: translation(
    ["הידעתם?", "WIFI GATE נבנה לעמוד מול כלי פריצה מודרניים.", "4 שכבות הגנה", "כל פתיחה ידנית מהאפליקציה מוגנת בארבע שכבות, שנועדו למנוע קריאה, זיוף או העתקה שלה."],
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
    ["¿Sabías que…?", "WIFIGATE está hecho para resistir las herramientas de hackeo modernas.", "4 capas de protección", "Cada apertura manual desde la aplicación está protegida por cuatro capas, pensadas para impedir que alguien la lea, la falsifique o la copie."],
    [
      ["Autenticación del controlador", "La aplicación comprueba que está conectada a tu controlador."],
      ["Cifrado", "El comando viaja cifrado."],
      ["Autenticación del teléfono", "El controlador solo acepta comandos de un teléfono autorizado."],
      ["Protección contra copias", "Aunque alguien copie el comando de apertura, no podrá volver a usarlo."],
    ],
    ["Estándares internacionales de cifrado", "La protección se basa en algoritmos reconocidos del NIST, muy utilizados también en sistemas financieros y gubernamentales."],
    ["Pusimos la protección a prueba.", "Nuestros expertos probaron la apertura manual desde la aplicación frente a conocidas herramientas actuales de copia y hackeo:", "con módulo de expansión", "Protegido", "La apertura desde la aplicación resistió todos los intentos.", "* La información de esta sección no se aplica al uso de un control remoto RF (control remoto de respaldo)."],
  ),
  fr: translation(
    ["Le saviez-vous ?", "WIFIGATE est conçu pour résister aux outils de piratage modernes.", "4 couches de protection", "Chaque ouverture manuelle depuis l’application est protégée par quatre couches, conçues pour empêcher qu’elle soit lue, falsifiée ou copiée."],
    [
      ["Authentification du contrôleur", "L’application vérifie qu’elle est bien connectée à votre contrôleur."],
      ["Chiffrement", "La commande est transmise sous forme chiffrée."],
      ["Authentification du téléphone", "Le contrôleur n’accepte de commandes que d’un téléphone autorisé."],
      ["Protection contre la copie", "Même si quelqu’un copie la commande d’ouverture, il ne pourra pas la réutiliser."],
    ],
    ["Normes internationales de chiffrement", "La protection repose sur des algorithmes reconnus du NIST, largement utilisés aussi dans les systèmes financiers et gouvernementaux."],
    ["Nous avons mis cette protection à l’épreuve.", "Nos experts ont testé l’ouverture manuelle depuis l’application face aux outils de copie et de piratage courants aujourd’hui :", "avec module d’extension", "Protégé", "L’ouverture depuis l’application a résisté à toutes les tentatives.", "* Les informations de cette section ne concernent pas l’utilisation d’une télécommande RF (télécommande de secours)."],
  ),
  de: translation(
    ["Schon gewusst?", "WIFIGATE ist dafür gebaut, modernen Hacking-Tools standzuhalten.", "4 Schutzebenen", "Jede manuelle Öffnung per App ist durch vier Ebenen geschützt. Sie sollen verhindern, dass der Befehl ausgelesen, gefälscht oder kopiert wird."],
    [
      ["Authentifizierung des Controllers", "Die App prüft, ob sie wirklich mit Ihrem Controller verbunden ist."],
      ["Verschlüsselung", "Der Befehl wird verschlüsselt übertragen."],
      ["Authentifizierung des Smartphones", "Der Controller nimmt Befehle nur von einem autorisierten Smartphone an."],
      ["Schutz vor Kopieren", "Selbst wenn jemand den Öffnungsbefehl kopiert, lässt er sich nicht noch einmal verwenden."],
    ],
    ["Internationale Verschlüsselungsstandards", "Der Schutz beruht auf anerkannten NIST-Algorithmen, die auch in Finanz- und Behördensystemen weit verbreitet sind."],
    ["Wir haben den Schutz auf die Probe gestellt.", "Unsere Experten haben das manuelle Öffnen per App mit den heute bekannten Kopier- und Hacking-Tools getestet:", "mit Erweiterungsmodul", "Geschützt", "Das Öffnen per App hat allen Versuchen standgehalten.", "* Die Angaben in diesem Abschnitt gelten nicht für die Nutzung eines RF-Handsenders (Reserve-Handsender)."],
  ),
  nl: translation(
    ["Wist je dat?", "WIFIGATE is gebouwd om moderne hacktools te weerstaan.", "4 beschermingslagen", "Open je handmatig via de app, dan is dat altijd beveiligd met vier lagen. Die zijn bedoeld om te voorkomen dat iemand de opdracht uitleest, vervalst of kopieert."],
    [
      ["Verificatie van de controller", "De app controleert of hij met jouw controller is verbonden."],
      ["Versleuteling", "De opdracht wordt versleuteld verzonden."],
      ["Verificatie van de telefoon", "De controller accepteert alleen opdrachten van een geautoriseerde telefoon."],
      ["Bescherming tegen kopiëren", "Ook als iemand de opdracht om te openen kopieert, kan hij die niet opnieuw gebruiken."],
    ],
    ["Internationale versleutelingsstandaarden", "De beveiliging is gebaseerd op erkende algoritmen van NIST, die ook op grote schaal worden gebruikt in financiële systemen en bij de overheid."],
    ["We hebben de beveiliging op de proef gesteld.", "Onze experts hebben het handmatig openen via de app getest met de bekende kopieer- en hacktools van dit moment:", "met uitbreidingsmodule", "Beschermd", "Openen via de app hield bij elke poging stand.", "* De informatie in dit onderdeel geldt niet voor het gebruik van een RF-afstandsbediening (als back-up)."],
  ),
  it: translation(
    ["Lo sapevi?", "WIFIGATE è progettato per resistere ai moderni strumenti di hacking.", "4 livelli di protezione", "Ogni apertura manuale dall’app è protetta da quattro livelli, pensati per impedire che venga letta, falsificata o copiata."],
    [
      ["Autenticazione del controller", "L’app verifica di essere connessa proprio al tuo controller."],
      ["Crittografia", "Il comando viaggia crittografato."],
      ["Autenticazione del telefono", "Il controller accetta comandi solo da un telefono autorizzato."],
      ["Protezione dalla copia", "Anche se qualcuno copia il comando di apertura, non può riutilizzarlo."],
    ],
    ["Standard di crittografia internazionali", "La protezione si basa su algoritmi NIST affermati, molto diffusi anche nei sistemi finanziari e governativi."],
    ["Abbiamo messo alla prova la protezione.", "I nostri esperti hanno testato l’apertura manuale dall’app contro gli strumenti di copia e di hacking oggi più noti:", "con modulo di espansione", "Protetto", "L’apertura dall’app ha resistito a tutti i tentativi.", "* Le informazioni di questa sezione non riguardano l’uso del telecomando RF (telecomando di riserva)."],
  ),
  pt: translation(
    ["Sabia que…?", "A WIFIGATE foi concebida para resistir a ferramentas de ataque modernas.", "4 camadas de proteção", "Cada abertura manual a partir da aplicação está protegida por quatro camadas, concebidas para impedir que seja lida, falsificada ou copiada."],
    [
      ["Autenticação do controlador", "A aplicação confirma que está ligada ao seu controlador."],
      ["Encriptação", "A instrução é transmitida de forma encriptada."],
      ["Autenticação do telemóvel", "O controlador só aceita instruções de um telemóvel autorizado."],
      ["Proteção contra cópias", "Mesmo que alguém copie a instrução de abertura, não a poderá usar outra vez."],
    ],
    ["Normas internacionais de encriptação", "A proteção assenta em algoritmos reconhecidos do NIST, amplamente utilizados também em sistemas financeiros e governamentais."],
    ["Pusemos a proteção à prova.", "Os nossos especialistas testaram a abertura manual a partir da aplicação com as ferramentas de cópia e de ataque hoje conhecidas:", "com módulo de expansão", "Protegido", "A abertura a partir da aplicação resistiu a todas as tentativas.", "* A informação desta secção não se aplica à utilização de um comando RF (comando de reserva)."],
  ),
  "pt-BR": translation(
    ["Você sabia?", "O WIFIGATE foi feito para resistir às ferramentas modernas de invasão.", "4 camadas de proteção", "Cada abertura manual pelo aplicativo é protegida por quatro camadas, criadas para impedir que ela seja lida, falsificada ou copiada."],
    [
      ["Autenticação do controlador", "O aplicativo confirma que a conexão é com o seu controlador."],
      ["Criptografia", "O comando trafega criptografado."],
      ["Autenticação do celular", "O controlador só aceita comandos de um celular autorizado."],
      ["Proteção contra cópia", "Mesmo que alguém copie o comando de abertura, não vai conseguir usá-lo de novo."],
    ],
    ["Padrões internacionais de criptografia", "A proteção se baseia em algoritmos reconhecidos do NIST, também amplamente usados em sistemas financeiros e governamentais."],
    ["Colocamos a proteção à prova.", "Nossos especialistas testaram a abertura manual pelo aplicativo contra as ferramentas de cópia e invasão conhecidas hoje:", "com módulo de expansão", "Protegido", "A abertura pelo aplicativo resistiu a todas as tentativas.", "* As informações desta seção não se aplicam ao uso de um controle remoto RF (controle reserva)."],
  ),
  pl: translation(
    ["Czy wiesz, że…?", "WIFIGATE powstał, by stawić czoła nowoczesnym narzędziom hakerskim.", "4 warstwy ochrony", "Każde ręczne otwarcie z aplikacji chronią cztery warstwy, które mają zapobiec odczytaniu, sfałszowaniu lub skopiowaniu polecenia."],
    [["Uwierzytelnianie sterownika", "Aplikacja sprawdza, czy łączy się z Twoim sterownikiem."], ["Szyfrowanie", "Polecenie jest przesyłane w postaci zaszyfrowanej."], ["Uwierzytelnianie telefonu", "Sterownik przyjmuje polecenia tylko z uprawnionego telefonu."], ["Ochrona przed kopiowaniem", "Nawet jeśli ktoś skopiuje polecenie otwarcia, nie będzie mógł użyć go ponownie."]],
    ["Międzynarodowe standardy szyfrowania", "Ochrona opiera się na uznanych algorytmach NIST, szeroko stosowanych także w systemach finansowych i rządowych."],
    ["Poddaliśmy tę ochronę próbie.", "Nasi eksperci sprawdzili ręczne otwieranie z aplikacji za pomocą znanych dziś narzędzi do kopiowania i włamań:", "z modułem rozszerzeń", "Chronione", "Otwieranie z aplikacji oparło się wszystkim próbom.", "* Informacje w tej części nie dotyczą korzystania z pilota RF (pilota zapasowego)."],
  ),
  no: translation(
    ["Visste du dette?", "WIFIGATE er bygget for å stå imot moderne hackerverktøy.", "4 lag med beskyttelse", "Hver manuell åpning fra appen er beskyttet av fire lag, som skal hindre at den avleses, forfalskes eller kopieres."],
    [["Autentisering av kontrolleren", "Appen sjekker at den er koblet til kontrolleren din."], ["Kryptering", "Kommandoen sendes kryptert."], ["Autentisering av telefonen", "Kontrolleren godtar bare kommandoer fra en godkjent telefon."], ["Beskyttelse mot kopiering", "Selv om noen kopierer åpningskommandoen, kan de ikke bruke den på nytt."]],
    ["Internasjonale krypteringsstandarder", "Beskyttelsen bygger på anerkjente NIST-algoritmer, som også er mye brukt i finanssystemer og offentlige systemer."],
    ["Vi satte beskyttelsen på prøve.", "Ekspertene våre testet manuell åpning fra appen mot dagens kjente verktøy for kopiering og hacking:", "med utvidelsesmodul", "Beskyttet", "Åpningen fra appen sto imot alle forsøk.", "* Informasjonen i denne delen gjelder ikke bruk av RF-fjernkontroll (reservefjernkontroll)."],
  ),
  cs: translation(
    ["Věděli jste?", "WIFIGATE je navržen tak, aby odolal moderním hackerským nástrojům.", "4 vrstvy ochrany", "Každé ruční otevření z aplikace chrání čtyři vrstvy, které mají zabránit tomu, aby příkaz někdo přečetl, padělal nebo zkopíroval."],
    [["Ověření řídicí jednotky", "Aplikace ověří, že je připojená právě k vaší řídicí jednotce."], ["Šifrování", "Příkaz se přenáší zašifrovaný."], ["Ověření telefonu", "Řídicí jednotka přijme příkaz jen z oprávněného telefonu."], ["Ochrana proti zkopírování", "I kdyby někdo příkaz k otevření zkopíroval, znovu by ho použít nemohl."]],
    ["Mezinárodní standardy šifrování", "Ochrana stojí na uznávaných algoritmech NIST, které se hojně používají i ve finančních a vládních systémech."],
    ["Ochranu jsme podrobili zkoušce.", "Naši odborníci otestovali ruční otevírání z aplikace proti dnes známým nástrojům pro kopírování a hackování:", "s rozšiřujícím modulem", "Chráněno", "Otevírání z aplikace odolalo všem pokusům.", "* Informace v této části se netýkají používání dálkového ovladače RF (záložního ovladače)."],
  ),
  ru: translation(
    ["А вы знали?", "WIFIGATE создан, чтобы противостоять современным инструментам взлома.", "4 уровня защиты", "Каждое ручное открытие из приложения защищено на четырёх уровнях: они призваны не дать считать, подделать или скопировать команду."],
    [["Проверка контроллера", "Приложение проверяет, что подключилось именно к вашему контроллеру."], ["Шифрование", "Команда передаётся в зашифрованном виде."], ["Проверка телефона", "Контроллер принимает команды только с авторизованного телефона."], ["Защита от копирования", "Даже если кто-то скопирует команду открытия, использовать её повторно не получится."]],
    ["Международные стандарты шифрования", "Защита построена на признанных алгоритмах NIST, которые широко применяются в том числе в финансовых и государственных системах."],
    ["Мы проверили защиту на практике.", "Наши специалисты проверили ручное открытие из приложения с помощью самых известных сегодня инструментов копирования и взлома:", "с модулем расширения", "Защищено", "Открытие из приложения выдержало все попытки.", "* Сведения в этом разделе не относятся к использованию радиопульта RF (резервного пульта)."],
  ),
  uk: translation(
    ["А ви знали?", "WIFIGATE створено, щоб протистояти сучасним інструментам зламу.", "4 рівні захисту", "Кожне ручне відчинення із застосунку захищають чотири рівні, які мають завадити прочитати, підробити чи скопіювати команду."],
    [["Автентифікація контролера", "Застосунок перевіряє, чи під’єднався він саме до вашого контролера."], ["Шифрування", "Команда передається в зашифрованому вигляді."], ["Автентифікація телефона", "Контролер приймає команди лише з авторизованого телефона."], ["Захист від копіювання", "Навіть якщо хтось скопіює команду відчинення, використати її вдруге не вдасться."]],
    ["Міжнародні стандарти шифрування", "Захист побудовано на визнаних алгоритмах NIST, які широко застосовують також у фінансових і державних системах."],
    ["Ми перевірили цей захист на міцність.", "Наші фахівці випробували ручне відчинення із застосунку на стійкість до відомих сьогодні інструментів копіювання та зламу:", "з модулем розширення", "Захищено", "Відчинення із застосунку витримало всі спроби.", "* Інформація в цьому розділі не стосується використання RF-пульта (запасного пульта)."],
  ),
  tr: translation(
    ["Biliyor muydunuz?", "WIFIGATE, modern saldırı araçlarına karşı dayanıklı olacak şekilde geliştirildi.", "4 koruma katmanı", "Uygulamadan elle yapılan her açılış dört katmanla korunur. Bu katmanlar, komutun okunmasını, taklit edilmesini veya kopyalanmasını önlemek için tasarlandı."],
    [["Kontrol ünitesinin doğrulanması", "Uygulama, bağlandığı kontrol ünitesinin sizinki olduğunu doğrular."], ["Şifreleme", "Komut şifreli olarak iletilir."], ["Telefonun doğrulanması", "Kontrol ünitesi yalnızca yetkili bir telefondan gelen komutu kabul eder."], ["Kopyalamaya karşı koruma", "Biri açma komutunu kopyalasa bile onu yeniden kullanamaz."]],
    ["Uluslararası şifreleme standartları", "Koruma, finans ve devlet sistemlerinde de yaygın olarak kullanılan, kabul görmüş NIST algoritmalarına dayanır."],
    ["Bu korumayı sınadık.", "Uzmanlarımız, uygulamadan elle açma işlemini bugün bilinen kopyalama ve saldırı araçlarına karşı test etti:", "genişletme modülüyle", "Korumalı", "Uygulamadan açma işlemi tüm denemelerden başarıyla çıktı.", "* Bu bölümdeki bilgiler RF kumanda (yedek kumanda) kullanımını kapsamaz."],
  ),
  ar: translation(
    ["هل تعلم؟", "صُمّمت WIFIGATE لتصمد أمام أدوات الاختراق الحديثة.", "4 طبقات حماية", "أربع طبقات تحمي كل عملية فتح يدوية من التطبيق، وهدفها منع قراءة أمر الفتح أو تزويره أو نسخه."],
    [["التحقق من وحدة التحكم", "يتأكد التطبيق من أنه متصل بوحدة التحكم الخاصة بك."], ["التشفير", "ينتقل الأمر مشفّرًا."], ["التحقق من الهاتف", "لا تقبل وحدة التحكم الأوامر إلا من هاتف مصرّح له."], ["الحماية من النسخ", "حتى لو نسخ أحدهم أمر الفتح، فلن يتمكن من استخدامه مرة أخرى."]],
    ["معايير تشفير دولية", "تقوم الحماية على خوارزميات NIST المعروفة، المستخدمة على نطاق واسع أيضًا في الأنظمة المالية والحكومية."],
    ["أخضعنا الحماية للاختبار.", "اختبر خبراؤنا الفتح اليدوي من التطبيق في مواجهة أدوات النسخ والاختراق المعروفة اليوم:", "مع وحدة توسعة", "محمي", "صمد الفتح من التطبيق أمام جميع المحاولات.", "* لا تنطبق المعلومات في هذا القسم على استخدام ريموت RF (الريموت الاحتياطي)."],
  ),
  hi: translation(
    ["क्या आप जानते हैं?", "WIFIGATE को आधुनिक हैकिंग टूल का सामना करने के लिए बनाया गया है।", "सुरक्षा की 4 परतें", "ऐप से मैन्युअल रूप से खोलने की हर कमांड चार परतों से सुरक्षित रहती है, ताकि कोई उसे पढ़ न सके, नकली कमांड न बना सके और उसकी कॉपी न कर सके।"],
    [["कंट्रोलर की पुष्टि", "ऐप पक्का करता है कि कनेक्शन आपके ही कंट्रोलर से है।"], ["एन्क्रिप्शन", "कमांड एन्क्रिप्ट होकर जाती है।"], ["फ़ोन की पुष्टि", "कंट्रोलर सिर्फ़ अधिकृत फ़ोन की कमांड मानता है।"], ["कॉपी होने से सुरक्षा", "अगर कोई खोलने वाली कमांड कॉपी कर भी ले, तब भी वह उसे दोबारा इस्तेमाल नहीं कर पाएगा।"]],
    ["अंतरराष्ट्रीय एन्क्रिप्शन स्टैंडर्ड", "यह सुरक्षा NIST के जाने-माने एल्गोरिदम पर बनी है, जिनका इस्तेमाल वित्तीय और सरकारी सिस्टम में भी बड़े पैमाने पर होता है।"],
    ["हमने इस सुरक्षा को परखा।", "ऐप से मैन्युअल रूप से खोलने की सुरक्षा जाँचने के लिए हमारे विशेषज्ञों ने आज के जाने-माने कॉपी और हैकिंग टूल आज़माए:", "एक्सपैंशन मॉड्यूल के साथ", "सुरक्षित", "ऐप से खोलने की प्रक्रिया हर कोशिश में सुरक्षित रही।", "* इस हिस्से की जानकारी RF रिमोट (बैकअप रिमोट) के इस्तेमाल पर लागू नहीं होती।"],
  ),
  bn: translation(
    ["জানেন কি?", "আধুনিক হ্যাকিং টুলের মোকাবিলা করার জন্যই WIFIGATE তৈরি।", "4 স্তরের সুরক্ষা", "অ্যাপ থেকে ম্যানুয়ালি খোলার প্রতিটি কমান্ড চারটি স্তরে সুরক্ষিত, যাতে কেউ তা পড়তে, জাল করতে বা কপি করতে না পারে।"],
    [["কন্ট্রোলার যাচাই", "অ্যাপ নিশ্চিত করে যে সংযোগটি আপনার কন্ট্রোলারের সঙ্গেই হয়েছে।"], ["এনক্রিপশন", "কমান্ড এনক্রিপ্টেড অবস্থায় যায়।"], ["ফোন যাচাই", "কন্ট্রোলার শুধু অনুমোদিত ফোন থেকেই কমান্ড নেয়।"], ["কপি থেকে সুরক্ষা", "খোলার কমান্ড কেউ কপি করে ফেললেও সেটি আর দ্বিতীয়বার কাজে লাগানো যাবে না।"]],
    ["আন্তর্জাতিক এনক্রিপশন মান", "এই সুরক্ষার ভিত্তি NIST-এর সুপরিচিত অ্যালগরিদম, যা আর্থিক ও সরকারি সিস্টেমেও ব্যাপকভাবে ব্যবহৃত হয়।"],
    ["এই সুরক্ষাকে আমরা পরীক্ষায় ফেলেছি।", "বর্তমানে পরিচিত কপি ও হ্যাকিং টুলগুলো দিয়ে আমাদের বিশেষজ্ঞরা অ্যাপ থেকে ম্যানুয়ালি খোলার ব্যবস্থাটি পরীক্ষা করেছেন:", "এক্সপ্যানশন মডিউলসহ", "সুরক্ষিত", "অ্যাপ থেকে খোলার ব্যবস্থাটি প্রতিটি চেষ্টাই ঠেকিয়ে দিয়েছে।", "* এই অংশের তথ্য RF রিমোট (ব্যাকআপ রিমোট) ব্যবহারের ক্ষেত্রে প্রযোজ্য নয়।"],
  ),
  mr: translation(
    ["तुम्हाला माहीत आहे का?", "आधुनिक हॅकिंग साधनांचा सामना करण्यासाठी WIFIGATE तयार केले आहे.", "संरक्षणाचे 4 स्तर", "ॲपमधून मॅन्युअली उघडताना दर वेळी चार स्तरांचे संरक्षण असते. उघडण्याची कमांड कोणी वाचू, बनावट तयार करू किंवा कॉपी करू नये, यासाठी हे स्तर बनवले आहेत."],
    [["कंट्रोलरची पडताळणी", "कनेक्शन तुमच्याच कंट्रोलरशी आहे, याची ॲप खात्री करते."], ["एन्क्रिप्शन", "कमांड एन्क्रिप्ट होऊनच जाते."], ["फोनची पडताळणी", "कंट्रोलर फक्त परवानगी असलेल्या फोनकडून कमांड स्वीकारतो."], ["कॉपीपासून संरक्षण", "उघडण्याची कमांड कोणी कॉपी केली तरी ती पुन्हा वापरता येत नाही."]],
    ["आंतरराष्ट्रीय एन्क्रिप्शन मानके", "हे संरक्षण NIST च्या मान्यताप्राप्त अल्गोरिदमवर आधारित आहे. वित्तीय आणि सरकारी प्रणालींमध्येही हे अल्गोरिदम मोठ्या प्रमाणावर वापरले जातात."],
    ["आम्ही हे संरक्षण कसोटीला लावले.", "आमच्या तज्ज्ञांनी ॲपमधून मॅन्युअली उघडण्याची चाचणी आजच्या प्रसिद्ध कॉपी आणि हॅकिंग साधनांविरुद्ध घेतली:", "एक्स्पान्शन मॉड्यूलसह", "सुरक्षित", "ॲपमधून उघडण्याची सुविधा प्रत्येक प्रयत्नाला पुरून उरली.", "* या भागातील माहिती RF रिमोटच्या (बॅकअप रिमोटच्या) वापराला लागू नाही."],
  ),
  te: translation(
    ["మీకు తెలుసా?", "ఆధునిక హ్యాకింగ్ సాధనాలను తట్టుకునేలా WIFIGATEను రూపొందించాము.", "4 రక్షణ పొరలు", "యాప్‌లో ట్యాప్ చేసి తెరిచిన ప్రతిసారీ నాలుగు పొరల రక్షణ ఉంటుంది. కమాండ్‌ను ఎవరూ చదవకుండా, నకిలీ చేయకుండా, కాపీ చేయకుండా అడ్డుకోవడానికే వీటిని రూపొందించాము."],
    [["కంట్రోలర్ ధ్రువీకరణ", "కనెక్ట్ అయింది మీ కంట్రోలర్‌కేనని యాప్ నిర్ధారించుకుంటుంది."], ["ఎన్‌క్రిప్షన్", "కమాండ్ ఎన్‌క్రిప్ట్ అయి వెళ్తుంది."], ["ఫోన్ ధ్రువీకరణ", "అనుమతి ఉన్న ఫోన్ నుంచి వచ్చే కమాండ్‌ను మాత్రమే కంట్రోలర్ అంగీకరిస్తుంది."], ["కాపీ కాకుండా రక్షణ", "గేట్ తెరిచే కమాండ్‌ను ఎవరైనా కాపీ చేసినా, దాన్ని మళ్లీ ఉపయోగించలేరు."]],
    ["అంతర్జాతీయ ఎన్‌క్రిప్షన్ ప్రమాణాలు", "ఈ రక్షణ పేరున్న NIST అల్గారిథమ్‌లపై ఆధారపడి ఉంది. వీటిని ఆర్థిక, ప్రభుత్వ సిస్టమ్‌లలో కూడా విస్తృతంగా వాడుతున్నారు."],
    ["ఈ రక్షణను మేము పరీక్షకు పెట్టాము.", "యాప్‌లో ట్యాప్ చేసి తెరిచే విధానాన్ని, ఇప్పుడు తెలిసిన కాపీయింగ్, హ్యాకింగ్ సాధనాలతో మా నిపుణులు పరీక్షించారు:", "ఎక్స్‌పాన్షన్ మాడ్యూల్‌తో", "సురక్షితం", "యాప్ నుంచి తెరిచే విధానం అన్ని ప్రయత్నాలనూ తట్టుకుంది.", "* ఈ విభాగంలోని సమాచారం RF రిమోట్ (బ్యాకప్ రిమోట్) వాడకానికి వర్తించదు."],
  ),
  "zh-Hans": translation(
    ["您知道吗？", "WIFIGATE 专为抵御现代破解工具而打造。", "4 层保护", "每次通过 App 手动开门都有四层保护，旨在防止开门指令被读取、伪造或复制。"],
    [["控制器验证", "App 会确认连接的是您的控制器。"], ["加密", "指令以加密方式传输。"], ["手机验证", "控制器只接受已授权手机发出的指令。"], ["防复制", "即使有人复制了开门指令，也无法再次使用。"]],
    ["国际加密标准", "安全保护基于 NIST 的成熟算法，这些算法也广泛用于金融和政府系统。"],
    ["我们对这套保护进行了实测。", "我们的专家用当今知名的复制和破解工具，对 App 手动开门进行了测试：", "带扩展模块", "已防护", "每一次尝试，App 开门都经受住了考验。", "* 本部分内容不适用于 RF 遥控器（备用遥控器）的使用。"],
  ),
  "zh-Hant": translation(
    ["您知道嗎？", "WIFIGATE 專為抵禦現代駭客工具而打造。", "4 層防護", "每次透過 App 手動開門，都有四層防護把關，旨在防止開門指令遭讀取、偽造或複製。"],
    [["控制器驗證", "App 會確認連線的是您的控制器。"], ["加密", "指令以加密方式傳送。"], ["手機驗證", "控制器只接受已授權手機發出的指令。"], ["防複製保護", "就算有人複製了開門指令，也無法再次使用。"]],
    ["國際加密標準", "防護機制以 NIST 的知名演算法為基礎，這些演算法也廣泛用於金融與政府系統。"],
    ["這套防護，我們親自實測過。", "我們的專家針對 App 手動開門，以現今知名的複製與破解工具進行測試：", "搭配擴充模組", "受保護", "每一次嘗試，App 開門都成功擋下。", "* 本節資訊不適用於 RF 遙控器（備用遙控器）。"],
  ),
  ja: translation(
    ["ご存じですか？", "WIFIGATE は、最新のハッキングツールに対抗できるよう作られています。", "4 層の保護", "アプリから手動で開ける操作は、毎回、四つの保護層で守られています。読み取り、偽造、コピーを防ぐための設計です。"],
    [["コントローラーの認証", "アプリは、接続先がお使いのコントローラーであることを確認します。"], ["暗号化", "コマンドは暗号化して送信されます。"], ["スマートフォンの認証", "コントローラーは、許可されたスマートフォンからのコマンドだけを受け付けます。"], ["コピー対策", "入口を開けるコマンドを誰かがコピーしても、再利用はできません。"]],
    ["国際的な暗号化規格", "保護の土台は、広く知られた NIST のアルゴリズムです。金融機関や行政機関のシステムでも広く使われています。"],
    ["保護性能を、実際にテストしました。", "当社の専門家が、現在よく知られている次のコピーツールやハッキングツールを使って、アプリから手動で開ける操作をテストしました。", "拡張モジュール付き", "保護済み", "アプリから開ける操作は、すべての攻撃テストに耐えました。", "* このセクションの情報は、RF リモコン（予備のリモコン）の使用には当てはまりません。"],
  ),
  ko: translation(
    ["알고 계셨나요?", "WIFIGATE는 최신 해킹 도구에 맞설 수 있도록 설계되었습니다.", "4중 보호", "앱에서 수동으로 열 때마다 네 겹의 보호가 적용됩니다. 열기 명령을 읽거나 위조하거나 복제하지 못하도록 설계된 보호 계층입니다."],
    [["컨트롤러 인증", "연결된 기기가 내 컨트롤러인지 앱이 확인합니다."], ["암호화", "명령은 암호화되어 전송됩니다."], ["스마트폰 인증", "컨트롤러는 권한이 있는 스마트폰의 명령만 받습니다."], ["복제 방지", "누군가 열기 명령을 복제하더라도 다시 사용할 수는 없습니다."]],
    ["국제 암호화 표준", "보호 기능은 금융 및 정부 시스템에서도 널리 쓰이는 공신력 있는 NIST 알고리즘을 기반으로 합니다."],
    ["보호 기능을 직접 시험했습니다.", "저희 전문가들이 현재 널리 알려진 복제 및 해킹 도구로 앱의 수동 열기 기능을 시험했습니다:", "확장 모듈 포함", "보호됨", "앱의 열기 기능은 모든 시도를 막아냈습니다.", "* 이 섹션의 내용은 RF 리모컨(백업 리모컨) 사용에는 해당하지 않습니다."],
  ),
  da: translation(
    ["Vidste du det?", "WIFIGATE er bygget til at modstå moderne hackerværktøjer.", "4 lag beskyttelse", "Hver manuel åbning fra appen er beskyttet af fire lag, der skal forhindre, at den bliver aflæst, forfalsket eller kopieret."],
    [["Verifikation af controlleren", "Appen kontrollerer, at den er forbundet til netop din controller."], ["Kryptering", "Kommandoen sendes krypteret."], ["Verifikation af telefonen", "Controlleren accepterer kun kommandoer fra en godkendt telefon."], ["Beskyttelse mod kopiering", "Selv hvis nogen kopierer åbningskommandoen, kan de ikke bruge den igen."]],
    ["Internationale krypteringsstandarder", "Beskyttelsen bygger på velkendte algoritmer fra NIST, som også er meget udbredte i finansielle og offentlige systemer."],
    ["Vi har sat beskyttelsen på prøve.", "Vores eksperter har testet den manuelle åbning fra appen mod nutidens kendte kopierings- og hackerværktøjer:", "med udvidelsesmodul", "Beskyttet", "Åbningen fra appen modstod alle forsøg.", "* Oplysningerne i dette afsnit gælder ikke brug af en RF-fjernbetjening (reservefjernbetjening)."],
  ),
  sv: translation(
    ["Visste du det här?", "WIFIGATE är byggt för att stå emot moderna hackerverktyg.", "4 skyddslager", "Varje manuell öppning från appen skyddas av fyra lager, utformade för att hindra att den avläses, förfalskas eller kopieras."],
    [["Autentisering av styrenheten", "Appen kontrollerar att den är ansluten till just din styrenhet."], ["Kryptering", "Kommandot skickas krypterat."], ["Autentisering av mobilen", "Styrenheten tar bara emot kommandon från en behörig mobil."], ["Skydd mot kopiering", "Även om någon kopierar öppningskommandot går det inte att använda igen."]],
    ["Internationella krypteringsstandarder", "Skyddet bygger på etablerade algoritmer från NIST, som också används i stor utsträckning i finansiella och statliga system."],
    ["Vi har satt skyddet på prov.", "Våra experter har testat den manuella öppningen från appen mot dagens kända verktyg för kopiering och intrång:", "med expansionsmodul", "Skyddad", "Öppningen från appen stod emot alla försök.", "* Informationen i det här avsnittet gäller inte användning av RF-fjärrkontroll (reservfjärrkontroll)."],
  ),
  el: translation(
    ["Το γνωρίζατε;", "Το WIFIGATE έχει σχεδιαστεί για να αντέχει σε σύγχρονα εργαλεία παραβίασης.", "4 επίπεδα προστασίας", "Κάθε χειροκίνητο άνοιγμα από την εφαρμογή προστατεύεται από τέσσερα επίπεδα, σχεδιασμένα ώστε να αποτρέπουν την ανάγνωση, την πλαστογράφηση ή την αντιγραφή της εντολής."],
    [["Ταυτοποίηση του ελεγκτή", "Η εφαρμογή επαληθεύει ότι συνδέεται με τον δικό σας ελεγκτή."], ["Κρυπτογράφηση", "Η εντολή μεταδίδεται κρυπτογραφημένη."], ["Ταυτοποίηση του κινητού", "Ο ελεγκτής δέχεται εντολές μόνο από εξουσιοδοτημένο κινητό."], ["Προστασία από αντιγραφή", "Ακόμη κι αν κάποιος αντιγράψει την εντολή ανοίγματος, δεν θα μπορεί να τη χρησιμοποιήσει ξανά."]],
    ["Διεθνή πρότυπα κρυπτογράφησης", "Η προστασία βασίζεται σε αναγνωρισμένους αλγόριθμους του NIST, που χρησιμοποιούνται ευρέως και σε χρηματοοικονομικά και κρατικά συστήματα."],
    ["Βάλαμε την προστασία σε δοκιμασία.", "Οι ειδικοί μας δοκίμασαν το χειροκίνητο άνοιγμα από την εφαρμογή απέναντι στα γνωστά σημερινά εργαλεία αντιγραφής και παραβίασης:", "με μονάδα επέκτασης", "Προστατευμένο", "Το άνοιγμα από την εφαρμογή άντεξε σε όλες τις απόπειρες.", "* Οι πληροφορίες αυτής της ενότητας δεν αφορούν τη χρήση τηλεχειριστηρίου RF (εφεδρικό τηλεχειριστήριο)."],
  ),
  ro: translation(
    ["Știați că…?", "WIFIGATE a fost conceput să reziste instrumentelor moderne de hacking.", "4 niveluri de protecție", "Fiecare deschidere manuală din aplicație este protejată de patru niveluri, menite să împiedice citirea, falsificarea sau copierea ei."],
    [["Autentificarea controlerului", "Aplicația se asigură că este conectată la controlerul dumneavoastră."], ["Criptare", "Comanda este transmisă criptat."], ["Autentificarea telefonului", "Controlerul acceptă comenzi numai de la un telefon autorizat."], ["Protecție împotriva copierii", "Chiar dacă cineva copiază comanda de deschidere, nu o poate folosi din nou."]],
    ["Standarde internaționale de criptare", "Protecția se bazează pe algoritmi NIST consacrați, folosiți pe scară largă și în sisteme financiare și guvernamentale."],
    ["Am pus protecția la încercare.", "Specialiștii noștri au testat deschiderea manuală din aplicație cu instrumentele de copiere și de hacking cunoscute astăzi:", "cu modul de extensie", "Protejat", "Deschiderea din aplicație a rezistat tuturor încercărilor.", "* Informațiile din această secțiune nu se referă la utilizarea telecomenzii RF (telecomanda de rezervă)."],
  ),
  hr: translation(
    ["Jeste li znali?", "WIFIGATE je izgrađen da odoli suvremenim hakerskim alatima.", "4 sloja zaštite", "Svako ručno otvaranje iz aplikacije štite četiri sloja, osmišljena da spriječe čitanje, krivotvorenje ili kopiranje naredbe."],
    [["Autentifikacija kontrolera", "Aplikacija provjerava je li povezana upravo s vašim kontrolerom."], ["Šifriranje", "Naredba putuje šifrirana."], ["Autentifikacija telefona", "Kontroler prihvaća naredbe samo s ovlaštenog telefona."], ["Zaštita od kopiranja", "Čak i ako netko kopira naredbu za otvaranje, neće je moći ponovno upotrijebiti."]],
    ["Međunarodni standardi šifriranja", "Zaštita se temelji na priznatim algoritmima NIST-a, koji se naširoko koriste i u financijskim i državnim sustavima."],
    ["Stavili smo zaštitu na kušnju.", "Naši su stručnjaci ručno otvaranje iz aplikacije ispitali danas poznatim alatima za kopiranje i hakiranje:", "s modulom za proširenje", "Zaštićeno", "Otvaranje iz aplikacije odoljelo je svim pokušajima.", "* Podaci u ovom odjeljku ne odnose se na korištenje RF daljinskog upravljača (rezervnog daljinskog)."],
  ),
  fi: translation(
    ["Tiesitkö?", "WIFIGATE on rakennettu kestämään nykyaikaisia hakkerointityökaluja.", "4 suojauskerrosta", "Jokaista sovelluksella käsin tehtyä avausta suojaa neljä kerrosta, joiden tarkoitus on estää sen lukeminen, väärentäminen ja kopiointi."],
    [["Ohjaimen todennus", "Sovellus varmistaa, että yhteys on muodostettu juuri sinun ohjaimeesi."], ["Salaus", "Komento kulkee salattuna."], ["Puhelimen todennus", "Ohjain hyväksyy komennon vain valtuutetulta puhelimelta."], ["Suojaus kopioinnilta", "Vaikka joku kopioisi avauskomennon, hän ei voisi käyttää sitä uudelleen."]],
    ["Kansainväliset salausstandardit", "Suojaus perustuu tunnettuihin NIST-algoritmeihin, joita käytetään laajasti myös finanssialan ja julkishallinnon järjestelmissä."],
    ["Panimme suojauksen koetukselle.", "Asiantuntijamme testasivat, miten sovelluksella käsin tehty avaus kestää nykyään tunnetut kopiointi- ja hakkerointityökalut:", "laajennusmoduulin kanssa", "Suojattu", "Sovelluksella tehty avaus kesti kaikki murtoyritykset.", "* Tämän osion tiedot eivät koske RF-kaukosäätimen (varakaukosäätimen) käyttöä."],
  ),
  bg: translation(
    ["Знаехте ли?", "WIFIGATE е създадена да устоява на съвременните хакерски инструменти.", "4 слоя защита", "Всяко ръчно отваряне от приложението е защитено с четири слоя, предназначени да предотвратят прочитането, подправянето или копирането му."],
    [["Удостоверяване на контролера", "Приложението проверява дали връзката е с вашия контролер."], ["Криптиране", "Командата се предава криптирана."], ["Удостоверяване на телефона", "Контролерът приема команди само от телефон с право на достъп."], ["Защита срещу копиране", "Дори някой да копира командата за отваряне, няма да може да я използва повторно."]],
    ["Международни стандарти за криптиране", "Защитата е изградена върху утвърдени алгоритми на NIST, които се използват широко и във финансови и държавни системи."],
    ["Подложихме защитата на изпитание.", "Нашите експерти провериха как ръчното отваряне от приложението устоява на познатите днес инструменти за копиране и хакване:", "с разширителен модул", "Защитено", "Отварянето от приложението устоя на всички опити.", "* Информацията в този раздел не се отнася за използването на RF дистанционно (резервно дистанционно)."],
  ),
  sr: translation(
    ["Да ли сте знали?", "WIFIGATE је направљен да одоли савременим хакерским алатима.", "4 слоја заштите", "Свако ручно отварање из апликације штите четири слоја, чија је сврха да спрече да неко команду прочита, фалсификује или копира."],
    [["Провера контролера", "Апликација проверава да ли је повезана баш са вашим контролером."], ["Шифровање", "Команда се преноси у шифрованом облику."], ["Провера телефона", "Контролер прихвата команде само са овлашћеног телефона."], ["Заштита од копирања", "Чак и ако неко копира команду за отварање, неће моћи поново да је употреби."]],
    ["Међународни стандарди шифровања", "Заштита се заснива на познатим NIST алгоритмима, који су у широкој употреби и у финансијским и државним системима."],
    ["Ставили смо заштиту на пробу.", "Наши стручњаци су тестирали отпорност ручног отварања из апликације на данас познате алате за копирање и хаковање:", "са модулом за проширење", "Заштићено", "Отварање из апликације одолело је свим покушајима.", "* Подаци у овом одељку не односе се на употребу RF даљинског (резервног даљинског)."],
  ),
  sk: translation(
    ["Vedeli ste?", "WIFIGATE je navrhnutý tak, aby odolal moderným hackerským nástrojom.", "4 vrstvy ochrany", "Každé ručné otvorenie z aplikácie chránia štyri vrstvy. Majú zabrániť tomu, aby ho niekto prečítal, sfalšoval alebo skopíroval."],
    [["Overenie riadiacej jednotky", "Aplikácia overuje, že je pripojená k vašej riadiacej jednotke."], ["Šifrovanie", "Príkaz sa prenáša zašifrovaný."], ["Overenie telefónu", "Riadiaca jednotka prijíma príkazy len z oprávneného telefónu."], ["Ochrana proti kopírovaniu", "Aj keby niekto príkaz na otvorenie skopíroval, znova ho už nepoužije."]],
    ["Medzinárodné štandardy šifrovania", "Ochrana je postavená na známych algoritmoch NIST, ktoré sa široko používajú aj vo finančných a štátnych systémoch."],
    ["Ochranu sme podrobili skúške.", "Naši odborníci preverili ručné otváranie z aplikácie známymi súčasnými nástrojmi na kopírovanie a hackovanie:", "s rozširujúcim modulom", "Chránené", "Otváranie z aplikácie odolalo všetkým pokusom.", "* Informácie v tejto časti sa nevzťahujú na používanie ovládača RF (záložného ovládača)."],
  ),
  sl: translation(
    ["Ste vedeli?", "WIFIGATE je zasnovan tako, da se upira sodobnim orodjem za vdiranje.", "4 plasti zaščite", "Vsako ročno odpiranje z aplikacijo varujejo štiri plasti, ki naj preprečijo, da bi ukaz kdo prebral, ponaredil ali kopiral."],
    [["Overjanje krmilnika", "Aplikacija preveri, ali je povezana prav z vašim krmilnikom."], ["Šifriranje", "Ukaz potuje šifriran."], ["Overjanje telefona", "Krmilnik sprejme ukaz samo s pooblaščenega telefona."], ["Zaščita pred kopiranjem", "Tudi če kdo kopira ukaz za odpiranje, ga ne more znova uporabiti."]],
    ["Mednarodni standardi šifriranja", "Zaščita temelji na uveljavljenih algoritmih NIST, ki se široko uporabljajo tudi v finančnih in državnih sistemih."],
    ["Zaščito smo postavili na preizkušnjo.", "Naši strokovnjaki so ročno odpiranje z aplikacijo preizkusili z danes znanimi orodji za kopiranje in vdiranje:", "z razširitvenim modulom", "Zaščiteno", "Odpiranje z aplikacijo je prestalo vse poskuse.", "* Informacije v tem razdelku ne veljajo za uporabo RF-daljinca (rezervnega daljinca)."],
  ),
  id: translation(
    ["Tahukah Anda?", "WIFIGATE dibangun untuk menghadapi alat peretasan modern.", "4 lapisan perlindungan", "Setiap pembukaan manual dari aplikasi dilindungi empat lapisan, yang dirancang untuk mencegah pembacaan, pemalsuan, atau penyalinan."],
    [["Autentikasi pengontrol", "Aplikasi memastikan bahwa koneksinya memang ke pengontrol Anda."], ["Enkripsi", "Perintah dikirim dalam keadaan terenkripsi."], ["Autentikasi ponsel", "Pengontrol hanya menerima perintah dari ponsel yang memiliki izin."], ["Perlindungan dari penyalinan", "Sekalipun seseorang menyalin perintah buka, ia tidak bisa menggunakannya lagi."]],
    ["Standar enkripsi internasional", "Perlindungannya dibangun di atas algoritma NIST yang sudah dikenal dan juga banyak dipakai di sistem keuangan dan pemerintahan."],
    ["Kami sudah menguji perlindungan ini.", "Para ahli kami menguji pembukaan manual dari aplikasi dengan alat penyalinan dan peretasan yang dikenal luas saat ini:", "dengan modul ekspansi", "Terlindungi", "Pembukaan dari aplikasi bertahan menghadapi semua percobaan itu.", "* Informasi di bagian ini tidak mencakup penggunaan remote RF (remote cadangan)."],
  ),
  th: translation(
    ["รู้หรือไม่?", "WIFIGATE สร้างมาให้ต้านทานเครื่องมือแฮ็กสมัยใหม่", "การป้องกัน 4 ชั้น", "ทุกครั้งที่คุณกดเปิดเองจากแอป คำสั่งจะได้รับการปกป้องสี่ชั้น ซึ่งออกแบบมาเพื่อไม่ให้ถูกอ่าน ปลอมแปลง หรือคัดลอก"],
    [["ยืนยันตัวตนคอนโทรลเลอร์", "แอปตรวจสอบว่าเชื่อมต่อกับคอนโทรลเลอร์ของคุณจริง"], ["เข้ารหัส", "คำสั่งถูกส่งแบบเข้ารหัส"], ["ยืนยันตัวตนโทรศัพท์", "คอนโทรลเลอร์รับคำสั่งจากโทรศัพท์ที่ได้รับอนุญาตเท่านั้น"], ["ป้องกันการคัดลอก", "แม้มีคนคัดลอกคำสั่งเปิดไป ก็นำมาใช้ซ้ำไม่ได้"]],
    ["มาตรฐานการเข้ารหัสสากล", "ระบบป้องกันใช้อัลกอริทึมของ NIST ที่ได้รับการยอมรับ และใช้กันอย่างแพร่หลายในระบบการเงินและระบบของภาครัฐด้วย"],
    ["เรานำระบบป้องกันไปทดสอบมาแล้ว", "ผู้เชี่ยวชาญของเราทดสอบการกดเปิดเองจากแอปกับเครื่องมือคัดลอกและแฮ็กที่เป็นที่รู้จักในปัจจุบัน:", "พร้อมโมดูลเสริม", "ป้องกันได้", "การเปิดจากแอปผ่านการทดสอบได้ทุกครั้ง", "* ข้อมูลในส่วนนี้ไม่เกี่ยวกับการใช้รีโมต RF (รีโมตสำรอง)"],
  ),
  vi: translation(
    ["Bạn có biết?", "WIFIGATE được xây dựng để đứng vững trước các công cụ tấn công hiện đại.", "4 lớp bảo vệ", "Mỗi lần mở thủ công từ ứng dụng đều được bảo vệ bằng bốn lớp, nhằm ngăn lệnh mở bị đọc trộm, giả mạo hoặc sao chép."],
    [["Xác thực bộ điều khiển", "Ứng dụng kiểm tra để chắc chắn đang kết nối với đúng bộ điều khiển của bạn."], ["Mã hóa", "Lệnh được mã hóa khi truyền đi."], ["Xác thực điện thoại", "Bộ điều khiển chỉ nhận lệnh từ điện thoại được cấp quyền."], ["Chống sao chép", "Dù có người sao chép được lệnh mở, họ cũng không thể dùng lại."]],
    ["Tiêu chuẩn mã hóa quốc tế", "Cơ chế bảo vệ được xây dựng trên những thuật toán được biết đến rộng rãi của NIST, vốn cũng được dùng phổ biến trong các hệ thống tài chính và chính phủ."],
    ["Chúng tôi đã thử thách chính cơ chế bảo vệ này.", "Các chuyên gia của chúng tôi đã kiểm tra tính năng mở thủ công từ ứng dụng bằng những công cụ sao chép và tấn công nổi tiếng hiện nay:", "kèm mô-đun mở rộng", "Được bảo vệ", "Tính năng mở từ ứng dụng đã đứng vững trước mọi lần thử.", "* Thông tin trong phần này không áp dụng cho việc dùng remote RF (remote dự phòng)."],
  ),
  ms: translation(
    ["Tahukah anda?", "WIFIGATE dibina untuk menangkis serangan alat penggodaman moden.", "4 lapisan perlindungan", "Setiap pembukaan manual melalui aplikasi dilindungi oleh empat lapisan, yang direka untuk menghalangnya daripada dibaca, dipalsukan atau disalin."],
    [["Pengesahan unit kawalan", "Aplikasi memastikan ia bersambung ke unit kawalan anda."], ["Penyulitan", "Arahan dihantar dalam bentuk yang disulitkan."], ["Pengesahan telefon", "Unit kawalan hanya menerima arahan daripada telefon yang dibenarkan."], ["Perlindungan daripada penyalinan", "Walaupun seseorang menyalin arahan buka, dia tidak akan dapat menggunakannya semula."]],
    ["Piawaian penyulitan antarabangsa", "Perlindungan ini dibina menggunakan algoritma NIST yang diiktiraf, yang turut digunakan secara meluas dalam sistem kewangan dan kerajaan."],
    ["Kami menguji perlindungan ini.", "Pakar kami menguji pembukaan manual melalui aplikasi dengan alat penyalinan dan penggodaman yang dikenali hari ini:", "dengan modul tambahan", "Dilindungi", "Pembukaan melalui aplikasi berjaya menangkis semua percubaan.", "* Maklumat dalam bahagian ini tidak merangkumi penggunaan alat kawalan jauh RF (alat kawalan jauh sandaran)."],
  ),
  fil: translation(
    ["Alam ba ninyo?", "Ginawa ang WIFIGATE para makayanan ang mga makabagong tool sa pag-hack.", "4 na layer ng proteksyon", "Protektado ng apat na layer ang bawat manual na pagbukas mula sa app, para hindi ito mabasa, mapeke o makopya."],
    [["Pag-verify sa controller", "Tinitiyak ng app na sa controller ninyo ito nakakonekta."], ["Encryption", "Naka-encrypt ang command habang ipinapadala."], ["Pag-verify sa telepono", "Tumatanggap lang ang controller ng command mula sa awtorisadong telepono."], ["Proteksyon laban sa pagkopya", "Kahit may makakopya ng command sa pagbukas, hindi na niya ito magagamit ulit."]],
    ["Mga internasyonal na pamantayan sa encryption", "Nakabatay ang proteksyon sa mga kilalang algorithm ng NIST, na malawak ding ginagamit sa mga system ng mga institusyong pinansyal at ng gobyerno."],
    ["Sinubok namin ang proteksyon.", "Sinubok ng aming mga eksperto ang manual na pagbukas mula sa app laban sa mga kilalang tool sa pagkopya at pag-hack ngayon:", "na may expansion module", "Protektado", "Hindi nalusutan ang pagbukas mula sa app sa alinmang pagtatangka.", "* Hindi saklaw ng impormasyon sa bahaging ito ang paggamit ng RF remote (backup na remote)."],
  ),
  hu: translation(
    ["Tudta?", "A WIFIGATE-et úgy terveztük, hogy ellenálljon a modern feltörőeszközöknek.", "4 védelmi réteg", "Az alkalmazásból indított minden kézi nyitást négy réteg véd, hogy ne lehessen kiolvasni, hamisítani vagy lemásolni."],
    [["A vezérlő hitelesítése", "Az alkalmazás ellenőrzi, hogy az Ön vezérlőjéhez csatlakozik-e."], ["Titkosítás", "A parancs titkosítva jut el a vezérlőhöz."], ["A telefon hitelesítése", "A vezérlő csak jogosult telefonról fogad el parancsot."], ["Másolás elleni védelem", "Ha valaki le is másolja a nyitási parancsot, újra már nem tudja felhasználni."]],
    ["Nemzetközi titkosítási szabványok", "A védelem jól ismert NIST-algoritmusokra épül, amelyeket pénzügyi és kormányzati rendszerekben is széles körben használnak."],
    ["Próbára tettük a védelmet.", "Szakértőink a ma ismert másoló- és feltörőeszközökkel tesztelték az alkalmazásból indított kézi nyitást:", "bővítőmodullal", "Védett", "Az alkalmazásból indított nyitás minden kísérletnek ellenállt.", "* Az itt leírtak nem vonatkoznak az RF-távirányító (tartalék távirányító) használatára."],
  ),
});
