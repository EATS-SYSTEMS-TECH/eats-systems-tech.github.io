import { workspaceFormat, workspaceText } from "./workspace-copy.js";
import { localeQuery } from "./site-locale.js";
import { visibleProductIds } from "./platform-model.js";
import {
  changePlatformProductAccess,
  getPayAccessOrganizations,
  invitePlatformFounder,
} from "./api/index.js";

const node = (tag, text, className) => {
  const value = document.createElement(tag);
  if (text) value.textContent = text;
  if (className) value.className = className;
  return value;
};
const products = visibleProductIds;
const nameFor = (id) => `WIFIGATE ${id[0].toUpperCase() + id.slice(1)}`;

export function createPlatformAccountActions({
  user,
  language,
  ensureRecent,
  onChanged,
}) {
  const t = (he, en) => (workspaceText(language, he, en));
  let dialog,
    closed = false;
  const message = (error) =>
    ({
      REGISTERED_USER_REQUIRED: t(
        "יש לבקש מהמשתמש להיכנס פעם אחת עם Google או Apple, ואז לנסות שוב.",
        "Ask this person to sign in once with Google or Apple, then try again.",
      ),
      IDENTITY_UNAVAILABLE: t(
        "נדרש חשבון מאומת ופעיל.",
        "An enabled, verified account is required.",
      ),
      IDENTITY_CONFLICT: t(
        "פרטי החשבון השתנו. רעננו את הרשימה לפני ניסיון נוסף.",
        "The account has changed. Refresh the list before trying again.",
      ),
      ADMIN_ACCESS_PROTECTED: t(
        "הרשאות מנהלים מוגנות. אי אפשר לשנות אותן באמצעות פעולה למסלול יחיד.",
        "Administrator roles are protected from single-product access changes.",
      ),
      PORTAL_ACCESS_EXISTS: t(
        "הכתובת כבר רשומה. בדקו את ההרשאות בחשבון הקיים.",
        "This address is already registered. Review the existing account.",
      ),
      SELF_ACCESS_PROTECTED: t(
        "אי אפשר לשנות את הגישה של עצמך כאן.",
        "You cannot change your own access here.",
      ),
      LAST_OWNER_PROTECTED: t(
        "יש להשאיר בעלים פעיל נוסף לארגון לפני ההסרה.",
        "Another active organization owner is required before removal.",
      ),
      PAY_ORGANIZATION_REQUIRED: t(
        "יש לבחור ארגון עם מסלול Pay פעיל.",
        "Choose an organization with active Pay access.",
      ),
      RESOURCE_NOT_FOUND: t(
        "החשבון לא נמצא. רעננו את הרשימה.",
        "The account was not found. Refresh the list.",
      ),
      VERSION_CONFLICT: t(
        "הגישה השתנתה. רעננו את הרשימה ובדקו את המצב לפני ניסיון נוסף.",
        "Access has changed. Refresh the list and review it before trying again.",
      ),
      IDEMPOTENCY_CONFLICT: t(
        "הבקשה משויכת לשינוי אחר. סגרו את החלון ובדקו את הגישה לפני ניסיון נוסף.",
        "This request belongs to another change. Close this dialog and review access before retrying.",
      ),
    })[error?.code] ||
    (error?.status === 403
      ? t(
          "נדרשת התחברות מחדש והרשאת מנהל פלטפורמה עם אימות דו־שלבי.",
          "Sign in again as a platform administrator with two-factor verification.",
        )
      : t(
          "הפעולה לא הושלמה. אפשר לנסות שוב.",
          "The action did not complete. You can try again.",
        ));

  function invitationFeedback(result) {
    if (result.emailDelivery === true && result.emailStatus === "sent")
      return t(
        "הגישה הוגדרה. Gmail קיבל את ההזמנה לשליחה.",
        "Access is ready. Gmail accepted the invitation for sending.",
      );
    if (result.emailStatus === "unchanged")
      return t(
        "הגישה כבר פעילה. לא נשלחה הזמנה נוספת.",
        "Access was already active. No new invitation was sent.",
      );
    if (result.emailStatus === "failed" || result.emailStatus === "unavailable"
      || (result.emailDelivery === false && !result.emailStatus))
      return t(
        "הגישה הוגדרה. לא נשלחה הודעת דוא״ל. שתפו את קישור הכניסה עם המשתמש.",
        "Access is ready. No email was sent. Share the sign-in link.",
      );
    return t(
      "הגישה הוגדרה. אין אישור לשליחת המייל. אפשר לשתף את קישור הכניסה.",
      "Access is ready. Email status is unconfirmed. You can share the sign-in link.",
    );
  }

  function open(action, selectedProduct, person) {
    if (closed || dialog) return;
    const founder = action === "founder";
    const opener = document.activeElement;
    const modal = node("dialog", null, "platform-access-dialog");
    dialog = modal;
    const form = node("form");
    const heading = node(
      "h2",
      action === "remove"
        ? t("הסרת גישה ממסלול", "Remove product access")
        : founder
          ? t("הזמנת מייסד", "Invite a Founder")
          : t("הזמנת משתמש", "Invite a person"),
    );
    heading.id = "platform-access-dialog-title";
    modal.setAttribute("aria-labelledby", heading.id);
    const intro = node("p");
    const email = node("input");
    email.type = "email";
    email.name = "email";
    email.required = true;
    email.maxLength = 254;
    email.dir = "ltr";
    email.autocomplete = "off";
    if (person) {
      email.value = person.email;
      email.readOnly = true;
    }
    const emailLabel = node("label", t("כתובת אימייל", "Email address"));
    emailLabel.append(email);
    const product = node("select");
    product.name = "product";
    product.required = true;
    const blank = node("option", t("בחירת מסלול", "Choose a product"));
    blank.value = "";
    product.append(blank);
    for (const id of products) {
      const option = node("option", nameFor(id));
      option.value = id;
      product.append(option);
    }
    product.value = products.includes(selectedProduct) ? selectedProduct : "";
    const productLabel = node("label", t("מסלול", "Product"));
    productLabel.append(product);
    const payScope = node("select");
    payScope.name = "scope";
    for (const [value, label] of [
      ["personal", t("Pay User — גישה אישית", "Pay User — personal access")],
      [action === "invite" ? "organization" : "all", action === "invite"
        ? t("חבר בארגון Pay", "Pay organization member")
        : t("כל הגישה ל־Pay, כולל ארגונים", "All Pay access, including organizations")],
    ]) {
      const option = node("option", label);
      option.value = value;
      payScope.append(option);
    }
    const payScopeLabel = node("label", t("סוג הגישה ל־Pay", "Pay access type"));
    payScopeLabel.append(payScope);
    const organization = node("select");
    organization.name = "organizationId";
    const organizationLabel = node("label", t("ארגון Pay", "Pay organization"));
    organizationLabel.append(organization);
    const feedback = node("p", null, "platform-access-feedback");
    feedback.setAttribute("role", "status");
    const scope = node("p", null, "platform-access-scope");
    const cancel = node(
      "button",
      t("ביטול", "Cancel"),
      "platform-access-cancel",
    );
    cancel.type = "button";
    const submit = node(
      "button",
      action === "remove"
        ? t("אישור הסרה", "Confirm removal")
        : founder ? heading.textContent : t("הגדרת גישה", "Set up access"),
      action === "remove" ? "platform-access-remove" : "platform-access-submit",
    );
    submit.type = "submit";
    const buttons = node("div", null, "platform-access-buttons");
    buttons.append(cancel, submit);
    form.append(heading, intro, emailLabel);
    if (founder) {
      intro.textContent = t(
        "ההזמנה מעניקה מיד הרשאות מייסד לניהול כל הפלטפורמה, גם אם שליחת המייל נכשלת.",
        "This immediately grants Founder access to manage the entire platform, even if the email fails.",
      );
      const confirm = email.cloneNode();
      confirm.name = "confirmEmail";
      const label = node("label", t(
        "לאישור, הקלידו שוב את כתובת הדוא״ל",
        "Confirm the email address",
      ));
      label.append(confirm);
      form.append(label);
      const match = () => {
        submit.disabled = !email.value.trim()
          || email.value.trim().toLowerCase() !== confirm.value.trim().toLowerCase();
      };
      form.addEventListener("input", match);
      match();
    } else {
      form.append(productLabel, payScopeLabel, organizationLabel);
    }
    form.append(scope, feedback, buttons);
    modal.append(form);
    document.body.append(modal);
    let busy = false,
      finished = false,
      organizations,
      orgGeneration = 0,
      fingerprint,
      key;
    const live = () => !closed && dialog === modal && modal.open;
    function close() {
      if (busy) return;
      modal.close();
    }
    modal.addEventListener("close", () => {
      orgGeneration++;
      modal.remove();
      if (dialog === modal) dialog = null;
      // A native dialog may dispatch close after focus has moved to another tool.
      if (opener?.isConnected && document.activeElement === document.body) opener.focus();
    });
    modal.addEventListener("cancel", (event) => {
      if (busy) event.preventDefault();
    });
    cancel.addEventListener("click", close);
    async function updateProduct() {
      const epoch = ++orgGeneration;
      const pay = product.value === "pay";
      const personalPay = pay && payScope.value === "personal";
      const payOrganization = pay && action === "invite" && !personalPay;
      payScopeLabel.hidden = !pay;
      organizationLabel.hidden = !payOrganization;
      organization.required = payOrganization;
      scope.textContent = product.value
        ? action === "remove"
          ? ""
          : product.value === "pay"
            ? t(
                "משתמש חדש יקבל גישת צפייה בארגון. למשתמש קיים תישמר ההרשאה שלו.",
                "A new member receives viewer access. An existing member keeps their role.",
              )
            : workspaceFormat(language, `גישה כמשתמש ב־${nameFor(product.value)}.`, "User access to {0}.", nameFor(product.value))
        : "";
      if (personalPay) {
        intro.textContent = action === "remove"
          ? t("הגישה האישית ל־Pay תוסר. החברות והתפקידים בארגונים יישארו כפי שהם. אין שינוי בחיוב.", "Personal Pay access will be removed. Organization memberships and roles stay unchanged. Billing does not change.")
          : t("הגדירו גישה אישית כ־Pay User. הפעולה אינה מצרפת את המשתמש לארגון ואינה משנה חיוב. נדרש חשבון שכבר נכנס פעם אחת.", "Assign personal Pay User access. This does not join an organization or change billing. The account must have signed in once.");
        scope.textContent = action === "remove"
          ? t("המערכות שלי והארגונים שלי יוסתרו. גישה לארגונים תמשיך לפי התפקיד של המשתמש בכל ארגון.", "My systems and My organizations will be hidden. Organization access continues according to each membership role.")
          : t("Pay User מקבל את המערכות שלי והארגונים שלי. גישה לנתוני ארגון מחייבת תפקיד נפרד באותו ארגון.", "Pay User gets My systems and My organizations. Access to an organization's data requires a separate role in that organization.");
      } else {
        intro.textContent = action === "remove"
          ? t("הגישה למסלול שנבחר תיחסם. החשבון והנתונים יישמרו, והגישה למסלולים האחרים תישאר כפי שהיא.", "Access to the selected product will be blocked. The account and data will be kept, and other products will keep their current access.")
          : t(
              "במתן גישה חדשה ננסה לשלוח קישור כניסה במייל. ל־Manager ול־Pay נדרש חשבון שכבר נכנס פעם אחת.",
              "For new access, we’ll try to email a sign-in link. Manager and Pay require a previous sign-in.",
            );
      }
      if (action === "remove" && product.value && !personalPay) {
        const address = node("bdi", email.value),
          plan = node("bdi", nameFor(product.value));
        address.dir = "ltr";
        plan.dir = "ltr";
        const sentence = t("הסרת {0} מ־{1} בלבד.", "Remove {0} from {1} only.");
        scope.replaceChildren(...sentence.split(/(\{[01]\})/).map(part =>
          part === "{0}" ? address : part === "{1}" ? plan : part));
      }
      if (!payOrganization) {
        submit.disabled = false;
        feedback.textContent = "";
        return;
      }
      organization.replaceChildren();
      submit.disabled = true;
      feedback.textContent = t(
        "טוען ארגוני Pay…",
        "Loading Pay organizations…",
      );
      try {
        organizations ??= await getPayAccessOrganizations(user);
        if (!live() || epoch !== orgGeneration) return;
        for (const item of organizations.items) {
          const option = node("option", item.name);
          option.value = item.id;
          organization.append(option);
        }
        submit.disabled = !organizations.items.length;
        feedback.textContent = organizations.items.length
          ? ""
          : t(
              "אין כרגע ארגונים עם מסלול Pay פעיל.",
              "There are currently no organizations with active Pay access.",
            );
      } catch {
        if (live() && epoch === orgGeneration)
          feedback.textContent = t(
            "טעינת הארגונים נכשלה. בחרו מסלול אחר וחזרו ל־Pay כדי לנסות שוב.",
            "Organizations could not load. Choose another product and return to Pay to retry.",
          );
      }
    }
    product.addEventListener("change", () => void updateProduct());
    payScope.addEventListener("change", () => void updateProduct());
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (busy || finished || submit.disabled || !form.reportValidity()) return;
      const address = email.value.trim().toLowerCase();
      if (founder && address !== form.elements.confirmEmail.value.trim().toLowerCase()) return;
      const input = founder ? { email: address } : {
        action,
        email: address,
        product: product.value,
        ...(product.value === "pay" && payScope.value === "personal"
          ? { scope: "personal" }
          : action === "invite" && product.value === "pay"
          ? { organizationId: organization.value }
          : {}),
      };
      const signature = JSON.stringify(input);
      if (signature !== fingerprint) {
        fingerprint = signature;
        key = crypto.randomUUID();
      }
      busy = true;
      modal.setAttribute("aria-busy", "true");
      for (const control of form.querySelectorAll("input,select,button"))
        control.disabled = true;
      feedback.textContent = t(
        "מאמת הרשאה ומעדכן גישה…",
        "Verifying permission and updating access…",
      );
      let invitationRequested = false;
      try {
        await ensureRecent();
        if (!live()) return;
        invitationRequested = action === "invite" || founder;
        const result = founder
          ? await invitePlatformFounder(user, address, key, language)
          : await changePlatformProductAccess(user, input, key, language);
        if (!live()) return;
        if (founder && (result?.access?.role !== "admin" || result.access.status !== "active"
          || result.access.email !== address))
          throw new Error("incomplete-founder-response");
        if (action === "invite" && (result?.state !== "active" || result.product !== input.product))
          throw new Error("incomplete-invitation-response");
        if (input.scope === "personal" && (result.scope !== "personal"
          || result.product !== "pay" || result.state !== (action === "invite" ? "active" : "blocked"))) {
          throw new Error("incomplete-access-response");
        }
        finished = true;
        busy = false;
        const summary = action === "remove"
          ? t(
            "הגישה עודכנה במסלול שנבחר.",
            "Access was updated for the selected product.",
          )
          : invitationFeedback(result);
        onChanged(summary);
        if (action === "remove") {
          modal.close();
          return;
        }
        const destination = founder ? "platform/" : products.includes(input.product) ? `${input.product}/` : "";
        const url = new URL(`/dashboard/${destination}${localeQuery(language)}`, location.origin);
        const link = node("input");
        link.value = url.href;
        link.readOnly = true;
        link.dir = "ltr";
        link.setAttribute(
          "aria-label",
          t("קישור כניסה לשיתוף", "Sign-in link to share"),
        );
        const copy = node("button", t("העתקת קישור", "Copy link"));
        copy.type = "button";
        copy.addEventListener("click", async () => {
          try {
            await navigator.clipboard.writeText(link.value);
            copy.textContent = t("הקישור הועתק", "Link copied");
          } catch {
            link.select();
          }
        });
        feedback.textContent = summary;
        intro.hidden = true;
        scope.replaceChildren(link, copy);
        submit.hidden = true;
        cancel.textContent = t("סגירה", "Close");
        cancel.focus();
      } catch (error) {
        if (!live()) return;
        // The access transaction may have committed before the response was lost.
        // A retry with the same input reuses the original idempotency key.
        const uncertain = invitationRequested &&
          (!error?.status || error.status === 408 || error.status >= 500);
        feedback.textContent = uncertain
          ? t(
              "לא ניתן לאשר אם הגישה הוגדרה. רעננו ובדקו את ההרשאות לפני ניסיון נוסף.",
              "Could not confirm the change. Refresh and check access before trying again.",
            )
          : message(error);
      } finally {
        busy = false;
        if (live()) {
          modal.setAttribute("aria-busy", "false");
          for (const control of form.querySelectorAll("input,select,button"))
            control.disabled =
              finished && control !== cancel && !scope.contains(control);
        }
      }
    });
    modal.showModal();
    if (!founder) void updateProduct();
    (person ? product : email).focus();
  }
  return {
    inviteFounder() {
      open("founder");
    },
    invite(product, person) {
      open("invite", product, person);
    },
    remove(person, product) {
      open("remove", product, person);
    },
    close() {
      closed = true;
      if (dialog) {
        dialog.close();
        dialog.remove();
        dialog = null;
      }
    },
  };
}
