// Published video limits that the browser can check in the file itself. A
// connected account may allow less, so a tighter server limit always wins.
const videoRules = {
  facebook: { min: 3, max: 90, ratio: 9 / 16, width: 540, height: 960 },
  instagram: { min: 3, max: 900 },
  threads: { max: 300 },
  linkedin: { min: 3, max: 1800, bytes: 75_000 },
  tiktok: { max: 600 },
  // Longer videos are accepted from verified channels.
  youtube: { advised: 900 },
};
// Encoders round frame sizes to even or 16-pixel steps.
const ratioTolerance = 0.01;

function rulesFor(platform, destinations) {
  const rule = videoRules[platform];
  const supplied = destinations?.find(item => item.platform === platform)?.maxVideoSeconds;
  return rule?.max && Number.isSafeInteger(supplied) && supplied > 0 ? { ...rule, max: Math.min(rule.max, supplied) } : rule;
}

// `video` is undefined while the browser still reads the file and null when it
// cannot. Only a measured violation has the level "block".
export function videoIssues(file, video, platforms, destinations) {
  if (file?.type !== "video/mp4") return [];
  const issues = [];
  for (const platform of platforms) {
    const rule = rulesFor(platform, destinations);
    if (!rule) continue;
    const add = (kind, level) => issues.push({ platform, kind, level, rule });
    if (rule.bytes && file.size < rule.bytes) add("size", "block");
    if (video === undefined) continue;
    if (!video) {
      add("unread", "warn");
      continue;
    }
    const { duration, width, height } = video;
    if (duration < (rule.min ?? 0) || duration > (rule.max ?? Infinity)) add("duration", "block");
    if (duration > rule.advised) add("long", "warn");
    if (!rule.ratio) continue;
    if (!(width > 0 && height > 0)) add("frame", "warn");
    else if (Math.abs(width / height - rule.ratio) > ratioTolerance) add("ratio", "block");
    else if (width < rule.width || height < rule.height) add("resolution", "block");
  }
  return issues;
}

export function readVideo(element) {
  if (!element || !Number.isFinite(element.duration) || element.duration <= 0) return null;
  return { duration: element.duration, width: element.videoWidth, height: element.videoHeight };
}

// Keep "540 × 960" in one direction inside Hebrew text.
const ltr = text => "\u2066" + text + "\u2069";

function lengthText({ min, max }, copy) {
  const minutes = max > 300 && max % 60 === 0;
  const amount = minutes ? max / 60 : max;
  if (min && minutes) return copy("בין " + min + " שניות ל־" + amount + " דקות", "between " + min + " seconds and " + amount + " minutes");
  if (min) return copy("בין " + min + " ל־" + amount + " שניות", "between " + min + " and " + amount + " seconds");
  return minutes ? copy("עד " + amount + " דקות", "up to " + amount + " minutes") : copy("עד " + amount + " שניות", "up to " + amount + " seconds");
}

export function videoIssueText({ kind, rule }, copy) {
  const frame = rule.ratio && ltr(rule.width + " × " + rule.height);
  if (kind === "size") return copy("נדרש קובץ בגודל 75KB לפחות.", "The file must be at least 75 KB.");
  if (kind === "duration") return copy("אורך הסרטון חייב להיות ", "The video must be ") + lengthText(rule, copy) + copy(".", " long.");
  if (kind === "ratio") return copy("נדרש סרטון אנכי ביחס 9:16.", "The video must be vertical, 9:16.");
  if (kind === "resolution") return copy("נדרשת רזולוציה של " + frame + " לפחות.", "The resolution must be at least " + frame + ".");
  if (kind === "long") return copy("סרטון מעל 15 דקות מתקבל רק בערוץ מאומת.", "Videos over 15 minutes need a verified channel.");
  if (kind === "frame") return copy("לא ניתן לקרוא את המידות. נדרש יחס 9:16 ולפחות " + frame + ".", "Dimensions could not be read. Required: 9:16, at least " + frame + ".");
  const limits = rule.max ? lengthText(rule, copy) : copy("עד 15 דקות בערוץ לא מאומת", "up to 15 minutes on an unverified channel");
  return copy("לא ניתן לבדוק את הסרטון. האורך המותר: ", "The video could not be checked. Allowed length: ") + limits +
    (rule.ratio ? copy(", ביחס 9:16 ולפחות ", ", 9:16, at least ") + frame : "") + ".";
}
