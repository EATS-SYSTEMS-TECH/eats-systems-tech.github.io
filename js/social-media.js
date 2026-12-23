import { approveSocialMedia, dispatchSocialPost, getPlatformProfile, socialMediaAvailability, uploadSocialMedia } from "./api/index.js?v=20261222ytupload1";
import { mountSocialHistory } from "./social-history.js?v=20261223fb1";
import { initializeSiteAuth, signOut } from "./site-auth.js";
import { pageLanguage, parsePlatformIdentity, visibleProductIds } from "./platform-model.js";
import { localeDirection, localeQuery } from "./site-locale.js";
import { loadWorkspaceCopy, workspaceText } from "./workspace-copy.js";
import { renderPlatformLanguage } from "./platform-language.js?v=20261222bars1";
import { createManagerProfile } from "./manager-profile.js?v=20261222bars1";
import { clearProductSwitcher, renderProductSwitcher } from "./product-switcher.js?v=20261222bars1";
import { mountRoleGuideButton } from "./role-guide.js";
import { mountYoutubeConnection } from "./social-youtube.js?v=20261222ytupload1";
import { mountMetaConnection } from "./social-meta.js?v=20261223fb1";

const language = pageLanguage();
const hebrew = language === "he";
const copy = (he, en) => hebrew ? he : en;
const byId = (id) => document.getElementById(id);
const form = byId("social-form");
const input = byId("social-file");
const drop = byId("social-drop");
const caption = byId("social-caption");
const preview = byId("social-preview");
const approve = byId("social-approve");
const status = byId("social-status");
const limitNotice = byId("social-limits");
const platformField = byId("social-platforms");
const platformInputs = [...platformField.querySelectorAll("input")];
const cancel = byId("social-cancel");
let user;
let access;
let selection;
let previewUrl;
let sending = false;
let generation = 0;
let historyView;
let youtubeStatus;
let metaConnection;
const videoOptions = byId("social-video-options");
const videoTitle = byId("social-video-title");
const videoPrivacy = byId("social-video-privacy");

document.documentElement.lang = language;
document.documentElement.dir = localeDirection(language);
const loading = window.wifigateSocialLoading;
try {
  await loadWorkspaceCopy(language);
} catch {
  loading?.fail();
  throw new Error("Workspace language is unavailable");
}
const title = copy("מדיה חברתית", "Social Media");
const dashboardHref = "/dashboard/" + localeQuery(language);
const brand = document.querySelector(".platform-header .brand");
brand.href = dashboardHref;
brand.setAttribute("aria-label", workspaceText(language, "דף הבית של הדשבורד", "Dashboard home"));
renderPlatformLanguage(byId("platform-language"), language, workspaceText(language, "שפת ממשק", "Interface language"));
const profile = createManagerProfile({ root: byId("manager-profile"), language, product: "", locationLabel: title });
const signOutButton = byId("platform-sign-out");
signOutButton.textContent = workspaceText(language, "התנתקות", "Sign out");
signOutButton.addEventListener("click", async () => {
  signOutButton.disabled = true;
  try { await signOut(); location.assign(dashboardHref); }
  catch { signOutButton.disabled = !user; status.textContent = copy("ההתנתקות נכשלה. נסו שוב.", "Sign-out failed. Please try again."); }
});
if (!hebrew && language !== "en") byId("main-content").lang = "en";
document.title = copy("מדיה חברתית | WIFIGATE", document.title);
byId("social-title").textContent = copy("מדיה חברתית", "Social Media");
byId("dashboard-back").textContent = copy("חזרה לדשבורד", "Back to dashboard");
byId("dashboard-back").href = dashboardHref;
byId("social-file-label").textContent = copy("גררו לכאן מדיה או לחצו להעלאה", "Drop media here or click to upload");
byId("social-choose").textContent = copy("בחירת קובץ", "Choose file");
byId("social-channels-link").textContent = copy("ערוצי הסושיאל של WIFIGATE (נפתח בלשונית חדשה)", "WIFIGATE social channels (opens in a new tab)");
byId("platforms-label").textContent = copy("בחרו פלטפורמות לפרסום:", "Select publishing platforms:");
byId("platforms-help").textContent = copy("בחרו את הרשתות החברתיות שאליהן תרצו להעלות:", "Choose the social networks for this post.");
byId("tiktok-availability").textContent = copy("TikTok (@wifigate.io) ממתין לאישור מסלול העלאה עבור חשבון המותג.", "TikTok (@wifigate.io) is awaiting approval for a supported upload workflow.");
byId("social-caption-label").textContent = copy("טקסט לפרסום", "Post text");
caption.placeholder = copy("כתבו כאן את תוכן הפוסט שיפורסם...", "Write your post here…");
cancel.textContent = copy("ביטול", "Cancel");
const stagingNotice = copy(
  "האישור שומר את הפוסט. השליחה לרשתות ממתינה לאישורי הפלטפורמות.",
  "Approval saves the post. Social publishing is pending platform approval.",
);
byId("social-mode").textContent = stagingNotice;
byId("social-video-title-label").textContent = copy("כותרת הסרטון", "Video title");
byId("social-video-privacy-label").textContent = copy("רמת חשיפה", "Visibility");
if (hebrew) ["פרטי", "לא רשום", "ציבורי"].forEach((label, index) => { videoPrivacy.options[index].textContent = label; });
status.textContent = copy("בודקים הרשאה…", "Checking access…");

function selectedPlatforms() {
  return platformInputs.filter((option) => option.checked && !option.disabled && !option.closest("label").hidden).map((option) => option.value);
}

function showDestinationReadiness(platforms, simulation) {
  const list = byId("social-brand-accounts");
  const rows = [];
  for (const option of platformInputs.filter(item => platforms.includes(item.value))) {
    const platform = option.value;
    const destination = access?.destinations?.find(item => item.platform === platform);
    const account = document.createElement("bdi");
    account.dir = "ltr";
    account.textContent = option.closest("label").textContent.trim() + " " + (destination?.account || option.dataset.brandAccount);
    let reason;
    if (simulation) reason = copy("השליחה מתבצעת בהדמיה.", "Delivery is simulated.");
    else if (platform === "youtube" && destination?.publishingEnabled) reason = youtubeStatus === "connected"
      ? copy("הערוץ מחובר וניתן להעלות אליו סרטון בחשיפה המאושרת.", "Channel connected. You can upload a video at the approved visibility.")
      : copy("נדרש חיבור פעיל מבעל הערוץ לפני העלאה.", "An active channel owner connection is required to upload.");
    else if (platform === "youtube") reason = destination?.connectionAvailable || access?.youtubeConnectionEnabled
      ? copy("מצב הרשאת הבעלים מופיע בחיבור הערוץ. הפרסום כבוי.", "See the channel connection for owner consent status. Publishing is off.")
      : copy("חיבור הבעלים לדשבורד טרם הופעל. אפשר להכין סרטון MP4.", "Owner connection is not enabled in this dashboard. You can stage an MP4.");
    else if (platform === "facebook" && metaConnection?.status === "connected" && metaConnection.facebookPublishingReady !== true) {
      reason = destination?.publishingEnabled
        ? copy("הרשאת הפרסום בדף טרם אומתה. אפשר לשמור את הפוסט להכנה.", "Page publishing permission is unverified. You can save the post for staging.")
        : copy("הפרסום בדף כבוי.", "Page publishing is off.");
    } else if (["facebook", "instagram"].includes(platform) && access?.metaConnectionEnabled) reason = metaConnection?.status === "connected"
      ? destination?.publishingEnabled
        ? platform === "facebook"
          ? copy("ניתן לפרסם JPEG או PNG עד 10MB, או סרטון MP4 אנכי כ־Reel בדף.", "Publish a JPEG or PNG up to 10 MB, or a vertical MP4 as a Page Reel.")
          : copy("ניתן לפרסם JPEG עד 8MB או סרטון MP4 כ־Reel.", "Publish a JPEG up to 8 MB or an MP4 as a Reel.")
        : copy("היעד אומת מול Meta. הפרסום כבוי.", "Destination verified with Meta. Publishing is off.")
      : copy("נדרש אישור בחיבור Meta.", "Consent is required in the Meta connection panel.");
    else if (platform === "facebook") reason = copy("נדרש חיבור אפליקציית Meta לדף לצורך פרסום.", "Publishing requires a Meta app connected to this Page.");
    else if (platform === "instagram") reason = copy("נדרש חיבור אפליקציית Meta לחשבון המקצועי לצורך פרסום.", "Publishing requires a Meta app connected to this professional account.");
    else reason = copy("מסירת טיוטה דורשת אישור TikTok.", "Draft upload requires TikTok approval.");
    const row = document.createElement("li");
    row.append(account, " · " + reason);
    rows.push(row);
  }
  list.replaceChildren(...rows);
  list.hidden = !rows.length;
}

function canSendLive(platforms) {
  if (access?.delivery?.mode !== "live" || !platforms.length) return false;
  return platforms.every(platform => {
    if (!access.destinations?.some(d => d.platform === platform && d.publishingEnabled)) return false;
    if (platform === "youtube") return youtubeStatus === "connected";
    if (metaConnection?.status !== "connected") return false;
    return platform === "instagram" || (platform === "facebook" && metaConnection.facebookPublishingReady === true);
  });
}

function requiresLiveCaption(platforms) {
  return platforms.some(platform =>
    access?.destinations?.find(destination => destination.platform === platform)?.liveCaptionRequired !== false);
}

function updateForm() {
  input.disabled = sending;
  caption.disabled = sending;
  cancel.disabled = sending;
  platformField.disabled = sending;
  byId("social-count").textContent = caption.value.length + " / " + (access?.captionLimit ?? 2200).toLocaleString("en-US");
  const platforms = platformField.hidden ? [] : selectedPlatforms();
  const simulation = access?.delivery?.mode === "simulation";
  showDestinationReadiness(platforms, simulation);
  if (access?.delivery?.mode === "live") {
    const live = canSendLive(platforms);
    const youtubeOnly = platforms.length === 1 && platforms[0] === "youtube";
    byId("approve-label").textContent = live ? (youtubeOnly ? copy("אישור והעלאה ל־YouTube", "Approve and upload to YouTube") : copy("אישור ופרסום ליעדים שנבחרו", "Approve and publish to selected destinations")) : copy("אישור ושמירת הפוסט", "Approve and save post");
    byId("social-mode").textContent = live ? (youtubeOnly ? copy("האישור יעלה את הסרטון לערוץ המוצג בחשיפה שתבחרו.", "Approval uploads the video to the channel shown at the visibility you select.") : copy("האישור ישלח את המדיה לחשבונות שנבחרו. התוצאה תופיע בנפרד לכל חשבון.", "Approval sends the media to the selected accounts. Each account has its own delivery result."))
      : copy("הבחירה הנוכחית זמינה להכנה. האישור ישמור את הפוסט.", "This selection is available for staging. Approval saves the post.");
    caption.required = live ? requiresLiveCaption(platforms) : access.captionRequired === true;
    byId("social-caption-label").textContent = caption.required ? copy("טקסט לפרסום", "Post text") : copy("טקסט לפרסום (רשות)", "Post text (optional)");
  }
  const videoOnly = platforms.filter(p => {
    const formats = access?.destinations?.find(item => item.platform === p)?.mediaTypes;
    return formats ? formats.length === 1 && formats[0] === "video/mp4" : p === "youtube" || (p === "tiktok" && simulation);
  });
  const ig = platforms.includes("instagram") && access?.destinations?.find(d => d.platform === "instagram" && d.publishingEnabled);
  const igIncompatible = Boolean(ig && selection && (!ig.mediaTypes.includes(selection.type) || (selection.type === "image/jpeg" && selection.size > ig.photoLimit)));
  const fb = platforms.includes("facebook") && access?.destinations?.find(d => d.platform === "facebook" && d.publishingEnabled);
  const fbIncompatible = Boolean(fb && selection?.type.startsWith("image/") && selection.size > fb.photoLimit);
  const incompatible = fbIncompatible || igIncompatible || Boolean(selection && videoOnly.length && selection.type !== "video/mp4");
  videoOptions.hidden = !(access?.postHistoryEnabled && platforms.includes("youtube") && selection?.type === "video/mp4");
  videoOptions.disabled = sending;
  videoTitle.required = !videoOptions.hidden;
  const formatNote = byId("social-format-note");
  formatNote.hidden = !incompatible;
  formatNote.textContent = incompatible ? copy(
    "YouTube מקבל סרטוני MP4. בחרו סרטון או הסירו את YouTube כדי לאשר את התמונה ליעדים האחרים.",
    "YouTube requires an MP4 video. Choose a video or deselect YouTube to approve this image for the other destinations.",
  ) : "";
  if (incompatible && videoOnly.includes("tiktok")) {
    formatNote.textContent = copy("נדרש קובץ MP4 ליעדי הווידאו שנבחרו.", "The selected video destinations require an MP4 file.");
  }
  if (igIncompatible) formatNote.textContent = copy("ל־Instagram בחרו JPEG עד 8MB או סרטון MP4, או הסירו את Instagram מרשימת היעדים.", "Choose a JPEG up to 8 MB or an MP4 for Instagram, or deselect Instagram.");
  if (fbIncompatible) formatNote.textContent = (igIncompatible ? formatNote.textContent + " " : "") +
    copy("ל־Facebook בחרו תמונה עד 10MB או הסירו את Facebook מרשימת היעדים.", "Choose an image up to 10 MB for Facebook or deselect Facebook.");
  approve.disabled = sending || incompatible || (!videoOptions.hidden && (!videoTitle.value.trim() || /[<>]/.test(videoTitle.value))) || !selection?.uploaded || (caption.required && !caption.value.trim()) ||
    (!platformField.hidden && platforms.length === 0);
}

function clearSelection() {
  selection = undefined;
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = undefined;
  preview.replaceChildren();
  updateForm();
}

async function selectFile(files) {
  if (!access || sending) return;
  clearSelection();
  status.textContent = "";
  if (!files.length) return;
  const file = files[0];
  if (files.length !== 1 || !access.mediaTypes.includes(file.type) || !file.size || file.size > access.uploadLimit) {
    status.textContent = copy("בחרו קובץ אחד מסוג JPEG, PNG או MP4 בגודל המותר.", "Choose one JPEG, PNG or MP4 file within the size limit.");
    input.value = "";
    return;
  }
  const current = { id: crypto.randomUUID(), type: file.type, size:file.size, uploaded: false };
  selection = current;
  previewUrl = URL.createObjectURL(file);
  const media = document.createElement(file.type.startsWith("video/") ? "video" : "img");
  media.src = previewUrl;
  if (media instanceof HTMLVideoElement) media.controls = true;
  else media.alt = copy("תצוגה מקדימה של המדיה", "Media preview");
  preview.replaceChildren(media);
  status.textContent = copy("מעלה מדיה…", "Uploading media…");
  try {
    await uploadSocialMedia(user, current.id, file);
    if (selection !== current) return;
    current.uploaded = true;
    status.textContent = copy("המדיה הועלתה.", "Media uploaded.");
  } catch (error) {
    if (selection !== current) return;
    clearSelection();
    input.value = "";
    status.textContent = error.status === 415
      ? copy("הקובץ לא זוהה כמדיה נתמכת.", "The file is not recognized as supported media.")
      : copy("ההעלאה נכשלה. בחרו שוב את הקובץ.", "Upload failed. Choose the file again.");
  }
  updateForm();
}

input.addEventListener("change", () => void selectFile(input.files));
caption.addEventListener("input", updateForm);
videoTitle.addEventListener("input", updateForm);
platformField.addEventListener("change", updateForm);
cancel.addEventListener("click", () => {
  form.reset();
  clearSelection();
  status.textContent = copy("הטופס נוקה.", "Form cleared.");
});
for (const eventName of ["dragover", "dragleave", "drop"]) {
  drop.addEventListener(eventName, (event) => {
    event.preventDefault();
    drop.toggleAttribute("data-dragging", eventName === "dragover" && !sending);
    if (eventName === "drop" && !sending) {
      input.value = "";
      void selectFile(event.dataTransfer.files);
    }
  });
}

// The server validates the uploaded object for both browse and drop.
form.noValidate = true;
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (approve.disabled) return;
  const current = selection;
  const destinations = platformField.hidden ? undefined : selectedPlatforms();
  const deliveryMode = canSendLive(destinations ?? []) ? "live" : access.delivery?.mode === "simulation" ? "simulation" : undefined;
  sending = true;
  updateForm();
  status.textContent = copy("שומר את האישור…", "Saving approval…");
  try {
    const platforms = destinations;
    const details = videoOptions.hidden ? undefined : {title: videoTitle.value.trim(), privacy: videoPrivacy.value};
    await approveSocialMedia(user, current.id, caption.value, platforms, details);
    if (selection !== current) return;
    let message = copy("הפוסט אושר ונשמר. הוא עדיין לא נשלח לסושיאל.", "Post approved and saved. It has not been sent to social platforms.");
    if (deliveryMode) {
      const live = deliveryMode === "live";
      status.textContent = live ? copy("מעלה את הסרטון…", "Uploading the video…") : copy("שולח לספקי הבדיקה שנבחרו…", "Sending to the selected simulated providers…");
      try {
        await dispatchSocialPost(user, current.id, platforms, deliveryMode);
        message = live ? copy("תוצאת ההעלאה מופיעה בהיסטוריה.", "The upload outcome is shown in history.") : copy("תוצאות ההדמיה מופיעות בהיסטוריה לפי יעד.", "Simulation results are shown by destination in history.");
      } catch {
        message = copy("הפוסט נשמר. בדקו את תוצאת השליחה בהיסטוריה.", "Post saved. Check history for the delivery result.");
      }
      if (selection !== current) return;
    }
    clearSelection();
    form.reset();
    void historyView?.showApproved(current.id);
    status.textContent = message;
  } catch (error) {
    if (selection !== current) return;
    status.textContent = error.status === 409
      ? copy("הקובץ כבר אושר עם טקסט או פלטפורמות אחרים.", "This upload was already approved with different text or platforms.")
      : copy("לא ניתן לאשר כעת. אפשר לנסות שוב.", "Approval failed. You can try again.");
  } finally {
    sending = false;
    updateForm();
  }
});

async function showAccount(identity, ticket) {
  const account = parsePlatformIdentity(await getPlatformProfile(identity), identity.uid);
  if (ticket !== generation) return;
  profile.update({ platformRole: account.platformRole }, account.user);
  profile.avatar.bind(identity);
  renderProductSwitcher(byId("product-switcher"), account, "", language, "social-media");
  mountRoleGuideButton({ language, productOptions: visibleProductIds, context: () => ({
    product: "manager", plan: account.platformRole === "admin" ? "admin" : account.products.manager?.role,
  }) });
}

initializeSiteAuth(async (identity) => {
  const loadingTicket = loading?.begin();
  const ticket = ++generation;
  user = identity;
  profile.clear();
  signOutButton.disabled = !identity;
  clearProductSwitcher(byId("product-switcher"));
  document.querySelector("[data-role-guide=open]")?.remove();
  access = undefined;
  youtubeStatus = undefined;
  metaConnection = undefined;
  historyView?.dispose();
  historyView = undefined;
  byId("social-youtube-connection").replaceChildren();
  byId("social-meta-connection").replaceChildren();
  form.hidden = true;
  form.reset();
  clearSelection();
  if (!user) {
    status.textContent = copy("התחברו דרך הדשבורד כדי להמשיך.", "Sign in from the dashboard to continue.");
    await loading?.finish(loadingTicket, true);
    return;
  }
  // Permission to stage a post is checked independently of the navigation profile.
  void showAccount(identity, ticket).catch(() => {});
  try {
    loading?.advance(loadingTicket, 2);
    const result = await socialMediaAvailability(user);
    if (ticket !== generation) return;
    if (!result.stagingEnabled) {
      status.textContent = copy("מדיה חברתית אינה זמינה כרגע.", "Social Media is currently unavailable.");
      return;
    }
    access = result;
    const simulation = result.delivery?.mode === "simulation";
    byId("platforms-help").textContent = simulation
      ? copy("בחרו יעדים לבדיקה. היעדים הזמינים מודגשים.", "Select destinations to test. Only configured simulators are available.")
      : copy("בחרו את הרשתות החברתיות שאליהן תרצו להעלות:", "Choose the social networks for this post.");
    byId("social-mode").textContent = simulation ? copy("סביבת בדיקה. האישור שולח את המדיה לספקים מדומים בלבד.", "Test environment. Approval sends the media to simulated providers only.") : stagingNotice;
    byId("approve-label").textContent = simulation ? copy("אישור ושליחה בהדמיה", "Approve simulated delivery") : copy("אישור ושמירת הפוסט", "Approve and save post");
    byId("tiktok-availability").hidden = simulation && result.delivery.platforms.includes("tiktok");
    const youtubeDestination = result.destinations?.find(d => d.platform === "youtube");
    if (result.metaConnectionEnabled) mountMetaConnection(byId("social-meta-connection"), user, copy, state => {
      if (ticket === generation) { metaConnection = state; updateForm(); }
    }, result.destinations);
    for (const option of videoPrivacy.options) {
      option.disabled = Boolean(youtubeDestination?.privacy && !youtubeDestination.privacy.includes(option.value));
    }
    if (result.postHistoryEnabled) historyView = mountSocialHistory(byId("social-history"), user, language, copy, result.delivery, youtubeDestination?.privacy, canSendLive, result.destinations, requiresLiveCaption);
    if (result.youtubeConnectionEnabled) mountYoutubeConnection(byId("social-youtube-connection"), user, copy, youtubeDestination?.publishingEnabled, state => {
      if (ticket === generation) { youtubeStatus = state; updateForm(); }
    });
    // Older servers accept only media and text. Reveal the picker once the server can save it.
    platformField.hidden = !Array.isArray(access.selectablePlatforms);
    for (const option of platformInputs) {
      option.closest("label").hidden = !access.selectablePlatforms?.includes(option.value);
      option.disabled = simulation ? !result.delivery.platforms.includes(option.value) : option.value === "tiktok";
      if (option.disabled) option.checked = false;
    }
    input.accept = access.mediaTypes.join(",");
    caption.maxLength = access.captionLimit;
    caption.required = access.captionRequired !== false;
    byId("social-caption-label").textContent = caption.required
      ? copy("טקסט לפרסום", "Post text")
      : copy("טקסט לפרסום (רשות)", "Post text (optional)");
    const maxMiB = access.uploadLimit / (1024 * 1024);
    limitNotice.textContent = copy(
      `JPEG, PNG או MP4 · עד ${maxMiB} MB`,
      `JPEG, PNG or MP4 · up to ${maxMiB} MB`,
    );
    status.textContent = "";
    updateForm();
    form.hidden = false;
    loading?.advance(loadingTicket, 3);
  } catch (error) {
    if (ticket !== generation) return;
    status.textContent = error.status === 403
      ? copy("הגישה זמינה למייסדים מורשים בלבד.", "Access is restricted to authorized founders.")
      : copy("מדיה חברתית אינה זמינה כרגע.", "Social Media is currently unavailable.");
  } finally {
    if (ticket === generation) await loading?.finish(loadingTicket, !access);
  }
}).catch(() => {
  void loading?.finish(loading?.begin(), true);
  status.textContent = copy("אימות ההתחברות לא זמין כרגע.", "Sign-in verification is currently unavailable.");
});
