# Feature, Requirement, Task and Bug documentation workflow

## Before writing

1. Read `AGENTS.md` and this file before opening or changing any issue.
2. Confirm repository, branch, code-freeze scope, owner, and source of each
   claim. This repository is the WIFIGATE website and browser UI. Backend,
   mobile app, firmware and QA live in separate repositories. A frontend
   request shape does not prove backend acceptance.
3. Inspect existing issues and the coverage inventory. Reuse or update a
   matching issue; do not create duplicates.
4. Verify organization issue Types `Feature`, `Requirement`, `Task` and `Bug`
   are enabled, the assignee is assignable, and New issue shows only the four
   development forms. YAML `type` does not create a Type. Never put security
   exploit details in a public issue. A private reporting link belongs in the
   chooser only after the repository enables that feature; until then contact
   the repository owner privately.

## Research and coverage

Read authored templates, JavaScript and TypeScript, API adapters, permission
checks, routes, locale generation, tests and relevant specifications. Use
generated pages and bundles to confirm output, not as the only evidence. Cover
entry paths, menus, roles, settings, integrations, failure flows, mobile browser
layouts and administration. Record each capability in
`docs/feature-requirements.html` with exact source paths, audit state and issue
URLs. Mark unverified behavior, open decisions and scope limits. Do not infer
Android/iOS app behavior from a website deep link.

Group actions in the same user journey. Create one Feature per independently
testable outcome, irrespective of screens or steps. Start with one Requirement
for the full end-to-end journey. Split only for an independently acceptable
outcome or if one Requirement becomes unusably long. Do not split by field, OS,
API call or error. Give 3–5 observable acceptance criteria, preconditions,
main path, meaningful exceptions, dependencies, regression and precise sources.
Separate **Current behavior**, **Open questions** and **Proposed behavior**.
Proposed behavior requires a project decision and is not a current requirement.

## Issue creation and linking

1. Create the Feature with user value, flow, integrations, affected flows,
   regression reasoning, sources, decisions and child links. Leave it open.
2. Create the Requirement with parent Feature, full journey, 3–5 criteria,
   preconditions, exceptions, dependencies, evidence, regression and decisions.
   Leave it open.
3. Create a Task mapping existing code, scope and constraints, dependencies,
   completion criteria, documentary verification and risks. Code freeze does
   not authorize implementation changes. After checking sources and links,
   close a completed documentation Task as `completed`.
4. Attach Requirement and Task as **native GitHub sub-issues** of the Feature.
   Add reciprocal Markdown links to all three bodies. Verify the hierarchy and
   body links on GitHub.
5. Create a Bug only for a directly observed defect. Capture actual versus
   expected, reproduction, environment/build, sanitized evidence, linked
   Requirement, regression area and suspected component if known. Never invent
   a Bug to cover a hypothetical failure or unperformed QA test.
6. Verify native issue Type and `OrielAharon` assignee on every created issue.

## Handoff and validation

Update the HTML inventory after each issue and regenerate
`docs/qa-requirements.csv`: one row per Requirement with its number, URL,
parent Feature number and covered capability. Check that every source path
exists; each in-scope verified row has Feature/Requirement/Task links; the CSV
agrees with issues; and no user journey is omitted. Run
`node scripts/verify-feature-requirements.mjs` for local document/link checks,
then inspect GitHub Types, assignees, content, state and native sub-issues.
A document check does not establish functional correctness.

QA owns Test Cases and results in its repository and uses the Requirement URL
in “Requirement or specification link.” Do not create QA artifacts here.
The selected `docs/` handoff files are tracked in Git but `_config.yml`
excludes that directory from GitHub Pages; link the GitHub files or use a local
server to view the interactive HTML. Do not claim `wifigate.io/docs/` is live.
Keep the inventory in `docs/` while coverage or linking is incomplete. If the
owner requests `beta-rdy`, state its documentary scope and remaining
functional, integration, provider and device acceptance in the document.
Documentary handoff is neither QA approval nor launch approval.

Review the diff and follow `AGENTS.md` Git restrictions. Report counts of
capabilities, Features, Requirements, Tasks and observed Bugs; document URLs;
checks run; and unresolved gaps or decisions. Never claim a GitHub step done
until it has been observed on GitHub.
