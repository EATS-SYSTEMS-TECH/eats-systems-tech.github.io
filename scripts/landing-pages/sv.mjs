// scripts/landing-pages/sv.mjs
// Swedish landing pages, aligned key by key to he.mjs.

export default {
  "shabbat-clock-electric-gate": {
    "label": "Shabbat-timer för elektriska grindar",
    "aboutName": "shabbat-timer",
    "mentionsName": "shabbat",
    "eyebrow": "Schemalagda händelser i WIFIGATE",
    "title": "Shabbat-timer för elektriska grindar, utan ett enda handgrepp på shabbat",
    "heroLead": "Bestäm i förväg i appen när grinden ska stå öppen, till exempel från innan shabbat börjar till efter att den har gått ut. Sedan upprepas schemat av sig självt varje vecka. Under själva shabbaten behöver ingen trycka på en fjärrkontroll, öppna en app eller röra en knapp.",
    "highlights": [
      {
        "icon": "clock",
        "title": "Ställ in en gång, så fungerar det varje shabbat",
        "text": "Lägg in en grön händelse, ”Grind öppen”, på fredag och på lördag, så upprepas den av sig själv varje vecka. Schemat sparas och körs i själva enheten vid grinden, inte i någons mobil."
      },
      {
        "icon": "calendar",
        "title": "Även för högtider, i förväg",
        "text": "En högtid börjar på kvällen, precis som shabbat. Därför lägger du till engångshändelser för den i förväg, upp till 90 dagar framåt: på kvällen före högtiden fram till midnatt, och på själva högtidsdagen från midnatt tills högtiden har gått ut. På så sätt lägger du in rosh hashana, jom kippur, sukkot, simchat tora, pesach och shavuot i schemat, och varje sådan händelse tas bort av sig själv när datumet har passerat."
      },
      {
        "icon": "gate",
        "title": "Ingen separat shabbat-timer i elcentralen",
        "text": "Det behövs inget extra tidur i elcentralen eller vid grindens styrenhet, och ingen tekniker behöver komma ut för att ändra tiderna. Schemaläggningen är inbyggd i WIFIGATE, samma system som öppnar grinden från mobilen på vardagar, och utanför de tider du har ställt in fungerar grinden som vanligt."
      }
    ],
    "intro": {
      "title": "Vad är en shabbat-timer för elektriska grindar?",
      "text": "En shabbat-timer för en elektrisk grind är ett schema som håller grinden öppen, eller stängd, på fasta tider under shabbat och högtider, så att man kan komma och gå utan att någon behöver manövrera den. I WIFIGATE är schemat inbyggt i enheten som ansluts till grindens befintliga styrenhet: du ställer i förväg in upp till 50 händelser i appen, i steg om 10 minuter, och enheten utför dem på egen hand, utan internet vid grinden och utan månadsabonnemang. Det finns inget separat ”shabbatläge” att slå på: timern ställs in på skärmen ”Schemalagda händelser” i appen."
    },
    "steps": {
      "title": "Så ställer du in en shabbat-timer för en elektrisk grind",
      "items": [
        "Vid grinden öppnar administratören skärmen ”Schemalagda händelser” i appen och väljer fredag.",
        "Välj grönt, ”Grind öppen”, lägg in en händelse från den tid då grinden ska öppnas till midnatt (24:00) och spara.",
        "Välj lördag och grönt igen, lägg in en händelse från 00:00 till efter att shabbat har gått ut och spara. De två händelserna möts vid midnatt, så grinden står öppen utan avbrott, och de upprepas av sig själva varje vecka.",
        "För en högtid lägger du till två engångshändelser, upp till 90 dagar framåt: på kvällen före högtiden från den tid då grinden ska öppnas till midnatt, och på själva högtidsdagen från 00:00 till efter att högtiden har gått ut."
      ],
      "note": "Tiderna ställs in i steg om 10 minuter. Om shabbat går ut efter midnatt där du bor lägger du till en händelse även på söndag, från 00:00."
    },
    "benefitsTitle": "Det här ingår i WIFIGATE:s shabbat-timer för grindar",
    "benefits": [
      {
        "icon": "calendar-clock",
        "title": "Ställ in en gång. Det fungerar varje shabbat.",
        "text": "Lägg in gröna händelser, ”Grind öppen”, på fredag och lördag, så utför enheten vid grinden dem på egen hand varje vecka.",
        "tags": [
          "Upp till 50 händelser",
          "Steg om 10 minuter"
        ],
        "visual": {
          "type": "schedule",
          "heading": "Öppen grind på shabbat",
          "status": "Varje vecka",
          "rows": [
            {
              "day": "Fredag",
              "range": "16:00–24:00"
            },
            {
              "day": "Lördag",
              "range": "00:00–20:00"
            }
          ]
        }
      },
      {
        "icon": "lock-open",
        "title": "In och ut på shabbat. Utan ett enda handgrepp.",
        "text": "På shabbat står grinden öppen under de tider du har ställt in, och ingen behöver manövrera den.",
        "tags": [
          "Ingen fjärrkontroll",
          "Ingen mobil",
          "Ingen knapp"
        ]
      },
      {
        "icon": "calendar-check",
        "title": "Högtider planerade i förväg",
        "text": "Lägg till engångshändelser för kvällen före högtiden och för själva högtidsdagen, upp till 90 dagar framåt. Varje händelse tas bort av sig själv när datumet har passerat.",
        "tags": [
          "Upp till 90 dagar",
          "Rosh hashana",
          "Pesach"
        ]
      },
      {
        "icon": "clock",
        "title": "Ändra tiderna i appen. Utan tekniker.",
        "text": "När årstiden skiftar uppdaterar du tiderna på skärmen ”Schemalagda händelser” och sparar.",
        "tags": [
          "Administratör",
          "Vid grinden"
        ]
      },
      {
        "icon": "lock",
        "title": "Lås grinden på fasta tider, till exempel på natten",
        "text": "En röd händelse, ”Grind stängd”, håller grinden stängd under de tider du har ställt in, och en grön händelse håller den öppen.",
        "tags": [
          "Röd händelse",
          "Grön händelse"
        ]
      },
      {
        "icon": "smartphone",
        "title": "På vardagar: mobil, fjärrkontroll eller knapp",
        "text": "Utanför de tider du har ställt in fungerar grinden som vanligt och öppnas med mobilen, fjärrkontrollen eller knappen.",
        "tags": [
          "Mellan händelserna",
          "Befintliga fjärrkontroller"
        ]
      },
      {
        "icon": "gate",
        "title": "Ansluts till den grind eller bom du redan har",
        "text": "WIFIGATE ansluts till den befintliga styrenheten för grinden eller bommen, så det behövs ingen separat shabbat-timer i elcentralen.",
        "tags": [
          "Elektrisk grind",
          "Parkeringsbom"
        ]
      },
      {
        "icon": "sim-off",
        "title": "Inget SIM, inget internet vid grinden och inget månadsabonnemang",
        "text": "Vid grinden behövs bara ström. Mobilen ansluter direkt till enheten, som du betalar för en gång.",
        "tags": [
          "Bara ström",
          "Engångsbetalning"
        ]
      }
    ],
    "facts": {
      "title": "WIFIGATE:s shabbat-timer i korthet",
      "rows": [
        {
          "label": "Händelser",
          "value": "Upp till 50 totalt, både veckohändelser och engångshändelser"
        },
        {
          "label": "Tidssteg",
          "value": "10 minuter"
        },
        {
          "label": "Högtider",
          "value": "Engångshändelser på kvällen före högtiden och på själva högtidsdagen, upp till 90 dagar framåt"
        },
        {
          "label": "Öppen eller stängd",
          "value": "En grön händelse håller grinden öppen, en röd händelse håller den stängd"
        },
        {
          "label": "Var schemat finns",
          "value": "Sparas och körs i enheten vid grinden"
        },
        {
          "label": "Det här behövs vid grinden",
          "value": "Bara ström, inget SIM, ingen router och inget internet"
        },
        {
          "label": "Ändra tiderna",
          "value": "I appen, vid grinden, utan tekniker"
        },
        {
          "label": "Efter strömavbrott",
          "value": "Schemat finns kvar, och händelserna börjar fungera igen när någon mobil ansluter till grinden"
        },
        {
          "label": "Betalning",
          "value": "En gång för enheten, utan månadsabonnemang"
        }
      ]
    },
    "updatedLabel": "Senast uppdaterad: {date}",
    "faqTitle": "Vanliga frågor om shabbat-timer för elektriska grindar",
    "seoTitle": "Shabbat-timer för elgrindar och parkeringsbommar | WIFIGATE",
    "seoDescription": "Ställ in tider för shabbat och högtider i appen, så står elgrinden eller bommen öppen utan fjärrkontroll, mobil eller knapp. Utan SIM och månadsabonnemang.",
    "imageAlt": "Elektrisk grind och parkeringsbom vid infarten till ett bostadsområde före solnedgången",
    "faq": [
      {
        "question": "Behöver någon röra mobilen, fjärrkontrollen eller en knapp på shabbat?",
        "answer": "Nej. Schemat sparas och körs i enheten vid grinden, så på shabbat behöver ingen öppna en app, trycka på en fjärrkontroll eller röra en knapp. Vad som händer vid strömavbrott förklaras i en separat fråga längre ner."
      },
      {
        "question": "Är det tillåtet att använda en shabbat-timer för en elektrisk grind?",
        "answer": "WIFIGATE avgör inte halakiska frågor och hänvisar inte till något halakiskt godkännande. Rent tekniskt ställs tiderna in före shabbat, och under själva shabbaten körs schemat i enheten utan att någon gör något. När det gäller halakiska frågor om just din grind, till exempel om grindens sensorer eller om att passera genom den, är det klokt att rådfråga en rabbin."
      },
      {
        "question": "Kan grinden ställas in även för högtider?",
        "answer": "Ja. En högtid börjar på kvällen, precis som shabbat. Därför lägger du till en engångshändelse på kvällen före högtiden fram till midnatt och en engångshändelse på högtidsdagen från midnatt, upp till 90 dagar framåt. Varje sådan händelse körs bara på sitt eget datum, och de två händelserna möts vid midnatt, så grinden står öppen utan avbrott. En högtid på två dagar, som rosh hashana, eller en högtid som ligger i anslutning till shabbat lägger du in på samma sätt, dag för dag. En engångshändelse kan inte överlappa veckohändelsen samma dag, så den täcker bara tider som veckohändelsen inte täcker."
      },
      {
        "question": "Anpassar sig grinden själv efter när shabbat börjar?",
        "answer": "Nej. WIFIGATE räknar inte ut när ljusen ska tändas eller när shabbat går ut: de tider du ställer in är desamma varje vecka tills du ändrar dem. I Jerusalem, till exempel, varierar ljuständningen mellan omkring 16:00 på vintern och omkring 19:10 på sommaren. Därför uppdaterar du tiderna när årstiden skiftar, eller ställer i förväg in ett brett tidsspann som passar hela året."
      },
      {
        "question": "Vad händer vid strömavbrott?",
        "answer": "Schemat är sparat i enheten och raderas inte. Enheten har inget klockbatteri, så när strömmen har kommit tillbaka körs inga händelser förrän någon ansluter till grinden i appen, från vilken mobil som helst, så att klockan ställs. Fram till dess fungerar grinden som vanligt och hålls inte öppen, även om strömmen gick under shabbat. Om det har varit strömavbrott före shabbat bör någon ansluta till grinden innan shabbat börjar."
      },
      {
        "question": "Vad händer vid omställningen till sommartid eller vintertid?",
        "answer": "Enheten får tiden, och omställningen till sommar- eller vintertid, från mobilerna som ansluter till den. Tills någon mobil ansluter efter omställningen kan händelserna köras en timme för tidigt eller för sent. I Israel börjar sommartiden tidigt en fredagsmorgon, så den dagen bör någon öppna grinden från appen före shabbat."
      },
      {
        "question": "Kan grinden öppnas från appen under en schemalagd händelse?",
        "answer": "Nej. Under en händelse nekas öppning från appen, och grinden stannar i det läge som har ställts in. Teknikerknappen på enheten åsidosätter händelsen, till exempel i en nödsituation. När ingen händelse pågår fungerar grinden som vanligt."
      },
      {
        "question": "Kan grinden även låsas på fasta tider, till exempel på natten?",
        "answer": "Ja. En röd händelse, ”Grind stängd”, håller grinden stängd under de tider du har ställt in, och en grön händelse håller den öppen. Händelserna kan inte överlappa varandra, så du delar in dygnet i öppna och stängda tider, med upp till 50 händelser totalt."
      },
      {
        "question": "Kan den installeras på den grind eller bom jag redan har?",
        "answer": "Ja. WIFIGATE ansluts till styrenheten för den grind eller bom du redan har, så det behövs inget separat tidur i elcentralen, och när ingen händelse pågår fungerar grinden som förut med fjärrkontrollerna och knappen. Vill du veta om det passar din styrenhet? Skicka uppgifter om grinden till oss på WhatsApp."
      },
      {
        "question": "Behövs SIM, router eller internet vid grinden?",
        "answer": "Nej. Schemat sparas och körs i enheten vid grinden utan internet, utan SIM-kort och utan router. Mobilen ansluter direkt till enheten, så du ställer in händelserna när du är vid grinden."
      },
      {
        "question": "Vem har nytta av en shabbat-timer för grinden?",
        "answer": "Den passar flerbostadshus och bostadsrättsföreningar, förvaltningsbolag, bostadsområden och samhällen med elektrisk grind eller parkeringsbom, synagogor, institutioner och alla fastigheter där grinden behöver stå öppen under shabbat och högtider. I ett flerbostadshus är det klokt att komma överens om tiderna med de boende eller styrelsen."
      },
      {
        "question": "Vad kostar det? Finns det en månadsavgift?",
        "answer": "Du betalar en gång för WIFIGATE-enheten, utan månadsabonnemang och utan autogiro, och schemalagda händelser ingår. Vill du ha en offert? Skicka ett meddelande till oss på WhatsApp."
      }
    ]
  }
};
