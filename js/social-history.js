import {
  getSocialPost,
  recentSocialPosts,
} from "./api/index.js?v=20261222posts1";

const names = {
  youtube: "YouTube",
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
};

export function mountSocialHistory(section, user, language, copy) {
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

  async function show(id) {
    const ticket = ++views;
    detail.textContent = copy("טוען את פרטי הפוסט…", "Loading post details…");
    try {
      const { post } = await getSocialPost(user, id);
      if (disposed || ticket !== views) return;
      const heading = textElement(
        "h3",
        copy("תוצאות לפי יעד", "Status by destination"),
      );
      detail.replaceChildren(heading);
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
        const state =
          target.status === "staged"
            ? copy("נשמר להכנה", "Staged")
            : copy("הסטטוס אינו זמין", "Status unavailable");
        row.append(" · " + state);
        if (target.youtubeDetails)
          row.append(
            " · " +
              target.youtubeDetails.title +
              " · " +
              privacy[target.youtubeDetails.privacy],
          );
        rows.append(row);
      }
      detail.append(rows);
    } catch {
      if (!disposed && ticket === views)
        detail.textContent = copy(
          "טעינת הפוסט נכשלה. בחרו אותו שוב.",
          "Could not load the post. Select it again.",
        );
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
