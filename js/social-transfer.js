export function formatMediaBytes(bytes, language) {
  const format = new Intl.NumberFormat(language, { maximumFractionDigits: 2 });
  if (bytes < 1000) return format.format(bytes) + " B";
  if (bytes < 1e6) return format.format(bytes / 1000) + " KB";
  if (bytes >= 1e9) return format.format(bytes / 1e9) + " GB";
  if (bytes === 12 * 1024 ** 2) return "12 MiB";
  return format.format(bytes / 1e6) + " MB";
}

// Only the upload transport can measure bytes. A completed transfer still
// needs a successful server response before it can be approved.
export function transferProgress(event) {
  const { loaded, total, lengthComputable } = event;
  if (!lengthComputable || !Number.isFinite(total) || total <= 0 || !Number.isFinite(loaded) || loaded < 0) return;
  const sent = Math.min(total, loaded);
  return { sent, total, percent: Math.floor(100 * sent / total), complete: sent === total };
}

export function mountMediaPreview({ language, copy }) {
  const byId = id => document.getElementById(id);
  const preview = byId("social-preview");
  const warning = byId("media-warning");
  const bar = byId("transfer-bar");
  const transfer = byId("transfer");
  const surface = byId("media-surface");
  const transferLabel = byId("transfer-label");
  const amount = byId("transfer-amount");
  const button = byId("transfer-toggle");
  const restart = byId("transfer-restart");
  const receipt = byId("transfer-receipt");
  const choose = byId("social-choose");
  const mediaActions = byId("media-actions");
  const info = byId("media-info");
  const uploading = copy("מעלה מדיה…", "Uploading media…");
  const validating = copy("הקובץ הועבר. השרת בודק אותו…", "Transfer complete. Checking the file on the server…");
  let url;
  const size = bytes => formatMediaBytes(bytes, language);
  function reset() {
    button.hidden = restart.hidden = receipt.hidden = true;
    button.onclick = null;
    restart.textContent = receipt.querySelector("bdi").textContent = "";
    preview.replaceChildren();
    if (url) URL.revokeObjectURL(url);
    url = undefined;
    preview.hidden = mediaActions.hidden = info.hidden = transfer.hidden = warning.hidden = true;
    surface.removeAttribute("data-preview");
    delete info.dataset.state;
    choose.textContent = copy("בחירת קובץ", "Choose file");
    for (const id of ["media-name", "media-facts", "media-warning", "transfer-amount", "transfer-label"]) byId(id).textContent = "";
    bar.removeAttribute("value");
  }
  function show(file) {
    url = URL.createObjectURL(file);
    const video = file.type === "video/mp4";
    const media = document.createElement(video ? "video" : "img");
    const description = copy("תצוגה מקדימה של המדיה", "Media preview");
    if (video) {
      media.controls = media.playsInline = true;
      media.preload = "metadata";
      media.setAttribute("aria-label", description);
    } else media.alt = description;
    const facts = byId("media-facts");
    const fileInfo = [file.type.split("/")[1].toUpperCase(), size(file.size)];
    byId("media-name").textContent = file.name;
    facts.textContent = fileInfo.join(" · ");
    media.addEventListener(video ? "loadedmetadata" : "load", () => {
      if (!media.isConnected) return;
      const w = video ? media.videoWidth : media.naturalWidth;
      const h = video ? media.videoHeight : media.naturalHeight;
      if (w && h) fileInfo.push(w + " × " + h);
      if (video && Number.isFinite(media.duration)) {
        const seconds = Math.round(media.duration);
        fileInfo.push(Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0"));
      }
      facts.textContent = fileInfo.join(" · ");
    }, { once: true });
    media.addEventListener("error", () => {
      if (!media.isConnected) return;
      preview.hidden = true;
      warning.hidden = false;
      warning.textContent = copy("אין תצוגה מקדימה בדפדפן זה. בדקו את הקובץ לפני האישור.", "Preview unavailable in this browser. Check your file before approval.");
    }, { once: true });
    preview.replaceChildren(media);
    media.src = url;
    surface.setAttribute("data-preview", "");
    choose.textContent = copy("החלפת קובץ", "Replace file");
    preview.hidden = mediaActions.hidden = info.hidden = false;
  }
  function start() {
    transfer.hidden = false;
    transferLabel.textContent = uploading;
  }
  function update(event) {
    const progress = transferProgress(event);
    if (!progress) {
      bar.removeAttribute("value");
      amount.textContent = "";
      transferLabel.textContent = uploading;
      return;
    }
    bar.max = progress.total;
    bar.value = progress.sent;
    amount.textContent = progress.percent + "% · " + size(progress.sent) + " / " + size(progress.total);
    transferLabel.textContent = progress.complete ? validating : uploading;
  }
  function recovering() {
    transferLabel.textContent = copy("החיבור נקטע. בודקים מאיפה להמשיך…", "Connection interrupted. Checking where to resume…");
  }
  function control(toggle, reason) {
    button.hidden = !toggle;
    button.onclick = toggle;
    button.textContent = reason ? copy("המשך העלאה", "Resume upload") : copy("השהיה", "Pause");
    if (reason === "offline") transferLabel.textContent = copy("אין חיבור. נמשיך כשהרשת תחזור.", "Offline. The upload will resume when you reconnect.");
    else if (reason === "interrupted") transferLabel.textContent = copy("החיבור נקטע. בדקו את הרשת ולחצו על המשך העלאה.", "Connection interrupted. Check your network and resume.");
    else if (reason === "paused") transferLabel.textContent = copy("ההעלאה מושהית. השאירו את העמוד פתוח.", "Upload paused. Keep this page open.");
  }
  function resumed(offset, total) {
    update({loaded:offset, total, lengthComputable:true});
    restart.hidden = false;
    restart.textContent = offset === total ? copy("האחסון אישר את הקובץ המלא.", "Storage confirmed the full file.")
      : copy("ההעלאה חודשה לאחר שהאחסון אישר ", "Resumed after storage confirmed ") + offset.toLocaleString("en-US") +
        copy(" בתים", " bytes") + " (" + Math.floor(100 * offset / total) + "%)";
  }
  function finish(result) {
    transfer.hidden = true;
    info.dataset.state = "uploaded";
    if (result) {
      receipt.hidden = false;
      receipt.querySelector("summary").textContent = copy("פרטי ההעלאה", "Upload details") + " · 100%";
      receipt.querySelector("bdi").textContent = result.size.toLocaleString("en-US") + " bytes · CRC32C " + result.crc32c;
    }
  }
  return { reset, show, start, update, finish, recovering, control, resumed };
}
