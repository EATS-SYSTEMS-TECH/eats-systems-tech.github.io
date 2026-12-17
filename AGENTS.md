# Owner workflow: source cleanup, 30 October 2026

Keep only local and remote `main` and `develop` and one canonical checkout at
`C:\eats-systems-tech.github.io`. The Git rules are in the Git workflow section
below.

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

Preserve the source-cleanup and deferred-acceptance direction above. Work in
the canonical checkout on `develop`, review the diff, run document/link
validation and follow the Git workflow section below. Do not deploy runtime
changes as part of it.

## Git workflow (owner decisions, consolidated 2026-12-18)

The owner's Git rules for the five WIFIGATE repositories are kept in one place:
the "Git workflow" section of `C:\wifigate_mobile\AGENTS.md` and the
step-by-step guide `C:\wifigate_mobile\docs\WIFIGATE_GIT_SYNC.html` (GitHub:
`EATS-SYSTEMS-TECH/wifigate_mobile`, branch `develop`). They take precedence
over any other Git or branch wording in this repository. For this repository:

- Work and commit on `develop`. At every checkpoint update `main` to the same
  commit, so that `main` equals `develop` locally and on GitHub. Leave the
  checkout on `develop`. Do not create topic branches, worktrees, or copies of
  checkouts or repositories (scratch or backup).
- Every push to `main` publishes the public website immediately through GitHub
  Pages. The owner accepts that and fixes a mistake with another push. Review
  every file that will be published first; a published private file cannot be
  taken back.
- Because every checkpoint publishes, frontend code that needs a backend change
  not yet deployed must work with the deployed backend or stay hidden behind a
  switch until the backend is deployed manually. As part of that review,
  generated site output is committed only after its specification's checks
  pass.
- The `maintenance/IP_*.md` specifications record completed rewrite steps.
  Their wording about keeping `main` or hosting untouched, separate scratch
  directories or copies kept outside the repository describes the former
  candidate workflow and is historical; follow this section instead.
- Pull at the start of work and before every push. The agent performs the
  pull, merge and push and resolves merge conflicts itself, keeping the changes
  of both sides and checking the merged result. When both changes cannot be
  kept, stop and ask the owner. Never force-push, rebase pushed commits or
  discard another person's work.
- Make frequent, coherent commits and push all current task changes, including
  reviewed changes already present when resuming a task. Commits,
  pushes and the branch updates above need no QA PASS, new QA run or further
  publication approval, and a push never establishes QA PASS or release
  approval.
- Review each diff before pushing for secrets and private evidence; credentials,
  personal raw evidence and local-only documents stay out of Git.
- A Git sync never includes firmware flashing, FOTA, store releases or backend
  runtime deployment.
- End each sync with the read-only table from
  `C:\wifigate_mobile\scripts\git-sync-status.ps1`.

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
