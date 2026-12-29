import { formatMediaBytes } from "./social-transfer.js?v=20261224transfer3";

// Meta's published ceilings are decimal. An older server may express the
// same photo caps in binary units. Always take the smaller advertised limit.
const providerCaps = {
  instagram: {photoLimit: 8_000_000, videoLimit: 300_000_000},
  facebook: {photoLimit: 10_000_000},
  // Reference limits only. The composer never enables a destination from
  // this table. The dashboard's own ceiling may be lower than these.
  threads: {photoLimit: 8_000_000, videoLimit: 1_000_000_000},
  linkedin: {videoLimit: 500_000_000},
  tiktok: {photoLimit: 20_000_000, videoLimit: 4_000_000_000},
  x: {photoLimit: 5_000_000, videoLimit: 512_000_000},
};

export function effectiveLimit(platform, kind, target) {
  const supplied = target?.[kind];
  return Math.min(providerCaps[platform]?.[kind] ?? Infinity,
    Number.isSafeInteger(supplied) && supplied > 0 ? supplied : Infinity);
}

// A dashboard cap is not a provider guarantee. Only show a provider-specific
// restriction when that selected destination declared a tighter limit.
export function fileSizeIssues(file, platforms, access) {
  if (!file || !access) return [];
  const video = file.type === "video/mp4";
  const direct = Math.min(access.uploadLimit, access.directUploadThreshold ?? access.uploadLimit);
  const cap = video && access.resumableUploadsEnabled ? access.uploadLimit : direct;
  const issues = [];
  if (file.size > cap) issues.push({platform: null, limit: cap});
  for (const platform of platforms) {
    const target = access.destinations?.find(item => item.platform === platform);
    const limit = effectiveLimit(platform, video ? "videoLimit" : "photoLimit", target);
    if (limit < cap && file.size > limit) {
      issues.push({platform, limit});
    }
  }
  return issues;
}

const byId = id => document.getElementById(id);
function text(tag, label) {
  const node = document.createElement(tag);
  node.textContent = label;
  return node;
}

export function mountSizeDialog({ language, copy, input, platformInputs }) {
  const dialog = byId("social-size-dialog");
  const change = byId("social-size-change");
  const fileRow = byId("social-size-file");
  const limits = byId("social-size-limits");
  const choose = byId("social-size-choose");
  const bytes = new Intl.NumberFormat(language);
  const title = byId("social-size-title");
  let destination;
  const close = () => {
    if (dialog.open) dialog.close();
    destination = undefined;
    fileRow.replaceChildren();
    limits.replaceChildren();
  };
  byId("social-size-close").setAttribute("aria-label",copy("סגירה","Close"));
  byId("social-size-close").addEventListener("click",close);
  dialog.addEventListener("cancel",event => {
    event.preventDefault();
    close();
  });
  choose.textContent = copy("בחירת קובץ אחר","Choose another file");
  choose.addEventListener("click", () => {
    close();
    input.focus();
    input.click();
  });
  change.textContent = copy("שינוי יעדים","Change destinations");
  change.addEventListener("click", () => {
    const target = destination;
    close();
    target?.focus();
  });
  byId("social-size-max").textContent = copy("גודל מרבי מותר","Maximum file size");

  function measurement(value) {
    const node = document.createElement("div");
    node.className = "size-measure";
    const short = text("bdi",formatMediaBytes(value,language));
    short.dir = "ltr";
    node.append(short);
    if (value >= 1000) {
      const exact = text("small",copy(" בתים"," bytes"));
      exact.prepend(text("bdi",bytes.format(value)));
      node.append(exact);
    }
    return node;
  }
  function show(file, issues, deferred) {
    const absolute = issues.some(issue => !issue.platform);
    const first = issues[0];
    destination = !absolute && platformInputs.find(item => item.value === first.platform);
    change.hidden = !destination;
    title.textContent = copy("הקובץ גדול מדי","File too large");
    const selected = text("div","");
    selected.append(text("bdi",file.name),text("small",copy("גודל הקובץ שנבחר","Selected file size")));
    fileRow.replaceChildren(selected,measurement(file.size));
    const rows = issues.map(({platform,limit}) => {
      const row = document.createElement("li");
      row.className = "size-row";
      const identity = document.createElement("div");
      const channel = platform && byId("channel-" + platform);
      if (channel) {
        const logo = channel.closest("label").querySelector("svg").cloneNode(true);
        const detail = document.createElement("div");
        const provider = ["instagram","facebook","threads"].includes(platform) ? "Meta" : platform === "youtube" ? "Google" : channel.textContent;
        detail.append(text("bdi",channel.textContent));
        if (provider !== channel.textContent) detail.append(text("small",provider));
        identity.append(logo,detail);
      } else {
        identity.append(text("bdi","WIFIGATE"));
      }
      identity.className = "size-channel";
      row.append(identity,measurement(limit));
      return row;
    });
    limits.replaceChildren(...rows);
    byId("social-size-help").textContent = absolute
      ? copy("הקובץ חורג ממגבלת ההעלאה של WIFIGATE. בחרו קובץ קטן יותר.", "The file exceeds the WIFIGATE upload limit. Choose a smaller file.")
      : deferred
        ? copy("אי אפשר להעלות את הקובץ כשהיעדים האלה נבחרו. בחרו קובץ קטן יותר או הסירו את היעדים שחורגים מהמגבלה.", "The upload is blocked for the selected destinations. Choose a smaller file or deselect the destinations whose limits it exceeds.")
        : copy("אי אפשר לאשר את הפוסט ליעדים האלה. בחרו קובץ קטן יותר או הסירו את היעדים שחורגים מהמגבלה.", "The post cannot be approved for these destinations. Choose a smaller file or deselect the destinations whose limits it exceeds.");
    if (!dialog.open) dialog.showModal();
  }
  return {show,close};
}
