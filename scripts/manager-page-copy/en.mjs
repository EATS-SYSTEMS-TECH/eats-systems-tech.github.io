// scripts/manager-page-copy/en.mjs
// The WIFIGATE Manager page (/wifigate-manager/) in English: title, description and body.

export default {
  "metaTitle": "Seamless Entry for All Your Buildings | WIFIGATE Manager",
  "metaDescription": "Auto Open for residents, guest invitations, no intercom codes. All buildings, one dashboard. For maintenance companies and residents' associations. $1.90 per month for each controller.",
  "marketing": {
    "hero": {
      "eyebrow": "WIFIGATE Manager",
      "title": "Seamless, automatic entry for every resident, across all your buildings",
      "lead": "WIFIGATE Manager lets maintenance companies and residents' associations manage the entrances to all their buildings from one place. Residents get in without delay, and guests get temporary access in one tap instead of the intercom code.",
      "ctaPrimary": "Talk to us",
      "note": "For maintenance companies, property management companies, and residents' associations."
    },
    "spotlights": [
      {
        "page": "auto-open",
        "eyebrow": "Auto Open",
        "title": "You arrive, and the entrance opens",
        "text": "Residents arrive, and the door or gate opens automatically. Their phone stays in their pocket, with no remote and no code.",
        "link": "Explore Auto Open"
      },
      {
        "page": "quick-guest-invite",
        "eyebrow": "Guest invitations",
        "title": "The intercom code stays with your residents",
        "points": [
          "Couriers and guests get a link in one tap, for example on WhatsApp",
          "The link includes temporary access, directions, and the building's location",
          "Access ends on its own: a quick invitation for a courier is valid for 15 minutes to 24 hours",
          "The code no longer gets passed around among couriers, guests, and service providers"
        ],
        "link": "Explore guest invitations"
      },
      {
        "page": "login",
        "eyebrow": "Simple, convenient management",
        "title": "All your buildings on one dashboard",
        "points": [
          "Users, guests, scheduled events, and access history, all in one place",
          "A simple, clear interface that works reliably across all your buildings",
          "Managed securely"
        ],
        "link": "Go to the dashboard"
      }
    ],
    "pricing": {
      "eyebrow": "Pricing",
      "title": "One rate per controller, across all your buildings",
      "subtitle": "The WIFIGATE controller is fully functional even without a subscription. You only need a subscription for systems you add to WIFIGATE Manager.",
      "badge": "One simple price",
      "systemsName": "Controllers",
      "systemsPer": "per controller per month*",
      "systemsRange": "A Dual Control pair counts as 2 controllers. A roller shutter powered by a single controller would count as 1.",
      "systemsDesc": null,
      "systemsF1": "Each physical controller counts once, even in several groups",
      "systemsF2": null,
      "systemsF3": "A system added mid-month is charged by the day",
      "systemsF4": "No minimum contract term",
      "systemsFootnote": "* Monthly minimum: $1.90, even with no system linked under \"My systems\".",
      "organizationsName": "Organizations",
      "organizationsPer": "per additional organization per month",
      "organizationsRange": "Manage a lot of buildings? Divide them into organizations by area or client, each with its own admins and no access to the others.",
      "organizationsDesc": null,
      "organizationsF1": "First 3 organizations free in every account",
      "organizationsF2": "$1 per month for each additional organization",
      "organizationsF3": null,
      "organizationsF4": "One account, one monthly invoice",
      "planCta": "Talk to us",
      "note": "Prices are in US dollars (USD), before VAT. An active subscription is charged a minimum of $1.90 per month, even with no linked system. One charge at the start of each month covers the previous month, calculated by the day."
    },
    "hierarchy": {
      "eyebrow": "An example of organizations and systems",
      "subtitle": "Here's what the account of a property management company with buildings and parking barriers in two cities could look like.\nEach city is an organization with its own admins.",
      "account": { "name": "Your account", "product": "WIFIGATE Manager", "count": "17 systems" },
      "branches": [
        { "kind": "organization", "name": "City 1", "tag": "Organization", "admins": "City 1 admins", "count": "12 systems", "systems": "bbbgbbbgbbbg" },
        { "kind": "organization", "name": "City 2", "tag": "Organization", "admins": "City 2 admins", "count": "2 systems", "systems": "bg" },
        { "kind": "none", "name": "No organization", "tag": "My systems", "scope": "Managed directly by you", "count": "3 systems", "systems": "bbg" }
      ],
      "legend": { "building": "Building entrance", "barrier": "Parking barrier" }
    },
    "calculator": {
      "heading": "WIFIGATE Manager calculator",
      "lead": "Choose how many controllers and organizations you have, and see the monthly price right away.",
      "systems": "Number of controllers",
      "organizations": "Number of organizations",
      "organizationsNote": "The first 3 organizations are free",
      "per": "per month, before VAT",
      "systemsLine": "{n} controllers × $1.90",
      "minimumLine": "Monthly minimum: $1.90",
      "freeOrganizations": "Organizations included free",
      "paidOrganizations": "{n} additional organizations × $1",
      "cta": "Talk to us"
    },
    "audience": {
      "label": "Built for:",
      "residential": "Residential buildings",
      "offices": "Offices",
      "sports": "Sports facilities",
      "parking": "Parking garages"
    },
    "steps": {
      "eyebrow": "How it works",
      "title": "Three steps for each building",
      "subtitle": "Start with one building, then add all the rest the same way.",
      "s1t": "Install a controller at the entrance",
      "s1x": "Install a WIFIGATE controller at each building's gate, door, or barrier and connect it to Wi-Fi.",
      "s2t": "Add the buildings to your dashboard",
      "s2x": "Export each system from the app to [[the dashboard on the WIFIGATE website]].",
      "s3t": "Add the residents",
      "s3x": "Add residents and choose who gets Auto Open and who can invite guests. Set scheduled events, and manage permissions, history, and remote opening from any browser."
    },
    "benefits": {
      "eyebrow": "Why maintenance companies choose WIFIGATE Manager",
      "title": "Seamless entry. In every building.",
      "subtitle": "Everything a maintenance company needs to give residents seamless entry across all its buildings.",
      "b1t": "All your buildings in one place",
      "b1x": "All your buildings appear on one dashboard, so you see every one of them at a glance.",
      "b2t": "Resident moved out? Remove their access",
      "b2x": "Add and remove residents, suppliers, and service providers in seconds, without changing the code for the whole building.",
      "b3t": "Know who came in and when",
      "b3x": "An access history for each building, useful for looking into complaints and incidents.",
      "b4t": "The residents' association manages, and you stay in control",
      "b4x": "You can appoint separate admins for each building, such as the residents' association. They see only their own building, not the billing details.",
      "b5t": "Works even without internet",
      "b5x": "Opening from your phone near the entrance works over Bluetooth, even when there's no internet in the building.",
      "b6t": "Works with your existing equipment",
      "b6x": "The WIFIGATE controller connects to your existing gates, entry doors, parking barriers, and roller shutters, and works alongside an intercom or access control system that's already installed."
    },
    "secure": {
      "eyebrow": "Security",
      "title": "Secure control at scale",
      "subtitle": "Built for organizations that manage many entrances.",
      "i1t": "Encrypted communication",
      "i1x": "Commands and permissions travel over an encrypted connection designed to protect access details in transit.",
      "i2t": "On-site opening keeps working",
      "i2x": "Opening from your phone near the entrance keeps working locally, even without an internet connection.",
      "i3t": "Roles for every team",
      "i3x": "Each organization's admins manage only the systems they are responsible for."
    },
    "faq": {
      "q1": "How does a resident get Auto Open?",
      "a1": "The building's admin approves Auto Open for the resident when inviting them.",
      "q2": "Who can send guest invitations?",
      "a2": "Admins, and residents the admin has allowed to do so\nA quick invitation for a courier is valid for 15 minutes to 24 hours\nResidents can revoke the invitations they sent, and the admin can revoke any invitation",
      "q3": "Does a guest need to install an app?",
      "a3": "Yes, the WIFIGATE app. Guests open the link they received, and when they arrive, they open the entrance from their phone.",
      "q4": "Which systems can I manage?",
      "a4": "Single systems, Dual Control and electric roller shutters, as well as groups of them. An electric roller shutter can be operated only from the app, next to the shutter.",
      "q5": "Can I manage several buildings or clients?",
      "a5": "Yes. Each area or client can be a separate organization with its own admins. The first 3 organizations are free, and each additional organization is $1 per month.",
      "q6": "How many buildings can an organization have?",
      "a6": "There's no limit. An organization can have as many buildings as you like, and you can add systems at any time.",
      "q7": "What does the residents' association see?",
      "a7": "Organization admins manage only their own organization's systems.\n\nThey don't see other organizations, your private systems, or the billing details.",
      "q8": "What happens when there's no internet at the entrance?",
      "a8": "Opening from your phone near the entrance works over Bluetooth and doesn't depend on the internet, the cloud service, or the subscription.",
      "q9": "Are commands secure?",
      "a9": "Data and commands travel over encrypted connections between the dashboard, our servers, and the controller. You sign in to the dashboard with Google or Apple, plus a verification code.",
      "q10": "How is the monthly charge calculated?",
      "a10": "$1.90 per month for each controller\nA system added or removed mid-month is charged only for the days it was on the dashboard\nOne charge at the start of each month covers the previous month\nPrices are in US dollars, before VAT",
      "q11": "Is there a minimum charge?",
      "a11": "Yes. An active subscription is charged a minimum of $1.90 per month, the price of one controller, even with no linked system. The WIFIGATE controller itself never needs a subscription."
    },
    "shop": {
      "title": "It all starts with a WIFIGATE controller",
      "text": "Every system on your dashboard is a WIFIGATE controller installed at the entrance. Visit the shop and choose the right controller for your gate, door, or roller shutter.",
      "button": "Go to the shop"
    },
    "cta": {
      "title": "Give your residents an entry experience they'll feel every day",
      "text": "Tell us how many buildings you manage, and we'll plan the first steps with you.",
      "button": "Talk to us"
    }
  }
};
