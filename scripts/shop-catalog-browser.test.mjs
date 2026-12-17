import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { startSite } from "./platform-test-fixtures.mjs";
import { SITE_LANGUAGES } from "./site-languages.mjs";
import { isPageHidden } from "../js/hidden-pages.js";

import { buildings, families, large, mainLines, offline, products, shutter, soldOutProducts } from "./shop-catalog-fixture.mjs";
const widths = [360, 390, 1440];
const hostHidden = isPageHidden("wifigate-host");
const detailPhotoPaths = (product) => families.shutters.includes(product)
  ? ["/assets/img/shop/wifigate-roller-shutter-with-app.webp", "/assets/img/shop/wifigate-roller-shutter.webp"]
  : ["/assets/img/wifigate-product-v3.webp", "/assets/img/shop/wifigate-enclosure.webp"];

function shopPath(locale, product) {
  const slug = product === "wifigate-999" ? "wifigate-all" : product;
  return `${locale === "en" ? "" : `/${locale.toLowerCase()}`}/shop/${slug ? `${slug}/` : ""}`;
}

async function openShop(browser, origin, locale, width, product, { touch = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 920 }, hasTouch: touch, isMobile: touch });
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
  const soldOut = soldOutProducts.has(product);
  const offerPlans = product && !soldOut && !offline.has(product);
  assert.equal(await page.locator("html").getAttribute("lang"), locale);
  assert.equal(await page.locator("link[rel='canonical']").getAttribute("href"),
    "https://wifigate.io" + shopPath(locale, product));
  assert.equal(await content.getAttribute("lang"), locale);
  assert.equal(await content.getAttribute("dir"), ["he", "ar"].includes(locale) ? "rtl" : "ltr");
  assert.equal(await page.locator(".shop-main h1").count(), 1);
  const mainText = await page.locator(".shop-main").innerText();
  assert.doesNotMatch(mainText, /[$€₪£]\s*\d|\d\s*[$€₪£]/, "No unverified price is published");
  const home = locale === "he" ? "/he/" : locale === "en" ? "/" : `/${locale.toLowerCase()}/`;
  assert.equal(await page.locator(".shop-purchase").count(), product && !soldOut ? 1 : 0,
    "Only available details pages have an add-to-cart control");
  const stock = content.locator(".shop-sold-out");
  assert.equal(await stock.count(), !product ? soldOutProducts.size : soldOut ? 1 : 0);
  for (const text of await stock.allTextContents()) {
    if (locale === "ar") assert.notEqual(text, "Sold out");
    else assert.equal(text, locale === "he" ? "אזל מהמלאי" : "Sold out");
  }
  if (!product) {
    assert.deepEqual(await content.locator(".shop-sold-out").evaluateAll((labels) => labels.map((label) => label.closest("[data-product]").dataset.product)),
      [...soldOutProducts], "Only Large models and the regular Roller shutter are sold out");
  }
  assert.equal(await page.locator(".shop-waitlist, .shop-stock").count(), 0, "No waitlist: orders go to WhatsApp");
  assert.equal(await page.locator(".shop-business-card").count(), product ? 0 : hostHidden ? 1 : 2, "The catalog presents the visible subscriptions");
  assert.equal(await page.locator("input[name='shop-plan'][value='wifigate-host']").count(), offerPlans && !hostHidden ? 1 : 0, "The shop only offers Host when it is visible");
  assert.equal(await page.locator(".shop-plan-picker").count(), offerPlans ? 1 : 0, "Only available online product pages offer plans");
  assert.equal(await page.locator("[data-shop-rf]").count(), offerPlans ? 1 : 0, "Only available online product pages offer remote support");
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
  if (!product) assert.equal(await page.locator("[data-business='manager'] .shop-actions__details[href$='/wifigate-manager/']").count(), 1, "Manager details lead to its page");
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
    assert.equal(await page.locator(".shop-product-card img[src*='/assets/img/shop/covers/']").count(), 0, "The catalog omits the original illustrated covers");
    assert.equal(await page.locator(".shop-product-card img[src$='-in-use.webp']").count(), 0, "The catalog has no in-use photos");
    for (const id of products) {
      const card = page.locator(`.shop-product-card[data-product='${id}']`);
      const blue = card.locator(".shop-product-card__slide--blue-cover");
      const art = card.locator(".shop-line-art");
      const dots = card.locator("[data-shop-slide]");
      const description = `${locale}/${id} at ${width}px`;
      const heading = card.getByRole("heading");
      assert.equal(await heading.count(), 1, `${description}: a single accessible heading names the card`);
      const limitSeparator = await card.locator(".shop-product-card__facts").evaluate((limits) => getComputedStyle(limits).borderBlockStartWidth);
      assert.equal(limitSeparator, "0px", `${description}: no divider separates the usage text and limits`);
      assert.equal(await card.locator(".shop-product-card__slide").count(), 2, `${description}: the card has two slides`);
      assert.equal(await blue.isVisible(), true, `${description}: the new cover is shown first`);
      assert.equal(await art.isVisible(), false, `${description}: the line artwork starts hidden`);
      const blueLayout = await blue.locator(".shop-blue-cover").evaluate((composition) => {
        const media = composition.closest(".shop-product-card__media");
        const stage = media.getBoundingClientRect();
        const box = composition.getBoundingClientRect();
        const blueSlide = composition.closest(".shop-product-card__slide--blue-cover");
        const white = [composition, blueSlide].some((element) => getComputedStyle(element).backgroundColor === "rgb(255, 255, 255)");
        const title = media.querySelector(".shop-blue-cover__title");
        const selector = ".shop-blue-cover__illustration, .shop-blue-cover__number, .shop-blue-cover__label, .shop-blue-cover__role-icon";
        const clipped = [title, ...composition.querySelectorAll(selector)].filter((element) => {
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
        const indicator = controls.getBoundingClientRect();
        const { backgroundColor, borderRadius, borderWidth, inset, left, right, top } = getComputedStyle(controls, "::before");
        const pill = {
          inside: indicator.top >= box.top && indicator.bottom <= box.bottom,
          width: indicator.width - parseFloat(left) - parseFloat(right),
          backgroundColor, borderRadius, borderWidth, inset,
        };
        const captions = [...composition.querySelectorAll(".shop-blue-cover__caption")];
        const captionGap = indicator.top + parseFloat(top) - Math.max(...captions.map((caption) => caption.getBoundingClientRect().bottom));
        const stripe = getComputedStyle(title, "::before").backgroundColor;
        return { white, width: box.width, height: box.height, stageWidth: stage.width, stageHeight: stage.height, clipped, deviceFits, icons, pill, captionGap, stripe };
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
      assert.equal(blueLayout.stripe, "rgb(20, 107, 255)", `${description}: the title stripe uses the same blue on every card`);
      assert.ok(blueLayout.pill.inside, `${description}: the carousel controls sit inside the cover`);
      assert.match(blueLayout.pill.backgroundColor, /^rgba\(24, 26, 30, 0\.1\)$/, `${description}: the controls have a lightly tinted background`);
      assert.equal(blueLayout.pill.borderRadius, "999px", `${description}: the controls container is rounded`);
      assert.equal(blueLayout.pill.borderWidth, "1px", `${description}: the capsule has a uniform outline`);
      assert.ok(blueLayout.pill.width <= 44, `${description}: the two-dot capsule remains narrow`);
      assert.equal(blueLayout.pill.inset, "4px 2px", `${description}: the capsule has a little more space on both sides`);
      const dotStyles = () => dots.evaluateAll((buttons) => buttons.map((button) => {
        const { width, height, borderRadius, borderWidth, borderColor, backgroundColor } = getComputedStyle(button, "::before");
        return { width, height, borderRadius, borderWidth, borderColor, backgroundColor };
      }));
      const initialDots = await dotStyles();
      assert.equal(initialDots.length, 2, `${description}: the card has two indicators`);
      for (const dot of initialDots) {
        assert.equal(dot.width, initialDots[0].width, `${description}: indicators have equal diameters`);
        assert.equal(dot.height, dot.width, `${description}: each indicator is as wide as it is tall`);
        assert.equal(dot.borderRadius, "50%", `${description}: each indicator is circular`);
        assert.equal(dot.borderWidth, "1px", `${description}: each indicator has a uniform outline`);
        assert.equal(dot.borderColor, initialDots[0].borderColor, `${description}: the indicator outlines match`);
      }
      assert.notEqual(initialDots[0].backgroundColor, initialDots[1].backgroundColor, `${description}: selected and unselected dots are distinct`);
      const assertActiveDot = async (active) => {
        assert.deepEqual(await dots.evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-pressed"))),
          initialDots.map((_, index) => String(index === active)), `${description}: only the current indicator is pressed`);
        assert.deepEqual(await dotStyles(), initialDots.map((_, index) => index === active ? initialDots[0] : initialDots[1]),
          `${description}: selection changes the fill without changing the shape`);
      };
      await assertActiveDot(0);
      await dots.nth(1).click();
      assert.equal(await blue.isVisible(), false, `${description}: the blue cover steps aside`);
      assert.equal(await art.isVisible(), true, `${description}: the second dot shows the line artwork`);
      const artStage = await art.evaluate((slide) => {
        const artwork = slide.getBoundingClientRect();
        const media = slide.parentElement.getBoundingClientRect();
        return { artworkHeight: artwork.height, artworkWidth: artwork.width, mediaHeight: media.height, mediaWidth: media.width };
      });
      assert.ok(Math.abs(artStage.artworkHeight - artStage.mediaHeight) <= 1 && Math.abs(artStage.artworkWidth - artStage.mediaWidth) <= 1, `${description}: the artwork fills the same stage as the cover`);
      assert.equal(await art.locator(".shop-line-art__tag").count(), 0, `${description}: the artwork omits the usage tag`);
      await assertActiveDot(1);
      assert.equal(await heading.isVisible(), true, `${description}: the product heading stays visible on the artwork slide`);
      assert.equal(await art.locator(".shop-line-art__code").isVisible(), true, `${id}: line code is shown`);
      await dots.nth(0).click();
      assert.equal(await blue.isVisible(), true, `${description}: the first dot brings the blue cover back`);
      assert.equal(await art.isVisible(), false, `${description}: the line artwork is hidden again`);
      await assertActiveDot(0);
    }
  }
  if (product) {
    const gallery = page.locator(".shop-product-gallery");
    const photos = gallery.locator("[data-shop-zoom] > img");
    assert.deepEqual(await photos.evaluateAll((images) => images.map((image) => new URL(image.currentSrc).pathname)),
      detailPhotoPaths(product), "The browser loads both gallery photos in order");
    const secondary = gallery.locator(".shop-product-gallery__thumbnails .shop-product-gallery__secondary");
    assert.equal(await secondary.count(), 2);
    const [main, thumbnail, illustration] = await Promise.all([
      gallery.locator(".shop-product-gallery__main").boundingBox(),
      secondary.nth(0).boundingBox(),
      secondary.nth(1).boundingBox(),
    ]);
    assert.ok(main && thumbnail && illustration, "The photos and illustration are visible");
    assert.ok(thumbnail.y >= main.y + main.height - 1, "The enclosure thumbnail is below the main photo");
    assert.ok(Math.abs(thumbnail.y - illustration.y) <= 1 && Math.abs(thumbnail.height - illustration.height) <= 1,
      "The illustration aligns with the enclosure thumbnail");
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

// Fourteen routes in two languages at three widths take longer than the suite's default timeout.
test("English and Hebrew shop catalog and details are responsive and consistently unavailable", { timeout: 360000 }, async (t) => {
  const { origin, browser } = await startSite(t);
  for (const locale of ["en", "he"]) {
    for (const width of widths) {
      for (const product of [undefined, ...products]) {
        const fixture = await openShop(browser, origin, locale, width, product);
        const { page, context } = fixture;
        try {
          await assertSharedCatalog(page, locale, width, product);
          if (!product) {
            assert.deepEqual(await page.locator(".shop-product-card").evaluateAll((cards) => cards.map((card) => card.dataset.product)), products, "Thirteen cards in catalog order");
            assert.deepEqual(await page.locator(".shop-main__content > .shop-grid > .shop-product-card").evaluateAll((cards) => cards.map((card) => card.dataset.product)), mainLines);
            assert.deepEqual(await page.locator(".shop-buildings .shop-product-card").evaluateAll((cards) => cards.map((card) => card.dataset.product)), buildings, "The building lines sit in their own section");
            assert.deepEqual(await page.locator(".shop-shutters .shop-product-card").evaluateAll((cards) => cards.map((card) => card.dataset.product)), families.shutters, "Both shutters sit together");
            for (const id of products) {
              const card = page.locator(`.shop-product-card[data-product='${id}']`);
              assert.ok(await card.locator(`a[href='${shopPath(locale, id)}']`).count(), "Cards lead to their dedicated product details");
            }
            // Read every box in the same animation frame. The last carousel
            // interaction can still be scrolling the page on a tall catalog.
            const layout = await page.evaluate(() => Object.fromEntries(
              Array.from(document.querySelectorAll(".shop-product-card, .shop-divider h2"), (element) => {
                const { y, height, x, width } = element.getBoundingClientRect();
                return [element.dataset.product ?? "#" + element.id, { y, height, x, width, rowTop: element.offsetTop }];
              })));
            for (const [before, title, first, label] of [
              ["wifigate-stay", "#shop-buildings-title", "wifigate-building-small", locale === "he" ? /^לבניינים$/ : /^for buildings$/i],
              ["wifigate-building-large", "#shop-sensitive-title", "wifigate-sensitive-area", /\S/],
              ["wifigate-sensitive-area-large", "#shop-work-title", "wifigate-work", /\S/],
              ["wifigate-work-large", "#shop-all-title", "wifigate-999", /\S/],
              ["wifigate-all-large", "#shop-shutters-title", shutter, locale === "he" ? /לתריסי גלילה בעסקים/ : /for business roller shutters/i],
            ]) {
              const [previous, divider, next] = [layout[before], layout[title], layout[first]];
              assert.ok(previous.y + previous.height <= divider.y && divider.y + divider.height <= next.y, `The ${title} divider separates its section from the cards before it`);
              assert.match(await page.locator(title).innerText(), label);
            }
            const dividerStyle = (title) => page.locator(`${title} span`).evaluate((element) => {
              const style = getComputedStyle(element);
              return [style.fontSize, style.fontWeight, style.textTransform, style.borderTopWidth, style.backgroundColor].join(" ");
            });
            assert.equal(await dividerStyle("#shop-buildings-title"), await dividerStyle("#shop-shutters-title"), "The buildings divider matches the shutter divider");
            if (width === 1440) {
              for (const group of [mainLines, ...Object.values(families)]) {
                const boxes = group.map((id) => layout[id]);
                // Hover intentionally translates a card by 4px after the
                // carousel clicks. Check its actual grid position.
                assert.ok(boxes.every(({ rowTop }) => rowTop === boxes[0].rowTop), `${group.join(", ")} share a desktop row`);
                const left = Math.min(...boxes.map((box) => box.x));
                const right = Math.max(...boxes.map((box) => box.x + box.width));
                assert.ok(Math.abs(left + right - width) < 2, `${group.join(", ")} are centered in the catalog`);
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

test("mobile catalog swipes change only the touched card and preserve scroll and tap", async (t) => {
  const { origin, browser } = await startSite(t);
  const [product, neighbor] = products;
  for (const locale of ["en", "he"]) {
    const { context, page } = await openShop(browser, origin, locale, 390, undefined, { touch: true });
    try {
      const rejectCookies = page.locator("[data-cookie-reject]");
      if (await rejectCookies.isVisible()) await rejectCookies.click();
      const card = page.locator(`[data-product='${product}']`);
      const media = card.locator(".shop-product-card__media");
      const slides = media.locator(".shop-product-card__slide");
      const dots = media.locator("[data-shop-slide]");
      const untouched = page.locator(`[data-product='${neighbor}'] [data-shop-slide='0']`);
      const catalog = origin + shopPath(locale);
      const cdp = await context.newCDPSession(page);
      const assertSlide = async (selected) => {
        await slides.nth(selected).waitFor({ state: "visible" });
        assert.equal(await slides.nth(1 - selected).isVisible(), false, `${locale}: only one slide is visible`);
        assert.deepEqual(await dots.evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-pressed"))),
          selected === 0 ? ["true", "false"] : ["false", "true"], `${locale}: the active indicator follows the slide`);
        assert.equal(await untouched.getAttribute("aria-pressed"), "true", `${locale}: a swipe leaves the next card alone`);
        assert.equal(page.url(), catalog, `${locale}: a swipe stays in the catalog`);
      };
      const startPoint = async () => {
        await media.scrollIntoViewIfNeeded();
        const box = await media.boundingBox();
        assert.ok(box, `${locale}: the swipe target is visible`);
        return { x: box.x + box.width / 2, y: box.y + box.height * 0.55 };
      };
      const swipe = async (dx, dy) => {
        const { x, y } = await startPoint();
        await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
        for (let step = 1; step <= 6; step++) {
          await cdp.send("Input.dispatchTouchEvent", {
            type: "touchMove",
            touchPoints: [{ x: x + dx * step / 6, y: y + dy * step / 6 }],
          });
        }
        await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      };

      await assertSlide(0);
      await swipe(-96, 0);
      await assertSlide(1);
      await swipe(96, 0);
      await assertSlide(0);
      await media.scrollIntoViewIfNeeded();
      const beforeScroll = await page.evaluate(() => scrollY);
      await swipe(0, -108);
      await page.waitForFunction((before) => scrollY > before, beforeScroll);
      await assertSlide(0);

      // Wait for the vertical swipe to finish. A tap during momentum
      // scrolling can stop the scroll without activating the link.
      await page.waitForFunction(() => new Promise((resolve) => {
        const y = scrollY;
        requestAnimationFrame(() => requestAnimationFrame(() => resolve(scrollY === y)));
      }));
      await Promise.all([page.waitForURL(origin + shopPath(locale, product)), slides.nth(0).tap()]);
    } finally {
      await context.close();
    }
  }
});

test("the detail viewer cycles through the photos and the illustration and restores keyboard focus", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const locale of ["en", "he"]) {
    for (const product of ["wifigate-999", shutter]) {
      const { page, context } = await openShop(browser, origin, locale, 390, product);
      try {
        const rejectCookies = page.locator("[data-cookie-reject]");
        if (await rejectCookies.isVisible()) await rejectCookies.click();
        const gallery = page.locator(".shop-product-gallery");
        const slides = gallery.locator("[data-shop-zoom]");
        const thumbnail = slides.nth(2);
        const viewer = page.locator(".shop-viewer");
        const image = viewer.locator(".shop-viewer__image");
        const count = viewer.locator(".shop-viewer__count");
        const paths = detailPhotoPaths(product);
        const assertPhoto = async (index) => {
          assert.equal(await count.textContent(), `${index + 1} / 3`);
          await image.evaluate((photo) => photo.decode());
          assert.equal(await image.getAttribute("src"), origin + paths[index]);
          assert.equal(await image.getAttribute("alt"), await slides.nth(index).locator("img").getAttribute("alt"));
          assert.equal(await viewer.locator("[data-media-watermark], [data-shop-watermarked]").count(), 0);
        };
        const assertIllustration = async () => {
          const artwork = viewer.locator(".shop-gallery-illustration");
          assert.equal(await count.textContent(), "3 / 3");
          assert.equal(await artwork.isVisible(), true);
          assert.equal(await image.count(), 0, "The illustration contains no photo");
          assert.equal(await artwork.locator("img").getAttribute("src"), await thumbnail.locator("img").getAttribute("src"));
          assert.equal(await artwork.innerText(), await thumbnail.locator(".shop-gallery-illustration").innerText());
        };
        await thumbnail.press("Enter");
        assert.equal(await viewer.isVisible(), true);
        await assertIllustration();
        await viewer.locator(".shop-gallery-illustration").click();
        assert.equal(await viewer.evaluate((dialog) => dialog.classList.contains("is-zoomed")), true);
        await viewer.locator(".shop-gallery-illustration").click();
        assert.equal(await viewer.evaluate((dialog) => dialog.classList.contains("is-zoomed")), false);
        const forward = locale === "he" ? "ArrowLeft" : "ArrowRight";
        await page.keyboard.press(forward);
        await assertPhoto(0);
        await page.keyboard.press(forward);
        await assertPhoto(1);
        await viewer.locator("[data-shop-viewer-step='1']").click();
        await assertIllustration();
        await viewer.locator("[data-shop-viewer-step='-1']").click();
        await assertPhoto(1);
        await page.keyboard.press(forward);
        await assertIllustration();
        await page.keyboard.press("Escape");
        assert.equal(await viewer.isVisible(), false);
        assert.equal(await thumbnail.evaluate((element) => element === document.activeElement), true);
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
        // Locator clicks wait for the element to stop moving and verify
        // that the drawer or a sticky header is not covering the target.
        await card.locator(".shop-business-card__description").click();
        assert.equal(page.url(), catalog, "Only the artwork and the details link open Manager, as on the product cards");
        const media = card.locator(".shop-business-card__media-link");
        await Promise.all([page.waitForURL(managerUrl), media.click()]);
        await page.goto(catalog);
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
      const summary = page.locator("details.shop-accordion").filter({ has: page.locator(".shop-specs") }).locator("summary");
      const before = await summary.evaluate((element) => element.parentElement.open);
      assert.equal(before, false, "Technical specifications start collapsed");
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

test("remote support joins the controller as an asterisked cart item and WhatsApp line", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const locale of ["en", "he"]) {
    const { page, context, writes } = await openShop(browser, origin, locale, 390, "wifigate-private-home");
    try {
      await page.evaluate(() => {
        window.open = (url) => { window.inquiryUrl = url; return null; };
      });
      const rejectCookies = page.locator("[data-cookie-reject]");
      if (await rejectCookies.isVisible()) await rejectCookies.click();
      await page.locator(".shop-purchase").click();
      await page.keyboard.press("Escape");
      await page.locator("[data-shop-rf] input[value='rf']").check({ force: true });
      await page.locator(".shop-purchase").click();
      assert.deepEqual(await page.evaluate(() => window.WIFIGATE_CART.getItems()), [
        { productId: "wifigate-private-home", quantity: 1 },
        { productId: "wifigate-private-home-rf", quantity: 1 },
      ], "With and without remote support stay separate items of the same controller");
      const rfItem = page.locator(".site-cart__item[data-product='wifigate-private-home-rf']");
      assert.equal(await rfItem.locator(".site-cart__item-name").textContent(), "WIFIGATE Private home *");
      assert.match(await rfItem.locator(".site-cart__item-rf").textContent(), /^\* .*433\.92MHz/);
      assert.equal(await page.locator(".site-cart__item[data-product='wifigate-private-home'] .site-cart__item-rf").count(), 0);
      await page.locator(".site-cart__checkout").click();
      const text = new URL(await page.evaluate(() => window.inquiryUrl)).searchParams.get("text");
      assert.match(text, /• WIFIGATE Private home × 1 /);
      assert.match(text, /• WIFIGATE Private home \* × 1 .*\(\* .*433\.92MHz.*\)/);
      assert.deepEqual(writes, []);
    } finally { await context.close(); }
  }
});

test("Large models cannot be restored, added, resized or included in a WhatsApp order", async (t) => {
  const { origin, browser } = await startSite(t);
  const { page, context, writes } = await openShop(browser, origin, "he", 390);
  t.after(() => context.close());
  const saved = [...large.flatMap((id) => [`${id}:3`, `${id}-rf:5`]), "wifigate-work:2"];
  await context.addCookies([{ name: "wifigate_cart", value: encodeURIComponent(saved.join(",")), url: origin }]);
  await page.reload();
  await page.waitForFunction(() => Boolean(window.WIFIGATE_CART));
  const expected = [{ productId: "wifigate-work", quantity: 2 }];
  assert.deepEqual(await page.evaluate(() => window.WIFIGATE_CART.getItems()), expected);
  await page.evaluate((ids) => {
    window.inquiries = [];
    window.open = (url) => { window.inquiries.push(url); return null; };
    for (const productId of ids) {
      window.WIFIGATE_CART.addItem({ productId });
      window.WIFIGATE_CART.setQuantity(productId, 7);
    }
  }, large);
  assert.deepEqual(await page.evaluate(() => window.WIFIGATE_CART.getItems()), expected);
  await page.locator(".site-cart__trigger").click();
  await page.locator(".site-cart__checkout").click();
  const message = new URL(await page.evaluate(() => window.inquiries[0])).searchParams.get("text");
  assert.match(message, /WIFIGATE Work/);
  assert.doesNotMatch(message, /Large/);
  assert.deepEqual(writes, []);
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

test("Arabic shop pages use localized right-to-left product content", async (t) => {
  const { origin, browser } = await startSite(t);
  for (const product of [undefined, ...products]) {
    const { page, context, pageErrors, localFailures, writes } = await openShop(browser, origin, "ar", 390, product);
    try {
      await assertSharedCatalog(page, "ar", 390, product);
      assert.equal(await page.locator("html").getAttribute("dir"), "rtl");
      assert.equal(await page.locator(product ? ".shop-product-detail" : ".shop-main").evaluate((element) => getComputedStyle(element).direction), "rtl");
      assert.deepEqual(pageErrors, []);
      assert.deepEqual(localFailures, []);
      assert.deepEqual(writes, []);
    } finally { await context.close(); }
  }
});
