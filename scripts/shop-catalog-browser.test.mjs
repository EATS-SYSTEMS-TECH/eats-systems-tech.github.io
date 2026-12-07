import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { startSite } from "./platform-test-fixtures.mjs";
import { SITE_LANGUAGES } from "./site-languages.mjs";
import { isPageHidden } from "../js/hidden-pages.js";

// Controller products in catalog order, followed by the separate shutter section.
const products = ["wifigate-private-home", "wifigate-building", "wifigate-sensitive-area", "wifigate-work", "wifigate-stay", "wifigate-999", "wifigate-roller-shutter"];
const controllers = products.slice(0, -1);
const shutter = "wifigate-roller-shutter";
// The offline line takes no subscription and has no plan picker.
const offline = new Set(["wifigate-sensitive-area"]);
const widths = [360, 390, 1440];
const hostHidden = isPageHidden("wifigate-host");
const coverPath = (locale, product) => `/assets/img/shop/covers/${locale.toLowerCase()}/${product}.webp`;
const detailPhotoPaths = (locale, product) => product === shutter
  ? ["/assets/img/shop/wifigate-roller-shutter-with-app.webp", "/assets/img/shop/wifigate-roller-shutter.webp", coverPath(locale, product)]
  : ["/assets/img/wifigate-product-v3.webp", "/assets/img/shop/wifigate-enclosure.webp", coverPath(locale, product)];

function shopPath(locale, product) {
  return `${locale === "en" ? "" : `/${locale.toLowerCase()}`}/shop/${product ? `${product}/` : ""}`;
}

async function openShop(browser, origin, locale, width, product) {
  const context = await browser.newContext({ viewport: { width, height: 920 } });
  const page = await context.newPage();
  const pageErrors = [];
  const localFailures = [];
  const writes = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("response", (response) => {
    if (response.url().startsWith(origin) && response.status() >= 400)
      localFailures.push({ url: response.url(), status: response.status() });
  });
  // These are public static catalog checks. Keep authentication, telemetry and
  // any prospective purchase endpoint out of the isolated browser session.
  await context.route("**/*", async (route) => {
    const request = route.request();
    if (!["GET", "HEAD"].includes(request.method())) {
      writes.push({ method: request.method(), url: request.url() });
      return route.abort();
    }
    if (!request.url().startsWith(origin)) return route.abort();
    return route.continue();
  });
  await page.goto(origin + shopPath(locale, product), { waitUntil: "load" });
  await page.waitForFunction(() => Boolean(window.WIFIGATE_CART));
  return { context, page, pageErrors, localFailures, writes };
}

async function assertSharedCatalog(page, locale, width, product) {
  const content = page.locator(product ? ".shop-product-detail" : ".shop-main");
  const soldOut = product === shutter;
  const offerPlans = product && !soldOut && !offline.has(product);
  assert.equal(await page.locator("html").getAttribute("lang"), locale);
  assert.equal(await page.locator("link[rel='canonical']").getAttribute("href"),
    "https://wifigate.io" + shopPath(locale === "he" ? "he" : "en", product),
    "Untranslated catalog variants consolidate into the actual English content");
  assert.equal(await content.getAttribute("lang"), locale === "he" ? "he" : "en");
  assert.equal(await content.getAttribute("dir"), locale === "he" ? "rtl" : "ltr");
  assert.equal(await page.locator(".shop-main h1").count(), 1);
  const mainText = await page.locator(".shop-main").innerText();
  assert.doesNotMatch(mainText, /[$€₪£]\s*\d|\d\s*[$€₪£]/, "No unverified price is published");
  const home = locale === "he" ? "/he/" : locale === "en" ? "/" : `/${locale.toLowerCase()}/`;
  assert.equal(await page.locator(".shop-purchase").count(), product && !soldOut ? 1 : 0,
    "Only available details pages have an add-to-cart control");
  const stock = content.locator(".shop-sold-out");
  assert.equal(await stock.count(), !product || soldOut ? 1 : 0);
  if (!product || soldOut) assert.equal(await stock.textContent(), locale === "he" ? "אזל מהמלאי" : "Sold out");
  assert.equal(await page.locator(".shop-waitlist, .shop-stock").count(), 0, "No waitlist: orders go to WhatsApp");
  assert.equal(await page.locator(".shop-business-card").count(), product ? 0 : hostHidden ? 1 : 2, "The catalog presents the visible subscriptions");
  assert.equal(await page.locator("input[name='shop-plan'][value='wifigate-host']").count(), offerPlans && !hostHidden ? 1 : 0, "The shop only offers Host when it is visible");
  assert.equal(await page.locator(".shop-plan-picker").count(), offerPlans ? 1 : 0, "Only available online product pages offer plans");
  if (offline.has(product)) assert.equal(await page.locator(".shop-product-info__note").isVisible(), true, "The offline line explains why it has no plans");
  assert.doesNotMatch(mainText, /IP67|fingerprint|טביעת אצבע/i, "No IP67 or fingerprint claim in the shop");
  if (!product) {
    await page.locator("[data-business='manager'] [data-shop-cart]").evaluate((element) => element.click());
    assert.equal(await page.locator(".site-cart__drawer").isVisible(), true, "Add to cart opens the cart");
    assert.deepEqual(await page.evaluate(() => window.WIFIGATE_CART.getItems()), [{ productId: "wifigate-manager", quantity: 1 }]);
    assert.match(await page.evaluate(() => document.cookie), /wifigate_cart=wifigate-manager%3A1/, "The cart is kept in its cookie");
    await page.evaluate(() => window.WIFIGATE_CART.clear());
    await page.keyboard.press("Escape");
  }
  if (!product) assert.equal(await page.locator("[data-business='manager'] a[href$='/wifigate-manager/']").count(), 1, "Manager details lead to its page");
  assert.equal(await page.locator(".shop-main a[href*='reservations']").count(), 0,
    "Unavailable products do not lead to a reservation or purchase flow");
  const geometry = await page.evaluate(() => {
    const main = document.querySelector(".shop-main");
    return {
      viewport: innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      clipped: [...main.querySelectorAll("h1, .shop-product-card, .shop-purchase, .shop-business-card")].filter((element) => {
        const box = element.getBoundingClientRect();
        return box.width > 0 && (box.left < -1 || box.right > innerWidth + 1);
      }).map((element) => element.className),
    };
  });
  assert.ok(geometry.scrollWidth <= width + 1, `No horizontal overflow at ${width}px`);
  assert.deepEqual(geometry.clipped, [], "Main controls and cards remain inside the viewport");
  await page.locator(".shop-main img").evaluateAll(async (images) => {
    await Promise.all(images.map(async (image) => {
      image.loading = "eager";
      await image.decode().catch(() => {});
    }));
  });
  const brokenImages = await page.locator(".shop-main img").evaluateAll((images) =>
    images.filter((image) => !image.getAttribute("src") || !image.complete || !image.naturalWidth).map((image) => image.getAttribute("src")));
  assert.deepEqual(brokenImages, [], "There are no empty or broken catalog images");
  if (!product) {
    assert.equal(await page.locator(".shop-product-card__slide--blue-cover img").count(), products.length * 2, "Each new cover loads a blue illustration and the device photo");
    assert.equal(await page.locator(".shop-product-card__slide--cover img").count(), products.length, "Each catalog card retains its original illustrated cover");
    assert.equal(await page.locator(".shop-product-card img[src$='-in-use.webp']").count(), 0, "The catalog has no in-use photos");
    for (const id of products) {
      const card = page.locator(`.shop-product-card[data-product='${id}']`);
      const blue = card.locator(".shop-product-card__slide--blue-cover");
      const cover = card.locator(".shop-product-card__slide--cover");
      const art = card.locator(".shop-line-art");
      const dots = card.locator("[data-shop-slide]");
      const description = `${locale}/${id} at ${width}px`;
      assert.equal(await blue.isVisible(), true, `${description}: the new cover is shown first`);
      assert.equal(await cover.isVisible(), false, `${description}: the original cover starts hidden`);
      assert.equal(await art.isVisible(), false, `${description}: the line artwork starts hidden`);
      const blueLayout = await blue.locator(".shop-blue-cover").evaluate((composition) => {
        const media = composition.closest(".shop-product-card__media");
        const stage = media.getBoundingClientRect();
        const box = composition.getBoundingClientRect();
        const blueSlide = composition.closest(".shop-product-card__slide--blue-cover");
        const white = [composition, blueSlide].some((element) => getComputedStyle(element).backgroundColor === "rgb(255, 255, 255)");
        const selector = ".shop-blue-cover__title, .shop-blue-cover__illustration, .shop-blue-cover__number, .shop-blue-cover__label, .shop-blue-cover__role-icon";
        const clipped = [...composition.querySelectorAll(selector)].filter((element) => {
          const bounds = element.getBoundingClientRect();
          return bounds.width <= 0 || bounds.height <= 0 || bounds.left < box.left - 1 || bounds.right > box.right + 1
            || bounds.top < box.top - 1 || bounds.bottom > box.bottom + 1;
        }).map((element) => element.getAttribute("class"));
        const device = composition.querySelector(".shop-blue-cover__device").getBoundingClientRect();
        const deviceWidth = Math.min(device.right, box.right) - Math.max(device.left, box.left);
        const deviceFits = deviceWidth >= device.width * 0.9 && device.height > 0 && device.top >= box.top - 1 && device.bottom <= box.bottom + 1;
        const icons = [...composition.querySelectorAll("svg.shop-blue-cover__role-icon")].map((element) => {
          const { width, height } = element.getBoundingClientRect();
          const { opacity, stroke, strokeWidth, strokeOpacity } = getComputedStyle(element.querySelector("path"));
          return { width, height, opacity: Number(strokeOpacity) * Number(opacity) * Number(getComputedStyle(element).opacity), stroke, strokeWidth };
        });
        const controls = media.querySelector(".shop-product-card__dots");
        const pillTop = controls.getBoundingClientRect().top + parseFloat(getComputedStyle(controls, "::before").top);
        const captions = [...composition.querySelectorAll(".shop-blue-cover__caption")];
        const captionGap = pillTop - Math.max(...captions.map((caption) => caption.getBoundingClientRect().bottom));
        const stripe = getComputedStyle(composition.querySelector(".shop-blue-cover__title"), "::before").backgroundColor;
        return { white, width: box.width, height: box.height, stageWidth: stage.width, stageHeight: stage.height, clipped, deviceFits, icons, captionGap, stripe };
      });
      assert.ok(blueLayout.white, `${description}: the new illustration has a white background`);
      assert.ok(Math.abs(blueLayout.width - blueLayout.stageWidth) <= 1 && Math.abs(blueLayout.height - blueLayout.stageHeight) <= 1, `${description}: the blue cover fills the stage`);
      assert.deepEqual(blueLayout.clipped, [], `${description}: the cover keeps its illustration and typography inside the stage`);
      assert.ok(blueLayout.deviceFits, `${description}: the controller and phone photo fits the stage with room to crop its white margin`);
      assert.equal(blueLayout.icons.length, 2, `${description}: both capacity icons are present`);
      assert.ok(blueLayout.captionGap >= 2, `${description}: captions clear the indicator capsule by at least 2px (got ${blueLayout.captionGap}px)`);
      assert.ok(blueLayout.icons.every(({ width, height, opacity, stroke, strokeWidth }) =>
        width >= 8 && height >= 8 && opacity === 1 && stroke !== "none" && parseFloat(strokeWidth) >= 2),
      `${description}: both icons use a visible, full-opacity stroke`);
      if (id === "wifigate-building") {
        assert.equal(blueLayout.stripe, "rgb(20, 107, 255)", `${description}: Building uses the blue title stripe`);
      }
      const dotStyles = () => dots.evaluateAll((buttons) => buttons.map((button) => {
        const { width, height, borderRadius, borderWidth, borderColor, backgroundColor } = getComputedStyle(button, "::before");
        return { width, height, borderRadius, borderWidth, borderColor, backgroundColor };
      }));
      const initialDots = await dotStyles();
      assert.equal(initialDots.length, 3, `${description}: the card has three indicators`);
      for (const dot of initialDots) {
        assert.equal(dot.width, initialDots[0].width, `${description}: indicators have equal diameters`);
        assert.equal(dot.height, dot.width, `${description}: each indicator is as wide as it is tall`);
        assert.equal(dot.borderRadius, "50%", `${description}: each indicator is circular`);
        assert.equal(dot.borderWidth, "1px", `${description}: each indicator has a uniform outline`);
        assert.equal(dot.borderColor, initialDots[0].borderColor, `${description}: the indicator outlines match`);
      }
      assert.notEqual(initialDots[0].backgroundColor, initialDots[1].backgroundColor, `${description}: selected and unselected dots are distinct`);
      assert.deepEqual(initialDots[1], initialDots[2], `${description}: both unselected dots match`);
      const assertActiveDot = async (active) => {
        assert.deepEqual(await dots.evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-pressed"))),
          initialDots.map((_, index) => String(index === active)), `${description}: only the current indicator is pressed`);
        assert.deepEqual(await dotStyles(), initialDots.map((_, index) => index === active ? initialDots[0] : initialDots[1]),
          `${description}: selection changes the fill without changing the shape`);
      };
      await assertActiveDot(0);
      await dots.nth(1).click();
      assert.equal(await blue.isVisible(), false, `${description}: the blue cover steps aside`);
      assert.equal(await cover.isVisible(), true, `${description}: the middle dot shows the original cover`);
      assert.equal(await art.isVisible(), false, `${description}: the line artwork stays hidden`);
      await assertActiveDot(1);
      const raster = await cover.locator("img").evaluate(async (image) => {
        await image.decode();
        const media = image.closest(".shop-product-card__media");
        const box = image.getBoundingClientRect();
        const stage = media.getBoundingClientRect();
        const controls = media.querySelector(".shop-product-card__dots");
        const indicators = controls.getBoundingClientRect();
        const { backgroundColor, borderRadius, borderWidth, inset, left, right } = getComputedStyle(controls, "::before");
        return {
          path: new URL(image.currentSrc).pathname,
          pixelSize: [image.naturalWidth, image.naturalHeight],
          objectFit: getComputedStyle(image).objectFit,
          width: box.width,
          height: box.height,
          stageWidth: stage.width,
          bottomSpace: stage.bottom - box.bottom,
          indicatorTop: indicators.top - box.top,
          indicatorBottom: box.bottom - indicators.bottom,
          capsuleWidth: indicators.width - parseFloat(left) - parseFloat(right),
          backgroundColor,
          borderRadius,
          borderWidth,
          inset,
        };
      });
      assert.equal(raster.path, coverPath(locale, id), `${description}: the localized cover loads`);
      assert.deepEqual(raster.pixelSize, [1683, 934], `${description}: the full raster decodes`);
      assert.equal(raster.objectFit, "contain", `${description}: the raster cannot crop`);
      assert.ok(Math.abs(raster.width - raster.stageWidth) <= 1, `${description}: cover uses the full card width`);
      assert.ok(Math.abs(raster.height - raster.width * 934 / 1683) <= 1, `${description}: the raster preserves its aspect ratio`);
      assert.ok(Math.abs(raster.bottomSpace) <= 1, `${description}: there is no strip below the cover`);
      assert.ok(raster.indicatorTop >= 0 && raster.indicatorBottom > 0, `${description}: carousel controls are inside the cover`);
      assert.match(raster.backgroundColor, /^rgba\(24, 26, 30, 0\.1\)$/, `${description}: the controls have a lightly tinted background`);
      assert.equal(raster.borderRadius, "999px", `${description}: the controls container is rounded`);
      assert.equal(raster.borderWidth, "1px", `${description}: the capsule has a uniform outline`);
      assert.ok(raster.capsuleWidth <= 68, `${description}: the three-dot capsule remains narrow`);
      assert.equal(raster.inset, "4px 2px", `${description}: the capsule has a little more space on both sides`);
      await dots.nth(2).click();
      assert.equal(await art.isVisible(), true, `${description}: the last dot shows the line artwork`);
      assert.equal(await cover.isVisible(), false, `${description}: the original cover steps aside`);
      assert.equal(await blue.isVisible(), false, `${description}: the blue cover stays hidden`);
      const artStage = await art.evaluate((slide) => {
        const artwork = slide.getBoundingClientRect();
        const media = slide.parentElement.getBoundingClientRect();
        const controls = slide.parentElement.querySelector(".shop-product-card__dots").getBoundingClientRect();
        const tag = slide.querySelector(".shop-line-art__tag");
        const tagGap = tag ? controls.top - tag.getBoundingClientRect().bottom : null;
        return { artworkHeight: artwork.height, artworkWidth: artwork.width, mediaHeight: media.height, mediaWidth: media.width, tagGap };
      });
      assert.ok(Math.abs(artStage.artworkHeight - artStage.mediaHeight) <= 1 && Math.abs(artStage.artworkWidth - artStage.mediaWidth) <= 1, `${description}: the artwork fills the same stage as the cover`);
      if (id === shutter) {
        assert.equal(await art.locator(".shop-line-art__tag").isVisible(), true, `${description}: Roller shutter retains its artwork tag`);
        assert.ok(artStage.tagGap > 0, `${description}: the controls leave the shutter artwork tag visible`);
      } else {
        assert.equal(await art.locator(".shop-line-art__tag").count(), 0, `${description}: controller artwork omits the usage tag`);
      }
      await assertActiveDot(2);
      assert.equal(await art.locator(".shop-line-art__label").innerText(), "WIFIGATE", `${id}: the WIFIGATE heading is shown`);
      assert.equal(await art.locator(".shop-line-art__code").isVisible(), true, `${id}: line code is shown`);
      await dots.nth(0).click();
      assert.equal(await blue.isVisible(), true, `${description}: the first dot brings the blue cover back`);
      assert.equal(await cover.isVisible(), false, `${description}: the original cover is hidden again`);
      assert.equal(await art.isVisible(), false, `${description}: the line artwork is hidden again`);
      await assertActiveDot(0);
    }
  }
  if (product) {
    const gallery = page.locator(".shop-product-gallery");
    const photos = gallery.locator("[data-shop-zoom] img");
    assert.deepEqual(await photos.evaluateAll((images) => images.map((image) => new URL(image.currentSrc).pathname)),
      detailPhotoPaths(locale, product), "The browser loads all three gallery photos in order");
    const secondary = gallery.locator(".shop-product-gallery__thumbnails .shop-product-gallery__secondary");
    assert.equal(await secondary.count(), 2);
    const [main, first, second] = await Promise.all([
      gallery.locator(".shop-product-gallery__main").boundingBox(),
      secondary.nth(0).boundingBox(),
      secondary.nth(1).boundingBox(),
    ]);
    assert.ok(main && first && second, "All three gallery photos are visible");
    assert.ok(first.y >= main.y + main.height - 1, "The thumbnails are below the main photo");
    assert.ok(Math.abs(first.y - second.y) <= 1, "The thumbnails are aligned in one row");
    assert.ok(Math.abs(first.height - second.height) <= 1, "The thumbnail frames have the same height");
    assert.ok(first.x + first.width <= second.x + 1 || second.x + second.width <= first.x + 1,
      "The thumbnails sit side by side in either reading direction");
    const lowerGaps = await secondary.evaluateAll((frames) => frames.map((frame) =>
      frame.getBoundingClientRect().bottom - frame.querySelector("img").getBoundingClientRect().bottom
        - parseFloat(getComputedStyle(frame).borderBottomWidth)));
    assert.ok(lowerGaps.every((gap) => Math.abs(gap) < 1), "Each thumbnail image meets the frame without a footer strip");
    assert.equal(await page.locator(".shop-product-in-use, [data-shop-in-use]").count(), 0);
  }
  assert.equal(await page.locator(".language-selector__option").count(), SITE_LANGUAGES.length);
  for (const { code } of SITE_LANGUAGES)
    assert.equal(await page.locator(`.language-selector__option[data-lang='${code}']`).getAttribute("href"), shopPath(code, product),
      "The language menu preserves the product route");
}

async function screenshot(page, name) {
  if (!process.env.SHOP_SCREENSHOTS) return;
  await mkdir(process.env.SHOP_SCREENSHOTS, { recursive: true });
  const rejectCookies = page.locator("[data-cookie-reject]");
  if (await rejectCookies.isVisible()) await rejectCookies.click();
  await page.locator("img").evaluateAll(async (images) => {
    await Promise.all(images.map(async (image) => {
      image.loading = "eager";
      await image.decode().catch(() => {});
    }));
  });
  await page.screenshot({ path: path.join(process.env.SHOP_SCREENSHOTS, `${name}-clean.png`), fullPage: true, animations: "disabled" });
}

test("English and Hebrew shop catalog and details are responsive and consistently unavailable", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const locale of ["en", "he"]) {
    for (const width of widths) {
      for (const product of [undefined, ...products]) {
        const fixture = await openShop(browser, origin, locale, width, product);
        const { page, context } = fixture;
        try {
          await assertSharedCatalog(page, locale, width, product);
          if (!product) {
            assert.deepEqual(await page.locator(".shop-product-card").evaluateAll((cards) => cards.map((card) => card.dataset.product)), products, "Six cards in catalog order");
            assert.deepEqual(await page.locator(".shop-main__content > .shop-grid > .shop-product-card").evaluateAll((cards) => cards.map((card) => card.dataset.product)), controllers);
            assert.deepEqual(await page.locator(".shop-shutters .shop-product-card").evaluateAll((cards) => cards.map((card) => card.dataset.product)), ["wifigate-roller-shutter"], "Roller shutter sits in its own section");
            for (const id of products) {
              const card = page.locator(`.shop-product-card[data-product='${id}']`);
              assert.ok(await card.locator(`a[href='${shopPath(locale, id)}']`).count(), "Cards lead to their dedicated product details");
            }
            // The divider heading sits between the last controller line and Roller shutter.
            const [lastController, divider, shutter] = await Promise.all([
              page.locator(".shop-product-card[data-product='wifigate-stay']").boundingBox(),
              page.locator(".shop-shutters .shop-divider #shop-shutters-title").boundingBox(),
              page.locator(".shop-product-card[data-product='wifigate-roller-shutter']").boundingBox(),
            ]);
            assert.ok(lastController.y + lastController.height <= divider.y && divider.y + divider.height <= shutter.y, "The divider separates Roller shutter from the controller lines");
            assert.match(await page.locator("#shop-shutters-title").innerText(), locale === "he" ? /לתריסי גלילה בעסקים/ : /for business roller shutters/i);
            if (width === 1440) {
              const boxes = await Promise.all(controllers.map((id) => page.locator(`.shop-product-card[data-product='${id}']`).boundingBox()));
              for (let index = 0; index < boxes.length; index += 2) {
                assert.ok(Math.abs(boxes[index].y - boxes[index + 1].y) < 2, "Two cards share each desktop row");
                if (index > 0) assert.ok(boxes[index].y > boxes[index - 2].y, "Each pair starts a new row");
              }
            }
          } else {
            assert.equal(await page.locator(".shop-product-detail").getAttribute("data-product"), product);
            assert.ok(await page.locator("details.shop-accordion > summary").count());
          }
          if (width === 390 || width === 1440) await screenshot(page, `shop-${locale}-${product ?? "catalog"}-${width}`);
          assert.deepEqual(fixture.localFailures, []);
          assert.deepEqual(fixture.pageErrors, []);
          assert.deepEqual(fixture.writes, []);
        } finally { await context.close(); }
      }
    }
  }
});

test("the detail viewer cycles through all three gallery photos and restores keyboard focus", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const locale of ["en", "he"]) {
    for (const product of ["wifigate-999", shutter]) {
      const { page, context } = await openShop(browser, origin, locale, 390, product);
      try {
        const rejectCookies = page.locator("[data-cookie-reject]");
        if (await rejectCookies.isVisible()) await rejectCookies.click();
        const gallery = page.locator(".shop-product-gallery");
        const photos = gallery.locator("[data-shop-zoom]");
        const cover = photos.nth(2);
        const viewer = page.locator(".shop-viewer");
        const image = viewer.locator(".shop-viewer__image");
        const count = viewer.locator(".shop-viewer__count");
        const paths = detailPhotoPaths(locale, product);
        const assertPhoto = async (index) => {
          assert.equal(await count.textContent(), `${index + 1} / 3`);
          await image.evaluate((photo) => photo.decode());
          assert.equal(await image.getAttribute("src"), origin + paths[index]);
          assert.equal(await image.getAttribute("alt"), await photos.nth(index).locator("img").getAttribute("alt"));
          assert.equal(await viewer.locator("[data-media-watermark], [data-shop-watermarked]").count(), 0);
        };
        await cover.press("Enter");
        assert.equal(await viewer.isVisible(), true);
        await assertPhoto(2);
        const forward = locale === "he" ? "ArrowLeft" : "ArrowRight";
        await page.keyboard.press(forward);
        await assertPhoto(0);
        await page.keyboard.press(forward);
        await assertPhoto(1);
        await viewer.locator("[data-shop-viewer-step='1']").click();
        await assertPhoto(2);
        await viewer.locator("[data-shop-viewer-step='-1']").click();
        await assertPhoto(1);
        await page.keyboard.press("Escape");
        assert.equal(await viewer.isVisible(), false);
        assert.equal(await cover.evaluate((element) => element === document.activeElement), true);
      } finally {
        await context.close();
      }
    }
  }
});

test("the Manager card opens its localized page and keeps its cart button separate", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const locale of ["en", "he"]) {
    for (const width of [390, 1440]) {
      const { page, context } = await openShop(browser, origin, locale, width);
      try {
        const catalog = origin + shopPath(locale);
        const managerUrl = origin + (locale === "he" ? "/he" : "") + "/wifigate-manager/";
        const rejectCookies = page.locator("[data-cookie-reject]");
        if (await rejectCookies.isVisible()) await rejectCookies.click();
        const card = page.locator("[data-business='manager']");
        const detailsLink = card.locator(".shop-actions__details");
        await card.locator("[data-shop-cart]").click();
        assert.equal(page.url(), catalog);
        assert.equal(await page.locator(".site-cart__drawer").isVisible(), true);
        assert.deepEqual(await page.evaluate(() => window.WIFIGATE_CART.getItems()), [{ productId: "wifigate-manager", quantity: 1 }]);
        await page.keyboard.press("Escape");
        for (const selector of [".shop-business-card__media", ".shop-business-card__description"]) {
          const part = card.locator(selector);
          await part.scrollIntoViewIfNeeded();
          const { x, y, width: partWidth, height } = await part.boundingBox();
          await Promise.all([page.waitForURL(managerUrl), page.mouse.click(x + partWidth / 2, y + height / 2)]);
          await page.goto(catalog);
        }
        await Promise.all([page.waitForURL(managerUrl), detailsLink.press("Enter")]);
      } finally {
        await context.close();
      }
    }
  }
});

test("product keyboard navigation, native accordions and deep-route header cart remain usable without ordering", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const locale of ["en", "he"]) {
    const { page, context, pageErrors, localFailures, writes } = await openShop(browser, origin, locale, 390, "wifigate-roller-shutter");
    try {
      const summary = page.locator("details.shop-accordion > summary").first();
      const before = await summary.evaluate((element) => element.parentElement.open);
      await summary.focus();
      await page.keyboard.press("Enter");
      assert.equal(await summary.evaluate((element) => element.parentElement.open), !before);
      await page.keyboard.press("Space");
      assert.equal(await summary.evaluate((element) => element.parentElement.open), before);
      assert.equal(await page.locator(".site-cart__count").isHidden(), true);
      assert.equal(await page.locator(".shop-purchase").count(), 0);
      const cart = page.locator(".site-cart__trigger");
      await cart.focus();
      await page.keyboard.press("Enter");
      assert.equal(await page.locator(".site-cart__drawer").isVisible(), true);
      assert.equal(await page.locator(".site-cart__checkout").isDisabled(), true, "An empty cart cannot continue");
      await page.keyboard.press("Escape");
      assert.equal(await page.locator(".site-cart__drawer").isHidden(), true);
      assert.equal(await cart.evaluate((element) => element === document.activeElement), true);
      await page.locator(".nav__toggle").focus();
      await page.keyboard.press("Enter");
      assert.equal(await page.locator(".nav__toggle").getAttribute("aria-expanded"), "true");
      const home = locale === "he" ? "/he/" : "/";
      assert.equal(await page.locator(".topbar-nav .nav__contact-link").getAttribute("href"), `${home}#get-in-touch`);
      await page.locator(".nav__toggle").click();
      await page.locator("#language-button").focus();
      await page.keyboard.press("Enter");
      assert.equal(await page.locator("#language-button").getAttribute("aria-expanded"), "true");
      const nextLocale = locale === "he" ? "en" : "he";
      await page.locator(`.language-selector__option[data-lang='${nextLocale}']`).click();
      await page.waitForURL(origin + shopPath(nextLocale, "wifigate-roller-shutter"));
      assert.equal(await page.locator(".shop-product-detail").getAttribute("data-product"), "wifigate-roller-shutter");
      assert.deepEqual(writes, []);
      assert.deepEqual(localFailures, []);
      assert.deepEqual(pageErrors, []);
    } finally { await context.close(); }
  }
});

test("a WIFIGATE ALL-only cart opens a WhatsApp inquiry in English and Hebrew", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const locale of ["en", "he"]) {
    const { page, context, writes } = await openShop(browser, origin, locale, 390, "wifigate-999");
    try {
      await page.evaluate(() => {
        window.open = (url) => { window.inquiryUrl = url; return null; };
      });
      await page.locator(".shop-purchase").click();
      assert.deepEqual(await page.evaluate(() => window.WIFIGATE_CART.getItems()), [{ productId: "wifigate-999", quantity: 1 }]);
      await page.locator(".site-cart__checkout").click();
      const inquiry = new URL(await page.evaluate(() => window.inquiryUrl));
      assert.equal(inquiry.origin + inquiry.pathname, "https://wa.me/972553092029");
      assert.match(inquiry.searchParams.get("text"), /WIFIGATE ALL × 1/);
      assert.deepEqual(writes, []);
    } finally { await context.close(); }
  }
});

test("a saved Roller shutter remains readable but is excluded from WhatsApp inquiries", async (t) => {
  const { origin, browser } = await startSite(t);
  const { page, context, writes } = await openShop(browser, origin, "he", 390, shutter);
  t.after(() => context.close());
  await context.addCookies([{ name: "wifigate_cart", value: encodeURIComponent(`${shutter}:3`), url: origin }]);
  await page.reload();
  await page.waitForFunction(() => Boolean(window.WIFIGATE_CART));
  await page.evaluate((id) => {
    window.inquiries = [];
    window.open = (url) => { window.inquiries.push(url); return null; };
    window.WIFIGATE_CART.addItem({ productId: id });
    window.WIFIGATE_CART.setQuantity(id, 6);
  }, shutter);

  await page.locator(".site-cart__trigger").click();
  const row = page.locator(`.site-cart__item[data-product='${shutter}']`);
  assert.match(await row.locator(".site-cart__item-note").textContent(), /אזל מהמלאי.*3/);
  assert.equal(await row.locator(".site-cart__quantity button").count(), 0);
  const checkout = page.locator(".site-cart__checkout");
  assert.equal(await checkout.isDisabled(), true);
  await checkout.dispatchEvent("click");
  assert.deepEqual(await page.evaluate(() => window.inquiries), []);

  await page.evaluate(() => window.WIFIGATE_CART.addItem({ productId: "wifigate-999" }));
  await checkout.click();
  const [url] = await page.evaluate(() => window.inquiries);
  const message = new URL(url).searchParams.get("text");
  assert.match(message, /WIFIGATE ALL × 1/);
  assert.doesNotMatch(message, /Roller shutter/);
  assert.ok((await context.cookies()).some(({ name, value }) => name === "wifigate_cart" && decodeURIComponent(value).includes(`${shutter}:3`)));
  await row.locator(".site-cart__remove").click();
  assert.deepEqual(await page.evaluate(() => window.WIFIGATE_CART.getItems()), [{ productId: "wifigate-999", quantity: 1 }]);
  assert.deepEqual(writes, []);
});

test("Arabic shop pages preserve the localized shell with explicitly English left-to-right catalog content", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const product of [undefined, ...products]) {
    const { page, context, pageErrors, localFailures, writes } = await openShop(browser, origin, "ar", 390, product);
    try {
      await assertSharedCatalog(page, "ar", 390, product);
      assert.equal(await page.locator("html").getAttribute("dir"), "rtl");
      assert.equal(await page.locator(product ? ".shop-product-detail" : ".shop-main").evaluate((element) => getComputedStyle(element).direction), "ltr");
      assert.deepEqual(pageErrors, []);
      assert.deepEqual(localFailures, []);
      assert.deepEqual(writes, []);
    } finally { await context.close(); }
  }
});
