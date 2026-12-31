import { approveSocialMedia, dispatchSocialPost, getPlatformProfile, scheduleSocialPost, socialMediaAvailability, startResumableSocialUpload, uploadSocialMedia } from "./api/index.js?v=20261224composer1";
import { mountSocialCalendar } from "./social-calendar.js?v=20261224threads1";
import { effectiveLimit, fileSizeIssues, mountSizeDialog } from "./social-limits.js?v=20261229limits2";
import { mountSocialHistory } from "./social-history.js?v=20261224threads1";
import { mountMediaPreview, formatMediaBytes } from "./social-transfer.js?v=20261224transfer3";
import { resumeSocialVideo } from "./social-resumable.js?v=20261224transfer3";
import { initializeSiteAuth, signOut } from "./site-auth.js";
import { canOpenFactory, pageLanguage, parsePlatformIdentity, visibleProductIds } from "./platform-model.js?v=cloud1";
import { localeDirection, localeQuery } from "./site-locale.js";
import { founderAreaName } from "./founder-areas.js";
import { createFounderNav } from "./founder-nav.js?v=20261227fold2";
import { loadWorkspaceCopy, workspaceText } from "./workspace-copy.js";
import { renderPlatformLanguage } from "./platform-language.js?v=20261222bars1";
import { createManagerProfile } from "./manager-profile.js?v=20261225lang1";
import { clearProductSwitcher, renderProductSwitcher } from "./product-switcher.js?v=20261225bars1";
import { mountRoleGuideButton } from "./role-guide.js";
import { mountYoutubeConnection } from "./social-youtube.js?v=20261231tutorials1";
import { mountTutorialQueue } from "./social-tutorials.js?v=20261231tutorials1";
import { mountMetaConnection } from "./social-meta.js?v=20261223fb1";
import { mountLinkedInConnection } from "./social-linkedin.js?v=20261224linkedin1";
import { mountThreadsConnection, threadsDestination, threadsVideoSeconds } from "./social-threads.js?v=20261224threads1";
import { threadsCaption } from "./social-threads-caption.js?v=20261224threads1";

const language = pageLanguage();
const hebrew = language === "he";
const copy = (he, en) => workspaceText(language, he, en);
const byId = (id) => document.getElementById(id);
const form = byId("social-form");
const input = byId("social-file");
const drop = byId("media-surface");
const caption = byId("social-caption");
const remove = byId("social-remove");
const approve = byId("social-approve");
const status = byId("social-status");
const limitNotice = byId("social-limits");
const platformField = byId("social-platforms");
const channelTiles = [...platformField.querySelectorAll("input")];
// Profile-only tiles are never part of an approval, even on a newer server.
const platformInputs = channelTiles.filter(input => input.name === "platform");
const cancel = byId("social-cancel");
let user;
let access;
let selection;
let sending = false;
let generation = 0;
let historyView;
let calendar;
let youtubeStatus;
let tutorialQueue;
let metaConnection;
let linkedinStatus;
let disposeLinkedIn;
let threadsStatus;
let disposeThreads;
let untouched = true;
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
const title = founderAreaName(language, "social-media");
const preview = mountMediaPreview({ language, copy });
const sizeDialog = mountSizeDialog({ language, copy, input, platformInputs });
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
const backLink = byId("dashboard-back");
backLink.textContent = copy("חזרה לדשבורד", "Back to dashboard");
backLink.href = dashboardHref;
let founderNav;
byId("social-file-label").textContent = copy("גררו לכאן תמונה או סרטון", "Drop a photo or video here");
byId("social-channels-link").querySelector("span").textContent = copy("ערוצי הסושיאל של WIFIGATE", "WIFIGATE social channels");
byId("social-channels-link").setAttribute("aria-label", copy("ערוצי הסושיאל של WIFIGATE (נפתח בלשונית חדשה)", "WIFIGATE social channels (opens in a new tab)"));
byId("platforms-label").textContent = copy("יעדים לפרסום", "Publishing destinations");
byId("social-media-label").textContent = copy("מדיה לפוסט", "Post media");
byId("social-review-title").textContent = copy("החשבונות שנבחרו", "Selected accounts");
byId("social-empty-selection").textContent = copy("בחרו לפחות יעד אחד כדי להמשיך.", "Choose at least one destination to continue.");
remove.querySelector("span").textContent = copy("הסרה", "Remove");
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
  return platformInputs.filter(option => option.checked && !option.disabled &&
    access?.selectablePlatforms?.includes(option.value)).map(option => option.value);
}

function linkedInAvailable() {
  return access?.linkedinConnectionEnabled === true && access.selectablePlatforms?.includes("linkedin") &&
    access.destinations?.some(d => d.platform === "linkedin" && d.account === "WIFIGATE" && d.mediaTypes?.includes("video/mp4"));
}

function threadsAvailable() {
  return access?.threadsConnectionEnabled === true && access.selectablePlatforms?.includes("threads") &&
    Boolean(threadsDestination(access.destinations));
}

function showDestinationReadiness(platforms, simulation) {
  for (const option of channelTiles) {
    const platform = option.value;
    const label = byId("availability-" + platform);
    const connection = platform === "youtube" ? youtubeStatus : platform === "linkedin" ? linkedinStatus
      : platform === "threads" ? threadsStatus : metaConnection?.status;
    const pending = platform === "tiktok" && !simulation;
    const available = !option.disabled && canSendLive([platform]);
    const needsConsent = connection === "needs_reconnect" || connection === "disconnected" ||
      (platform === "facebook" && connection === "connected" && metaConnection?.facebookPublishingReady !== true);
    label.dataset.state = available ? "live" : option.disabled ? "off" : "staged";
    label.textContent = pending ? copy("ממתין לאישור", "Pending approval")
      : option.disabled ? copy("פרסום כבוי", "Publishing off")
      : simulation ? copy("הדמיה", "Simulation")
      : available ? copy("מוכן לפרסום", "Ready to publish")
      : needsConsent ? copy("נדרש אישור", "Needs consent")
      : copy("שמירה בלבד", "Save only");
  }
  const list = byId("social-brand-accounts");
  const rows = [];
  for (const option of platformInputs.filter(item => platforms.includes(item.value))) {
    const platform = option.value;
    const destination = access?.destinations?.find(item => item.platform === platform);
    const account = document.createElement("bdi");
    account.dir = "ltr";
    account.textContent = byId("channel-" + platform).textContent + " " + (destination?.account || option.dataset.brandAccount);
    let reason;
    if (simulation) reason = copy("השליחה מתבצעת בהדמיה.", "Delivery is simulated.");
    else if (platform === "youtube" && destination?.publishingEnabled) reason = youtubeStatus === "connected"
      ? copy("הערוץ מחובר וניתן להעלות אליו סרטון בחשיפה המאושרת.", "Channel connected. You can upload a video at the approved visibility.")
      : copy("נדרש חיבור פעיל מבעל הערוץ לפני העלאה.", "An active channel owner connection is required to upload.");
    else if (platform === "youtube") reason = destination?.connectionAvailable || access?.youtubeConnectionEnabled
      ? copy("מצב הרשאת הבעלים מופיע בחיבור הערוץ. הפרסום כבוי.", "See the channel connection for owner consent status. Publishing is off.")
      : copy("חיבור הבעלים לדשבורד טרם הופעל. אפשר להכין סרטון MP4.", "Owner connection is not enabled in this dashboard. You can stage an MP4.");
    else if (platform === "threads") reason = threadsStatus !== "connected"
      ? copy("אשרו בנפרד את חשבון @wifigate.io בחיבור Threads.", "Authorize @wifigate.io in the separate Threads connection panel.")
      : canSendLive(["threads"])
        ? copy("תמונת JPEG או PNG עד ", "JPEG or PNG up to ") + formatMediaBytes(effectiveLimit(platform,"photoLimit",destination),language) +
          copy(" או סרטון MP4 עד ", " or an MP4 up to ") + threadsVideoSeconds(destination) +
          copy(" שניות. אפשר להוסיף עד חמישה קישורים.", " seconds. You can include up to five links.")
        : copy("החשבון מחובר. הפרסום ב־Threads כבוי.", "The account is connected. Threads publishing is off.");
    else if (platform === "linkedin") reason = linkedinStatus !== "connected"
      ? copy("חברו את עמוד החברה WIFIGATE כדי לפרסם סרטון MP4 עם טקסט.", "Connect the WIFIGATE company Page to publish an MP4 with post text.")
      : destination?.publishingEnabled
        ? copy("סרטון MP4 עם טקסט יפורסם בפומבי בעמוד החברה בלבד. גודל מינימלי 75KB, אורך 3 שניות עד 30 דקות.", "An MP4 with post text will be public on the company Page only. Minimum size 75 KB, duration 3 seconds to 30 minutes.")
        : copy("עמוד החברה מחובר. אפשר לשמור סרטון MP4 עם טקסט. הפרסום כבוי.", "The Page is connected. You can save an MP4 with post text. Publishing is off.");
    else if (platform === "facebook" && metaConnection?.status === "connected" && metaConnection.facebookPublishingReady !== true) {
      reason = destination?.publishingEnabled
        ? copy("הרשאת הפרסום בדף טרם אומתה. אפשר לשמור את הפוסט להכנה.", "Page publishing permission is unverified. You can save the post for staging.")
        : copy("הפרסום בדף כבוי.", "Page publishing is off.");
    } else if (["facebook", "instagram"].includes(platform) && access?.metaConnectionEnabled) reason = metaConnection?.status === "connected"
      ? destination?.publishingEnabled
        ? platform === "facebook"
          ? copy("תמונת JPEG או PNG עד 10MB. סרטון MP4 אנכי יפורסם כ־Reel ציבורי בדף.", "JPEG or PNG up to 10 MB. Vertical MP4 videos are posted as public Page Reels.")
          : copy("ניתן לפרסם JPEG עד 8MB או סרטון MP4 כ־Reel.", "Publish a JPEG up to 8 MB or an MP4 as a Reel.")
        : copy("היעד אומת מול Meta. הפרסום כבוי.", "Destination verified with Meta. Publishing is off.")
      : copy("נדרש אישור בחיבור Meta.", "Consent is required in the Meta connection panel.");
    else if (platform === "facebook") reason = copy("נדרש חיבור אפליקציית Meta לדף לצורך פרסום.", "Publishing requires a Meta app connected to this Page.");
    else if (platform === "instagram") reason = copy("נדרש חיבור אפליקציית Meta לחשבון המקצועי לצורך פרסום.", "Publishing requires a Meta app connected to this professional account.");
    else reason = copy("מסירת טיוטה דורשת אישור TikTok.", "Draft upload requires TikTok approval.");
    const videoCap = effectiveLimit(platform, "videoLimit", destination);
    if (Number.isFinite(videoCap) && destination?.publishingEnabled && !simulation) {
      const dashboard = videoCap >= access.uploadLimit;
      reason += (dashboard ? copy(" מגבלת וידאו בדשבורד ", " Dashboard video limit ") : copy(" מגבלת וידאו ", " Video limit ")) +
        formatMediaBytes(Math.min(videoCap,access.uploadLimit),language) + ".";
    }
    const row = document.createElement("li");
    const note = document.createElement("span");
    note.textContent = reason;
    row.append(account, note);
    rows.push(row);
  }
  list.replaceChildren(...rows);
  list.hidden = !rows.length;
  byId("social-empty-selection").hidden = rows.length > 0;
  list.closest(".destination-summary").hidden = platformField.hidden;
}

function canSendLive(platforms) {
  if (access?.delivery?.mode !== "live" || !platforms.length) return false;
  return platforms.every(platform => {
    if (!access.delivery.platforms.includes(platform)) return false;
    if (!access.destinations?.some(d => d.platform === platform && d.publishingEnabled)) return false;
    if (platform === "youtube") return youtubeStatus === "connected";
    if (platform === "linkedin") return linkedInAvailable() && linkedinStatus === "connected";
    if (platform === "threads") return threadsAvailable() && threadsStatus === "connected" &&
      threadsDestination(access.destinations).publishingEnabled === true;
    if (metaConnection?.status !== "connected") return false;
    return platform === "instagram" || (platform === "facebook" && metaConnection.facebookPublishingReady === true);
  });
}

function requiresLiveCaption(platforms) {
  return platforms.some(platform => {
    const required = access?.destinations?.find(destination => destination.platform === platform)?.liveCaptionRequired;
    if (platform === "threads" || (platform === "instagram" && platforms.includes("threads"))) return required === true;
    return platform === "linkedin" || required !== false;
  });
}

// Use the same destination rules for the local preview and the approval gate.
function videoRestrictions(platforms) {
  if (selection?.type !== "video/mp4") return [];
  return (access.destinations ?? []).filter(target => platforms.includes(target.platform) &&
    target.mediaTypes && !target.mediaTypes.includes(selection.type));
}

function chooseInitialDestinations() {
  if (!untouched || access?.delivery?.mode !== "live") return;
  const youtube = platformInputs.find(input => input.value === "youtube");
  if (!youtube.checked || youtube.disabled) return;
  const selected = selectedPlatforms();
  if (!selected.some(name => name !== "youtube" && canSendLive([name]))) return;
  // Wait for a definitive result if the channel may support live uploads.
  const channel = access.destinations?.find(item => item.platform === "youtube");
  const saveOnly = !access.delivery.platforms.includes("youtube") || channel?.publishingEnabled === false ||
    ["disconnected", "needs_reconnect"].includes(youtubeStatus);
  if (saveOnly) {
    youtube.defaultChecked = false;
    youtube.checked = false;
  }
}

function linkedInVideoIssue(platforms) {
  if (!platforms.includes("linkedin") || selection?.type !== "video/mp4") return "";
  if (selection.size < 75_000) return copy("ל־LinkedIn נדרש סרטון בגודל 75KB לפחות.", "LinkedIn requires a video of at least 75 KB.");
  const video = byId("social-preview").querySelector("video");
  if (!Number.isFinite(video?.duration)) return copy("נדרש אימות של משך הסרטון ל־LinkedIn. אם התצוגה אינה זמינה, בחרו סרטון MP4 אחר.", "LinkedIn requires a duration check. If preview is unavailable, choose another MP4.");
  if (video.duration < 3 || video.duration > 1800) return copy("אורך הסרטון ל־LinkedIn חייב להיות בין 3 שניות ל־30 דקות.", "LinkedIn videos must be between 3 seconds and 30 minutes long.");
  return "";
}

function threadsMediaIssue(platforms) {
  if (!selection || !platforms.includes("threads")) return "";
  if (threadsStatus !== "connected") return copy("כדי לאשר פוסט ל־Threads, חברו את @wifigate.io בחלונית החיבורים.", "Connect @wifigate.io in the Threads panel before approving this post.");
  const destination = threadsDestination(access.destinations);
  if (!destination?.mediaTypes.includes(selection.type)) return copy("סוג הקובץ אינו זמין ל־Threads.", "This file type is unavailable for Threads.");
  if (selection.type !== "video/mp4") return "";
  const duration = byId("social-preview").querySelector("video")?.duration;
  if (!Number.isFinite(duration) || duration <= 0) return copy("יש לאמת את אורך הסרטון ל־Threads. אם התצוגה אינה זמינה, בחרו סרטון MP4 אחר.", "Threads requires a duration check. If preview is unavailable, choose another MP4.");
  const max = threadsVideoSeconds(destination);
  return duration <= max ? "" : copy("אורך הסרטון ל־Threads מוגבל ל־", "Threads video limit is ") + max + copy(" שניות.", " seconds.");
}

function updateCaption(platforms) {
  const counter = byId("social-count");
  const warning = byId("social-caption-warning");
  const details = platforms.includes("threads") ? threadsCaption(caption.value, threadsDestination(access.destinations)) : undefined;
  const limit = Math.min(details?.limit ?? Infinity, access?.captionLimit ?? 2200);
  const over = details?.valid === false || (details?.count ?? 0) > limit;
  counter.textContent = (details?.count ?? caption.value.length) + " / " + limit.toLocaleString("en-US");
  counter.toggleAttribute("data-over", over);
  caption.setAttribute("aria-invalid", String(over));
  warning.hidden = !over;
  warning.textContent = over ? (details.links > 5
    ? copy("אפשר לפרסם ב־Threads עד חמישה קישורים שונים.", "Threads allows up to five distinct links.")
    : copy("קצרו את הטקסט ל־Threads. אימוג׳י נספר לפי גודלו בבתים.", "Shorten the Threads caption. Emoji count by their UTF-8 size.")) : "";
  return over;
}

function updateForm(refreshAccounts = true) {
  input.disabled = sending;
  caption.disabled = sending;
  cancel.disabled = sending;
  remove.disabled = sending;
  platformField.disabled = sending;
  chooseInitialDestinations();
  const platforms = platformField.hidden ? [] : selectedPlatforms();
  const captionInvalid = updateCaption(platforms);
  const simulation = access?.delivery?.mode === "simulation";
  if (refreshAccounts) showDestinationReadiness(platforms, simulation);
  if (access?.delivery?.mode === "live") {
    const live = canSendLive(platforms);
    const youtubeOnly = platforms.length === 1 && platforms[0] === "youtube";
    byId("approve-label").textContent = live ? (youtubeOnly ? copy("אישור והעלאה ל־YouTube", "Approve and upload to YouTube") : copy("אישור ופרסום ליעדים שנבחרו", "Approve and publish to selected destinations")) : copy("אישור ושמירת הפוסט", "Approve and save post");
    byId("social-mode").textContent = live ? (youtubeOnly ? copy("האישור יעלה את הסרטון לערוץ המוצג בחשיפה שתבחרו.", "Approval uploads the video to the channel shown at the visibility you select.") : copy("האישור ישלח את המדיה לחשבונות שנבחרו. התוצאה תופיע בנפרד לכל חשבון.", "Approval sends the media to the selected accounts. Each account has its own delivery result."))
      : copy("הבחירה הנוכחית זמינה להכנה. האישור ישמור את הפוסט.", "This selection is available for staging. Approval saves the post.");
  }
  const threadsWithOptionalInstagram = platforms.includes("threads") && platforms.every(name => name === "threads" || name === "instagram");
  caption.required = platforms.includes("linkedin") ||
    (canSendLive(platforms) || threadsWithOptionalInstagram ? requiresLiveCaption(platforms) : access?.captionRequired !== false);
  byId("social-caption-label").textContent = caption.required ? copy("טקסט לפרסום", "Post text") : copy("טקסט לפרסום (רשות)", "Post text (optional)");
  const videoOnly = platforms.filter(p => {
    if (p === "linkedin") return true;
    const formats = access?.destinations?.find(item => item.platform === p)?.mediaTypes;
    return formats ? formats.length === 1 && formats[0] === "video/mp4" : p === "youtube" || (p === "tiktok" && simulation);
  });
  const ig = platforms.includes("instagram") && access?.destinations?.find(d => d.platform === "instagram" && d.publishingEnabled);
  const igIncompatible = Boolean(ig?.mediaTypes && selection && !ig.mediaTypes.includes(selection.type));
  const sizeIssues = fileSizeIssues(selection, platforms, access);
  const restricted = videoRestrictions(platforms);
  const mediaIssue = linkedInVideoIssue(platforms) || threadsMediaIssue(platforms);
  const incompatible = sizeIssues.length || restricted.length || igIncompatible || mediaIssue || Boolean(selection && videoOnly.length && selection.type !== "video/mp4");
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
  if (incompatible && videoOnly.includes("linkedin")) {
    formatNote.textContent = copy("נדרש סרטון MP4 עם טקסט לפרסום ב־", "An MP4 with post text is required for ") +
      videoOnly.map(name => byId("channel-" + name).textContent).join(", ") + ".";
  }
  if (mediaIssue) formatNote.textContent = mediaIssue;
  if (restricted.length) {
    const names = restricted.map(target => byId("channel-" + target.platform).textContent);
    formatNote.textContent = copy("הסרטון אינו מתאים ליעדים הבאים. ", "Video incompatible with ") + names.join(", ") + ".";
  }
  if (sizeIssues.length) {
    const limits = sizeIssues.map(issue => (issue.platform ? byId("channel-" + issue.platform).textContent : "WIFIGATE") +
      " · " + formatMediaBytes(issue.limit, language));
    formatNote.textContent = copy("גודל הקובץ חורג מהמגבלה של ", "The file exceeds the limit for ") + limits.join(", ") + ".";
  }
  if (selection?.pendingFile && (!platforms.includes("threads") || threadsStatus === "connected")) {
    formatNote.hidden = false;
    formatNote.append(" ", copy(
      "הקובץ נשאר במכשיר. ההעלאה תתחיל אוטומטית כשתבחרו רק יעדים מתאימים.",
      "The file is still on your device. Upload starts automatically once you select only compatible destinations.",
    ));
  }
  approve.disabled = sending || incompatible || captionInvalid || (!videoOptions.hidden && (!videoTitle.value.trim() || /[<>]/.test(videoTitle.value))) || !selection?.uploaded || (caption.required && !caption.value.trim()) ||
    (!platformField.hidden && platforms.length === 0);
  const when = calendar?.sync(canSendLive(platforms), sending);
  if (when === null) approve.disabled = true;
  if (selection?.type === "video/mp4" && platforms.includes("facebook") && canSendLive(platforms)) {
    byId("social-mode").append(" ", copy("ה־Reel בדף Facebook יהיה ציבורי.", "The Facebook Page Reel will be public."));
  }
  if (platforms.includes("linkedin") && canSendLive(platforms)) {
    byId("social-mode").append(" ", copy("הפרסום בעמוד החברה WIFIGATE ב־LinkedIn יהיה ציבורי.", "The LinkedIn post will be public on the WIFIGATE company Page."));
  }
  return when;
}

function clearSelection() {
  const previous = selection;
  selection = undefined;
  previous?.controller.abort();
  sizeDialog.close();
  preview.reset();
  updateForm();
}

function selectFile(files) {
  if (!access || sending) return;
  untouched = false;
  clearSelection();
  status.textContent = "";
  if (!files.length) return;
  const file = files[0];
  const large = file.size > (access.directUploadThreshold ?? access.uploadLimit);
  if (files.length !== 1 || !access.mediaTypes.includes(file.type) || !file.size) {
    status.textContent = copy("בחרו קובץ אחד מסוג JPEG, PNG או MP4 בגודל המותר.", "Choose one JPEG, PNG or MP4 file within the size limit.");
    input.value = "";
    return;
  }
  const issues = fileSizeIssues(file,selectedPlatforms(),access);
  const app = issues.find(issue => !issue.platform);
  if (app) {
    status.textContent = copy("הקובץ גדול ממגבלת ההעלאה של WIFIGATE. ", "The file exceeds the WIFIGATE upload limit of ") +
      formatMediaBytes(app.limit,language) + ".";
    input.value = "";
    sizeDialog.show(file,issues,false);
    return;
  }
  selection = { id: crypto.randomUUID(), name: file.name, type: file.type, size: file.size, uploaded: false, controller: new AbortController() };
  preview.show(file);
  if (large || issues.length || selectedPlatforms().some(name => ["linkedin","threads"].includes(name))) {
    selection.pendingFile = file;
    checkDestinations();
  } else void uploadSelection(selection, file, false);
}

function checkDestinations(event) {
  const file = selection?.pendingFile;
  const platforms = selectedPlatforms();
  const issues = fileSizeIssues(selection,platforms,access);
  if (issues.length) {
    updateForm();
    // Reopen only for a new file or a newly checked, incompatible destination.
    if (!event || (event.target.checked && issues.some(issue => issue.platform === event.target.value))) {
      sizeDialog.show(selection,issues,Boolean(file));
    }
    return;
  }
  const acceptsFormat = !file || platforms.every(platform => {
    if (platform === "linkedin") return file.type === "video/mp4";
    const formats = access.destinations?.find(target => target.platform === platform)?.mediaTypes;
    return formats ? formats.includes(file.type) : file.type === "video/mp4" || !["youtube","tiktok"].includes(platform);
  });
  if (file && (platformField.hidden || platforms.length) && acceptsFormat && !linkedInVideoIssue(platforms) && !threadsMediaIssue(platforms)) {
    // Consume once. A second checkbox change must not create another session.
    delete selection.pendingFile;
    void uploadSelection(selection, file, file.size > (access.directUploadThreshold ?? access.uploadLimit));
  } else updateForm();
}

async function uploadSelection(current, file, large) {
  preview.start();
  updateForm();
  try {
    const transfer = {
      signal: current.controller.signal,
      onControl(toggle, reason) { if (selection === current) preview.control(toggle, reason); },
      onResume(offset) { if (selection === current) preview.resumed(offset, file.size); },
      onRecover() { if (selection === current) preview.recovering(); },
      onUploadProgress(event) {
        if (selection === current && !current.uploaded) preview.update(event);
      },
    };
    if (large) {
      const { uploadUrl } = await startResumableSocialUpload(user, current.id, current.size);
      if (selection !== current) return;
      current.receipt = await resumeSocialVideo(uploadUrl, file, transfer);
    } else {
      await uploadSocialMedia(user, current.id, file, transfer);
    }
    if (selection !== current) return;
    current.uploaded = true;
    preview.finish(current.receipt);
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

// Asynchronous account checks must never rewrite an edited post or promote
// an explicit save-only selection to a live delivery.
const keepChoices = () => { untouched = false; };
form.addEventListener("input", keepChoices, true);
form.addEventListener("change", keepChoices, true);
document.querySelector(".social-connections").addEventListener("click", keepChoices, true);
input.addEventListener("change", () => selectFile(input.files));
caption.addEventListener("input", () => updateForm(false));
videoTitle.addEventListener("input", () => updateForm(false));
platformField.addEventListener("change", checkDestinations);
byId("social-preview").addEventListener("loadedmetadata", event => {
  if (selectedPlatforms().some(name => ["linkedin","threads"].includes(name))) checkDestinations(event);
}, true);
remove.addEventListener("click", () => {
  if (sending) return;
  input.value = "";
  clearSelection();
  status.textContent = copy("הקובץ הוסר מהפוסט.", "File removed from the post.");
  input.focus();
});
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
function deliverySummary(targets, platforms) {
  const results = platforms.map(platform => targets?.find(target => target.platform === platform)?.status);
  if (results.every(state => state === "published")) {
    return copy("הפרסום הושלם בכל היעדים שנבחרו.", "Published to all selected destinations.");
  }
  if (results.some(state => ["unknown", "failed", "needs_attention"].includes(state))) {
    return copy("חלק מהיעדים דורשים בדיקה. התוצאות מופיעות בהיסטוריה.", "Some destinations need attention. See history for delivery results.");
  }
  if (results.some(state => ["processing", "provider_processing"].includes(state))) {
    return copy("המדיה עדיין בעיבוד. אפשר לבדוק את המצב בהיסטוריה.", "Media is still processing. Check the latest status in history.");
  }
  return copy("תוצאת ההעלאה מופיעה בהיסטוריה.", "The upload outcome is shown in history.");
}

form.noValidate = true;
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const scheduledAt = updateForm();
  if (approve.disabled) return;
  const current = selection;
  const ticket = generation;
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
    if (scheduledAt) {
      status.textContent = copy("מתזמנים את הפרסום…", "Scheduling the post…");
      try {
        await scheduleSocialPost(user, current.id, platforms, scheduledAt);
        message = copy("הפוסט תוזמן. אפשר לשנות את המועד בלוח הפרסומים.", "Post scheduled. You can edit the time in the calendar.");
      } catch {
        message = copy("הפוסט נשמר. לא ניתן לאמת את התזמון. בדקו בלוח לפני פעולה נוספת.", "Post saved. Schedule unconfirmed. Check the calendar before taking another action.");
      }
      if (selection !== current) return;
      calendar.showScheduled(scheduledAt);
    } else if (deliveryMode) {
      const live = deliveryMode === "live";
      status.textContent = live ? copy("שולחים לחשבונות שנבחרו…", "Sending to the selected accounts…") : copy("שולח לספקי הבדיקה שנבחרו…", "Sending to the selected simulated providers…");
      try {
        const result = await dispatchSocialPost(user, current.id, platforms, deliveryMode);
        message = live ? deliverySummary(result?.post?.targets, platforms) : copy("תוצאות ההדמיה מופיעות בהיסטוריה לפי יעד.", "Simulation results are shown by destination in history.");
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
    const threadsError = {
      SOCIAL_MEDIA_THREADS_VIDEO_LIMIT: copy("בחרו סרטון MP4 עד 1GB ובאורך עד חמש דקות ל־Threads.", "Choose an MP4 up to 1 GB and five minutes for Threads."),
      SOCIAL_MEDIA_THREADS_PHOTO_LIMIT: copy("בחרו תמונת JPEG או PNG עד 8MB ל־Threads.", "Choose a JPEG or PNG up to 8 MB for Threads."),
      SOCIAL_MEDIA_THREADS_CAPTION_LIMIT: copy("קצרו את הטקסט ל־Threads לעד 500 תווים וחמישה קישורים.", "Shorten the Threads caption to 500 characters and five links."),
      SOCIAL_MEDIA_THREADS_ACCOUNT_REQUIRED: copy("חברו את החשבון @wifigate.io ב־Threads לפני אישור הפוסט.", "Connect @wifigate.io on Threads before approval."),
      THREADS_CONSENT_REQUIRED: copy("חדשו את ההרשאה לחשבון Threads.", "Renew Threads authorization."),
      THREADS_WRONG_ACCOUNT: copy("בחרו את החשבון @wifigate.io ב־Threads.", "Choose the @wifigate.io account on Threads."),
    }[error.code];
    status.textContent = threadsError || (error.status === 409
      ? copy("הקובץ כבר אושר עם טקסט או פלטפורמות אחרים.", "This upload was already approved with different text or platforms.")
      : copy("לא ניתן לאשר כעת. אפשר לנסות שוב.", "Approval failed. You can try again."));
  } finally {
    if (ticket === generation) {
      sending = false;
      updateForm();
    }
  }
});

async function showAccount(identity, ticket) {
  const account = parsePlatformIdentity(await getPlatformProfile(identity), identity.uid);
  if (ticket !== generation) return;
  profile.update({ platformRole: account.platformRole }, account.user);
  profile.avatar.bind(identity);
  // The same verified founder check as the other founder pages.
  if (canOpenFactory(account)) {
    founderNav = createFounderNav({ area: "social-media", language, identity: account });
    backLink.replaceWith(founderNav);
  }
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
  founderNav?.replaceWith(backLink);
  founderNav = undefined;
  signOutButton.disabled = !identity;
  clearProductSwitcher(byId("product-switcher"));
  document.querySelector("[data-role-guide=open]")?.remove();
  access = undefined;
  untouched = true;
  sending = false;
  byId("social-access-status").append(status);
  document.querySelector(".social-connections").hidden = true;
  calendar?.dispose();
  calendar = undefined;
  tutorialQueue?.dispose();
  tutorialQueue = undefined;
  youtubeStatus = undefined;
  metaConnection = undefined;
  disposeLinkedIn?.();
  disposeLinkedIn = undefined;
  linkedinStatus = undefined;
  disposeThreads?.();
  disposeThreads = undefined;
  threadsStatus = undefined;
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
    byId("social-feedback").append(status);
    const simulation = result.delivery?.mode === "simulation";
    byId("platforms-help").textContent = simulation
      ? copy("בחרו יעדים לבדיקה. היעדים הזמינים מודגשים.", "Select destinations to test. Only configured simulators are available.")
      : copy("בחרו רשת אחת או יותר לפוסט הזה.", "Choose one or more networks for this post.");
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
    if (result.linkedinConnectionEnabled === true) {
      const publishing = linkedInAvailable() && result.delivery?.mode === "live" && result.delivery.platforms.includes("linkedin") &&
        result.destinations?.some(d => d.platform === "linkedin" && d.publishingEnabled);
      disposeLinkedIn = mountLinkedInConnection(byId("social-linkedin-connection"), user, copy, publishing, state => {
        if (ticket === generation) { linkedinStatus = state; updateForm(); }
      });
    }
    if (result.threadsConnectionEnabled === true) {
      const publishing = threadsAvailable() && result.delivery?.mode === "live" && result.delivery.platforms.includes("threads") &&
        threadsDestination(result.destinations).publishingEnabled === true;
      disposeThreads = mountThreadsConnection(byId("social-threads-connection"), user, copy, publishing, state => {
        if (ticket !== generation) return;
        threadsStatus = state;
        const platforms = selectedPlatforms();
        if (state === "connected" && platforms.includes("threads") && selection?.pendingFile &&
            !fileSizeIssues(selection, platforms, access).length) checkDestinations();
        else updateForm();
      });
    }
    document.querySelector(".social-connections").hidden = !(result.metaConnectionEnabled || result.youtubeConnectionEnabled || disposeLinkedIn || disposeThreads);
    if (result.schedulingEnabled === true && result.delivery?.mode === "live" && Array.isArray(result.selectablePlatforms)) {
      calendar = mountSocialCalendar(user, language, copy, updateForm, () => historyView?.refresh());
    }
    if (result.tutorialQueueEnabled === true) {
      tutorialQueue = mountTutorialQueue(byId("social-tutorials"), user, language, copy);
    }
    if (result.youtubeConnectionEnabled) mountYoutubeConnection(byId("social-youtube-connection"), user, copy, youtubeDestination?.publishingEnabled, state => {
      if (ticket === generation) { youtubeStatus = state; updateForm(); }
    }, () => {
      if (ticket === generation) tutorialQueue?.refresh();
    });
    // Older servers accept only media and text. Reveal the picker once the server can save it.
    platformField.hidden = !Array.isArray(access.selectablePlatforms);
    const explicitSelection = linkedInAvailable() || result.threadsConnectionEnabled === true;
    for (const option of channelTiles) {
      option.disabled = !platformInputs.includes(option) || !access.selectablePlatforms?.includes(option.value) ||
        (option.value === "linkedin" && !linkedInAvailable()) ||
        (option.value === "threads" && (!threadsAvailable() || simulation)) ||
        (simulation ? !result.delivery.platforms.includes(option.value) : option.value === "tiktok");
      // Newly connected networks must never inherit a prior Meta selection.
      option.defaultChecked = !option.disabled && !explicitSelection && !["tiktok", "linkedin", "threads"].includes(option.value);
      option.checked = option.defaultChecked;
    }
    input.accept = access.mediaTypes.join(",");
    caption.maxLength = access.captionLimit;
    const direct = access.directUploadThreshold ?? access.uploadLimit;
    const video = access.resumableUploadsEnabled ? access.uploadLimit : direct;
    limitNotice.textContent = access.mediaTypes.map(type => {
      const name = type.split("/")[1].toUpperCase();
      return name + " " + formatMediaBytes(type === "video/mp4" ? video : direct, language);
    }).join(" · ");
    limitNotice.dir = "ltr";
    status.textContent = "";
    updateForm();
    form.hidden = false;
    loading?.advance(loadingTicket, 3);
  } catch (error) {
    if (ticket !== generation) return;
    byId("social-access-status").append(status);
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
