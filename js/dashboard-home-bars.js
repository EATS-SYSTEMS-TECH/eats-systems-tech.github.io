// Never expose an email in the compact header, even when the account has no display name.
export function updateDashboardAccount() {
  const header = document.querySelector(".platform-header");
  const profile = header?.querySelector(".dashboard-profile-button");
  if (!profile) return;
  profile.querySelector(".home-account-name")?.remove();
  profile.removeAttribute("aria-description");
  if (profile.disabled) return;
  const account = header.querySelector("#platform-account, #account-name")?.textContent.trim() || "";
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
    header.querySelector(".brand").removeAttribute("aria-description");
    header.querySelector(".brand .dashboard-identity-divider")?.remove();
    profile.setAttribute("aria-description", verified.title);
    profile.querySelector(".dashboard-profile-art").append(verified);
  }
}
