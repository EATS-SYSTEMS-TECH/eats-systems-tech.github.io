# eats-systems-tech.github.io

## Local Host, Pay and Manager workspace

Build the current API/dashboard sources before serving the site. For the local
Host backend on port 8001, start the frontend on loopback port 8000:

```powershell
$env:HOST = '127.0.0.1'
$env:PORT = '8000'
$env:WIFIGATE_APP_CHECK_DEBUG = '1'
npm.cmd run dev
```

Open `http://127.0.0.1:8000/login/` in the browser profile whose Firebase App Check
debug token is registered. On first use, register the browser-generated token
from the console in Firebase Console > App Check > the web app > Manage debug
tokens, then reload. Keep the token private. The local server injects only the
debug-provider flag into HTML responses; it never stores a token or changes
published source. Debug mode refuses public bind addresses and non-loopback
Host headers. Backend App Check enforcement stays enabled. Unset
`WIFIGATE_APP_CHECK_DEBUG` and restart to disable local debug mode. See the
[Firebase localhost setup](https://firebase.google.com/docs/app-check/web/debug-provider).

Host and Pay distinguish personal product access from organization membership.
Only explicit personal Admin/User access shows My systems and My organizations.
Employees land on their authorized organization chooser; no organization is
selected automatically and personal inventory is not requested. Pay uses
`personalRole` from `/api/v1/pay/me`, never the legacy `role:user` or upload flags.
The platform administrator can grant/revoke a personal Pay User separately from
organization membership; this does not enable payment collection or add billing.

Host organization owners/admins can change **Calendar visibility** in a system's
workspace. Existing records without `calendarEnabled` remain visible; new
organization systems start excluded. Calendar grid, agenda, filters and booking
creation use the same selection. A range notice links to Bookings when excluded
systems have bookings; a temporary checkbox includes them without saving a
preference. Bookings and guest links remain intact. Saving uses the existing
version/idempotency contract and invalidates the calendar cache. Organization
switches protect unsaved drafts; session/access resets still clear private data.

Pay restores authorized organization workspaces from `?org=<id>&view=systems`.
Personal views use `my-systems` and `my-organizations`; employees without a
selected organization use `choose-organization`. Links and browser history
preserve `lang` and recheck current membership before loading inventory. Leaving
an edited tariff through workspace navigation or browser history asks before
discarding it; identity/access refreshes clear private drafts without a prompt.

Deploy the compatible backend before the frontend. Every website checkpoint
publishes at once (Git workflow in `AGENTS.md`), so frontend code that needs a
newer backend must work with the deployed backend or stay hidden behind a switch
until the backend is deployed manually. Explicitly assign Pay User
access to personal operators; organization membership alone is not that grant.
No automatic entitlement migration or data backfill is performed. Keep the
calendar-field preservation code in any server rollback so re-imports do not
erase saved choices. An older frontend may show excluded systems again: calendar
visibility is a preference, not an authorization boundary.

Isolated checks: `npm run test:workspace-navigation`, `npm run test:dashboard`,
`npm run test:pay`, `npm run test:presentation-workspaces`, and `npm run test:login`.
Set `WIFIGATE_BROWSER_CHANNEL=msedge` to use installed Edge for browser fixtures.
These checks use mocked accounts/APIs and do not operate physical devices.

The login page now uses authenticated `POST /api/v1/platform/login` after Google/Apple sign-in. The backend allows five access refusals in a 15-minute observation window, then blocks that verified identity for 15 minutes from the fifth failure. The page hides the localized failed-attempt counter while it is zero, shows `1/5`–`5/5` after a failure, hides it again on expiry/reset, disables both providers during cooldown, and restores the counter after reload through an anonymous localStorage hint. Server HMAC counters remain authoritative; clearing browser storage cannot reset them. Successful access resets failures. Provider cancellation, MFA/provider errors before authentication and infrastructure outages are not counted. Deploy the matching backend and active `portal_login_attempts.expiresAt` TTL before publishing the login pages. `npm run test:login` builds only the login API client and checks counters, exact hint expiry, blocked storage, five refusals, reload, cooldown, Hebrew mobile layout, localized pages and existing TOTP module behavior. It deliberately does not regenerate unrelated dashboard bundles.

Connect (owners and admins) maps each room of a booking system (`providerRoomId`) to one active WIFIGATE system of the organization (`POST …/integrations/providers/:provider/mappings {providerRoomId, systemId}`), lists the bookings it sent lately and retries one that failed. Guest payloads and encrypted event contents are not exposed in the operations view. The mocked dashboard browser tests (`npm run test:dashboard`) save a mapping and check what each role sees.

The Host portal now manages organizations, physical system ownership, reservation calendars and signed guest access. Connect → API keys lists the organization's keys to owners and admins; only the owner creates scoped keys, rotates them with up to 24 hours of overlap, revokes them and reveals a private key after TOTP and recent sign-in; secrets are removed from the page when hidden or the organization/session changes. The backend enforces every permission independently. The mocked dashboard browser tests cover the owner's create and reveal, the admin's read-only list, and the recent sign-in retry of key writes.

Static multilingual site structure:

The My profile product cards show personal totals instead of subscription on/off preview rows. Counts come from each active product's `summary` on authenticated `GET /api/v1/platform/me`: saved gates, Dual Controls, groups and associated organizations. These are personal assignments, including for platform administrators. Missing/null counts display `—` with an accessible unavailable label; the UI never substitutes global directory counts or fabricates zero. Monthly payment remains explicitly preview data. Live totals require the matching `wifigate_host` additive summary contract.

- Source templates live under `templates/`.
- Published localized pages are generated into `/`, `/he/`, `/es/`, `/fr/`, and the other language-code folders.
- Use language codes for URLs, not country codes. Example: `/he/`, not `/il/`.
- Niche/use-case page content (per locale) lives in `scripts/niche-pages/<locale>.mjs`; shared niche config (slugs, images, legacy redirects) is in `scripts/niche-pages/index.mjs`.
- Landing pages (for example `/he/shabbat-clock-electric-gate/`) live in `scripts/landing-pages/<locale>.mjs`, Hebrew first: use-case pages in every language, with the site header and language menu, outside the use-case list, plus a definition, setup steps, a facts table and FAQ question headings (`fillLandingSections`, `css/landing.css`). The build checks every locale against the Hebrew, including title/description length, and the Hebrew and English for claims the product does not make. No page of the site links to them; `verify-site.mjs` checks that.
- Rebuild all localized pages with `npm run build:locales`.
- Regenerate optimized niche images (hero/card webp + og jpg) with `npm run build:images` after replacing a source PNG in `assets/wifigate_niche_pages/`.
- Verify the generated site (SEO metadata, links, redirects, sitemap) with `node scripts/verify-site.mjs`.
- The public shop and its seven product pages have a local body and canonical URL in each site language, including when a product is out of stock. Shop labels are built from `scripts/shop-copy.json`; product URLs, cart identifiers and capacity figures are shared across languages. Sign-in, dashboards and app invitation utilities remain outside search.
- The shop uses USD for controller prices, coupon calculations, order totals and settlement. Keep the USD list in `js/shop-prices.js` aligned with the order service. Products without a price stay unpriced. The public site collects order requests and continues on WhatsApp. It does not process payments.
- Each language has a default display currency in `js/shop-defaults.js`. Selecting a currency overrides that default in the current tab until the shopper chooses Automatic or closes the tab. The device time zone and delivery address never change prices. Converted amounts are estimates. The order summary always shows the payable controller amount in USD after discounts.
- To refresh the dated reference rates, run `node scripts/update-shop-rates.mjs` with an optional UTC date in `YYYY-MM-DD` format. The script checks [Frankfurter blended rates](https://frankfurter.dev/) before replacing `js/shop-rates.js`. A failed or partial update leaves the previous snapshot in place. Rebuild with `npm run build:locales`, run `node scripts/verify-site.mjs` and `node --test scripts/shop-prices.test.mjs scripts/shop-pages.test.mjs scripts/shop-catalog-browser.test.mjs`, then review the diff before publishing. The build and visitors use the local snapshot without contacting the rate provider.
- Platform management, Reservations, Factory and Social media open from the founders-only section of `/dashboard/` (`js/founder-areas.js`). Every dashboard page uses the same top bar (`css/dashboard-home-bars.css`).
- Shop availability is live once founders set the board inventory on `/dashboard/reservations/`: `js/shop-stock.js` reads `GET /api/v1/shop/availability` and swaps each product's cart button and sold-out badge, and checkout records the order (`POST /api/v1/shop/orders`, App Check, no sign-in) before WhatsApp opens, adding its order number to the message. While the inventory is not configured or the API cannot be reached, the static sold-out flags in `js/cart-cookie.js` apply and checkout sends the WhatsApp message without an order number.
- Founders can track orders by coupon at `/dashboard/sales/`. The report groups orders by code and shows cancelled orders separately. Sales use the original order value after the discount, regardless of later changes to the coupon or a manual price override. They do not measure payments received.
- When the coupon list returns `couponPolicyVersion: 2`, choose a percentage or a fixed USD discount per order and optionally schedule the code. For $20 off for one calendar month, enter the partner and code, select the fixed amount, enter 20 and choose one month. Times use the operator's local timezone. A month ending on a missing day ends on the last day of that month. Leave both dates open for no time limit. Earlier servers retain the percentage form.
- The order page offers codes when availability reports `couponVersion: 1`. A shared `?coupon=CODE` link is remembered in that browser tab only. The backend checks the code again when recording the order. The actual discount cannot exceed the subtotal of priced hardware. Keep `js/shop-prices.js` and the backend's `shop-prices.js` in sync.
- The workspace language selector uses the site's locale inventory and preserves the current route, query and fragment. Per-locale workspace dictionaries contain the translated navigation labels; missing workspace messages still use the English copy.
- Run local hero playback, accessibility presentation and niche rendering/link contracts with `npm run test:presentation`. These use deterministic fixtures and headless Chrome; they do not deploy or validate physical mobile devices. The style and template checks compare today's files with the commit named in `scripts/fixtures/presentation-20261226.json`, both shown in the same browser. After a change made on purpose, add a new dated file beside it with that commit and the reason, and name it in `scripts/lib/presentation-reference.mjs`.

## WiFiGate Invitation Redirect Contract

Both invitation landing routes have local interface copy in all 40 site
languages. The localized UI does not change how invitation links are handled.

`templates/wifigate-link.template.html` treats the encrypted `ep` invitation
payload as opaque and forwards the complete query string to the mobile deep
link. The mobile payload may contain the `ao` user capability (`1` enabled,
`0` disabled, missing means enabled). The website must not decrypt, remove, or
rewrite that field. Legacy verbose query parameters, including `ao`, are also
preserved by the same pass-through behavior.

## WIFIGATE Host V1 portal

Product specifications, dashboard reviews and release notes are maintained outside this public website repository.

Host, Manager and Pay separate the personal workspace from the organization workspace in the menu. In Host and Manager it is a light sidebar that also holds the simulator (example systems) and Help, and becomes a bottom bar with **More** up to 1040px. Pay keeps the 272px navy sidebar. Host and Pay show **My systems** and **My organizations** only to product Admins and Users; organization-only employees start at **Choose organization**. Manager retains its existing personal-access rules. The shared organization picker sits below a divider. Organization navigation, including Host's organization calendar and guest invitation automation API, appears only after selecting an authorized organization. Host and Pay do not select the first membership automatically; an explicit authorized organization URL restores that selection. Returning to a personal view clears the organization selection. Existing organization roles and permissions continue to control available screens and actions. Run `npm run test:workspace-navigation` to verify the shared navigation, organization switching, permission boundaries and responsive layouts.

Host, Pay and Manager share the operational layout in `css/workspace-operations.css`, imported by `css/dashboard-header.css` and scoped to those three products. Host and Manager also share one workspace look: `css/manager-site-theme.css` with `css/manager-systems.css`, `css/manager-organizations.css` and `css/manager-dialogs.css`. Host loads `css/host-manager-theme.css` after them for its own blue and the few places where its markup differs, and `scripts/host-manager-parity-browser.test.mjs` compares the two pages. A change to either look belongs in the shared sheets, so both products get it. The founders' preview of a product as a regular user (`/dashboard/?preview=manager`, `?preview=host`) loads the sheets of that product's page from the lists in `js/founder-preview-styles.js`; `scripts/founder-preview-styles.test.mjs` fails when a page gets a sheet or a version that its list lacks. The shared design uses Manrope with system fallbacks, a white header, a pale slate canvas and restrained borders for forms, tables and calendar rows. Product accents are blue for Host and Manager, each its own shade, and green for Pay. The header keeps the product pill, language control and account menu; Host also has the join-organization bell. In Pay, navigation below 850px is a compact inline area with a horizontally scrollable organization menu. Logical CSS properties mirror everything in Hebrew except the Host | Pay | Manager order. Copy is Hebrew-first; ⓘ tooltips replace hint text. The ⓘ bubbles, the product list, the organization list and the account menu are fixed floating panels (`js/popover.js`) placed inside the viewport in both directions; only the script opens an ⓘ (hover, tap or keyboard focus; Escape, leaving or a second tap closes it). A name keeps its own direction inside a `<bdi>` while its line keeps the page direction and alignment. Hebrew text stops at weight 700 through `--weight-heavy`: Manrope has no Hebrew letters, and heavier system fallbacks draw a serif. The product pill sits at the top centre at every width on the picker, Pay, Manager and Host. Do not reduce permissions to simplify the interface.

The retained backdrop assets `assets/img/host-backdrop.svg` and `assets/img/dashboard-backdrop.svg` come from `scripts/generate-host-backdrop.mjs` and `scripts/generate-dashboard-backdrop.mjs`. Both use the shared helpers in `scripts/lib/network-backdrop.mjs` and are deterministic. The current Host, Pay and Manager workspaces use the shared plain slate canvas.

Overview's Admins, Users and Organizations are clickable directory tabs with count badges. A routine window-focus access check preserves the current screen and unfinished input when access is unchanged. Changed roles/MFA states trigger a fresh dashboard load; revoked access still clears the workspace, and failed verification shows a retry state. This is not a replacement for backend authorization.

For UI verification, run `npm run test:dashboard` and `npm run test:platform` (set `WIFIGATE_BROWSER_CHANNEL=msedge` when using Edge). Optional `WIFIGATE_SCREENSHOT_DIR` saves fixture-only visual review captures outside the repository. Rebuild the dashboard bundles and Overview entry document with `npm run build:api` after JavaScript or entry-page changes. `npm run test:dashboard` fails while `js/api/index.js`, `js/host-dashboard.bundle.js`, `js/platform-dashboard.bundle.js` or the Overview copy differ from their sources (`scripts/bundles-current.test.mjs`; the build options live in `scripts/lib/bundles.mjs`).

This repository is the frontend; `C:/wifigate_backend` is the authoritative backend. The shared sign-in pages are `/login/` (English) and `/he/login/` (Hebrew, RTL). Language comes from the URL and is not persisted. Google/Apple authentication, redirect fallback, session restoration and TOTP challenges call read-only `GET /api/v1/platform/me`; signing in does not create Host access or a Host profile.

`/dashboard/` always displays the Host | Pay | Manager picker, including when only one product is active. Each tile uses its server state: `active`, `pending`, `no-plan`, `blocked`, `mfa-required`, or `unavailable`. Product outages do not disable other tiles. A platform outage hides the tiles and offers retry while retaining Firebase authentication. Unenrolled administrators can enroll and verify TOTP directly from this picker. Optional authenticator setup is available for verified users.

`/dashboard/host/` decides access from `GET /api/v1/platform/me` alone. `products.host.role` is the Host plan role: `admin` (the WIFIGATE operator) or `user` (a paying customer) holds a plan and sees My systems and My organizations; `null` is an organization member, who reaches Choose organization without those personal navigation items. A `pending` Host state (an invitation and nothing else) opens Host with only the join-organization view, and the picker's Host tile offers Open. Every other state returns to the picker, which explains it and holds authenticator setup. `/dashboard/pay/` renders personal systems and organizations for `personalRole: admin|user`, and the organization chooser for members without personal access. A selected organization exposes only its authorized systems and tariffs. Personal Pay access does not create a subscription or enable payment collection. `/dashboard/manager/` renders the Manager workspace; `/pay/` and `/manager/` remain aliases. Manager keeps personal and organization workspaces separate from the main Platform management console. A platform role alone does not open a customer gate session. The product pill lists all three products and disables the ones that can't open, with an ⓘ that says why. Host organizations and memberships come from the authorized Host APIs; `/api/v1/me/...` routes go through the same portal adapter, and `403 HOST_PLAN_REQUIRED` refuses only that action. `403 SUBSCRIPTION_UNAVAILABLE` (an organization whose service is paused) refuses only that change, on any route. So do `403 OWNER_REQUIRED` (an API key change by an admin) and `403 SLO_OWNER_UNAVAILABLE` (a responsible member who cannot own the service targets). Every 403 on `POST /api/v1/auth/invitations/:id/accept` except `PORTAL_ACCESS_DENIED` stays in the join view, which says why (for example `INVITER_ACCESS_DENIED`: the owner who asked is no longer active).

Relative `next` links support the existing `/dashboard/host/`, `/dashboard/host/overview/`, `/dashboard/pay/` and `/dashboard/manager/` pages, including their query and fragment. External URLs, encoded path separators, traversal and unimplemented nested routes are discarded. A supported link resumes only if the server reports the product active; Legacy Overview links redirect to the shared console, which requires global WIFIGATE administrator authorization and verified TOTP. Nested domain pages such as `/dashboard/pay/transactions/1` remain unavailable until those screens and routes are implemented; sign-in falls back to the picker. Sessions use Firebase tab persistence and end after 30 idle minutes or HTTP401. Access-denial403 clears the current workspace and returns to the picker for fresh states. Recent-authentication errors preserve the action's recovery message; resource-specific rejections remain in their action view, and revoked support approval clears prior diagnostics. Stale organization responses cannot clear a newer workspace. Language, product access, roles and TOTP secrets are never cached in browser storage. The backend remains responsible for authorization on every request.

The Host workspace views are My systems (`?view=my-systems`, the home for Host plan holders), My organizations (`my-organizations`, also for plan holders), Choose organization (`choose-organization`, the home for organization-only members), Organization systems (`systems`, after organization selection), Organization calendar (`calendar`), Bookings (`bookings`), Activity (`activity`), Connect (`connect`) and Settings (`settings` with `?tab=organization|team|billing|support|account`), plus the join-organization view behind the bell. Legacy Platform links (`/dashboard/host/overview/`) redirect to `/dashboard/platform/?product=host`. Old view ids stay working links (`reservations`, `operations`, `integrations`, `automation`, `api-keys`, `team`, `billing`, `support`, `organization`, `account`, `properties`). Which views exist comes from the Host plan and the selected organization's `workspace.permissions`, never from role names; a view that is never allowed is not shown. Selected views survive refresh and browser history. The join view needs no organization membership. Calendar has one row per active system selected for the organization calendar (`calendarEnabled !== false`), in the organization's time zone (`POST …/reservations/time-zone/resolve` with no property), with week, two-week and month ranges and filters by system and booking state. The default range fits two weeks where space permits, otherwise one week; narrow layouts use an agenda. Existing systems without the flag remain visible, while newly linked systems start excluded. Exclusion changes calendar visibility only: bookings remain available, a notice identifies bookings on excluded systems, and a temporary checkbox reveals those systems. Bookings lists the organization's bookings in Today, Upcoming, Past and Cancelled tabs with a search; a booking made before systems (no `systemId`) shows `—` for its system; one that holds several systems is never edited or linked, but Cancel closes it on the first system it holds. The booking sheet (`+ Booking`, an empty calendar day, or a system card's Create guest link) asks for the system, the guest's name, a phone with a country picker (sent as E.164) and the arrival and departure (15:00 and 12:00), with More details collapsed; Create guest link sends the confirmed booking, issues its access and reveals its link (three requests, each with its own Idempotency-Key) and the sheet becomes the link card (Copy, WhatsApp to the guest's number, QR). Save without link keeps a draft. A time that happens twice on a clock-change night asks which one. Viewers read; staff, admins and owners book. My systems lists the plan holder's own systems (added from the WIFIGATE app) with their organization badge or "Not linked"; from there a system is linked to an organization where the person is an owner or admin, unlinked, or removed while it is not linked (`POST /api/v1/me/systems/:id/link|unlink|remove` with an Idempotency-Key and the recent sign-in retry). Organization systems lists the selected organization's active systems and where each came from; owners and admins (`systems:write`) change calendar inclusion, change an icon (31 SVG icons) or remove one; whoever books (staff and up) gets Create guest link on each card; viewers only see them. While an organization's service is paused, Create guest link, Change icon and its place in the Link dialog are disabled with an ⓘ; Remove stays open, as in the backend, so the organization can still free its gates. An unlink or removal that upcoming bookings still use is refused with their count and a way to that organization's Bookings (for an organization the person no longer belongs to, who can move them instead); the red button then leaves the dialog. If My systems cannot be read, the screen says so in one sentence with one action and still shows the examples. Systems are added and renamed only in the WIFIGATE app; the website has no key entry, rotation or transfer. Three example systems (`js/host-example-systems.js`) are shown to everyone who reaches Host, in My systems for plan holders and in an Examples group on Organization systems for everyone else; they cannot be removed and never reach the API, a calendar or a booking, and linking one only changes its own badge in this browser (`localStorage`, keyed by a SHA-256 of the uid). Try it (`js/host-try-it.js`) shows how a guest link is made by hand, from a booking system or after a payment, entirely in the browser with no request; requests for a developer carry placeholders, never keys. Its link is a demo link (`https://wifigate.io/wifigate-api/?ep=v1.demo_…` with only the example and the stay), for which the invitation page shows a preview and never opens the app. Screens load on demand with isolated retries; an Operations outage cannot remove Calendar, and Billing does not depend on Operations. Organization/session changes discard cached references and late responses. The backend remains authoritative for live membership, role, MFA, service entitlement, version conflicts, overlap prevention and retry safety. Billing statements are internal drafts, not payments or issued tax invoices.

Booking sheets keep their heading and buttons visible while the fields, More details and guest links scroll. The same form validation, current-version checks and idempotency apply to the footer's associated submit button. Browser regressions verify both scroll boundaries in English and Hebrew, including 320px screens. Calendar accessible labels, booking lists and team invitation expiry use the selected interface language and the organization's time zone or UTC; user-entered names and API enum values remain intact.

Billing statuses, organization settings, support approvals and operational access/key expiry follow the selected interface language. Operational timestamps use UTC independently of the browser timezone; booking dates use the organization's time zone. Missing or corrupt dates display an unavailable state. Reloading a subscription discards the previous revision immediately, and a failed or abandoned reload cannot enable a stale change. Billing failures distinguish missing verified history, an open month, version conflicts and authenticator requirements instead of reporting every failure as a generic error.

Host administrator sign-in dates also follow the selected interface language and explicitly identify UTC. Access-change confirmation buttons use complete translated phrases in Hebrew; opening and canceling these reviews does not change access.

The private backend project maintains the authentication contract and setup requirements. The backend implements authorization/MFA fields, access lifecycle, and tenant endpoints under `/api/v1/organizations`; its README is the complete endpoint registry. Missing authorization fields fail closed.

### Host administration

Verified WIFIGATE administrators enter Host administration through `/dashboard/platform/?product=host`; legacy `/dashboard/host/overview/` links redirect there. The Host administration modules provide counts, paginated searchable directories, add admin/user with optional organization invitation, per-product membership details, owner-email organization creation and member invitations/removal. Role badges use fixed colors and keyboard-accessible explanations. Self access and the last active administrator are protected; the server also protects the last organization owner.

New organizations remain pending until the designated owner accepts with an authenticator. Recipients can start enrollment from their invitation, then accept after fresh verification. Expired initial owner invitations can be renewed. These are dashboard invitations; no email is sent automatically.

If an owner's team invitation creation or cancellation receives `RECENT_TOTP_REQUIRED`, the interface requests genuine provider/TOTP reauthentication and retries the same immutable request with its original idempotency key. Input remains locked during authentication; a changed organization or closed view prevents the deferred retry. Calendar and list entries for erased guest details display a localized privacy placeholder without translating user-entered guest names.

Remove organization archives it and retains history. The confirmation shows affected records and gates, requires the exact name and fresh MFA, and refuses archival while any of its systems still holds a gate (remove those systems first). Every mutation carries an idempotency key and the current version where required; stale views clear on account/access changes.

A missing `/api/v1/platform/me` (404), an authorization failure or an outage keeps every dashboard closed; there is no other access endpoint. Full Overview functionality requires the matching backend's `/api/v1/admin/overview`, `/people`, `/organizations` and organization archive endpoints. Deploy the backend/indexes before this rebuilt frontend; the backend README and OpenAPI define the complete contracts.

`npm run test:api` covers the access contract and strict paths. `npm run test:platform` covers actual dashboard entry and admin desktop/mobile confirmation/MFA flows with isolated fixtures; the backend emulator suite verifies persistence, ownership and retained history. Real production providers and hardware still require release acceptance.

### Calendar workspace

The reference image belongs to the specification; the dashboard renders interactive calendar elements instead of an image. Tenant management uses the authenticated API adapter in `api/host/portal-request.ts`; no product data is read directly from Firestore. The Host emulator suite exercises the actual portal against Firestore for the organization, systems, bookings and team at desktop and mobile widths.

### Configuration and build

Public Firebase Web configuration is in js/firebase-config.js (eats-wifigate). The backend must verify tokens for that same project. Enable Google and Apple in Firebase, authorize the site domains, and configure Apple's Web Services ID and Firebase handler return URL. Apple private keys belong in Firebase/server configuration, never in this repository's browser code.

TOTP requires Firebase Authentication with Identity Platform and project-level TOTP activation. The UI generates QR codes locally with a vendored MIT QR encoder; no setup secret goes to a QR service, application API, browser storage, or logs. There is no public role assignment or MFA recovery endpoint in the frontend.

Axios endpoints live in api/auth/ and share api/api.ts. After editing portal source, run npm run build:api to regenerate js/api/index.js, js/host-dashboard.bundle.js (/dashboard/host/) and js/platform-dashboard.bundle.js (the /dashboard/ picker, /dashboard/pay/ and /dashboard/manager/). Each page loads one versioned bundle to avoid stale module mixtures; bump its ?v= when it changes; public Host configuration remains an external runtime module for isolated emulator overrides. npm run dev performs that build and serves the normal site on port 8000; it is not needed for each edit.

The canonical production API is `https://api.wifigate.io`. All local API clients use `http://127.0.0.1:8001` when the site runs on port 8000; staging 8100 uses API 8101. Configuration lives in `js/host-api-config.js`. CORS must allow the exact frontend origin and the required GET/PUT/POST/DELETE methods, with Authorization, Content-Type and Idempotency-Key headers. The application does not send a Cache-Control request header.

The sign-in pages and the signed-in workspaces (`/dashboard/` and its Host, Pay, Manager, Platform and Reservations pages, `/pay/point/`) carry a Content Security Policy as a `<meta http-equiv>` right after `<meta charset>`, because GitHub Pages cannot send headers. The policy and the origins it admits live in `scripts/lib/content-security-policy.mjs`: scripts only from the site, the Firebase SDK, reCAPTCHA Enterprise, the Firebase Auth popup helper and Google Analytics; connections only to the WIFIGATE, Manager (Cloud Run and `manager.wifigate.io`) and relay hosts, Firebase Auth/App Check and Analytics. The workspace documents hold the policy verbatim (the build copies it into the derived pages); `scripts/login-pages.mjs` writes it into every sign-in page with the hash of the page's one inline script, never `'unsafe-inline'` for scripts. Styles allow `'unsafe-inline'` for the loaders' `<style>` blocks. A new API, relay or third-party origin must be added there and to the documents; `node --test scripts/content-security-policy.test.mjs` (also in `npm run test:login`) checks every page and loads them in headless Chrome without violations. `scripts/serve.mjs` adds the local APIs and Auth Emulator only on ports 8000 and 8100. A meta policy ignores `frame-ancestors`, so these pages are still not protected against framing (clickjacking).

### Manager workspace administration

Manager displays the signed-in email and verified Manager role(s) in its account
card. Platform Manager admins have an Overview and separate customer, platform
admin, organization administrator and organization directories. Organizations are
shown as columns with their owner, administrator appointments and active linked
system count. Mutations use server authorization, recent authentication and
confirmation for revocation/archive; archived organizations retain history and
other product entitlements. The directory uses bounded pages.

**Delete organization** is on each organization the person owns: in its row in
My systems, on its card in My organizations and, for operators, in the
organization directory. An organization admin, staff member or viewer does not
see it, and the No organization row never has it. The page first reads the
organization's current name, version and counts. While it holds systems, or
people besides its owner, a dialog says what to unlink or remove and opens that
screen; otherwise a dialog names the organization, says what goes and that it
cannot be undone. `POST /api/v1/manager/organizations/:orgId/archive` decides
again. Host shows the same rows without this action: a Host organization's owner
may not delete it. Tests: `scripts/manager-delete-organization-browser.test.mjs`.

### Moving systems between organizations

In Manager and Host, **My systems** has one row for each organization and a **No
organization** row, and a system is in one organization at most. Dragging its
card to another row (`js/my-systems-drag.js`) moves it: with a mouse at once,
on a touch screen after a long press, so that a swipe still scrolls. Dropping it
does not move anything yet. It opens one confirmation with the system, where it
is and where it goes. Cancelling, Escape, a refusal or dropping it on its own row
leaves the card where it was. For the keyboard and screen readers, the card's
menu has the same moves with a list of the places, through the same
confirmation. A row the person may not add systems to says so and takes no
drop, and example systems are not dragged.

Taking a system out of a Manager organization removes the gate's Wi-Fi networks
until Wi-Fi is set up again beside it, so that confirmation says so; assigning a
system that is in no organization does not touch its Wi-Fi and has no warning.
Manager sends one `assign` request. A Host system that is already linked must be
unlinked before it can be linked again, so its move is two requests in one
dialog; when the second fails, the dialog says that the system is in no
organization now and tries only the link again. Pay shows the same rows without
dragging.

The Manager sidebar ends with **Help**: **How do I add a system?** and **How do I
assign a system to an organization?** open in dialogs. An organization's own page
shows no examples and no guides. Tests:
`scripts/manager-move-system-browser.test.mjs`,
`scripts/host-move-system-browser.test.mjs` and
`scripts/manager-setup-guide-browser.test.mjs`.

### Manager deployment configuration

All authenticated website API requests now attach App Check through the shared
`authenticatedRequest` boundary, including product identity, Host administration,
organization operations, CSV exports, account deletion and Manager. Callers
cannot substitute the integrity header. An absent configuration or malformed
token fails before an API request is sent. The backend independently enforces
integrity as well as identity, permissions and browser MFA. Publish this client
before deploying the corresponding Host server enforcement.

Manager requests use the dedicated API in `js/manager-api-config.js`; Host and
shared account identity retain `js/host-api-config.js`. The currently deployed
Manager API uses the isolated `wifigate-manager-staging` database documented in
the backend's `docs/manager-staging.md`. Pointing the website at this deployment
does not migrate Host data or constitute production acceptance of Manager.
Local ports 8000 and 8100 retain their local API overrides.

The site's Firebase Web App must have a registered reCAPTCHA Enterprise App
Check provider with an allowed website domain, and its public key must be set
as `firebaseConfig.appCheckSiteKey`. An empty key fails closed. Manager also
requires the matching UID-bound access record in its own metadata database;
the main product picker uses the primary database. A role in just one database
does not provision the other. Browser TOTP remains required in both services.

### Checks

V10 pins Firebase CLI 15.33.0 and scopes its Chokidar dependency to 4.0.3 and complete Pub/Sub dependency to 6.2.0. This removes the previously reported development watcher/OpenTelemetry advisory paths. Chokidar 4 supports explicit files/directories rather than glob expansion; this site's isolated Auth staging workflow is verified. These tools are not shipped in the browser bundles. Full `npm audit --audit-level=moderate` now gates CI; recheck at release. The compatibility decision is in backend `docs/decisions/0006-v10-operational-evidence.md`.

- npm run test:api: TypeScript build and access/API unit tests.
- npm run test:platform: isolated browser checks for bilingual login, product states, MFA, redirects, idle expiry and401/403 cleanup; no cloud credentials or production data.
- npm run test:staging: Auth Emulator token/API tests, mock Google/Apple browser flows, and isolated browser fixtures for TOTP enrollment/challenges/approval.
- npm run test:health: isolated desktop/mobile Service health, freshness/error states, role restrictions and late-response fencing.
- node scripts/host-portal-browser.test.mjs: browser fixtures (Host sign-in, the Platform page, owner team invitations) against the site on port 8100, or on WIFIGATE_SITE_ORIGIN; no emulator required. npm run test:staging runs it last; npm run test:dashboard runs it through scripts/host-portal-fixtures.test.mjs, which starts the static site on a free port.

Staging is entirely local. Approved user fixtures: owner@grandplaza.test and member@grandplaza.test. admin@wifigate.test is an admin without TOTP and must remain in enrollment. pending@wifigate.test is pending; other emails are denied. These names are fixtures, not a production allowlist.

The Auth Emulator does not provide a production TOTP acceptance test. The fixture suite exercises SDK call ordering, invalid codes, admin enrollment and verified-session gates, optional user enrollment, revoked access, error states, logout, and responsive My systems workspace rendering. Real Google/Apple configuration, production backend authorization, real authenticator enrollment, and real organization onboarding require production acceptance before release.
# Host automation controls

Connect → Automatic guest links holds one policy per organization (`GET/PUT …/automation/policy`): on or off, minutes before arrival and after leaving, and whether the link is only made or also sent through the booking system (its delivery ids sit under For your developer). The policy loads with the screen, so a save carries its current version. Staff can view bounded job status and audit-reason retries for failed/paused jobs. The page displays delivery receipt identifiers and the offline expiry warning, without listing private links or guest details in operational rows. All actions use the live Host authorization and idempotency contracts.

Sensitive API-key, support-approval and billing writes resume after genuine provider/authenticator reauthentication when the server reports an expired recent-identity window. The retry keeps the reviewed request body and idempotency key, refreshes the Firebase token and stops if the workspace changes. Permission denials never trigger automatic retries; canceled verification and repeated stale-identity errors return control to the user. `npm run test:dashboard` exercises these forms in both languages, including edits and double clicks during verification and abandoned organizations.

Calendar reservation cards span local calendar dates. Same-day turnover cards occupy separate lanes; midnight departure remains exclusive. On narrow screens the calendar uses an agenda without expanding the page. `npm run test:dashboard` checks this workspace with isolated data and a headless Chrome browser; `npm run test:api` covers clipping, overlapping visual spans and DST boundaries. The document image remains a design reference. The dashboard contains no static calendar placeholder.

## Platform management

The main dashboard shows only a floating Platform management shortcut for a verified WIFIGATE admin with current TOTP: bottom right in Hebrew, bottom left in English. It opens the separate `/dashboard/platform/` page and preserves language; the personal profile makes no directory requests. The dedicated page has a dashboard return link, summary counts, product navigation and collapsed keyboard-accessible account cards with monthly estimates. It separates WIFIGATE Admins and Users, deduplicates provisioned emails, lists product states, Host pricing tiers, billable physical gates and monthly estimates. The For Business links lead to Host, Pay and Manager. Product filters scope the shared directory to Host, Pay or Manager while preserving backend authorization; a product administrator role alone does not grant access to the global console.

`GET /api/v1/platform/directory` validates all authority on the backend, pages 10 accounts at a time, and supports product/role filters. A product admin cannot use a product view to read other products. Counts include provisioned pending/blocked records and are not a count of paying subscribers. Financials reuse owned-inventory estimates before tax; missing data is shown as unavailable and Pay does not invent a payment or revenue feed. No payment is collected by these views.

Global platform management also shows **Total monthly revenue (estimate)** for every matching account via `/api/v1/platform/directory/financials`, independent of pagination. Host/Manager ownership estimates are summed by currency before tax; Pay and actual collections are excluded. Missing data shows an explicitly partial known amount, not a full/zero total. Blocked/pending/no-plan products do not hide another active product's amount in a collapsed user card (blocked Host + Manager USD 2.49 stays USD 2.49).

The global-only **Invite a person** dialog selects product/email and, for Pay, either personal Pay User access or organization membership. Only organization membership requires an eligible organization, loaded from `/api/v1/platform/directory/organizations`. It creates/restores user access through `POST /api/v1/platform/directory/access` and offers a login link for manual sharing; it sends no email. Manager/Pay require an existing verified account; personal Pay access grants the User entitlement without billing changes, while a new Pay organization membership receives viewer access. **Remove product access** appears within the user card and opens an explicit email/product confirmation. Pay offers removal of personal access alone or all Pay access, including organizations; personal removal preserves organization membership. Other products are unaffected. Account/data/other products are retained, administrators/self/last Pay owner are protected server-side. Mutations require fresh sign-in (five minutes), TOTP, global admin and a retry-stable Idempotency-Key. Dialogs trap focus natively, restore focus when possible and clear on session/navigation changes. Financial and directory request generations ignore stale responses.

Manager keeps personal systems and organizations at `/dashboard/manager/`. Platform administration opens from the main WIFIGATE dashboard at `/dashboard/platform/`; Manager has no separate floating administration shortcut. Legacy `/dashboard/manager/platform/` links redirect to `/dashboard/platform/?product=manager`, preserving Hebrew when selected. Host Overview and Pay platform links also redirect to their product scope in the shared console. Organization appointments remain available inside the relevant organization. Existing backend authorization still applies; a product admin gains no global role.

Manager API reads, page loads, identity verification, gate reads/actions and import/export expose visible progress, `aria-busy` and temporary placeholders. Buttons/forms prevent duplicate submission; failed reads offer a reload without replaying writes. A view generation fences late responses/errors. The gate panel distinguishes waiting (up to about 90 seconds plus connection setup), secure verification, active connection and failure, with cancellation and explicit reconnection. Success requires the real connection response; gate actions are never replayed automatically. Dialog saves show local progress, retain input after failure and block dismissal while submitting; navigation/session cleanup still cancels the dialog. Keyboard focus, RTL/LTR and reduced motion are supported. `npm run test:manager` includes the experience regressions with isolated APIs/connections; these do not assert physical gate acceptance.

Verification: `node --test scripts/platform-admin-directory-browser.test.mjs` covers Hebrew phone layout, hidden access for non-admin/unverified sessions, counts, pagination, filters and Pay scoping. Optional `WIFIGATE_ADMIN_SCREENSHOT` saves a fixture screenshot (sample data, not production users).

## Social Media dashboard and Threads

The [founder dashboard](dashboard/social-media/index.html) checks server availability before showing the composer. Threads requires independent consent for `@wifigate.io`. Its [callback](dashboard/social-media/threads-callback/index.html) uses a short-lived, same-origin channel to return an authorization code to the tab that requested it. The backend verifies the account. A Meta or Instagram connection alone cannot authorize Threads.

When Threads is available, the composer starts with no accounts selected. Select each destination explicitly and review the accounts before approving. A connected account with publishing disabled supports saving only. Live dispatch and scheduling require every selected destination to be ready. History shows each result separately and offers retry only for a failed destination.

For Threads, choose one JPEG or PNG up to 8 MB or one MP4 up to 1 GB and five minutes. The optional caption supports 500 characters and at most five distinct links. Emoji count by UTF-8 size. The dashboard also respects any tighter limits returned by the service.

To exercise connection, upload, retry and scheduling against local fakes, run `node --test --test-name-pattern="Threads" scripts/social-composer.test.mjs scripts/social-media-browser.test.mjs`.

### TikTok drafts, content checks and Instagram rows

TikTok sends a video to the brand account's inbox as a draft, and a person finishes the post in the TikTok app. Consent uses its own [callback](dashboard/social-media/tiktok-callback/index.html) and is separate from the other networks. The tile stays unavailable until the server offers TikTok delivery and the account is connected.

Before approval the composer reads the video's length and dimensions and explains any limit a selected network would exceed. It requires an answer about AI-generated content and offers the version's language, separate text for each network and an Instagram cover frame. History links to published posts and can release a scheduled post that was never sent.

When availability includes `rowsEnabled: true`, founders can publish three approved videos as one Instagram row with English in the middle. The server stops the row on any failure and waits for a decision to continue or cancel.

These parts are covered by `npm run test:social-media` with simulated providers.

### YouTube tutorial queue

When Social Media availability includes `tutorialQueueEnabled: true`, founders can inspect the shared queue in [Social Media](dashboard/social-media/index.html). **Refresh** reads `GET /api/v1/social-media/tutorials`. **Pause queue** and **Resume queue** send `PUT` to that path with the requested `enabled` state and the last observed `version`. If the request fails, the dashboard checks the server state before another decision. A connected channel that needs playlist permission offers **Authorize playlists** through Google.

The server handles publication independently of the browser. The daily count uses Israel time and the limit of ten applies across all languages combined. Uploaded and linked counts cover queued videos only. A video can be uploaded before its playlist and homepage link are ready. Check the server configuration, video files or channel permissions indicated by the queue before enabling it.

The [static tutorial catalog](scripts/homepage-tutorials.mjs) supplies six cards per homepage, with English fallback per missing episode. After deploying the public catalog endpoint, set `homeTutorialsEnabled` to `true` in [the API configuration](js/host-api-config.js) and publish that file. This switch needs no locale rebuild. The browser then reads `GET /api/v1/tutorials/:language` without credentials and updates only published episodes matching the full page language, including `pt-BR`, `zh-Hans` and `zh-Hant`. Missing, invalid or unavailable results leave the static links intact. Turning the switch off restores static behavior independently of queue publication.

Run `npm run build:api` and `npm run build:locales` when changing the client or generated pages. Run `node --test scripts/homepage-tutorials.test.mjs scripts/tutorial-queue-browser.test.mjs` to check the catalog, rollout switch, founder controls and consent with local fixtures.

## Roles & access (Host, Pay, Manager)

`js/role-guide.js` with `css/role-guide.css` is the single explanation of the WIFIGATE For Business role hierarchy, in English and Hebrew. Personal product access and organization membership are separate. Host and Manager retain their **platform plan** roles: **Admin** (billing-exempt WIFIGATE operator) or **User** (the subscribing customer). Pay **Admin** and **User** provide personal product access; a platform administrator assigns Pay User access without creating a subscription or changing billing. Each product separately assigns an **organization role** per organization: **owner**, **admin**, **staff** or **viewer** (free; membership does not grant personal product access, and billing is never an organization permission).

- Every dashboard header (profile, Platform management, Host, Pay, Manager) has a **Roles & access** button that opens the guide: personal product and organization roles with full names (for example "WIFIGATE Pay Organization Staff"), the applicable billing distinction, and a per-product permission matrix. The viewer's own plan and organization role are highlighted.
- Inside an organization (Host, Pay, Manager) a **Your role in this organization** card names the role and lists what it can and cannot do; the current organization role is exposed as `body[data-organization-role]` for the guide.
- Platform management opens with an overview of the console (people and plans, organizations, subscriptions) and its boundary: it never opens an organization's own data.
- In a Manager organization (owner's decision of 2026-12-25) admins and staff run it with the owner: they open and operate its gates remotely, Wi-Fi setup and guest links included, invite and remove people, and add, assign and remove its systems, which stay in the owner's account. Staff give and take away only the staff and viewer roles. Only the owner and admins change the name and logo and see factory reset, the QR Code label and the gate's own administrators, and only the owner deletes the organization. Viewers look without changing anything.
- The Manager pages follow the `permissions` the API returns for each organization: `managePeople` and `grantableRoles`, `manageLogo`, `manageSystems`, `operateGates` and `openWorkspace`, and `administerGates`. An API from before that decision does not send `manageSystems`, and then only the owner manages systems, as before. The API refuses staff the QR Code label. The gate refuses them the rest when its software supports grant V2: the page passes the signed grant to the gate unchanged and shows a message when the gate refuses a command (`FORBIDDEN`). On a gate with older software factory reset and the gate's administrators are only hidden from them.
- **My systems** of an admin or staff member also lists the systems of the organizations whose systems the role manages, each in its organization's row. A system moves only between organizations of the same owner. Taken out of its organization it returns to the owner and leaves the member's list, and the confirmation says so. Test: `scripts/manager-role-permissions-browser.test.mjs`.
- Manager organization people are shown as admins, staff and viewers. Invitations send `organization-admin`/`organization-user` for admin/staff (accepted by every API version) and `viewer` for viewers (requires the shared-role backend).
