import { hostText, hostLanguage } from "./host-locale.js";
import { node } from "./host-ui.js";
import { presentManagerExamples } from "./manager-presentation.js";
import { workspaceText } from "./workspace-copy.js";
import {
  exampleSystems,
  readExampleLinks,
  setExampleLink,
} from "./host-example-systems.js";
import {
  systemCard,
  systemGrid,
  organizationBadge,
  notLinkedBadge,
  action,
  openSystemDialog,
  organizationChoices,
} from "./host-system-cards.js";
import { openTryIt } from "./host-try-it.js";

// Example systems, a page of its own from the menu's simulator, for everyone
// who reaches the dashboard, with or without a Host plan. It uses the same
// system cards as Manager and real Host systems. They cannot be removed.
// "Open workspace" opens the simulator. Each example carries its link badge
// ("Not linked" or an organization) and "Link to organization" / "Unlink",
// which only change that badge in this browser (any organization the person
// belongs to). Nothing about it ever reaches the server, a calendar or a
// booking.
export async function renderExamples(
  panel,
  { user, organizations = [], isCurrent },
) {
  const view = node("section", undefined, { class: "manager-view systems-view" });
  const group = node("section", undefined, { "data-examples": "" });
  const holder = systemGrid([]);
  holder.classList.add("manager-example-grid");
  group.append(holder);
  view.append(group);
  presentManagerExamples({
    view,
    section: group,
    language: hostLanguage,
    product: "Host",
  });
  panel.append(view);
  let links = await readExampleLinks(user.uid);
  if (!isCurrent?.()) return;
  const known = (link) =>
    link && organizations.find((organization) => organization.id === link.id);

  const render = (focus) => {
    holder.replaceChildren(
      ...exampleSystems.map((example) => {
          const linked = known(links[example.id]);
          const actions = [
            linked
              ? action(
                  "Unlink",
                  async () => {
                    links = await setExampleLink(user.uid, example.id, null);
                    render({ id: example.id, action: "link" });
                  },
                  { variant: "secondary", name: "unlink" },
                )
              : action(
                  "Link to organization",
                  (button) => link(example, button),
                  {
                    variant: "secondary",
                    name: "link",
                    blocked: organizations.length
                      ? undefined
                      : "Join an organization to try this.",
                  },
                ),
          ];
          return systemCard(example, {
            // The card's own Manager example badge says what it is.
            badges: [
              linked ? organizationBadge(linked.name) : notLinkedBadge(),
            ],
            actions,
            onOpenWorkspace(trigger, controls, badges) {
              const dialog = openTryIt(example, { container: group, trigger });
              const menu = node("details", undefined, {
                class: "manager-system-menu host-example-options",
              });
              const summary = node("summary", "⋯", {
                "aria-label": workspaceText(hostLanguage, "פעולות מערכת", "System actions"),
              });
              const options = node("div", undefined, {
                class: "manager-system-options",
              });
              options.append(...controls);
              for (const button of options.querySelectorAll("button"))
                button.workspaceTrigger = trigger;
              options.addEventListener("click", (event) => {
                if (event.target.closest("button[data-action]:not(:disabled)"))
                  dialog.close();
              }, true);
              menu.append(summary, options);
              const badgeRow = node("p", undefined, {
                class: "system-card__badges host-example-link",
              });
              badgeRow.append(...badges);
              dialog.querySelector(".try-it__header").insertBefore(menu, dialog.querySelector(".try-it__close"));
              dialog.querySelector(".try-it__note").after(badgeRow);
            },
          });
        }),
    );
    if (focus)
      holder
        .querySelector(
          `[data-system-id="${focus.id}"] [data-action="workspace"]`,
        )
        ?.focus();
  };

  function link(example, trigger) {
    openSystemDialog({
      container: group,
      trigger,
      title: hostText("Link {p0} to an organization", { p0: example.name }),
      text: hostText(
        "Only you see this, and only its badge changes. A real system is linked to an organization where you're an owner or admin.",
      ),
      submitLabel: hostText("Link"),
      build: (form) => organizationChoices(form, organizations),
      async submit({ data }) {
        const id = data.get("organizationId");
        const organization = organizations.find((entry) => entry.id === id);
        if (!organization) return false;
        links = await setExampleLink(user.uid, example.id, organization);
        return true;
      },
      onClosed: () => {
        if (group.isConnected)
          render({
            id: example.id,
            action: known(links[example.id]) ? "unlink" : "link",
          });
      },
    });
  }

  render();
}
