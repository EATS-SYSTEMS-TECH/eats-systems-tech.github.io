// Keep the existing sign-in, language and permission-aware menus. Only their
// triggers change on the account home. Never show an email in the top bar.
export function updateHomeBars(language) {
  const header = document.querySelector(".platform-header");
  const profile = header?.querySelector("#manager-profile-button");
  if (!profile) return;
  profile.querySelectorAll(".home-account-initials, .home-account-name").forEach(node => node.remove());
  if (!document.body.classList.contains("dashboard-home-page")) {
    header.querySelector(".home-language-name")?.remove();
    return;
  }

  const picker = header.querySelector("#platform-language");
  const selected = header.querySelector('#platform-language-options a[aria-current="true"]');
  if (picker && selected && !picker.querySelector(".home-language-name")) {
    const label = document.createElement("bdi");
    label.className = "home-language-name";
    label.textContent = selected.textContent;
    picker.append(label);
  }

  if (profile.disabled) return;
  const account = header.querySelector("#platform-account")?.textContent.trim() || "";
  const name = account.includes("@") ? "" : account;
  const parts = name.split(/\s+/u);
  const initials = document.createElement("span");
  initials.className = "home-account-initials";
  initials.setAttribute("aria-hidden", "true");
  const initial = part => [...part][0] || "";
  initials.textContent = (initial(parts[0]) + (parts.length > 1 ? initial(parts.at(-1)) : ""))
    .toLocaleUpperCase(language) || initial(account).toLocaleUpperCase(language) || "W";
  profile.append(initials);
  if (name) {
    const label = document.createElement("bdi");
    label.className = "home-account-name";
    label.textContent = name;
    profile.append(label);
  }
  // This tag is generated only for a verified account by renderFounderTag.
  // Keep its label and title next to the account it describes.
  const verified = header.querySelector(".brand .dashboard-identity-tag");
  if (verified) {
    header.querySelector(".brand .dashboard-identity-divider")?.remove();
    initials.append(verified);
  }
}
