import { updateDashboardAccount } from "./dashboard-home-bars.js?v=20261222bars1";
import { createProfileAvatar } from "./profile-avatar.js";
import { renderProfileRoles } from "./profile-roles.js";
import { attachPopover } from "./popover.js";
import { workspaceText } from "./workspace-copy.js";
import { localeQuery } from "./site-locale.js";

// Mounted once per page so authentication refreshes never duplicate listeners.
export function createManagerProfile({
  root,
  language = "en",
  product = "manager",
  locationLabel,
}) {
  if (!root) return;
  const he = language === "he";
  root.innerHTML = `
    <button id="manager-profile-button" class="manager-profile-button dashboard-profile-button" type="button" aria-haspopup="dialog" aria-controls="manager-profile-panel" disabled>
    </button>
    <section id="manager-profile-panel" class="manager-profile-panel dashboard-profile-panel" role="dialog" tabindex="-1" hidden>
      <a class="manager-profile-identity dashboard-profile-identity"><span id="platform-avatar" class="platform-avatar" aria-hidden="true"></span><div><strong id="platform-account" dir="auto"></strong><span id="manager-profile-email" dir="ltr"></span></div></a>
      ${locationLabel ? `
      <p class="dashboard-profile-location">
        <span class="dashboard-profile-location__label"></span>
        <strong class="dashboard-profile-location__value" dir="auto"></strong>
      </p>` : ""}
      <div id="manager-profile-roles" class="manager-profile-roles dashboard-profile-roles"></div>
      <button id="platform-sign-out" class="platform-sign-out" type="button" data-copy="signOut" disabled></button>
    </section>`;
  const find = (selector) => root.querySelector(selector);
  find(".dashboard-profile-identity").href = "/dashboard/" + localeQuery(language);
  const button = find("#manager-profile-button");
  const avatar = createProfileAvatar(button, find("#platform-avatar"));
  const panel = find("#manager-profile-panel");
  if (locationLabel) {
    find(".dashboard-profile-location__label").textContent = workspaceText(language, "אתם כאן", "You are here");
    find(".dashboard-profile-location__value").textContent = locationLabel;
  }
  const profileLabel = workspaceText(language, "הפרופיל שלי", "My profile");
  panel.setAttribute("aria-label", profileLabel);
  button.setAttribute("aria-label", profileLabel);
  find("#platform-sign-out").textContent = he ? "התנתקות" : "Sign out";
  const popover = attachPopover(button, panel, { align: "end" });
  return {
    avatar,
    update(profile, user = {}) {
      const name =
        profile.user?.name ||
        user.displayName ||
        profile.user?.email ||
        user.email ||
        "WIFIGATE";
      find("#platform-account").textContent = name;
      find("#manager-profile-email").textContent =
        profile.user?.email || user.email || "";
      const roles = find("#manager-profile-roles");
      renderProfileRoles(roles, { ...profile, product, verified: profile.user?.emailVerified ?? user.emailVerified ?? false });
      button.disabled = false;
      updateDashboardAccount();
      if (product === "manager" && "role" in profile)
        document.body.classList.add("manager-ready");
      if (popover.isOpen) popover.place();
    },
    clear() {
      avatar.clear();
      renderProfileRoles(find("#manager-profile-roles"));
      popover.close();
      button.disabled = true;
      for (const selector of [
        "#platform-account",
        "#manager-profile-email",
        "#manager-profile-roles",
      ])
        find(selector).replaceChildren();
      updateDashboardAccount();
      document.body.classList.remove("manager-ready");
    },
  };
}
