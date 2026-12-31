// Cookie Policy — the single source for /cookies/ in every locale.
// English is the governing text; Hebrew mirrors it block for block.

export const cookies = {
  en: {
    metaTitle: "Cookie Policy | WIFIGATE",
    metaDescription:
      "The cookies and browser storage used on wifigate.io and the WIFIGATE web portal, including optional Google Analytics after consent.",
    eyebrow: "Legal",
    title: "Cookie Policy",
    subtitle:
      "This Cookie Policy explains which cookies and similar technologies are used on wifigate.io and in the WIFIGATE web portal, why, and how you can control them.",
    updated: "Effective date: November 8, 2026",
    owner: "Operator: EATS SYSTEMS TECH",
    sections: [
      {
        id: "summary",
        title: "1. Summary",
        blocks: [
          "The website uses essential browser storage for your accessibility and cookie choices, and an essential cookie for your shopping cart. The language comes from the page address and is not stored. With your permission, it also uses Google Analytics to understand site usage and improve the website. Analytics does not load until you allow it. We do not use advertising cookies or tracking pixels. The web portal also keeps you signed in: by default until you close the tab, or on this device if you choose to be remembered when you sign in.",
        ],
      },
      {
        id: "what",
        title: "2. What cookies and similar technologies are",
        blocks: [
          "Cookies are small text files that a website places in your browser. Similar technologies include the browser's local storage, session storage, IndexedDB and CacheStorage, which let a website keep information or files on your device. In this policy, \"cookies\" refers to all of them.",
        ],
      },
      {
        id: "used",
        title: "3. What we use",
        blocks: [
          {
            table: {
              head: ["Name", "Type", "Purpose", "Duration"],
              rows: [
                ["wifigate-accessibility-settings-v2", "Local storage (first party)", "Remembers the accessibility adjustments you turned on, such as text size or high contrast.", "Until you clear it"],
                ["wifigate-a11y-fab-position", "Local storage (first party)", "Remembers where you moved the accessibility button.", "Until you clear it"],
                ["wifigate-cookie-consent-v1", "Local storage (first party)", "Remembers your analytics choice.", "Up to 180 days"],
                ["wifigate_cart", "Essential cookie (first party)", "Keeps the products and subscriptions in your shopping cart, and their quantities, so the cart keeps them on every page. It contains no prices or personal details.", "30 days from your last cart change"],
                ["wifigate_shop_coupon", "Session storage (first party)", "Keeps a coupon code you entered, or one from a link you followed, until you order. It holds only the code.", "Until you order, remove the code or close the tab"],
                ["wifigate_shop_currency", "Session storage (first party)", "Remembers the display currency you choose in the shop. Only the currency code is stored.", "Until you choose Automatic or close the tab"],
                ["Public media cache", "CacheStorage (first party)", "Reuses public videos and matching images already requested for your screen size. Stores media files, without account data or tracking identifiers, up to 96 MB and 48 files.", "Reused for up to 30 days; expired files are removed on later cache activity or when site data is cleared."],
                ["_ga and _ga_*", "Analytics cookies (Google, only with consent)", "Measure visits and site usage.", "Up to 180 days"],
                ["Firebase Authentication session", "Session storage (first party, web portal only)", "Keeps you signed in to the web portal while the browser tab is open. This is the default when you sign in. Some browsers bring back closed tabs together with this storage.", "Until you sign out or close the tab"],
                ["Firebase Authentication session (Remember me)", "Local storage (first party, web portal only)", "Keeps you signed in to the web portal on this device, if you choose to be remembered when you sign in. Sign-ins made before this option existed also stay saved this way until you sign out.", "Until you sign out or clear site data"],
                ["wifigate-auth-remember", "Session storage (first party, web portal only)", "Carries your choice to be remembered while the sign-in page sends you to Google or Apple and back. It is set only when you make that choice and is deleted when you return.", "Until you return to the sign-in page or close the tab"],
                ["Firebase SDK data", "IndexedDB (first party, web portal only)", "Technical data the Firebase sign-in library needs in order to operate.", "Until you clear site data"],
              ],
            },
          },
          "The public pages set analytics cookies only after you allow them. The sign-in storage above and IndexedDB are used only for portal sign-in: on the sign-in and dashboard pages, and on public pages only while you are signed in, to show your account in the header.",
          "Media caching does not download both screen variants or preload every video. It does not store portal, sign-in, API or analytics responses. Browser settings, available space or clearing site data may prevent or remove cached files; playback can then download them again. This cache does not make the whole website available offline.",
        ],
      },
      {
        id: "third-party",
        title: "4. Third-party services",
        blocks: [
          "Fonts. The website serves its fonts from wifigate.io itself, so no request goes to a third-party font service.",
          "Google Analytics. After you allow analytics, Google's tag measures website visits and may receive technical data such as your IP address, device and page views. We do not enable advertising features for this website tag.",
          { link: { href: "../privacy-policy/#sharing", text: "For details about how Google processes website analytics data, international transfers and retention periods, see sections 6–8 of the Privacy Policy." } },
          "Google and Apple sign-in. When you sign in to the web portal, Google's or Apple's sign-in window may set its own cookies on its own domain, under Google's or Apple's privacy policy.",
          "Links to other services. Links to WhatsApp, social networks, app stores and navigation services take you to sites with their own cookie policies.",
        ],
      },
      {
        id: "app",
        title: "5. The mobile app",
        blocks: [
          "The WIFIGATE app does not use cookies. It stores data on your phone and uses Google Firebase Analytics without advertising identifiers, as described in our Privacy Policy.",
        ],
      },
      {
        id: "control",
        title: "6. How to control cookies",
        blocks: [
          "You can change or withdraw your analytics choice at any time using Cookie settings in the footer. Withdrawal stops further analytics and removes Google Analytics cookies on this site. You can also view, delete or block site data in your browser settings. Clearing storage resets your site preferences. Blocking storage for the portal prevents you from staying signed in. On a shared or public computer, do not choose to be remembered, and sign out when you finish, because some browsers bring back closed tabs together with the sign-in; signing out ends the session in either case.",
        ],
      },
      {
        id: "changes",
        title: "7. Changes to this policy",
        blocks: [
          "If we add other optional cookies, we will update this policy and ask for consent before loading them. The effective date at the top shows the current version.",
        ],
      },
      {
        id: "contact",
        title: "8. Contact",
        blocks: [
          "EATS SYSTEMS TECH. Email: support@wifigate.io",
          "This policy is published in English and Hebrew and may be shown in English on pages in other languages. If versions differ, the English version prevails.",
          { link: { href: "../privacy-policy/", text: "Read our Privacy Policy" } },
          { link: { href: "../terms-and-conditions/", text: "Read our Terms & Conditions" } },
        ],
      },
    ],
  },

  he: {
    metaTitle: "מדיניות עוגיות | WIFIGATE",
    metaDescription:
      "העוגיות והאחסון בדפדפן באתר wifigate.io ובפורטל WIFIGATE, כולל Google Analytics רק לאחר הסכמה.",
    eyebrow: "משפטי",
    title: "מדיניות עוגיות",
    subtitle:
      "מדיניות עוגיות זו מסבירה באילו עוגיות וטכנולוגיות דומות נעשה שימוש באתר wifigate.io ובפורטל האינטרנט של WIFIGATE, לשם מה, וכיצד תוכלו לשלוט בהן.",
    updated: "תאריך תחילה: 8 בנובמבר 2026",
    owner: "המפעילה: EATS SYSTEMS TECH",
    sections: [
      {
        id: "summary",
        title: "1. בקצרה",
        blocks: [
          "האתר משתמש באחסון הכרחי לשמירת בחירות הנגישות והעוגיות שלכם, ובעוגייה הכרחית לסל הקניות. השפה נקבעת לפי כתובת הדף ואינה נשמרת. אם תאשרו, נשתמש גם ב־Google Analytics כדי להבין את השימוש באתר ולשפר אותו. המדידה אינה נטענת לפני אישור. איננו משתמשים בעוגיות פרסום או בפיקסלי מעקב. הפורטל שומר גם את החיבור שלכם: כברירת מחדל עד לסגירת הלשונית, או במכשיר הזה אם תסמנו ״זכור אותי במכשיר הזה״ בכניסה.",
        ],
      },
      {
        id: "what",
        title: "2. מהן עוגיות וטכנולוגיות דומות",
        blocks: [
          "עוגיות הן קובצי טקסט קטנים שאתר שומר בדפדפן. טכנולוגיות דומות כוללות את האחסון המקומי, אחסון הסשן, IndexedDB ו־CacheStorage של הדפדפן, המאפשרים לאתר לשמור מידע או קבצים במכשיר שלכם. במדיניות זו, \"עוגיות\" מתייחס לכולן.",
        ],
      },
      {
        id: "used",
        title: "3. במה אנחנו משתמשים",
        blocks: [
          {
            table: {
              head: ["שם", "סוג", "מטרה", "משך"],
              rows: [
                ["wifigate-accessibility-settings-v2", "אחסון מקומי (צד ראשון)", "זוכר את התאמות הנגישות שהפעלתם, כגון גודל טקסט או ניגודיות גבוהה.", "עד שתמחקו אותו"],
                ["wifigate-a11y-fab-position", "אחסון מקומי (צד ראשון)", "זוכר לאן הזזתם את כפתור הנגישות.", "עד שתמחקו אותו"],
                ["wifigate-cookie-consent-v1", "אחסון מקומי (צד ראשון)", "זוכר את בחירתכם לגבי מדידה.", "עד 180 ימים"],
                ["wifigate_cart", "עוגייה הכרחית (צד ראשון)", "שומרת את המוצרים והמנויים בסל הקניות ואת הכמויות שלהם, כדי שהסל יישמר בכל דפי האתר. אינה כוללת מחירים או פרטים אישיים.", "30 ימים מהשינוי האחרון בסל"],
                ["wifigate_shop_coupon", "אחסון סשן (צד ראשון)", "שומר קוד קופון שהזנתם, או קוד מקישור שפתחתם, עד להזמנה. נשמר בו רק הקוד.", "עד להזמנה, להסרת הקוד או לסגירת הלשונית"],
                ["wifigate_shop_currency", "אחסון סשן (צד ראשון)", "זוכר את מטבע התצוגה שבחרתם בחנות. נשמר רק קוד המטבע.", "עד לבחירה באפשרות אוטומטי או לסגירת הלשונית"],
                ["מטמון מדיה ציבורית", "CacheStorage (צד ראשון)", "משתמש שוב בסרטונים ציבוריים ובתמונות תואמות שכבר התבקשו בהתאם לרוחב המסך. שומר קובצי מדיה ללא פרטי חשבון או מזהי מעקב, עד 96 מגה־בייט ו־48 קבצים.", "שימוש חוזר עד 30 ימים; קבצים שפג תוקפם נמחקים בפעילות מטמון מאוחרת יותר או במחיקת נתוני האתר."],
                ["_ga ו־_ga_*", "עוגיות מדידה (Google, רק בהסכמה)", "מדידת ביקורים ושימוש באתר.", "עד 180 ימים"],
                ["סשן Firebase Authentication", "אחסון סשן (צד ראשון, בפורטל בלבד)", "שומר על החיבור שלכם לפורטל כל עוד לשונית הדפדפן פתוחה. זו ברירת המחדל בכניסה. יש דפדפנים שמשחזרים לשוניות סגורות יחד עם האחסון הזה.", "עד ההתנתקות או סגירת הלשונית"],
                ["סשן Firebase Authentication (זכור אותי)", "אחסון מקומי (צד ראשון, בפורטל בלבד)", "שומר על החיבור שלכם לפורטל במכשיר הזה, אם סימנתם ״זכור אותי במכשיר הזה״ בכניסה. גם כניסות שבוצעו לפני שהאפשרות נוספה נשמרות כך עד ההתנתקות.", "עד ההתנתקות או מחיקת נתוני האתר"],
                ["wifigate-auth-remember", "אחסון סשן (צד ראשון, בפורטל בלבד)", "מעביר את בחירתכם ב״זכור אותי במכשיר הזה״ כשדף הכניסה מעביר אתכם ל־Google או ל־Apple וחזרה. נשמר רק אם סימנתם את האפשרות, ונמחק כשאתם חוזרים.", "עד החזרה לדף הכניסה או סגירת הלשונית"],
                ["נתוני Firebase SDK", "IndexedDB (צד ראשון, בפורטל בלבד)", "נתונים טכניים שספריית הכניסה של Firebase צריכה כדי לפעול.", "עד שתמחקו את נתוני האתר"],
              ],
            },
          },
          "הדפים הציבוריים שומרים עוגיות מדידה רק לאחר אישורכם. אחסון הכניסה שלמעלה ו־IndexedDB משמשים רק לכניסה לפורטל: בדפי הכניסה ולוח הבקרה, ובדפים הציבוריים רק בזמן שאתם מחוברים, כדי להציג את החשבון שלכם בכותרת.",
          "שמירת המדיה אינה מורידה את שתי גרסאות המסך ואינה טוענת מראש את כל הסרטונים. היא אינה שומרת תשובות מהפורטל, מהכניסה לחשבון, מ־API או ממדידה. הגדרות הדפדפן, מקום פנוי או מחיקת נתוני האתר עלולים למנוע שמירה או לפנות קבצים; במקרה כזה הניגון עשוי להוריד אותם שוב. המטמון אינו מאפשר שימוש בכל האתר ללא חיבור לרשת.",
        ],
      },
      {
        id: "third-party",
        title: "4. שירותי צד שלישי",
        blocks: [
          "גופנים. האתר מגיש את הגופנים שלו מ‑wifigate.io עצמו, כך שאין פנייה לשירות גופנים של צד שלישי.",
          "Google Analytics. לאחר אישור המדידה, התג של Google מודד ביקורים באתר ועשוי לקבל נתונים טכניים כגון כתובת IP, סוג מכשיר וצפיות בדפים. איננו מפעילים תכונות פרסום בתג האתר.",
          { link: { href: "../privacy-policy/#sharing", text: "לפרטים על עיבוד נתוני המדידה באתר בידי Google, העברתם למדינות אחרות ותקופות שמירתם, ראו סעיפים 6–8 במדיניות הפרטיות." } },
          "כניסה באמצעות Google ו‑Apple. כשאתם נכנסים לפורטל, חלון הכניסה של Google או של Apple עשוי לשמור עוגיות משלו בדומיין שלו, בכפוף למדיניות הפרטיות של Google או של Apple.",
          "קישורים לשירותים אחרים. קישורים ל‑WhatsApp, לרשתות חברתיות, לחנויות אפליקציות ולשירותי ניווט מובילים לאתרים שלהם מדיניות עוגיות משלהם.",
        ],
      },
      {
        id: "app",
        title: "5. האפליקציה",
        blocks: [
          "אפליקציית WIFIGATE אינה משתמשת בעוגיות. היא שומרת מידע בטלפון שלכם ומשתמשת ב‑Google Firebase Analytics ללא מזהי פרסום, כמתואר במדיניות הפרטיות.",
        ],
      },
      {
        id: "control",
        title: "6. איך לשלוט בעוגיות",
        blocks: [
          "תוכלו לשנות או לבטל את הסכמתכם למדידה בכל עת דרך ״הגדרות עוגיות״ בתחתית האתר. ביטול ההסכמה מפסיק מדידה נוספת ומוחק את עוגיות Google Analytics באתר. תוכלו גם לצפות בנתוני האתר, למחוק או לחסום אותם בהגדרות הדפדפן. מחיקת האחסון תאפס את העדפותיכם; חסימת אחסון הפורטל תמנע הישארות מחוברים אליו. במחשב משותף או ציבורי, השאירו את ״זכור אותי במכשיר הזה״ לא מסומן והתנתקו בסיום, כי יש דפדפנים שמשחזרים לשוניות סגורות יחד עם החיבור; ההתנתקות מסיימת את החיבור בכל מקרה.",
        ],
      },
      {
        id: "changes",
        title: "7. שינויים במדיניות",
        blocks: [
          "אם נוסיף עוגיות אופציונליות אחרות, נעדכן מדיניות זו ונבקש הסכמה לפני טעינתן. תאריך התחילה בראש הדף מציין את הגרסה הנוכחית.",
        ],
      },
      {
        id: "contact",
        title: "8. יצירת קשר",
        blocks: [
          "EATS SYSTEMS TECH. דוא\"ל: support@wifigate.io",
          "מדיניות זו מתפרסמת באנגלית ובעברית, ובדפים בשפות אחרות היא עשויה להופיע באנגלית. במקרה של סתירה בין הנוסחים, הנוסח האנגלי גובר.",
          { link: { href: "../privacy-policy/", text: "למדיניות הפרטיות" } },
          { link: { href: "../terms-and-conditions/", text: "לתנאי השימוש" } },
        ],
      },
    ],
  },
};
