# Owner workflow: source cleanup, 30 October 2026

Keep only local and remote `main` and `develop` and one canonical checkout at
`C:\eats-systems-tech.github.io`. Do not create additional branches or worktrees
unless the owner changes this direction. Preserve recoverable backups before
removing old refs or checkouts.

Finish independent source replacement before new software or physical-device
acceptance. The owner deferred those tests in this phase. Preserve product
behavior, translations, identifiers, configuration and third-party provenance;
deferred acceptance is not PASS. Git history and historical evidence remain
preserved. Runtime deployments outside the requested Git synchronization remain
separate actions.

## Feature and requirement documentation (code freeze)

Before creating or editing GitHub issues, read this file and
`docs/FEATURE_REQUIREMENTS_AGENT.md`. This repository covers the public WIFIGATE
website and its browser-based Host, Pay, Manager, Platform and related pages;
the mobile app, firmware and backend belong to separate repositories. Document
only behavior supported by current source or an identified specification.
Never invent a capability, QA result, or new development task. Keep current
behavior, open decisions and proposed changes distinct.

Use Feature for one independently testable user outcome, Requirement for its
end-to-end journey, Task for a technical map of existing code, and Bug only for
an observed defect. Assign issues to `OrielAharon` and use the matching native
GitHub issue Type. Link the Requirement and Task as native sub-issues of their
Feature and cross-link them in the bodies. Keep Feature and Requirement open for
QA; a checked documentation Task may close as completed. QA writes test cases
and results in its own repository using the Requirement URL. Documentary
readiness is not functional QA approval or release acceptance.

Use the existing `main` and `develop` branches only; do not create a worktree
or extra branch. Preserve the source-cleanup and deferred-acceptance direction
above. Work in the canonical checkout at `C:\eats-systems-tech.github.io`,
review the diff, run document/link validation, and sync to `main` only for the
requested documentation workflow. Do not deploy runtime changes as part of it.

## Owner decision: WIFIGATE Host page and shop offer hidden (1–2 December 2026)

The owner asked to hide the WIFIGATE Host marketing page
(`/wifigate-host/`) and the Host offer in the shop until the Host work is finished.
`js/hidden-pages.js` lists hidden page keys, and both the site builder and the
dashboard bundle read it. While a key is listed, the page and its old aliases
redirect to each locale's home page, and no menu, page, shop card, dashboard
link, 404 page, `llms.txt` or sitemap entry leads to it. The same Host key
also hides the catalog card and the Host option on both shop product pages.
On 3 December 2026 the owner asked to hide the homepage Host plan card too, in
every language: while the key is listed the homepage shows WIFIGATE Manager
alone.
To restore the marketing page and the shop offer, remove the key, run
`npm run build:locales` and `npm run build:api`, and give the rebuilt
dashboard bundle a new `?v=`. The mobile app hides its own link to the page
with a separate switch (`HOST_WEBSITE_PAGE_PUBLISHED` in the app's
`ProfileHostModal.tsx`). Turn it back on in the app's next build as well.
