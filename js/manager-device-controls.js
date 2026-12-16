import { workspaceFormat, workspaceText } from "./workspace-copy.js";
import { managerFeatureArt } from "./manager-art.js";
import { managerUiIcon } from "./manager-ui-icons.js";
import { createManagerSectionHeading } from "./manager-section-heading.js";
import qrcode from "./vendor/qrcode-generator.js";
import { managerRfDetails, managerHardwareType } from "./manager-device-details.js";

const el = (tag, text, cls) => {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (cls) n.className = cls;
  return n;
};
const definitions = {
  override: {
    feature: "GATE_OVERRIDE",
    read: "ADMIN_GET_GATE_OVERRIDE",
    title: ["עקיפת מצב השער", "Gate override"],
  },
  wiring: {
    feature: "RELAY_WIRING",
    read: "ADMIN_GET_RELAY_WIRING",
    title: ["החלפת חיווט", "Swap wiring"],
  },
  sensor: {
    feature: "SENSORS",
    read: "ADMIN_GET_SENSOR_CONFIG",
    title: ["חיישן", "Sensor"],
  },
  rf: {
    feature: "RF_LEARN",
    read: "ADMIN_RF_GET",
    title: ["לימוד שלט", "Remote learning"],
  },
  firmware: {
    feature: "FOTA",
    read: "ADMIN_FOTA_GET_STATUS",
    title: ["עדכון קושחה", "Firmware update"],
  },
  reset: {
    feature: "MANAGER_FACTORY_RESET",
    title: ["איפוס להגדרות יצרן", "Factory reset"],
  },
  qr: {
    feature: "MANAGER_QR_LABEL",
    title: ["מדבקת QR Code", "QR Code label"],
  },
};

export async function renderManagerDeviceControls({
  root,
  kind,
  connection,
  language = "en",
  confirm,
  ensureRecent,
  isCurrent,
  errorText,
  onRefresh,
  onFirmwareUpdate,
  onFactoryReset,
  firmwareSource,
  qrSource,
}) {
  const t = (he, en) => (workspaceText(language, he, en)),
    spec = definitions[kind];
  let disposed = false,
    timer,
    operation,
    labelTimer,
    labelImage,
    labelEpoch = 0,
    labelAuthenticating = false;
  const alive = () => !disposed && isCurrent() && Boolean(connection.session);
  const controls = el("div", undefined, "manager-device-controls");
  controls.dataset.deviceAction = kind;
  const panel = el("section", undefined, "manager-settings-card manager-command-panel");
  const preview = el("div", undefined, "manager-command-preview");
  const actions = el("footer", undefined, "manager-command-actions");
  const addStep = (icon, title, description) => {
    const step = el("div", undefined, "manager-command-step");
    step.append(managerUiIcon(icon), el("strong", title), el("p", description));
    panel.append(step);
  };
  const sectionTitle = {
    override: t("מצב השער", "Gate mode"),
    wiring: t("מגעי הממסר", "Relay contacts"),
    sensor: t("פעולת החיישן", "Sensor operation"),
    rf: t("חיבור שלט", "Pair a remote"),
    firmware: t("גרסאות הבקר", "Controller versions"),
    reset: t("מה יימחק באיפוס?", "What will be erased?"),
    qr: t("הצגת המדבקה", "Display the label"),
  };
  panel.append(el("h4", sectionTitle[kind]));
  if (kind !== "qr") preview.append(managerFeatureArt(kind));
  const state = el("p", "", "manager-supporting-copy");
  state.setAttribute("role", "status");
  controls.append(panel, preview);
  panel.append(state);
  const icon = { rf:"signal", sensor:"signal", override:"gate", reset:"refresh" }[kind] ?? kind;
  root.append(createManagerSectionHeading({ title:t(...spec.title), icon }), controls);
  const clearLabel = () => {
    labelEpoch++;
    clearTimeout(labelTimer);
    labelImage?.replaceChildren();
  };
  const visibility = () => {
    if (document.hidden && !labelAuthenticating) clearLabel();
  };
  const dispose = () => {
    disposed = true;
    clearTimeout(timer);
    clearLabel();
    document.removeEventListener("visibilitychange", visibility);
  };
  const message = (error) => {
    const safeCode = error?.code || error?.message;
    if (/^[A-Z_]{1,64}$/.test(safeCode || "")) console.warn("Manager control refused",kind,safeCode);
    if (alive()) {
      state.textContent = errorText(error);
      state.setAttribute("role", "alert");
    }
  };
  const button = (text, action, primary = false) => {
    const b = el(
      "button",
      text,
      "manager-button" + (primary ? " primary" : ""),
    );
    b.type = "button";
    b.addEventListener("click", async () => {
      if (!alive() || b.disabled) return;
      b.disabled = true;
      try {
        await action();
      } catch (error) {
        message(error);
      } finally {
        b.disabled = false;
      }
    });
    actions.append(b);
    return b;
  };
  if (!connection.capabilities?.data?.features?.includes(spec.feature)) {
    state.textContent = t(
      "הקושחה במערכת זו עדיין אינה תומכת בפעולה הזו דרך Manager.",
      "This system's firmware does not yet support this action through Manager.",
    );
    return { dispose };
  }
  let data = spec.read ? (await connection.command(spec.read)).data : null;
  if (!alive()) return { dispose };
  const save = async (command, payload, question) => {
    if (!Number.isInteger(data?.revision)) throw new Error("INVALID_RESPONSE");
    if (!(await confirm(question)) || !alive()) return;
    await connection.command(command, {
      ...payload,
      expectedRevision: data.revision,
    });
    if (alive()) await onRefresh();
  };
  if (kind === "override") {
    const select = el("select", undefined, "manager-override-picker");
    select.setAttribute("aria-label", sectionTitle.override);
    select.size = 3;
    for (const [value, name] of [
      ["NORMAL", t("רגיל", "Normal")],
      ["FORCE_NO", t("פתוח קבוע", "Held open")],
      ["FORCE_NC", t("סגור קבוע", "Held closed")],
    ]) {
      const option = el("option", name);
      option.value = value;
      select.append(option);
    }
    const savedMode = data.override?.mode;
    select.value = savedMode;
    panel.append(select);
    preview.append(
      el("strong", select.selectedOptions[0]?.textContent ?? "—"),
      el("p", t(
        "בחרו מצב רגיל או מצב קבוע שגובר על לוח האירועים והפתיחה הרגילה.",
        "Choose normal operation or a fixed mode that overrides scheduled events and normal opening.",
      )),
    );
    button(
      t("שמירת מצב השער", "Save gate mode"),
      () =>
        save(
          "ADMIN_SET_GATE_OVERRIDE",
          { mode: select.value },
          t("לשנות את המצב הקבוע של השער?", "Change the gate override?"),
        ),
      true,
    );
    button(t("ביטול", "Cancel"), () => { select.value = savedMode; });
  } else if (kind === "wiring" || kind === "sensor") {
    const wiring = kind === "wiring",
      label = el("label", undefined, "manager-control-switch"),
      input = el("input");
    input.type = "checkbox";
    input.checked = wiring
      ? Boolean(data.config?.swapWiring)
      : Boolean(data.config?.enabled);
    const savedValue = input.checked;
    const savedState = wiring
      ? t("החלפת מגעים", "Contact swap")
      : t("חיישן", "Sensor");
    preview.append(el("strong", savedState), el("p", savedValue ? t("פעיל", "Enabled") : t("כבוי", "Disabled")));
    label.append(
      input,
      el(
        "span",
        wiring
          ? t(
              "החלפת מגעי NO/NC לכל פעולות השער",
              "Swap NO/NC for all gate operations",
            )
          : t("הפעלת חיישן", "Enable sensor"),
      ),
    );
    panel.append(label);
    button(
      t("שמירת הגדרות", "Save settings"),
      () =>
        save(
          wiring ? "ADMIN_SET_RELAY_WIRING" : "ADMIN_SET_SENSOR_CONFIG",
          wiring ? { swapWiring: input.checked } : { enabled: input.checked },
          t("לשמור את ההגדרה במערכת?", "Save this setting on the system?"),
        ),
      true,
    );
    button(t("ביטול", "Cancel"), () => { input.checked = savedValue; });
    if (wiring && data.legacyEventSwap) {
      panel.append(
        el(
          "p",
          t(
            "במערכת פעילה גם הגדרת החלפת מגעים ישנה לאירועים בלבד.",
            "A legacy events-only contact swap is also active on this system.",
          ),
        ),
      );
      button(
        t("ביטול ההגדרה הישנה לאירועים", "Remove legacy events-only swap"),
        async () => {
          const events = (await connection.command("ADMIN_LIST_EVENTS")).data;
          if (
            !alive() ||
            !(await confirm(
              t(
                "לבטל את החלפת המגעים הישנה של האירועים?",
                "Remove the legacy event contact swap?",
              ),
            )) ||
            !alive()
          )
            return;
          await connection.command("ADMIN_SET_EVENT_OPTIONS", {
            swapContacts: false,
            expectedRevision: events.revision,
          });
          if (alive()) await onRefresh();
        },
      );
    }
  } else if (kind === "rf") {
    addStep("signal", t("התחילו את הלימוד", "Start learning"), t("לחצו על התחלת לימוד שלט.", "Select Start remote learning."));
    addStep("gate", t("לחצו על השלט ליד הבקר", "Press the remote near the controller"), t("המתינו להודעה שהבקר קלט את השלט.", "Wait for the controller to detect the remote."));
    addStep("check", t("אשרו את השמירה", "Confirm to save"), t("קוד שנקלט יישמר רק לאחר אישורכם.", "A detected code is saved only after your confirmation."));
    const remote = managerRfDetails(data);
    const saved = el(
      "p",
      remote.present === false
        ? t("לא נשמר שלט במערכת.", "No remote saved on this system.")
        : t("שלט שמור במערכת: ", "Stored remote: ") +
            (remote.code || t("לא זמין", "Unavailable")),
    );
    preview.append(saved);
    const saveCode = button(
      t("שמירת השלט שנקלט", "Save detected remote"),
      async () => {
        if (
          !operation ||
          !(await confirm(
            t("לשמור את השלט שנקלט?", "Save the detected remote?"),
          )) ||
          !alive()
        )
          return;
        await connection.command("ADMIN_RF_LEARN_SAVE", {
          operationId: operation,
          expectedRevision: data.revision,
        });
        operation = undefined;
        if (alive()) await onRefresh();
      },
      true,
    );
    saveCode.hidden = true;
    const cancel = button(t("ביטול לימוד", "Cancel learning"), async () => {
      if (operation)
        await connection.command("ADMIN_RF_LEARN_CANCEL", {
          operationId: operation,
        });
      operation = undefined;
      clearTimeout(timer);
      if (alive()) await onRefresh();
    });
    cancel.hidden = true;
    const poll = async () => {
      if (!alive() || !operation) return;
      try {
        const status = (
          await connection.command("ADMIN_RF_LEARN_STATUS", {
            operationId: operation,
          })
        ).data;
        if (!alive() || !operation) return;
        saveCode.hidden = status.state !== "DETECTED";
        preview.dataset.learning = status.state;
        state.textContent =
          status.state === "DETECTED"
            ? t(
                "נקלט שלט. אפשר לשמור או לבטל.",
                "A remote was detected. Save or cancel.",
              )
            : status.state === "LEARNING"
              ? t("ממתינים ללחיצה על השלט…", "Waiting for the remote button…")
              : t("הלימוד הסתיים ללא שמירה.", "Learning ended without saving.");
        if (status.state === "IDLE") {
          operation = undefined;
          cancel.hidden = true;
          start.hidden = false;
        }
        if (status.state === "LEARNING") timer = setTimeout(poll, 1000);
      } catch (error) {
        message(error);
      }
    };
    const start = button(t("התחלת לימוד שלט", "Start remote learning"), async () => {
      if (operation) return;
      const started = (await connection.command("ADMIN_RF_LEARN_START")).data;
      operation = started.operationId;
      start.hidden = true;
      cancel.hidden = false;
      await poll();
    }, true);
    start.prepend(managerUiIcon("signal"));
    if (data.rfCode?.present)
      button(t("מחיקת השלט השמור", "Remove stored remote"), () =>
        save(
          "ADMIN_RF_RESET",
          { confirmation: "reset_rf" },
          t("למחוק את השלט השמור במערכת?", "Remove the stored remote?"),
        ),
      );
  } else if (kind === "qr") {
    addStep("account", t("אימות זהות", "Verify your identity"), t("נדרש אימות כדי להציג את המדבקה.", "Verification is required to display the label."));
    addStep("history", t("שתי דקות לסריקה", "Two minutes to scan"), t("המדבקה תוסתר במעבר ללשונית אחרת או בתום שתי דקות.", "The label is hidden when you switch tabs or after two minutes."));
    addStep("admin", t("גישת מנהל", "Administrator access"), t(
      "המדבקה מאפשרת רישום מנהל במערכת. הציגו אותה רק למי שמורשה לקבל גישת ניהול.",
      "The label allows administrator enrollment. Show it only to someone authorized for administration.",
    ));
    const image = el("div", undefined, "manager-qr-label");
    labelImage = image;
    const placeholder = el("div", undefined, "manager-qr-placeholder");
    placeholder.append(managerUiIcon("qr"), managerUiIcon("admin"));
    preview.append(image, placeholder);
    document.addEventListener("visibilitychange", visibility);
    button(
      t("הצגת מדבקת QR Code", "Show QR Code label"),
      async () => {
        clearLabel();
        const epoch = labelEpoch;
        labelAuthenticating = true;
        try {
          await ensureRecent({ maxAgeSeconds: 240, requireTotp: true });
        } finally {
          labelAuthenticating = false;
        }
        if (!alive() || epoch !== labelEpoch || document.hidden) return;
        const result = (
          await connection.command("ADMIN_GET_QR_PAYLOAD", {
            purpose: "DISPLAY",
          })
        ).data;
        if (!alive() || epoch !== labelEpoch || document.hidden) return;
        if (
          result?.sensitive !== true ||
          !result.payload ||
          Array.isArray(result.payload) ||
          typeof result.payload !== "object" ||
          JSON.stringify(result.payload).length > 2048
        )
          throw new Error("INVALID_RESPONSE");
        if (!qrSource) throw new Error("QR_LABEL_UNAVAILABLE");
        const token = await qrSource(result.payload);
        if (!alive() || epoch !== labelEpoch || document.hidden) return;
        if (typeof token !== "string" || !/^WGQ\.[A-Za-z0-9_-]{40,2800}$/.test(token)) throw new Error("INVALID_RESPONSE");
        const qr = qrcode(0, "M");
        qr.addData(token);
        qr.make();
        image.replaceChildren(
          new DOMParser().parseFromString(
            qr.createSvgTag({ scalable: true, cellSize: 4, margin: 16 }),
            "image/svg+xml",
          ).documentElement,
        );
        image.append(
          el("strong", String(result.payload.n || result.payload.i || "")),
          el("span", `${t("סוג חומרה", "HW Type")}: ${managerHardwareType(result) ?? "—"}`),
          el("small", String(result.firmwareVersion || "—")),
        );
        state.textContent = t("מדבקת WIFIGATE של המערכת מוכנה לסריקה.", "This system's WIFIGATE label is ready to scan.");
        state.setAttribute("role", "status");
        labelTimer = setTimeout(clearLabel, 120000);
      },
      true,
    );
    button(t("הסתרת המדבקה", "Hide label"), clearLabel);
  } else if (kind === "reset") {
    addStep("people", t("מנהלים ומשתמשים", "Administrators and users"), t("כל הרשומות ומפתחות הגישה השמורים בבקר.", "All records and access keys stored on the controller."));
    addStep("history", t("היסטוריה והגדרות", "History and settings"), t("כל הפעולות שתועדו וההגדרות שנשמרו.", "All recorded activity and saved settings."));
    addStep("signal", t("חיבור מרחוק", "Remote access"), t("רשתות ה־Wi-Fi השמורות והרשאת החיבור ל־Manager.", "Saved Wi-Fi networks and Manager authorization."));
    panel.append(
      el(
        "p",
        t(
          "האיפוס מוחק את רשתות ה־Wi-Fi השמורות בבקר, את כל המנהלים והמשתמשים, מפתחות הגישה, ההיסטוריה וההגדרות, ואת הרשאת החיבור ל־WIFIGATE Manager. החיבור הנוכחי יסתיים ולא ניתן יהיה להתחבר מחדש מרחוק. כדי לחבר שוב: יש לרשום מנהל, לייצא ל־Manager ולהגדיר Wi-Fi מחדש באפליקציה ליד הבקר. הפעולה אינה ניתנת לביטול ודורשת קוד מאפליקציית המאמת.",
          "Reset erases the controller's saved Wi-Fi networks, all administrators and users, access keys, history, settings and WIFIGATE Manager authorization. The current connection will end and remote reconnection will be unavailable. To reconnect, enroll an administrator, export to Manager and set up Wi-Fi again in the app near the controller. This cannot be undone and requires an authenticator-app code.",
        ),
      ),
    );
    const resetButton = button(t("איפוס להגדרות יצרן", "Factory reset"), async () => {
      await ensureRecent({ maxAgeSeconds: 240, force: true, requireTotp: true });
      if (!alive()) return;
      const prepared = (await connection.command("ADMIN_FACTORY_RESET_PREPARE"))
        .data;
      if (typeof prepared?.challenge !== "string" || !prepared.challenge)
        throw new Error("INVALID_RESPONSE");
      if (
        !alive() ||
        !(await confirm(
          t(
            "למחוק לצמיתות את רשתות ה־Wi-Fi, כל המנהלים והמשתמשים, מפתחות הגישה, ההיסטוריה וההגדרות, ואת גישת Manager? החיבור יסתיים, ולא ניתן יהיה להתחבר מרחוק עד לרישום מנהל והגדרת Wi-Fi מחדש ליד הבקר. הפעולה אינה ניתנת לביטול.",
            "Permanently erase Wi-Fi networks, all administrators and users, access keys, history, settings and Manager access? This connection will end; remote access requires local administrator enrollment and Wi-Fi setup again. This cannot be undone.",
          ),
          { danger: true, confirmLabel: t("איפוס ומחיקת נתוני המערכת", "Reset and erase system data") },
        )) ||
        !alive()
      )
        return;
      try {
        const committed = await connection.command("ADMIN_FACTORY_RESET_COMMIT", {
          challenge: prepared.challenge,
          confirmation: "factory_reset",
        });
        if (committed?.data?.accepted !== true) throw new Error("INVALID_RESET_RESPONSE");
      } catch (error) {
        // An explicit controller refusal is safe to display. A missing/invalid
        // response is uncertain: do not replay a destructive command.
        if (!error.firmwareRefusal) await onFactoryReset?.({ acknowledged: false });
        throw error;
      }
      state.textContent = t(
        "בקשת האיפוס אושרה על ידי המערכת. נדרש רישום מחדש ליד הבקר.",
        "The system accepted reset. Local enrollment is required again.",
      );
      await onFactoryReset?.({ acknowledged: true });
    });
    resetButton.classList.add("danger", "manager-reset-button");
  } else if (kind === "firmware") {
    const facts = el("dl",undefined,"manager-firmware-facts");
    const fact = (name,value) => {
      const row=el("div"), term=el("dt",name), detail=el("dd",value);
      row.append(term,detail);facts.append(row);return detail;
    };
    const hardware = fact(t("סוג חומרה", "HW Type"),managerHardwareType(data) ?? "—");
    const installed = fact(t("גרסה מותקנת","Installed version"),String(data.firmwareVersion || "—"));
    const latest= fact(t("הגרסה העדכנית למערכת","Latest version for this system"),t("בודקים…","Checking…"));
    const decision=fact(t("האם נדרש עדכון?","Is an update needed?"),"—");
    panel.append(facts,el("p",t("העדכון נבחר אוטומטית לפי הבקר. החבילה מוצפנת, והבקר מאמת אותה לפני ההתקנה.","The update is selected automatically for this controller. The package stays encrypted and the controller authenticates it before installation.")));
    preview.append(state);
    const progress=el("progress");progress.max=1;progress.value=0;progress.hidden=true;
    progress.setAttribute("aria-label",t("התקדמות עדכון קושחה","Firmware update progress"));panel.append(progress);
    let release, checking=false, updating=false, firstRead=true;
    const update=button(t("עדכון קושחה","Update firmware"),async()=>{
      if (!release || updating) return;
      updating=true;refresh.disabled=true;
      let prepared;
      try {
        await ensureRecent({maxAgeSeconds:240,requireTotp:true});
        if (!alive())return;
        if (!(await confirm(workspaceFormat(language, `לעדכן לגרסה ${release.manifest.version}? הבקר יאתחל לאחר אימות והתקנה.`, "Update to {0}? The controller restarts after verification and installation.", release.manifest.version))) || !alive())return;
        const startedAt=performance.now();
        progress.hidden=false;progress.value=0;
        state.textContent=t("מורידים את העדכון המוצפן…","Downloading the encrypted update…");
        prepared=await firmwareSource.download(release,data,(done,total)=>{
          if(alive())progress.value=.25*done/total;
        });
        if(!alive())return;
        prepared.managerTiming={startedAt,downloadedAt:performance.now()};
        state.textContent=t("מעבירים ומאמתים את העדכון בבקר…","Transferring and authenticating the update on the controller…");
        await onFirmwareUpdate(prepared,(received,total)=>{
          if(alive())progress.value=.25+.75*received/total;
        });
      } finally {
        prepared?.bytes.fill(0);updating=false;
        if(alive())refresh.disabled=false;
      }
    },true);
    update.disabled=true;
    const load=async()=>{
      if(checking || updating || !alive())return;
      checking=true;update.disabled=true;refresh.disabled=true;release=undefined;
      latest.textContent=t("בודקים…","Checking…");decision.textContent="—";
      try {
        if(!firmwareSource){
          latest.textContent=String(data.firmwareVersion || "—");
          decision.textContent=t("מערכת לדוגמה","Example system");
          state.textContent=t("בדוגמה זו לא מתבצע עדכון אמיתי.","This example does not perform a real update.");return;
        }
        if (!firstRead) {
          data=(await connection.command("ADMIN_FOTA_GET_STATUS")).data;
          if(!alive())return;
          installed.textContent=String(data.firmwareVersion || "—");
          hardware.textContent=managerHardwareType(data) ?? "—";
        }
        firstRead=false;
        if(typeof data.pendingVerify!=="boolean" || (data.rebootPending!==undefined && typeof data.rebootPending!=="boolean"))throw new Error("INVALID_RESPONSE");
        const result=await firmwareSource.latest(data);
        if(!alive())return;
        release=result;latest.textContent=result.manifest.version;
        const currentCounter=data.releaseCounter;
        if(!Number.isSafeInteger(currentCounter)||currentCounter<1)throw new Error("INVALID_RESPONSE");
        const different=result.manifest.version!==data.firmwareVersion;
        decision.textContent=different?t("כן","Yes"):t("לא","No");
        state.setAttribute("role","status");
        state.textContent=different?t("הגרסה המותקנת שונה מהגרסה המפורסמת. אפשר להתקין את הגרסה המפורסמת לאחר אימות התאמה ואבטחה בבקר.","The installed version differs from the published release. You can install the published release after controller compatibility and security checks."):t("המערכת מעודכנת.","The system is up to date.");
        update.disabled=!different||!onFirmwareUpdate||data.pendingVerify||Boolean(data.rebootPending);
        if(data.pendingVerify || data.rebootPending)state.textContent=t("הבקר משלים אתחול ואימות של עדכון קודם. בדקו שוב לאחר שהאימות יסתיים.","The controller is completing restart and verification of a previous update. Check again after verification finishes.");
        else if(different && ["RECEIVING","READY"].includes(data.resumableTransfer?.state))state.textContent=t("נמצאה העברה קודמת. לחיצה על עדכון תמשיך אותה אם היא תואמת לגרסה הזמינה; חבילה אחרת תידחה על ידי הבקר.","A previous transfer exists. Update will resume it if it matches the available release; the controller refuses a different package.");
      } catch(error){
        if(alive()){
          latest.textContent=t("לא ניתן לבדוק כרגע","Unable to check right now");
          decision.textContent=t("לא ידוע","Unknown");message(error);
        }
      } finally {checking=false;if(alive())refresh.disabled=false;}
    };
    const refresh=button(t("בדיקה מחדש","Check again"),load);
    update.prepend(managerUiIcon("firmware"));
    refresh.prepend(managerUiIcon("refresh"));
    await load();
  }

  panel.append(actions);
  return { dispose };
}
