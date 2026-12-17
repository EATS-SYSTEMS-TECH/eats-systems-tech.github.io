// Keep the existing sign-in, language and permission-aware menus. Only their
// triggers change on the account home. Never show an email in the top bar.
export function updateHomeBars() {
  const header = document.querySelector(".platform-header");
  const profile = header?.querySelector("#manager-profile-button");
  if (!profile) return;
  profile.querySelector(".home-account-name")?.remove();
  if (!document.body.classList.contains("dashboard-home-page")) {
    header.querySelector(".home-language-name")?.remove();
    return;
  }

  const picker = header.querySelector("#platform-language");
  const selected = header.querySelector('#platform-language-options a[aria-current="true"]');
  if (picker && selected && !picker.querySelector(".home-language-name")) {
    const label = document.createElement("bdi");
    label.className = "home-language-name";
    // The trigger shows only the language's own name, not the parenthetical
    // name in the page language that each menu option adds.
    label.textContent = (selected.querySelector(".platform-language__native") ?? selected).textContent;
    picker.append(label);
  }

  if (profile.disabled) return;
  const account = header.querySelector("#platform-account")?.textContent.trim() || "";
  const name = account.includes("@") ? "" : account;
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
    profile.querySelector(".dashboard-profile-art").append(verified);
  }
}
