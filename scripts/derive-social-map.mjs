// Run with node scripts/derive-social-map.mjs after replacing the source WebP.
// Keep the source as the fallback for browsers without AVIF support.
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const image = suffix => fileURLToPath(new URL('../assets/img/social-neighborhood' + suffix, import.meta.url));
const source = sharp(image('.webp'));
const { width, height } = await source.metadata();
const options = { quality: 55, effort: 6 };
await source.clone().avif(options).toFile(image('.avif'));

// The widest mobile view is 900 / 1564 in Hebrew. Keep a little extra
// width and the same 44.8% horizontal focal point as .sm-map img.
const left = Math.round((width - 586) * .448);
await source.clone().extract({ left, top: 0, width: 586, height })
  .avif(options).toFile(image('-mobile.avif'));
