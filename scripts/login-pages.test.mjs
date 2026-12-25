import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { load } from "cheerio";
import { loadLoginCopy, renderLoginPage, validateLoginCopy } from "./login-pages.mjs";
import { SITE_LANGUAGES } from "./site-languages.mjs";

const copies = await loadLoginCopy();
const template = await fs.readFile(new URL("../templates/login.template.html", import.meta.url), "utf8");

test("every sign-in copy matches the Hebrew source and keeps no English", () => {
  assert.deepEqual(validateLoginCopy(copies), []);
});

test("each sign-in page is in its own language with a picker of every language", () => {
  for (const { code } of SITE_LANGUAGES) {
    const html = renderLoginPage(template, code, copies[code]);
    const base = code === "en" ? "" : `/${code.toLowerCase()}`;
    assert.match(html, new RegExp(`<html lang="${code}" dir="${code === "he" || code === "ar" ? "rtl" : "ltr"}">`));
    assert.doesNotMatch(html, /\{\{|\{terms\}|\{privacy\}/);
    assert.match(html, /<p\b[^>]*id="login-attempts"[^>]*\bhidden>/);
    assert.equal(html.match(/class="language-picker__option"/g).length, SITE_LANGUAGES.length);
    assert.equal(html.match(/aria-current="page"/g).length, 1);
    assert.match(html, new RegExp(`href="${base}/login/" hreflang="${code}" aria-current="page"`));
    assert.match(html, new RegExp(`href="${base}/terms-and-conditions/"`));
    const runtime = JSON.parse(html.match(/<script type="application\/json" id="login-copy">(.*?)<\/script>/s)[1]);
    assert.equal(runtime.gameTitle, copies[code].gameTitle);
    if (code !== "en") assert.ok(!html.includes(copies.en.google));
  }
});

test("the published pages explain management access before sign-in, independently of login errors", async () => {
  assert.equal(copies.he.accessNotice, "הכניסה לאזור הניהול מיועדת לבעלי הרשאה בלבד.");
  for (const { code } of SITE_LANGUAGES) {
    const base = code === "en" ? "" : `${code.toLowerCase()}/`;
    const html = await fs.readFile(new URL(`../${base}login/index.html`, import.meta.url), "utf8");
    const $ = load(html);
    const notice = $(".app-login__card > #login-access");
    assert.equal(notice.find("strong").text(), copies[code].accessNotice, code);
    assert.equal(notice.find("span").text(), copies[code].accessExplanation, code);
    assert.equal($("#login-status").text(), "", code);
    assert.equal($('.app-login__card > a[href="mailto:support@wifigate.io"][dir="ltr"]').length, 1, code);
    const runtime = JSON.parse($("#login-copy").text());
    assert.equal(runtime.errorNoAccount, copies[code].errorNoAccount, code);
    assert.doesNotMatch(runtime.errorNoAccount, /\{email\}/);
  }
});

test("each sign-in page offers Remember me, unchecked, with the provider buttons", () => {
  for (const { code } of SITE_LANGUAGES) {
    const html = renderLoginPage(template, code, copies[code]);
    const actions = html.match(/<div class="app-login__actions">([\s\S]*?)<\/div>/)[1];
    const label = actions.match(/<label class="app-login__remember">([\s\S]*?)<\/label>/)?.[1];
    assert.ok(label, code);
    const input = label.match(/<input\b[^>]*>/)[0];
    assert.match(input, /type="checkbox"/);
    assert.match(input, /id="login-remember"/);
    assert.match(input, /autocomplete="off"/, "a restored form never pre-checks it");
    assert.doesNotMatch(input, /\bchecked\b/);
    assert.ok(label.includes(`<span>${copies[code].remember}</span>`), code);
    assert.ok(actions.indexOf('data-provider="apple"') < actions.indexOf("app-login__remember"));
  }
});

test("the sign-in page asks for the same host-portal.css as the dashboards", async () => {
  // Both load one file; a new version on one side only leaves the other on
  // an old cached copy.
  const version = (html) => html.match(/\/css\/host-portal\.css\?v=([^"]+)"/)?.[1];
  const loginVersion = version(template);
  assert.ok(loginVersion);
  for (const page of ["index.html", "host/index.html", "host/overview/index.html", "manager/index.html"]) {
    const html = await fs.readFile(new URL(`../dashboard/${page}`, import.meta.url), "utf8");
    assert.equal(version(html), loginVersion, page);
  }
  for (const { code } of SITE_LANGUAGES) {
    const base = code === "en" ? "" : `${code.toLowerCase()}/`;
    const html = await fs.readFile(new URL(`../${base}login/index.html`, import.meta.url), "utf8");
    assert.equal(version(html), loginVersion, code);
  }
});
