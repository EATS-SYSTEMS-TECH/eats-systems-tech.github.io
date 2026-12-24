// Threads counts ordinary characters once and emoji by their UTF-8 size.
// Construct the Unicode sets pattern at runtime so older engines can still
// load the dashboard. In those engines count emoji components conservatively.
const parts = (() => {
  try {
    return new RegExp("(\\p{RGI_Emoji})|.", "gsv");
  } catch {
    return new RegExp("(\\p{Extended_Pictographic}|\\p{Emoji_Presentation}|\\p{Emoji_Modifier}|[\\u200d\\ufe0f\\u20e3])|.", "gsu");
  }
})();
const encoder = new TextEncoder();

export function threadsCaption(value, destination) {
  const cap = destination?.captionLimit;
  const limit = Number.isSafeInteger(cap) && cap > 0 ? Math.min(cap, 500) : 500;
  let count = 0;
  for (const [, emoji] of value.matchAll(parts)) {
    count += emoji ? encoder.encode(emoji).length : 1;
  }
  const urls = value.match(/(?:https?:\/\/|www\.)[^\s<>"']+/giu) ?? [];
  const links = new Set(urls.map(url => url.replace(/[.,?!;:)\]}]+$/u, ""))).size;
  return {count, limit, links, valid: count <= limit && links <= 5};
}
