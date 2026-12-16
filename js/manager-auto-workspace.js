import { managerFeatureArt, managerTimingArt } from "./manager-art.js";
import { managerPersonInitials } from "./manager-people-workspace.js";
import { workspaceText } from "./workspace-copy.js";
const node = (tag, text, cls) => {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (cls) element.className = cls;
  return element;
};
export function createManagerAutoStatus({ config, language = "en", action }) {
  const t = (h, e) => workspaceText(language, h, e);
  const enabled=config?.enabled;
  const card=node("section",undefined,"manager-auto-settings");
  const identity=node("div",undefined,"manager-auto-identity");
  const icon=node("img",undefined,"manager-auto-artwork");
  icon.src="/assets/wifigate_features/auto_open.svg";icon.alt="";icon.width=72;icon.height=56;icon.setAttribute("aria-hidden","true");
  identity.append(icon);
  identity.append(node("span","AUTO OPEN","manager-auto-kicker"),node("h4",t("פתיחה אוטומטית","Automatic opening")),node("p",t("ניהול הפתיחה האוטומטית למשתמשים שנרשמו במערכת.","Manage automatic opening for users enrolled on this system.")));
  const badge=node("span",enabled===true?t("מופעל","Enabled"):enabled===false?t("כבוי","Disabled"):t("המצב לא זמין","Status unavailable"),"manager-auto-status");
  badge.dataset.state=enabled===true?"enabled":enabled===false?"disabled":"unknown";
  const controls=node("div",undefined,"manager-auto-controls");
  controls.append(badge);
  if (action) {
    action.setAttribute("aria-pressed", String(enabled));
    action.title = action.textContent;
    controls.append(action);
  }
  card.append(identity, controls, managerFeatureArt("auto", language));
  if(config?.command?.startsWith("PULSE")&&config.timings?.[config.command]) {
    const seconds=Object.fromEntries(Object.entries(config.timings[config.command]).map(([key,value])=>[key,key.startsWith("pulseWidth")?Number(value)/1000:value]));
    card.append(managerTimingArt(config.command,seconds,language));
  }
  return card;
}
export function createManagerAutoPerson(person, language = "en") {
  const t = (h, e) => workspaceText(language, h, e);
  const name=person.name||t("משתמש רשום","Enrolled user");
  const row=node("article",undefined,"manager-auto-user");
  const avatar = node("span", managerPersonInitials(name), "manager-auto-avatar");
  avatar.setAttribute("aria-hidden","true");
  const phone=person.localNumber ? (person.countryCode?`+${person.countryCode} ${person.localNumber}`:String(person.localNumber)) : "";
  const number=node("bdi",phone,"manager-auto-phone"); number.dir="ltr";
  const badge=node("span",person.allowed===false?t("הרשאת Auto Open כבויה","Auto Open permission disabled"):person.allowed===true?t("מורשה ל־Auto Open","Auto Open permitted"):t("רשום ל־Auto Open","Enrolled for Auto Open"),"manager-auto-user-badge"+(person.allowed===false?" is-disabled":""));
  row.append(avatar,node("strong",name),number,badge);
  row.dataset.search=`${name} ${person.countryCode||""}${person.localNumber||""} ${phone}`.toLocaleLowerCase();
  return row;
}
