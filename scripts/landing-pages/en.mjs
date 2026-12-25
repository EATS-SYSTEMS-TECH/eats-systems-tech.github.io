// scripts/landing-pages/en.mjs
// English landing pages, aligned key by key to he.mjs.

export default {
  "shabbat-clock-electric-gate": {
    "label": "Shabbat clock for electric gates",
    "aboutName": "Shabbat clock",
    "mentionsName": "Shabbat",
    "eyebrow": "WIFIGATE scheduled events",
    "title": "Shabbat clock for electric gates, with nothing to touch on Shabbat",
    "heroLead": "Use the app to set in advance when the gate stays open, for example from before Shabbat begins until after it ends. The schedule then repeats on its own every week. On Shabbat itself, nobody needs to press a remote, open an app, or touch a button.",
    "highlights": [
      {
        "icon": "clock",
        "title": "Set it once, and it works every Shabbat",
        "text": "Mark a green \"Gate open\" event on Friday and on Saturday, and it repeats on its own every week. The schedule is stored and runs on the controller at the gate itself, not on anyone's phone."
      },
      {
        "icon": "calendar",
        "title": "Holidays too, in advance",
        "text": "A holiday begins in the evening, like Shabbat, so you add one-time events for it in advance, up to 90 days ahead: on the eve of the holiday until midnight, and on the holiday itself from midnight until after it ends. You can schedule Rosh Hashanah, Yom Kippur, Sukkot, Simchat Torah, Passover, and Shavuot this way, and each of these events is deleted automatically once its date has passed."
      },
      {
        "icon": "gate",
        "title": "No separate Shabbat clock in the electrical panel",
        "text": "There's no need for an extra timer in the electrical panel or next to the gate's control unit, or for a technician to change the hours. Scheduling is built into WIFIGATE, the same system that opens the gate from your phone on weekdays, and outside the hours you set, the gate works as usual."
      }
    ],
    "intro": {
      "title": "What is a Shabbat clock for an electric gate?",
      "text": "A Shabbat clock for an electric gate is a schedule that holds the gate open, or closed, at set hours on Shabbat and holidays, so people can come and go without anyone operating it. In WIFIGATE, the schedule is built into the controller connected to your gate's existing control unit: you set up to 50 events in the app in advance, in 10-minute increments, and the controller runs them on its own, with no internet at the gate and no monthly subscription. There's no separate \"Shabbat mode\" switch: you set up the Shabbat clock on the \"Scheduled events\" screen in the app."
    },
    "steps": {
      "title": "How to set up a Shabbat clock for an electric gate",
      "items": [
        "At the gate, the admin opens the \"Scheduled events\" screen in the app and picks Friday.",
        "Choose green (\"Gate open\"), mark an event from the opening time until midnight (24:00), and save.",
        "Pick Saturday, choose green again, mark an event from 00:00 until after Shabbat ends, and save. The two events touch at midnight, so the gate stays open without a break, and they repeat on their own every week.",
        "For a holiday, add two one-time events, up to 90 days ahead: on the eve of the holiday from the opening time until midnight, and on the holiday itself from 00:00 until after it ends."
      ],
      "note": "Hours are set in 10-minute increments. If Shabbat ends after midnight where you are, also add an event on Sunday from 00:00."
    },
    "benefitsTitle": "What WIFIGATE's Shabbat clock for gates includes",
    "benefits": [
      {
        "icon": "calendar-clock",
        "title": "Set it once. It works every Shabbat.",
        "text": "Mark green \"Gate open\" events on Friday and Saturday, and the controller at the gate runs them on its own every week.",
        "tags": [
          "Up to 50 events",
          "10-minute increments"
        ],
        "visual": {
          "type": "schedule",
          "heading": "Gate open on Shabbat",
          "status": "Weekly",
          "rows": [
            {
              "day": "Friday",
              "range": "16:00–24:00"
            },
            {
              "day": "Saturday",
              "range": "00:00–20:00"
            }
          ]
        }
      },
      {
        "icon": "lock-open",
        "title": "Come and go on Shabbat. Nothing to touch.",
        "text": "On Shabbat the gate stays open during the hours you set, and nobody needs to operate it.",
        "tags": [
          "No remote",
          "No phone",
          "No button"
        ]
      },
      {
        "icon": "calendar-check",
        "title": "Holidays, planned in advance",
        "text": "Add one-time events for the eve of the holiday and the holiday itself, up to 90 days ahead, and each one is deleted automatically once its date passes.",
        "tags": [
          "Up to 90 days",
          "Rosh Hashanah",
          "Passover"
        ]
      },
      {
        "icon": "clock",
        "title": "Change the hours in the app. No technician.",
        "text": "When the season changes, update the hours on the \"Scheduled events\" screen and save.",
        "tags": [
          "Admin",
          "At the gate"
        ]
      },
      {
        "icon": "lock",
        "title": "Lock the gate at set hours, for example at night",
        "text": "A red \"Gate closed\" event holds the gate closed during the hours you set, and a green event holds it open.",
        "tags": [
          "Red event",
          "Green event"
        ]
      },
      {
        "icon": "smartphone",
        "title": "Weekdays: phone, remote, or button",
        "text": "Outside the hours you set, the gate works as usual and opens from your phone, a remote, or the button.",
        "tags": [
          "Outside event hours",
          "Existing remotes"
        ]
      },
      {
        "icon": "gate",
        "title": "Connects to your existing gate or barrier",
        "text": "WIFIGATE connects to your existing gate or barrier control unit, so no separate Shabbat clock is needed in the electrical panel.",
        "tags": [
          "Electric gate",
          "Parking barrier"
        ]
      },
      {
        "icon": "sim-off",
        "title": "No SIM, no internet at the gate, no monthly subscription",
        "text": "The gate needs only power, your phone connects to the WIFIGATE controller directly, and you pay for it once.",
        "tags": [
          "Power only",
          "One-time payment"
        ]
      }
    ],
    "facts": {
      "title": "WIFIGATE's Shabbat clock at a glance",
      "rows": [
        {
          "label": "Events",
          "value": "Up to 50 in total, weekly and one-time"
        },
        {
          "label": "Time increments",
          "value": "10 minutes"
        },
        {
          "label": "Holidays",
          "value": "One-time events on the eve of the holiday and on the holiday itself, up to 90 days ahead"
        },
        {
          "label": "Open or closed",
          "value": "A green event holds the gate open, a red event holds it closed"
        },
        {
          "label": "Where the schedule lives",
          "value": "Stored and run on the controller at the gate"
        },
        {
          "label": "What the gate needs",
          "value": "Power only: no SIM, no router, and no internet"
        },
        {
          "label": "Changing the hours",
          "value": "From the app, at the gate, no technician"
        },
        {
          "label": "After a power outage",
          "value": "The schedule is kept, and events run again once any phone connects to the gate"
        },
        {
          "label": "Payment",
          "value": "Once, for the controller, with no monthly subscription"
        }
      ]
    },
    "updatedLabel": "Last updated: {date}",
    "faqTitle": "Shabbat clock for electric gates: frequently asked questions",
    "seoTitle": "Shabbat Clock for Electric Gates and Barriers | WIFIGATE",
    "seoDescription": "Shabbat clock for electric gates and barriers: set Shabbat and holiday hours in advance and the gate stays open with no remote or button. No SIM or monthly fee.",
    "imageAlt": "Electric gate and parking barrier at the entrance to a residential complex before sunset",
    "faq": [
      {
        "question": "Does anyone need to touch a phone, remote, or button on Shabbat?",
        "answer": "No. The schedule is stored and runs on the controller at the gate, so on Shabbat nobody needs to open an app, press a remote, or touch a button. What happens in a power outage is explained in a separate question below."
      },
      {
        "question": "Is it permitted to use a Shabbat clock for an electric gate?",
        "answer": "WIFIGATE doesn't give halachic rulings or claim any halachic approval. Technically, the hours are set before Shabbat, and on Shabbat itself the schedule runs on the controller without anyone doing anything. For halachic questions about your gate, such as its sensors or passing through it, it's best to consult a rabbi."
      },
      {
        "question": "Can the gate be set for holidays as well?",
        "answer": "Yes. A holiday begins in the evening, like Shabbat, so you add a one-time event on the eve of the holiday until midnight and a one-time event on the holiday itself from midnight, up to 90 days ahead. Each of these events runs only on its date, and the two touch at midnight, so the gate stays open without a break. For a two-day holiday, such as Rosh Hashanah, or a holiday that falls right before or after Shabbat, build the schedule the same way, day by day. A one-time event can't overlap the weekly event of the same day, so it covers only hours the weekly event doesn't."
      },
      {
        "question": "Does the gate adjust to Shabbat start times on its own?",
        "answer": "No. WIFIGATE doesn't calculate candle-lighting or Shabbat end times: the hours you set stay the same every week until you change them. In Jerusalem, for example, candle lighting moves between about 16:00 in winter and about 19:10 in summer, so you update the hours when the season changes, or set a wide range in advance that suits the whole year."
      },
      {
        "question": "What happens if there is a power outage?",
        "answer": "The schedule is stored on the controller and isn't erased. The controller has no clock battery, so after the power returns, events don't run until someone connects to the gate in the app, from any phone, which sets the time. Until then the gate works as usual and isn't held open, even if the power went out during Shabbat. If there was a power outage before Shabbat, it's best to have someone connect to the gate before Shabbat begins."
      },
      {
        "question": "What happens when daylight saving time starts or ends?",
        "answer": "The controller gets the time, including the switch to or from daylight saving time, from the phones that connect to it. Until a phone connects after the change (any phone will do), events may run an hour early or late. In Israel, daylight saving time starts early on a Friday morning, so it's best to have someone open the gate from the app that day, before Shabbat."
      },
      {
        "question": "Can the gate be opened from the app during a scheduled event?",
        "answer": "No. During an event, open commands from the app are refused and the gate stays open or closed, as set. The technician button on the controller overrides the event, for example in an emergency. Outside scheduled events, the gate works as usual."
      },
      {
        "question": "Can the gate also be locked at set hours, for example at night?",
        "answer": "Yes. A red \"Gate closed\" event holds the gate closed during the hours you set, and a green event holds it open. Events can't overlap, so you divide the day into open hours and closed hours, up to 50 events in total."
      },
      {
        "question": "Can it be installed on my existing gate or barrier?",
        "answer": "Yes. WIFIGATE connects to your existing gate or barrier control unit, so no separate timer is needed in the electrical panel, and outside scheduled events the gate keeps working with the remotes and the button. To check compatibility with your control unit, send us the gate's details on WhatsApp."
      },
      {
        "question": "Does the gate need a SIM, a router, or internet?",
        "answer": "No. The schedule is stored and runs on the controller at the gate with no internet, no SIM card, and no router. The phone connects to the controller directly, so you set the events while you're at the gate."
      },
      {
        "question": "Who should use a Shabbat clock for their gate?",
        "answer": "It suits residential buildings and residents' associations, property management companies, neighborhoods and communities with an electric gate or parking barrier, synagogues and institutions, and any property where the gate needs to stay open on Shabbat and holidays. In a shared building, it's best to agree on the hours with the residents or the residents' association."
      },
      {
        "question": "How much does it cost? Is there a monthly fee?",
        "answer": "You pay once for the WIFIGATE controller, with no monthly subscription or recurring charges, and scheduled events are included. For a quote, send us a message on WhatsApp."
      }
    ]
  }
};
