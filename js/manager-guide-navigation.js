import { workspaceFormat, workspaceText } from "./workspace-copy.js";
import { managerUiIcon } from "./manager-ui-icons.js";

const node = (tag, text, className) => {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
};

/** Reading a guide never executes the operation it describes. With `finish`
    ({ label, icon, onShow, onDone }) the guide closes on a separate finish screen;
    otherwise its last step carries the completion message. */
export function attachManagerGuideNavigation({ guide, steps, language, labels, completionText, finish }) {
  const t = (he, en) => workspaceText(language, he, en);
  const count = steps.children.length;
  const journey = node("section", undefined, "manager-setup-journey");
  journey.setAttribute("aria-label", t("התקדמות במדריך", "Guide progress"));
  const heading = node("div", undefined, "manager-setup-journey-heading");
  const status = node("span");
  heading.append(node("strong", t("צעד אחר צעד, בדרך שלכם", "One step at a time")), status);
  const meter = node("progress", undefined, "manager-setup-meter");
  meter.max = count;
  meter.setAttribute("aria-label", t("התקדמות בשלבי ההדרכה", "Guide step progress"));
  const markers = node("div", undefined, "manager-setup-markers");
  const buttons = [...steps.children].map((step, index) => {
    const button = node("button");
    button.type = "button";
    button.setAttribute("aria-label", workspaceFormat(language, `שלב ${index + 1}: `, "Step {0}: ", index + 1) + step.querySelector(".manager-setup-step-copy strong").textContent);
    button.append(node("span", String(index + 1), "manager-setup-marker-number"), node("span", labels[index], "manager-setup-marker-label"));
    button.addEventListener("click", () => select(index, true));
    markers.append(button);
    return button;
  });
  journey.append(heading, meter, markers);

  const completion = node("div", undefined, "manager-setup-completion");
  const celebration = node("span", undefined, "manager-setup-celebration");
  celebration.setAttribute("aria-hidden", "true");
  celebration.append(managerUiIcon("check"));
  for (let i = 0; i < 8; i++) {
    const spark = node("i");
    spark.style.setProperty("--spark", i);
    celebration.append(spark);
  }
  const copy = node("div");
  copy.append(node("strong", t("כל הכבוד, סיימתם את המדריך!", "Nicely done — guide complete!")), node("p", completionText));
  completion.append(celebration, copy);
  if (finish) completion.hidden = true;
  else steps.lastElementChild.prepend(completion);

  const controls = node("div", undefined, "manager-setup-controls");
  const previous = node("button", undefined, "manager-setup-previous");
  const next = node("button", undefined, "manager-setup-next");
  previous.type = next.type = "button";
  if (steps.id) { previous.setAttribute("aria-controls", steps.id); next.setAttribute("aria-controls", steps.id); }
  previous.append(managerUiIcon("previous"), node("span", t("הקודם", "Previous")));
  const progress = node("span", undefined, "manager-setup-progress");
  progress.setAttribute("role", "status");
  progress.setAttribute("aria-live", "polite");
  let selected = 0;
  let ended = false;
  const reveal = () => finish ? guide.scrollTo({ top: 0 }) : journey.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  function showFinish() {
    ended = true;
    steps.hidden = true;
    completion.hidden = false;
    guide.dataset.guideComplete = "true";
    buttons.forEach((button) => {
      button.removeAttribute("aria-current");
      button.classList.add("is-complete");
    });
    status.textContent = "";
    progress.textContent = copy.firstElementChild.textContent;
    next.replaceChildren(node("span", finish.label), managerUiIcon(finish.icon ?? "refresh"));
    next.setAttribute("data-unmirrored", "");
    reveal();
    finish.onShow?.();
  }
  function select(index, scroll = false) {
    if (index < 0 || index >= count) return;
    selected = index;
    const last = index === count - 1;
    const finished = last && !finish;
    if (finish) {
      ended = false;
      steps.hidden = false;
      completion.hidden = true;
    }
    guide.dataset.guideComplete = String(finished);
    meter.value = index + 1;
    const text = workspaceFormat(language, `שלב ${index + 1} מתוך ${count}`, "Step {0} of {1}", index + 1, count);
    meter.setAttribute("aria-valuetext", text);
    status.textContent = last ? workspaceFormat(language, `${count} מתוך ${count} · השלב האחרון`, "{0} of {1} · Final step", count, count) : text;
    progress.textContent = text;
    buttons.forEach((button, i) => {
      if (i === index) button.setAttribute("aria-current", "step"); else button.removeAttribute("aria-current");
      button.classList.toggle("is-complete", i < index || finished);
    });
    [...steps.children].forEach((step, i) => { step.hidden = i !== index; });
    for (const image of steps.children[index].querySelectorAll("img")) image.loading = "eager";
    previous.disabled = index === 0;
    next.replaceChildren(node("span", last ? t("סיום המדריך", "Finish guide") : t("הבא", "Next")), managerUiIcon(last ? "check" : "next"));
    next.toggleAttribute("data-unmirrored", last);
    if (previous.disabled && document.activeElement === previous) next.focus({ preventScroll: true });
    if (scroll) reveal();
  }
  previous.addEventListener("click", () => select(ended ? selected : selected - 1, true));
  next.addEventListener("click", () => {
    if (ended) finish.onDone();
    else if (selected < count - 1) select(selected + 1, true);
    else if (finish) showFinish();
    else { guide.open = false; select(0); guide.querySelector("summary").focus(); }
  });
  controls.append(previous, progress, next);
  guide.classList.add("manager-setup-wizard");
  guide.append(journey, steps);
  if (finish) guide.append(completion);
  guide.append(controls);
  select(0);
}
