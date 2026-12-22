import { approveSocialMedia, socialMediaAvailability, uploadSocialMedia } from "./api/index.js?v=20261222targets";
import { initializeSiteAuth } from "./site-auth.js";
import { pageLanguage } from "./platform-model.js";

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

document.documentElement.lang = hebrew ? "he" : "en";
document.documentElement.dir = hebrew ? "rtl" : "ltr";
document.title = copy("מדיה חברתית | WIFIGATE", document.title);
byId("social-title").textContent = copy("מדיה חברתית", "Social Media");
byId("dashboard-back").textContent = copy("חזרה לדשבורד", "Back to dashboard");
for (const id of ["dashboard-link", "dashboard-back"]) {
  if (hebrew) byId(id).href = "/dashboard/?lang=he";
}
byId("social-file-label").textContent = copy("גררו לכאן מדיה או לחצו להעלאה", "Drop media here or click to upload");
byId("social-choose").textContent = copy("בחירת קובץ", "Choose file");
byId("platforms-label").textContent = copy("בחרו פלטפורמות לפרסום:", "Select publishing platforms:");
byId("platforms-help").textContent = copy("בחרו את הרשתות החברתיות שאליהן תרצו להעלות:", "Choose the social networks for this post.");
byId("social-caption-label").textContent = copy("טקסט לפרסום", "Post text");
caption.placeholder = copy("כתבו כאן את תוכן הפוסט שיפורסם...", "Write your post here…");
cancel.textContent = copy("ביטול", "Cancel");
byId("social-mode").textContent = copy(
  "האישור שומר את הפוסט. השליחה לרשתות ממתינה לאישורי הפלטפורמות.",
  "Approval saves the post. Social publishing is pending platform approval.",
);
byId("approve-label").textContent = copy("אישור ופרסום הפוסט", "Approve and publish post");
status.textContent = copy("בודקים הרשאה…", "Checking access…");

function selectedPlatforms() {
  return platformInputs.filter((option) => option.checked && !option.closest("label").hidden).map((option) => option.value);
}

function updateForm() {
  input.disabled = sending;
  caption.disabled = sending;
  cancel.disabled = sending;
  platformField.disabled = sending;
  byId("social-count").textContent = caption.value.length + " / " + (access?.captionLimit ?? 2200).toLocaleString("en-US");
  approve.disabled = sending || !selection?.uploaded || !caption.value.trim() ||
    (!platformField.hidden && selectedPlatforms().length === 0);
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
  const current = { id: crypto.randomUUID(), uploaded: false };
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
  sending = true;
  updateForm();
  status.textContent = copy("שומר את האישור…", "Saving approval…");
  try {
    const platforms = platformField.hidden ? undefined : selectedPlatforms();
    await approveSocialMedia(user, current.id, caption.value, platforms);
    if (selection !== current) return;
    clearSelection();
    form.reset();
    status.textContent = copy("הפוסט אושר ונשמר. הוא עדיין לא נשלח לסושיאל.", "Post approved and saved. It has not been sent to social platforms.");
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

initializeSiteAuth(async (identity) => {
  const ticket = ++generation;
  user = identity;
  access = undefined;
  form.hidden = true;
  form.reset();
  clearSelection();
  if (!user) {
    status.textContent = copy("התחברו דרך הדשבורד כדי להמשיך.", "Sign in from the dashboard to continue.");
    return;
  }
  try {
    const result = await socialMediaAvailability(user);
    if (ticket !== generation || !result.stagingEnabled) return;
    access = result;
    // Older servers accept only media and text. Reveal the picker once the server can save it.
    platformField.hidden = !Array.isArray(access.selectablePlatforms);
    for (const option of platformInputs) {
      option.closest("label").hidden = !access.selectablePlatforms?.includes(option.value);
    }
    input.accept = access.mediaTypes.join(",");
    caption.maxLength = access.captionLimit;
    const maxMiB = access.uploadLimit / (1024 * 1024);
    limitNotice.textContent = copy(
      `JPEG, PNG או MP4 · עד ${maxMiB} MB`,
      `JPEG, PNG or MP4 · up to ${maxMiB} MB`,
    );
    status.textContent = "";
    updateForm();
    form.hidden = false;
  } catch (error) {
    if (ticket !== generation) return;
    status.textContent = error.status === 403
      ? copy("הגישה זמינה למייסדים מורשים בלבד.", "Access is restricted to authorized founders.")
      : copy("מדיה חברתית אינה זמינה כרגע.", "Social Media is currently unavailable.");
  }
}).catch(() => {
  status.textContent = copy("אימות ההתחברות לא זמין כרגע.", "Sign-in verification is currently unavailable.");
});
