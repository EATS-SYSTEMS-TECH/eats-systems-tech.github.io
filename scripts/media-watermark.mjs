// One decorative layer per accepted video frame, and per WIFIGATE Host /
// Manager line-animation hero (owner request, 10 Nov 2026). CSS keeps it
// hidden while the frame shows a poster or the static no-JavaScript frame;
// standalone photos are never wrapped or branded.
// The supplied PNG (assets/img/wifigate-watermark.png) cropped to the window the
// layer always showed and sized for its largest display, as lossless WebP.
export const WATERMARK_ASSET = "assets/img/wifigate-watermark.webp";
export const WATERMARK_SHA256 = "5e918aed6fa3108370ff2222b61dbcc0739ed4f9eb821bd6df7227c61f95ccfe";
export const WATERMARK_VERSION = "20261230ai1";

// The visible label is always AI. Announce its meaning in the page language.
const videoLabels = {
  en: "AI-generated video",
  es: "Vídeo generado con inteligencia artificial",
  fr: "Vidéo générée par intelligence artificielle",
  de: "Mit künstlicher Intelligenz erstelltes Video",
  he: "סרטון שנוצר באמצעות בינה מלאכותית",
  nl: "Video gemaakt met kunstmatige intelligentie",
  it: "Video generato con intelligenza artificiale",
  pt: "Vídeo gerado por inteligência artificial",
  "pt-BR": "Vídeo gerado por inteligência artificial",
  pl: "Film wygenerowany przez sztuczną inteligencję",
  no: "Video generert med kunstig intelligens",
  cs: "Video vytvořené umělou inteligencí",
  ru: "Видео создано с помощью искусственного интеллекта",
  uk: "Відео створено за допомогою штучного інтелекту",
  tr: "Yapay zekâ ile oluşturulan video",
  ar: "فيديو تم إنشاؤه باستخدام الذكاء الاصطناعي",
  hi: "कृत्रिम बुद्धिमत्ता से बनाया गया वीडियो",
  bn: "কৃত্রিম বুদ্ধিমত্তা দিয়ে তৈরি ভিডিও",
  mr: "कृत्रिम बुद्धिमत्तेने तयार केलेला व्हिडिओ",
  te: "కృత్రిమ మేధతో రూపొందించిన వీడియో",
  "zh-Hans": "由人工智能生成的视频",
  "zh-Hant": "由人工智慧生成的影片",
  ja: "人工知能で生成された動画",
  ko: "인공지능으로 생성한 동영상",
  da: "Video genereret med kunstig intelligens",
  sv: "Video skapad med artificiell intelligens",
  el: "Βίντεο που δημιουργήθηκε με τεχνητή νοημοσύνη",
  ro: "Videoclip generat cu inteligență artificială",
  hr: "Videozapis izrađen umjetnom inteligencijom",
  fi: "Tekoälyllä luotu video",
  bg: "Видеоклип, създаден с изкуствен интелект",
  sr: "Видео направљен помоћу вештачке интелигенције",
  sk: "Video vytvorené umelou inteligenciou",
  sl: "Videoposnetek, ustvarjen z umetno inteligenco",
  id: "Video yang dibuat dengan kecerdasan buatan",
  th: "วิดีโอที่สร้างด้วยปัญญาประดิษฐ์",
  vi: "Video được tạo bằng trí tuệ nhân tạo",
  ms: "Video yang dijana menggunakan kecerdasan buatan",
  fil: "Video na ginawa gamit ang artipisyal na intelihensiya",
  hu: "Mesterséges intelligenciával készült videó",
};

const existingFrames = [
  ".home-en #home > .hero__media",
  ".niche-page .niche-hero__media",
].join(", ");

export function applyMediaWatermarks($, { assetPrefix }) {
  const frames = $(existingFrames);
  frames.each((_, element) => {
    const frame = $(element);
    // Only the homepage montage and use-case video scenes are AI-generated.
    const video = frame.children("video[data-video-src]").length;
    const drawing = frame.parent().is(".niche-hero--line") && frame.children("[data-line-hero-stage]").length;
    if (!video && !drawing) return;
    frame.attr("data-media-watermark-frame", "");
    if (!frame.children("[data-media-watermark]").length) {
      frame.append($("<span>").addClass("media-watermark").attr({ "data-media-watermark": "", "aria-hidden": "true" }));
    }
    if (video && !frame.children(".media-ai-label").length) {
      const locale = $("html").attr("lang") || "en";
      if (!videoLabels[locale]) throw new Error(`Missing AI video disclosure for ${locale}`);
      frame.append($("<span>").addClass("media-ai-label").attr({ role: "img", "aria-label": videoLabels[locale] }).text("AI"));
    }
  });
  if (!$("[data-media-watermark]").length) return;
  if (!$("link[data-media-watermark-style]").length) {
    $("head").append($("<link>").attr({ rel: "stylesheet", href: `${assetPrefix}css/media-watermark.css?v=${WATERMARK_VERSION}`, "data-media-watermark-style": "" }));
  }
}
