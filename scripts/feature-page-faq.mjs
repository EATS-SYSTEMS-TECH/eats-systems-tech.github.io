// Questions and answers under the three points of each "What is WIFIGATE?" feature page
// and the Auto Open page, in the design of the use-case pages' questions section.
// Each answer states only what the product does today. A locale without an entry
// shows no questions section; it never falls back to another language.
// The Auto Open answers, like the rest of that page, describe the arrival experience only.
const NONEMPTY = value => typeof value === "string" && value.trim().length > 0;
// An optional starred note is shown as small print under its answer.
// A line break in an answer starts a new paragraph.
const qa = (question, answer, note) => Object.freeze(note ? { question, answer, note } : { question, answer });
const qaList = (question, answer) => Object.freeze({ question, answer, list: true });

export const FEATURE_PAGE_FAQ = Object.freeze({
  "no-sim-no-router": Object.freeze({
    en: Object.freeze([
      qa("How does my phone connect to the controller without internet?", "When you're near the entrance, your phone connects directly to the controller over Bluetooth. The connection doesn't go through a server, mobile network or router."),
      qa("Do guests need internet to get in?", "They need internet to receive the invitation link and sign in to the app. At the entrance, their phone connects directly to the controller without internet."),
      qa("When do I need Wi-Fi?", "The WIFIGATE Manager plan lets you open entrances remotely, manage users and see access history in a browser. For that plan, connect the controller to a 2.4 GHz Wi-Fi network. Opening the entrance from your phone on site still works without internet."),
      qa("Is there a monthly connectivity bill?", "No. The entrance doesn't need a SIM card or data plan, so there's no monthly connectivity bill.", "* Optional WIFIGATE For Business plans are separate."),
    ]),
    he: Object.freeze([
      qa("איך הטלפון מתחבר לבקר בלי אינטרנט?", "הטלפון מתחבר לבקר ישירות ב-Bluetooth כשנמצאים ליד הכניסה. החיבור לא עובר דרך שרת, רשת סלולרית או נתב."),
      qa("האורחים שלי צריכים אינטרנט כדי להיכנס?", "רק כדי לקבל את קישור ההזמנה ולהיכנס לאפליקציה. את הכניסה עצמה הם פותחים ליד השער, ישירות מול הבקר, בלי אינטרנט."),
      qa("מתי בכל זאת צריך WiFi?", "רק במסלול WIFIGATE Manager, שמאפשר פתיחה מרחוק, ניהול משתמשים והיסטוריה מכל דפדפן. במסלול הזה הבקר מתחבר לרשת WiFi בתדר 2.4GHz. גם אז, פתיחה מהטלפון ליד הכניסה עובדת בלי אינטרנט."),
      qa("יש חשבון חודשי על תקשורת?", "לא. בכניסה אין כרטיס SIM ואין חבילת גלישה, ולכן אין חשבון חודשי על תקשורת.", "* למעט מסלולי WIFIGATE For Business במידת הצורך."),
    ]),
  }),
  stability: Object.freeze({
    en: Object.freeze([
      qa("What if my phone battery dies?", "You can get in with an RF remote paired to the controller."),
      qa("Can I install the controller outdoors?", "Yes, in a sheltered location. The controller comes in an ABS enclosure. For outdoor installation, protect it from rain and direct sunlight or place it inside a sealed electrical cabinet."),
      qa("What if the Wi-Fi network goes down?", "Opening from your phone still works at the entrance because it doesn't use Wi-Fi. On WIFIGATE Manager, if you've saved more than one network, the controller switches to the next one automatically."),
    ]),
    he: Object.freeze([
      qa("מה קורה אם הסוללה בטלפון נגמרה?", "אפשר להיכנס עם שלט RF שמוצמד לבקר."),
      qa("הבקר מתאים להתקנה בחוץ?", "כן, במקום מוגן. הבקר מגיע בקופסת ABS. בהתקנה בחוץ, התקינו אותו במקום מוגן מגשם ומשמש ישירה, או בתוך ארון חשמל אטום."),
      qa("מה קורה כשרשת ה-WiFi נופלת?", "פתיחה מהטלפון ליד הכניסה ממשיכה לעבוד, כי היא לא עוברת דרך הרשת. במסלול WIFIGATE Manager, אם שמרתם יותר מרשת אחת, הבקר עובר לבד לרשת הבאה."),
    ]),
  }),
  "quick-guest-invite": Object.freeze({
    en: Object.freeze([
      qa("How do I send an invitation?", "In the app, swipe the gate to the right to open Quick Access. Send the invitation as a link, for example on WhatsApp. Your guest receives it in seconds."),
      qa("Does my guest need to install the app?", "Yes. Guests install WIFIGATE to use the secure, encrypted access protocol. There's no registration: they continue as a guest and open the entrance from their phone when they arrive."),
      qa("How long is an invitation valid?", "For a regular invitation, you choose when access starts and ends. A quick invitation, for example for a courier, starts immediately and is valid for 15 minutes to 24 hours."),
      qa("Who can send invitations?", "Admins and users an admin has authorized to invite guests."),
      qa("Can I revoke invitations?", "Yes. A user can revoke all the invitations they've sent at once. An admin can revoke the invitations sent by any user."),
    ]),
    he: Object.freeze([
      qa("איך שולחים הזמנה?", "באפליקציה מחליקים את השער ימינה, ל-Quick Access. ההזמנה נשלחת כקישור, למשל בוואטסאפ, ומגיעה לאורח תוך שניות."),
      qa("האורח צריך להתקין את האפליקציה?", "כן. כדי להבטיח בטיחות ופרוטוקול מוגן ומוצפן, האורח מתקין את WIFIGATE. זו התקנה פשוטה, בלי תהליך הרשמה: ממשיכים כאורח, ופותחים את הכניסה מהטלפון כשמגיעים לשער."),
      qa("לכמה זמן ההזמנה תקפה?", "בהזמנה רגילה בוחרים מתי היא מתחילה ומתי היא מסתיימת. הזמנה מהירה, למשל לשליח, מתחילה מיד ותקפה בין 15 דקות ל-24 שעות."),
      qa("מי יכול לשלוח הזמנות?", "המנהלים, ומשתמשים שהמנהל אישר להם להזמין אורחים."),
      qa("אפשר לבטל הזמנות?", "כן. כל משתמש יכול לבטל בבת אחת את כל ההזמנות ששלח, והמנהל יכול לבטל את ההזמנות של כל משתמש."),
    ]),
  }),
  "access-history": Object.freeze({
    en: Object.freeze([
      qa("What does the history record?", "It records who opened the entrance, when and how: from the app, with Auto Open, with a remote, with the button on the controller or through a scheduled event. Denied attempts are recorded too. For guest access, the record also shows who sent the invitation."),
      qa("Can I turn off access history?", "Yes. An admin decides whether to enable it. When it's off, openings aren't recorded."),
      qa("How long is the history kept?", "It's stored on the controller. Current controllers keep the latest 1,000 records, including system events as well as openings. When a new record is added, the oldest is deleted automatically."),
      qa("Who can view access history?", "Only admins can view it in the app. With WIFIGATE Manager, they can also view it in a browser."),
      qa("Can I filter and export the history?", "Yes. Filter by user type, action, opening method or denied attempts, and export the results as a CSV file."),
    ]),
    he: Object.freeze([
      qa("מה נשמר בהיסטוריה?", "כל פתיחה: מי פתח, מתי ואיך, מהאפליקציה, בפתיחה אוטומטית, בשלט, בכפתור שעל הבקר או באירוע מתוזמן. גם ניסיונות שנדחו נשמרים, ובפתיחה של אורח רואים גם מי הזמין אותו."),
      qa("אפשר לא לשמור היסטוריה?", "כן. שמירת ההיסטוריה היא אופציונלית, והמנהל מחליט אם להפעיל אותה. כשהיא כבויה, אירועי הפתיחה לא נשמרים."),
      qa("כמה זמן ההיסטוריה נשמרת?", "ההיסטוריה נשמרת בבקר עצמו. בבקרים הנוכחיים נשמרות 1,000 הרשומות האחרונות, כולל אירועי מערכת ולא רק פתיחות. כשנוספת רשומה חדשה, הישנה ביותר נמחקת אוטומטית."),
      qa("מי יכול לראות את ההיסטוריה?", "רק המנהלים, באפליקציה. במסלול WIFIGATE Manager אפשר לראות אותה גם מכל דפדפן."),
      qa("אפשר לסנן ולייצא את ההיסטוריה?", "כן. אפשר לסנן לפי סוג משתמש, פעולה, אופן הפתיחה וניסיונות שנדחו, ולייצא לקובץ CSV."),
    ]),
  }),
  "auto-open": Object.freeze({
    en: Object.freeze([
      qa("Do I need to take my phone out?", "No. Leave it in your pocket. The entrance opens when you arrive."),
      qa("Will the entrance open while I'm still far away?", "No. It opens only when you're nearby, at the distance you choose."),
      qa("Who can use Auto Open?", "Admins and users an admin has authorized to use it."),
      qa("Does it work at every entrance?", "Auto Open works at entrances that open with one press, such as most electric gates and parking barriers."),
      qa("Where is it useful?", "At apartment buildings, parking garages, private homes, office buildings and private parking spaces. Auto Open saves you a stop at entrances you use regularly."),
    ]),
    he: Object.freeze([
      qa("צריך להוציא את הטלפון כדי לפתוח?", "לא. הטלפון נשאר בכיס, והכניסה נפתחת כשמגיעים."),
      qa("הכניסה תיפתח גם כשאני עדיין רחוק?", "לא. היא נפתחת רק כשמגיעים קרוב, למרחק שכל משתמש קובע בעצמו."),
      qa("מי יכול להשתמש בפתיחה אוטומטית?", "המנהלים, ומשתמשים שהמנהל אישר להם פתיחה אוטומטית."),
      qa("זה עובד בכל סוג כניסה?", "פתיחה אוטומטית עובדת בכניסות שנפתחות בלחיצה אחת, כמו רוב השערים החשמליים ומחסומי החניה."),
      qa("לאילו מקומות זה מתאים?", "בנייני מגורים, חניונים, בתים פרטיים, בנייני משרדים, חניות פרטיות ועוד. בכל מקום שמגיעים אליו שוב ושוב, פתיחה אוטומטית חוסכת את העצירה מול הכניסה."),
    ]),
  }),
  "scheduled-events": Object.freeze({
    en: Object.freeze([
      qa("What does a scheduled event do?", "It keeps an entrance open or closed during the hours you choose. You can keep it open during business hours, for example."),
      qa("How many events can I set up?", "Up to 50. An event can repeat weekly or run once on a specific date up to 90 days ahead."),
      qa("When are scheduled events useful?", "Use them for business hours, deliveries, holidays or special events, whenever an entrance needs to stay open at set times."),
      qa("Can I change or cancel an event?", "Yes. You can edit or delete an event in the app at any time."),
      qa("Who can create events?", "Admins can create them in the app."),
    ]),
    he: Object.freeze([
      qa("מה אירוע מתוזמן עושה?", "הוא מחזיק את הכניסה פתוחה, או סגורה, בשעות שקבעתם. למשל, כניסה שנשארת פתוחה בשעות הפעילות."),
      qa("כמה אירועים אפשר להגדיר?", "עד 50 אירועים. אירוע יכול לחזור כל שבוע או לקרות פעם אחת בתאריך מסוים, עד 90 יום קדימה."),
      qa("למה זה טוב?", "לשעות פעילות של עסק, לקבלת משלוחים, לחגים ולאירועים מיוחדים. בכל פעם שהכניסה צריכה להישאר פתוחה בשעות קבועות."),
      qa("אפשר לשנות או לבטל אירוע?", "כן. משנים או מוחקים אירוע מהאפליקציה בכל רגע."),
      qa("מי יכול ליצור אירועים?", "המנהלים, מהאפליקציה."),
    ]),
  }),
  "rf-remote-pairing": Object.freeze({
    en: Object.freeze([
      qa("How do I pair a remote?", "An admin opens a 60-second pairing window in the app and presses the button on the remote. The controller saves the remote, which can then open the entrance."),
      qa("How many remotes can I pair?", "One. Pairing a new remote replaces the one already saved."),
      qa("Which remotes are compatible?", "Remotes that operate at 433.92MHz."),
      qa("What if I lose the remote?", "An admin deletes the saved remote in the app. The old remote then stops opening the entrance."),
    ]),
    he: Object.freeze([
      qa("איך מלמדים שלט?", "המנהל פותח באפליקציה חלון לימוד של 60 שניות ולוחץ על הכפתור בשלט. השלט נשמר בבקר, ומאותו רגע הוא פותח את הכניסה."),
      qa("כמה שלטים אפשר ללמד?", "שלט אחד. לימוד של שלט חדש מחליף את השלט השמור."),
      qa("אילו שלטים מתאימים?", "שלטים שעובדים בתדר 433.92MHz."),
      qa("מה עושים אם השלט אבד?", "המנהל מוחק את השלט השמור מהאפליקציה, והשלט הישן מפסיק לפתוח את הכניסה."),
    ]),
  }),
  "security-privacy": Object.freeze({
    en: Object.freeze([
      qa("How is communication with the controller protected?", "Each command from the app to the controller is encrypted and authenticated using AES-256. Each user has their own key."),
      qaList("Can someone open the entrance if they get someone else's invitation link?", "The link itself doesn't open the entrance. It only allows someone to join as a user.\nA private invitation is tied to the recipient's phone number. Send it directly to them and ask them not to forward it.\nA public invitation lets anyone with the link join as a user until it expires. Share it only with a group you trust.\nAn admin can see every user in the app and remove anyone who shouldn't have access."),
      qa("How do I revoke someone's access?", "Remove them in the app. Each person's permissions, including guest invitations and Auto Open, can be changed by an admin at any time."),
      qa("How many users and admins can I add?", "Up to 20 admins. The user limit depends on the product and is listed on each product page in the shop."),
    ]),
    he: Object.freeze([
      qa("איך התקשורת עם הבקר מוגנת?", "כל פקודה מהאפליקציה לבקר מוצפנת ומאומתת בתקן AES-256, ולכל משתמש יש מפתח משלו."),
      qaList("קישור הזמנה שהגיע לאדם אחר יכול לפתוח את הכניסה?", "הקישור עצמו לא פותח את הכניסה. הוא רק מאפשר להצטרף כמשתמש.\nהזמנה פרטית: מיועדת למספר הטלפון של מי שהוזמן. שלחו אותה רק אליו, ובקשו שלא יעביר אותה הלאה.\nהזמנה ציבורית: כל מי שמקבל את הקישור יכול להצטרף כמשתמש, עד שתוקף ההזמנה נגמר. כדאי לשלוח אותה רק לקבוצה שאתם סומכים עליה.\nהמנהל רואה באפליקציה את כל המשתמשים, ויכול להסיר משתמש שלא אמור להיות שם."),
      qa("איך מבטלים גישה למישהו?", "מוחקים אותו באפליקציה. לכל אדם יש הרשאות משלו, כמו הזמנת אורחים ופתיחה אוטומטית, והמנהל יכול לשנות אותן בכל רגע."),
      qa("כמה משתמשים ומנהלים אפשר להגדיר?", "עד 20 מנהלים. מספר המשתמשים תלוי בקו המוצר, ומופיע בדף של כל מוצר בחנות."),
    ]),
  }),
  "no-subscription-fees": Object.freeze({
    en: Object.freeze([
      qa("What do I pay for?", "You pay once for the controller. There are no monthly subscriptions, renewals or ongoing platform fees for regular use."),
      qa("Do I need to pay for a SIM card or data plan?", "No. Your phone connects directly to the controller, so the entrance doesn't need a SIM card or data plan."),
      qa("What does the business plan include?", "WIFIGATE Manager is a paid plan for businesses and organizations. Its browser dashboard lets you open entrances remotely, manage settings and users, and view access history. Regular WIFIGATE use doesn't require a subscription."),
    ]),
    he: Object.freeze([
      qa("על מה משלמים?", "פעם אחת, על הבקר. אין מנוי חודשי, אין חידושים ואין דמי פלטפורמה שוטפים."),
      qa("צריך לשלם על כרטיס SIM או חבילת גלישה?", "לא. הטלפון מתחבר ישירות לבקר, ולכן אין בכניסה כרטיס SIM ואין חבילת גלישה."),
      qa("מה מקבלים במסלול לעסקים?", "WIFIGATE Manager: לוח בקרה בדפדפן לפתיחה מרחוק, לניהול הגדרות, משתמשים ולצפייה בהיסטוריית הכניסות. זו תוכנית בתשלום לעסקים ולארגונים. השימוש הרגיל ב־WIFIGATE אינו דורש מנוי."),
    ]),
  }),
});

export function featurePageFaq(pageKey, locale) {
  const items = FEATURE_PAGE_FAQ[pageKey]?.[locale];
  if (!items) return [];
  if (!Array.isArray(items) || !items.length || !items.every(item => NONEMPTY(item?.question) && NONEMPTY(item?.answer))) throw new Error(`Incomplete ${pageKey} questions: ${locale}`);
  return items.map(({ question, answer, note, list }) => ({ question, answer, ...(NONEMPTY(note) ? { note } : {}), ...(list ? { list: true } : {}) }));
}
