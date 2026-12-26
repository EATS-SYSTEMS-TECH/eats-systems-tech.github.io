import { workspaceText } from "./workspace-copy.js";

/** A small decorative drawing beside a guide step or an explanation, in the same
    language as the city and organization drawings. The text carries the meaning. */
export function managerGuideArt(name) {
  const art = document.createElement("img");
  art.className = "manager-guide-art";
  art.src = `/assets/img/manager/guide/${name}.svg?v=20261226art1`;
  art.alt = "";
  art.width = 172;
  art.height = 162;
  art.decoding = "async";
  return art;
}

/** Fit large screenshots to the dialog, with a scrollable native-size view. */
export function managerGuideImageContent(image, language = "en") {
  const t = (he, en) => workspaceText(language, he, en);
  const content = document.createElement("div");
  content.className = "manager-guide-image-content";
  const tools = document.createElement("div");
  tools.className = "manager-guide-image-tools";
  const hint = document.createElement("span");
  hint.textContent = t("הצילום מותאם לחלון. אפשר להגדיל ולגלול לפרטים.", "Fit to window. View at full size and scroll to inspect details.");
  const zoom = document.createElement("button");
  zoom.type = "button";
  zoom.className = "manager-button";
  zoom.textContent = t("הגדלה ל־100%", "View at 100%");
  zoom.setAttribute("aria-pressed", "false");
  const frame = document.createElement("div");
  frame.className = "manager-setup-image-frame";
  frame.tabIndex = 0;
  frame.setAttribute("aria-label", t("צילום מסך — השתמשו בחצים לגלילה בתצוגה מוגדלת", "Screenshot — use arrow keys to scroll the enlarged view"));
  const preview = document.createElement("img");
  preview.className = "manager-setup-image-preview";
  preview.src = image.src;
  preview.alt = image.alt;
  zoom.addEventListener("click", () => {
    const enlarged = frame.classList.toggle("is-zoomed");
    zoom.setAttribute("aria-pressed", String(enlarged));
    zoom.textContent = enlarged ? t("התאמה לחלון", "Fit to window") : t("הגדלה ל־100%", "View at 100%");
  });
  frame.append(preview);
  tools.append(hint, zoom);
  content.append(tools, frame);
  return content;
}
