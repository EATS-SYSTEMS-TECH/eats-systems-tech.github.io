import {
  getSocialPost,
  dispatchSocialPost,
  actOnSocialTarget,
  recentSocialPosts,
} from "./api/index.js?v=20261222ytupload1";
import { effectiveLimit } from "./social-limits.js?v=20261224limits1";
import { threadsDestination } from "./social-threads.js?v=20261224threads1";
import { threadsCaption } from "./social-threads-caption.js?v=20261224threads1";

const names = {
  youtube: "YouTube",
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  linkedin: "LinkedIn",
  threads: "Threads",
  x: "X",
};
const deliveryPlatforms = new Set(["facebook", "instagram", "youtube", "tiktok", "linkedin", "threads"]);

function threadsApproval(post, target, destinations) {
  const account = threadsDestination(destinations);
  const limit = effectiveLimit("threads", post.mediaType === "video/mp4" ? "videoLimit" : "photoLimit", account);
  return account && target.account === account.account &&
    typeof target.assetId === "string" && /^[1-9]\d{0,24}$/.test(target.assetId) &&
    account.mediaTypes.includes(post.mediaType) && (post.mediaSize == null || post.mediaSize <= limit) &&
    threadsCaption(post.caption ?? "", account).valid;
}

function linkedInApproval(post, target, destinations) {
  const page = destinations?.find(d => d.platform === "linkedin" && d.account === "WIFIGATE");
  return page && target.account === page.account && target.assetId === "90936313" &&
    post.mediaType === "video/mp4" && post.caption?.trim() && Number.isSafeInteger(post.mediaSize) &&
    post.mediaSize >= 75_000 && post.mediaSize <= effectiveLimit("linkedin", "videoLimit", page);
}

export function mountSocialHistory(section, user, language, copy, delivery, youtubePrivacy, canSendLive, destinations, requiresLiveCaption) {
  const list = section.querySelector("[data-history-list]");
  const detail = section.querySelector("[data-history-detail]");
  const status = section.querySelector("[data-history-status]");
  const more = section.querySelector("[data-history-more]");
  const dates = new Intl.DateTimeFormat(language, {
    dateStyle: "short",
    timeStyle: "short",
  });
  const privacy = {
    private: copy("פרטי", "Private"),
    unlisted: copy("לא רשום", "Unlisted"),
    public: copy("ציבורי", "Public"),
  };
  let cursor;
  let pages = 0;
  let views = 0;
  let disposed = false;

  function textElement(tag, text) {
    const el = document.createElement(tag);
    el.textContent = text;
    return el;
  }

  const states = {
    staged: copy("נשמר להכנה", "Staged"),
    processing: copy("השליחה בטיפול", "Processing"),
    provider_processing: copy("הסרטון בעיבוד ב־YouTube", "YouTube is processing the video"),
    needs_attention: copy("נדרשת בדיקה ב־YouTube Studio", "Review in YouTube Studio"),
    published: copy("פורסם", "Published"),
    failed: copy("השליחה נכשלה", "Delivery failed"),
    unknown: copy("תוצאת השליחה דורשת בירור", "Delivery outcome unknown"),
    awaiting_completion: copy(
      "ממתין להשלמה ב־TikTok",
      "Awaiting completion in TikTok",
    ),
  };

  function actionButton(parent, label, id, action) {
    const button = textElement("button", label);
    button.type = "button";
    button.onclick = () => void show(id, action);
    parent.append(" ", button);
  }

  async function show(id, action) {
    const ticket = ++views;
    detail.textContent = action
      ? copy("הבקשה בטיפול…", "Working…")
      : copy("טוען את פרטי הפוסט…", "Loading post details…");
    try {
      const { post } = await (action ? action() : getSocialPost(user, id));
      if (disposed || ticket !== views) return;
      const heading = textElement(
        "h3",
        copy("תוצאות לפי יעד", "Status by destination"),
      );
      detail.replaceChildren(heading);
      if (post.scheduledAt && post.scheduleStatus === "scheduled") {
        detail.append(textElement("p",copy("מתוזמן לפרסום ב־", "Scheduled for ") +
          new Date(post.scheduledAt).toLocaleString(language, {timeZone: "Asia/Jerusalem"}) + " · Asia/Jerusalem"));
      }
      if (post.caption) detail.append(textElement("p", post.caption));
      if (!post.targets.length) {
        detail.append(
          textElement(
            "p",
            copy(
              "הפוסט נשמר בלי בחירת יעדים.",
              "This post was saved without destinations.",
            ),
          ),
        );
        return;
      }
      const rows = document.createElement("ul");
      for (const target of post.targets) {
        const row = document.createElement("li");
        row.append(
          textElement(
            "bdi",
            [names[target.platform], target.account].filter(Boolean).join(" "),
          ),
        );
        const simulated = target.deliveryMode === "simulation";
        const external = target.platform === "facebook" && !simulated && target.publishedExternally === true;
        row.dataset.outcome = target.status;
        const state =
          (simulated ? copy("הדמיה · ", "Simulation · ") : "") +
          ((target.platform === "facebook" && target.status === "needs_attention") ? copy("נדרשת בדיקה בדף הפייסבוק", "Review the Facebook Page") :
            (target.platform === "linkedin" && target.status === "needs_attention") ? copy("נדרשת בדיקה בעמוד החברה ב־LinkedIn", "Review the LinkedIn company Page") :
            (target.platform === "threads" && target.status === "needs_attention") ? copy("נדרשת בדיקה בחשבון Threads", "Review the Threads account") :
            (["facebook","instagram","linkedin","threads"].includes(target.platform) && target.status === "provider_processing") ? copy("המדיה בעיבוד ב־" + names[target.platform], names[target.platform] + " is processing the media") : states[target.status] ??
            copy("הסטטוס אינו זמין", "Status unavailable"));
        row.append(" · " + state);
        if (external && target.status === "published") {
          const badge = textElement("span", copy("פורסם מחוץ לדשבורד", "Published outside the dashboard"));
          badge.className = "external-publication";
          row.append(" ", badge);
          if (typeof target.permalink === "string" && /^https:\/\/www\.facebook\.com\/reel\/[0-9]+\/$/.test(target.permalink)) {
            const link = textElement("a", copy("צפייה ב־Facebook", "View on Facebook"));
            link.href = target.permalink;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            row.append(" ", link);
          }
        } else if (target.receipt)
          row.append(" · ", target.receipt.startsWith("container.") ? copy("מזהה מכולה ", "Container ID ") : "", textElement("bdi", target.receipt.replace(/^container\./,"")));
        if (target.reason === "incompatible_media" && target.platform === "threads") {
          row.append(" · " + copy("נדרש JPEG או PNG עד 8MB, או סרטון MP4 עד 1GB ו־5 דקות.", "Requires a JPEG or PNG up to 8 MB, or an MP4 up to 1 GB and 5 minutes."));
        } else if (target.reason === "incompatible_media") row.append(" · " + (target.platform === "linkedin"
          ? copy("נדרש סרטון MP4 בגודל 75KB עד 500MB ובאורך 3 שניות עד 30 דקות.", "Requires an MP4 of 75 KB to 500 MB, lasting 3 seconds to 30 minutes.")
          : target.platform === "facebook" ? copy("נדרשת תמונת JPEG או PNG עד 10MB או סרטון MP4", "Requires a JPEG or PNG up to 10 MB, or an MP4") : copy("נדרש JPEG עד 8MB או MP4", "Requires a JPEG up to 8 MB or an MP4")));
        if (target.reason === "video_rejected") row.append(" · " + copy("הסרטון נדחה או הוסר", "Video rejected or removed"));
        if (target.reason === "session_expired") row.append(" · " + copy("פג תוקף ההעלאה. בדקו בערוץ אם הסרטון התקבל.", "Upload session expired. Check the channel for the video."));
        if (target.reason === "visibility_mismatch") row.append(" · " + copy("החשיפה שונה מזו שאושרה", "Visibility differs from the approved setting"));
        if (target.reason === "needs_reconnect")
          row.append(
            " · " + copy("נדרש חידוש הרשאה", "Authorization must be renewed"),
          );
        if (target.reason === "rate_limited" && target.retryAt) {
          row.append(
            " · " +
              copy("אפשר לנסות שוב מ־", "Retry after ") +
              new Date(target.retryAt).toLocaleTimeString(language),
          );
        }
        if (target.youtubeDetails)
          row.append(
            " · " +
              target.youtubeDetails.title +
              " · " +
              privacy[target.youtubeDetails.privacy],
          );
        if (!external && deliveryPlatforms.has(target.platform) && delivery && target.deliveryMode === delivery.mode && delivery.platforms.includes(target.platform) &&
            (target.platform !== "threads" || (delivery.mode === "live" && threadsApproval(post, target, destinations)))) {
          const needsPagePermission = () => delivery.mode === "live" &&
            ((target.platform === "threads" && !canSendLive(["threads"])) ||
             (target.platform === "facebook" && !canSendLive(["facebook"])) ||
             (target.platform === "linkedin" && (!canSendLive(["linkedin"]) || !linkedInApproval(post, target, destinations))));
          if (
            target.status === "failed" && (Date.parse(target.retryAt) > Date.now() || needsPagePermission())
          ) {
            actionButton(row, copy("רענון", "Refresh"), id);
          } else if (target.status === "failed") {
            actionButton(row, copy("ניסיון חוזר", "Retry"), id, () =>
              needsPagePermission() ? getSocialPost(user, id) : actOnSocialTarget(
                user,
                id,
                target.platform,
                "retry",
                target.attempt,
                delivery.mode,
              ),
            );
          } else if (
            ["unknown", "awaiting_completion", "processing", "provider_processing"].includes(
              target.status,
            )
          ) {
            actionButton(row, copy("בדיקת מצב", "Check status"), id, () =>
              needsPagePermission() || Date.parse(target.checkAfter) > Date.now()
                ? getSocialPost(user, id)
                : actOnSocialTarget(
                    user,
                    id,
                    target.platform,
                    "reconcile",
                    target.attempt,
                    delivery.mode,
                  ),
            );
          }
        }
        rows.append(row);
      }
      detail.append(rows);
      if (
        delivery && !post.scheduledAt && post.platforms.every(p => deliveryPlatforms.has(p)) &&
        post.targets.every(t => t.status === "staged" && deliveryPlatforms.has(t.platform) && !t.publishedExternally)
      ) {
        const live = delivery.mode === "live";
        const captionReady = !live || !requiresLiveCaption(post.platforms) || Boolean(post.caption?.trim());
        const ready = captionReady && (!live || canSendLive(post.platforms)) && post.targets.every(
          (t) =>
            t.account &&
            delivery.platforms.includes(t.platform) &&
            (t.platform !== "threads" || (live && threadsApproval(post, t, destinations))) &&
            (t.platform !== "linkedin" || linkedInApproval(post, t, destinations)) &&
            (!live || !["facebook","instagram"].includes(t.platform) || (t.assetId && destinations?.some(d => d.platform === t.platform && d.mediaTypes.includes(post.mediaType) && !(post.mediaType.startsWith("image/") && post.mediaSize > d.photoLimit)))) &&
            (t.platform !== "youtube" ||
              (post.mediaType === "video/mp4" && t.youtubeDetails?.title && (!live || youtubePrivacy?.includes(t.youtubeDetails.privacy)))) &&
            (t.platform !== "tiktok" || post.mediaType === "video/mp4"),
        );
        if (ready) {
          actionButton(
            detail,
            live ? (post.platforms.some(p=>["facebook","instagram","linkedin","threads"].includes(p)) ? copy("אישור פרסום לחשבונות הרשומים", "Confirm publishing to the listed accounts") : copy("אישור העלאת הסרטון לערוץ בחשיפה הרשומה", "Confirm upload to the listed channel at the shown visibility")) : copy(
              "אישור שליחה בהדמיה ליעדים הרשומים",
              "Confirm simulated delivery to listed destinations",
            ),
            id,
            () => live && !canSendLive(post.platforms) ? getSocialPost(user,id) : dispatchSocialPost(user, id, post.platforms, delivery.mode),
          );
        } else {
          detail.append(
            textElement(
              "p",
              copy(
                "נדרש פוסט עם חשבונות זמינים ופרטי מדיה מתאימים. אפשר להכין פוסט חדש.",
                "This approval needs available accounts and compatible media details. You can prepare a new post.",
              ),
            ),
          );
        }
      }
    } catch {
      if (!disposed && ticket === views) {
        detail.textContent = action
          ? copy("יש לרענן את תוצאת הפעולה.", "Refresh to see the outcome.")
          : copy(
              "טעינת הפוסט נכשלה. בחרו אותו שוב.",
              "Could not load the post. Select it again.",
            );
        actionButton(detail, copy("רענון", "Refresh"), id);
      }
    }
  }

  async function load(append = false) {
    const ticket = ++pages;
    more.disabled = true;
    status.textContent = copy("טוען פוסטים…", "Loading posts…");
    try {
      const page = await recentSocialPosts(user, append ? cursor : undefined);
      if (disposed || ticket !== pages) return;
      if (!append) list.replaceChildren();
      for (const post of page.items) {
        const date = post.approvedAt
          ? dates.format(new Date(post.approvedAt)) + " · "
          : "";
        const button = textElement("button", date + (post.caption || copy("ללא כיתוב", "No caption")));
        button.type = "button";
        button.addEventListener("click", () => void show(post.id));
        const item = document.createElement("li");
        item.append(button);
        list.append(item);
      }
      cursor = page.nextCursor;
      status.textContent = list.childElementCount
        ? ""
        : copy("טרם אושרו פוסטים.", "No approved posts yet.");
      more.textContent = copy("פוסטים נוספים", "More posts");
      more.hidden = !cursor;
    } catch {
      if (disposed || ticket !== pages) return;
      if (!append) cursor = undefined;
      status.textContent = copy(
        "טעינת הרשימה נכשלה.",
        "Could not load the list.",
      );
      more.hidden = false;
      more.textContent = copy("ניסיון נוסף", "Try again");
    } finally {
      if (!disposed && ticket === pages) more.disabled = false;
    }
  }

  section.querySelector("h2").textContent = copy(
    "הפוסטים שאישרתי",
    "My approved posts",
  );
  more.onclick = () => void load(Boolean(cursor));
  section.hidden = false;
  void load();

  return {
    refresh() {
      ++views;
      detail.replaceChildren();
      void load();
    },
    async showApproved(id) {
      await Promise.all([load(), show(id)]);
    },
    dispose() {
      disposed = true;
      section.hidden = true;
      list.replaceChildren();
      detail.replaceChildren();
      status.textContent = "";
      more.hidden = true;
      more.onclick = null;
    },
  };
}
