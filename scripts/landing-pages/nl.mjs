// scripts/landing-pages/nl.mjs
// Dutch landing pages, aligned key by key to he.mjs.

export default {
  "shabbat-clock-electric-gate": {
    "label": "Sjabbatklok voor elektrische poorten",
    "aboutName": "Sjabbatklok",
    "mentionsName": "Sjabbat",
    "eyebrow": "Geplande acties van WIFIGATE",
    "title": "Sjabbatklok voor elektrische poorten, zonder op sjabbat iets aan te raken",
    "heroLead": "Je stelt vooraf in de app in wanneer de poort openblijft, bijvoorbeeld van vóór het begin van sjabbat tot na het einde. Het schema herhaalt zich daarna elke week vanzelf. Op sjabbat zelf hoeft niemand op een afstandsbediening te drukken, een app te openen of een knop aan te raken.",
    "highlights": [
      {
        "icon": "clock",
        "title": "Eén keer instellen, werkt elke sjabbat",
        "text": "Voeg op vrijdag en op zaterdag een groene ‘Poort open’-actie toe. Die herhaalt zich elke week vanzelf. Het schema is opgeslagen op de controller bij de poort en wordt daar uitgevoerd, dus niet op iemands telefoon."
      },
      {
        "icon": "calendar",
        "title": "Ook voor feestdagen, vooraf ingesteld",
        "text": "Een feestdag begint net als sjabbat 's avonds. Daarom voeg je er van tevoren eenmalige acties voor toe, tot 90 dagen vooruit: op de vooravond tot middernacht, en op de feestdag zelf van middernacht tot na het einde ervan. Zo zet je Rosj Hasjana, Jom Kipoer, Soekot, Simchat Tora, Pesach en Sjavoeot in het schema. Elk van deze acties wordt automatisch verwijderd zodra de datum voorbij is."
      },
      {
        "icon": "gate",
        "title": "Geen aparte sjabbatklok in de meterkast",
        "text": "Je hebt geen extra tijdschakelaar nodig in de meterkast of naast de poortbesturing, en ook geen monteur om de tijden te wijzigen. De planfunctie zit ingebouwd in WIFIGATE, hetzelfde systeem waarmee je de poort doordeweeks met je telefoon opent. Buiten de tijden die je instelt, werkt de poort gewoon zoals altijd."
      }
    ],
    "intro": {
      "title": "Wat is een sjabbatklok voor een elektrische poort?",
      "text": "Een sjabbatklok voor een elektrische poort is een schema dat de poort op sjabbat en feestdagen op vaste tijden open of dicht houdt, zodat iedereen in en uit kan zonder dat iemand de poort bedient. Bij WIFIGATE is het schema ingebouwd in de controller die op de bestaande poortbesturing is aangesloten. Je stelt vooraf in de app tot 50 acties in, in stappen van 10 minuten, en de controller voert ze zelf uit, zonder internet bij de poort en zonder maandabonnement. Er is geen aparte schakelaar voor een ‘sjabbatmodus’: je stelt alles in op het scherm ‘Geplande events’ in de app."
    },
    "steps": {
      "title": "Zo stel je een sjabbatklok voor een elektrische poort in",
      "items": [
        "Bij de poort opent de beheerder in de app het scherm ‘Geplande events’ en kiest vrijdag.",
        "Kies groen (‘Poort open’), voeg een actie toe van het openingstijdstip tot middernacht (24:00) en sla op.",
        "Kies zaterdag en opnieuw groen, voeg een actie toe van 00:00 tot na het einde van sjabbat en sla op. De twee acties sluiten om middernacht op elkaar aan, dus de poort blijft zonder onderbreking open. Ze herhalen zich elke week vanzelf.",
        "Voeg voor een feestdag twee eenmalige acties toe, tot 90 dagen vooruit: op de vooravond van het openingstijdstip tot middernacht, en op de feestdag zelf van 00:00 tot na het einde ervan."
      ],
      "note": "Je kiest de tijden in stappen van 10 minuten. Eindigt sjabbat bij jou na middernacht, voeg dan ook op zondag een actie toe vanaf 00:00."
    },
    "benefitsTitle": "Wat de sjabbatklok van WIFIGATE voor je poort biedt",
    "benefits": [
      {
        "icon": "calendar-clock",
        "title": "Eén keer instellen. Werkt elke sjabbat.",
        "text": "Voeg op vrijdag en zaterdag groene ‘Poort open’-acties toe, en de controller bij de poort voert ze elke week vanzelf uit.",
        "tags": [
          "Tot 50 acties",
          "Stappen van 10 minuten"
        ],
        "visual": {
          "type": "schedule",
          "heading": "Poort open op sjabbat",
          "status": "Wekelijks",
          "rows": [
            {
              "day": "Vrijdag",
              "range": "16:00–24:00"
            },
            {
              "day": "Zaterdag",
              "range": "00:00–20:00"
            }
          ]
        }
      },
      {
        "icon": "lock-open",
        "title": "In en uit op sjabbat. Zonder iets aan te raken.",
        "text": "Op sjabbat blijft de poort open op de tijden die je hebt ingesteld, en niemand hoeft hem te bedienen.",
        "tags": [
          "Geen afstandsbediening",
          "Geen telefoon",
          "Geen knop"
        ]
      },
      {
        "icon": "calendar-check",
        "title": "Feestdagen vooraf gepland",
        "text": "Voeg eenmalige acties toe voor de vooravond en de feestdag zelf, tot 90 dagen vooruit. Elke actie wordt automatisch verwijderd zodra de datum voorbij is.",
        "tags": [
          "Tot 90 dagen",
          "Rosj Hasjana",
          "Pesach"
        ]
      },
      {
        "icon": "clock",
        "title": "Tijden wijzigen in de app. Zonder monteur.",
        "text": "Wisselt het seizoen, dan pas je de tijden aan op het scherm ‘Geplande events’ en sla je op.",
        "tags": [
          "Beheerder",
          "Bij de poort"
        ]
      },
      {
        "icon": "lock",
        "title": "Vergrendel de poort op vaste tijden, bijvoorbeeld 's nachts",
        "text": "Een rode ‘Poort dicht’-actie houdt de poort dicht op de tijden die je hebt ingesteld, en een groene actie houdt hem open.",
        "tags": [
          "Rode actie",
          "Groene actie"
        ]
      },
      {
        "icon": "smartphone",
        "title": "Doordeweeks: telefoon, afstandsbediening of knop",
        "text": "Buiten de tijden die je hebt ingesteld, werkt de poort gewoon zoals altijd en open je hem met je telefoon, de afstandsbediening of de knop.",
        "tags": [
          "Buiten de acties",
          "Bestaande afstandsbedieningen"
        ]
      },
      {
        "icon": "gate",
        "title": "Sluit aan op je bestaande poort of slagboom",
        "text": "WIFIGATE wordt aangesloten op de bestaande besturing van de poort of slagboom, dus je hebt geen aparte sjabbatklok in de meterkast nodig.",
        "tags": [
          "Elektrische poort",
          "Slagboom"
        ]
      },
      {
        "icon": "sim-off",
        "title": "Geen simkaart, geen internet bij de poort en geen maandabonnement",
        "text": "Bij de poort is alleen stroom nodig, je telefoon maakt rechtstreeks verbinding met de controller en voor die controller betaal je één keer.",
        "tags": [
          "Alleen stroom",
          "Eenmalige betaling"
        ]
      }
    ],
    "facts": {
      "title": "De sjabbatklok van WIFIGATE in het kort",
      "rows": [
        {
          "label": "Acties",
          "value": "Tot 50 in totaal, wekelijks en eenmalig"
        },
        {
          "label": "Tijdstappen",
          "value": "10 minuten"
        },
        {
          "label": "Feestdagen",
          "value": "Eenmalige acties op de vooravond en op de feestdag zelf, tot 90 dagen vooruit"
        },
        {
          "label": "Open of dicht",
          "value": "Een groene actie houdt de poort open, een rode actie houdt hem dicht"
        },
        {
          "label": "Waar het schema staat",
          "value": "Opgeslagen en uitgevoerd op de controller bij de poort"
        },
        {
          "label": "Wat er bij de poort nodig is",
          "value": "Alleen stroom: geen simkaart, geen router en geen internet"
        },
        {
          "label": "Tijden wijzigen",
          "value": "Via de app, bij de poort, zonder monteur"
        },
        {
          "label": "Na een stroomstoring",
          "value": "Het schema blijft bewaard, en de acties werken weer zodra een willekeurige telefoon verbinding maakt met de poort"
        },
        {
          "label": "Betaling",
          "value": "Eenmalig voor de controller, zonder maandabonnement"
        }
      ]
    },
    "updatedLabel": "Laatst bijgewerkt: {date}",
    "faqTitle": "Veelgestelde vragen over de sjabbatklok voor elektrische poorten",
    "seoTitle": "Sjabbatklok voor elektrische poorten en slagbomen | WIFIGATE",
    "seoDescription": "Sjabbatklok voor poort en slagboom: plan sjabbat en feestdagen in de app en de poort blijft open zonder telefoon of knop. Geen simkaart of maandabonnement.",
    "imageAlt": "Elektrische poort en slagboom bij de ingang van een wooncomplex vóór zonsondergang",
    "faq": [
      {
        "question": "Moet iemand op sjabbat een telefoon, afstandsbediening of knop aanraken?",
        "answer": "Nee. Het schema is opgeslagen op de controller bij de poort en wordt daar uitgevoerd. Op sjabbat hoeft dus niemand een app te openen, op een afstandsbediening te drukken of een knop aan te raken. Wat er bij een stroomstoring gebeurt, lees je verderop in een aparte vraag."
      },
      {
        "question": "Mag je een sjabbatklok voor een elektrische poort gebruiken?",
        "answer": "WIFIGATE doet geen halachische uitspraken en claimt geen halachische goedkeuring. Technisch gezien stel je de tijden vóór sjabbat in, en op sjabbat zelf voert de controller het schema uit zonder dat iemand iets doet. Heb je halachische vragen over je poort, bijvoorbeeld over de sensoren of over het passeren van de poort, dan kun je het best een rabbijn raadplegen."
      },
      {
        "question": "Kan ik de poort ook voor feestdagen instellen?",
        "answer": "Ja. Een feestdag begint net als sjabbat 's avonds. Daarom voeg je een eenmalige actie toe op de vooravond tot middernacht en een eenmalige actie op de feestdag zelf vanaf middernacht, tot 90 dagen vooruit. Zo'n actie wordt alleen op de eigen datum uitgevoerd, en de twee acties sluiten om middernacht op elkaar aan, zodat de poort zonder onderbreking openblijft. Duurt een feest twee dagen, zoals Rosj Hasjana, of valt een feestdag direct voor of na sjabbat, dan stel je het schema op dezelfde manier in, dag voor dag. Een eenmalige actie kan niet overlappen met de wekelijkse actie van dezelfde dag en dekt dus alleen de uren die buiten de wekelijkse actie vallen."
      },
      {
        "question": "Past de poort zich vanzelf aan de begintijd van sjabbat aan?",
        "answer": "Nee. WIFIGATE berekent niet wanneer de kaarsen worden aangestoken of wanneer sjabbat eindigt: de tijden die je instelt, blijven elke week gelijk totdat je ze wijzigt. In Jeruzalem bijvoorbeeld verschuift het aansteken van de kaarsen van ongeveer 16:00 in de winter naar ongeveer 19:10 in de zomer. Pas de tijden dus aan als het seizoen wisselt, of stel vooraf een ruim tijdvak in dat het hele jaar past."
      },
      {
        "question": "Wat gebeurt er bij een stroomstoring?",
        "answer": "Het schema is opgeslagen op de controller en wordt niet gewist. De controller heeft geen batterij voor de klok. Als de stroom terug is, worden de acties daarom pas weer uitgevoerd zodra een willekeurige telefoon via de app verbinding maakt met de poort en de tijd instelt. Tot die tijd werkt de poort gewoon zoals altijd en wordt hij niet opengehouden, ook als de stroom tijdens sjabbat is uitgevallen. Was er vóór sjabbat een stroomstoring, laat dan iemand vóór het begin van sjabbat verbinding maken met de poort."
      },
      {
        "question": "Wat gebeurt er bij de overgang naar zomer- of wintertijd?",
        "answer": "De controller krijgt de tijd, en ook de overgang naar zomer- of wintertijd, van de telefoons die er verbinding mee maken. Totdat er na de overgang een telefoon verbinding maakt, kunnen de acties een uur te vroeg of te laat worden uitgevoerd. In Israël gaat de zomertijd in op vrijdag, in de vroege ochtend. Laat daarom iemand de poort die dag vóór sjabbat via de app openen."
      },
      {
        "question": "Kan ik de poort tijdens een geplande actie via de app openen?",
        "answer": "Nee. Tijdens een actie worden openingsopdrachten vanuit de app geweigerd en blijft de poort in de ingestelde stand. De monteursknop op de controller gaat vóór de actie, bijvoorbeeld in een noodgeval. Buiten de acties werkt de poort gewoon zoals altijd."
      },
      {
        "question": "Kan ik de poort ook op vaste tijden vergrendelen, bijvoorbeeld 's nachts?",
        "answer": "Ja. Een rode ‘Poort dicht’-actie houdt de poort dicht op de tijden die je hebt ingesteld, en een groene actie houdt hem open. Acties kunnen elkaar niet overlappen, dus je verdeelt de dag in uren waarop de poort open is en uren waarop hij dicht is, tot 50 acties in totaal."
      },
      {
        "question": "Kan WIFIGATE op mijn bestaande poort of slagboom worden geïnstalleerd?",
        "answer": "Ja. WIFIGATE wordt aangesloten op de bestaande besturing van de poort of slagboom, dus je hebt geen aparte tijdschakelaar in de meterkast nodig. Buiten de acties blijft de poort werken met de afstandsbedieningen en de knop. Wil je weten of je besturing geschikt is? Stuur ons de gegevens van je poort via WhatsApp."
      },
      {
        "question": "Is er bij de poort een simkaart, router of internet nodig?",
        "answer": "Nee. Het schema is opgeslagen op de controller bij de poort en wordt daar uitgevoerd, zonder internet, zonder simkaart en zonder router. Je telefoon maakt rechtstreeks verbinding met de controller, dus je stelt de acties in terwijl je bij de poort bent."
      },
      {
        "question": "Voor wie is een sjabbatklok voor de poort geschikt?",
        "answer": "Voor appartementsgebouwen en VvE's, vastgoedbeheerders, wijken en dorpen met een elektrische poort of slagboom, synagogen en instellingen, en elk terrein waar de poort op sjabbat en feestdagen open moet blijven. In een appartementsgebouw kun je de tijden het best afstemmen met de bewoners of het VvE-bestuur."
      },
      {
        "question": "Wat kost het? Zijn er maandelijkse kosten?",
        "answer": "Je betaalt één keer voor de WIFIGATE-controller, zonder maandabonnement en zonder automatische incasso, en de geplande acties zijn inbegrepen. Wil je een offerte? Stuur ons een bericht via WhatsApp."
      }
    ]
  }
};
