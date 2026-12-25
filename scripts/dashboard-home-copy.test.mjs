import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { dashboardHomeCopy, homeCopy, homeGreeting } from "../js/dashboard-home-copy.js";
import { profilePlanOpenLabels } from "../js/profile-dashboard-copy.js";
import { SITE_LANGUAGES } from "../js/site-languages.js";

test("Every dashboard language defines the same copy and shares the existing plan action", () => {
  const codes = SITE_LANGUAGES.map(({ code }) => code);
  assert.deepEqual(Object.keys(dashboardHomeCopy).sort(), codes.sort());
  const keys = Object.keys(dashboardHomeCopy.en).sort();
  for (const code of codes) {
    const copy = dashboardHomeCopy[code];
    assert.deepEqual(Object.keys(copy).sort(), keys, code);
    for (const key of keys) {
      const value = homeCopy(code, key);
      assert.equal(value, copy[key], `${code} · ${key}`);
      assert.ok(value.length > 0 && value === value.trim(), `${code} · ${key}`);
      assert.doesNotMatch(value, /[<>\uFFFD]/u, `${code} · ${key}`);
    }
    assert.ok(homeCopy(code, "open"));
    assert.equal(homeCopy(code, "open"), profilePlanOpenLabels[code]);
    for (const [positive, negative] of [
      ["verified", "verify"], ["verified", "securityOff"], ["verifiedEmail", "emailPending"], ["connected", "notConnected"], ["confirmed", "unconfirmed"],
      ["active", "unavailable"], ["user", "founder"], ["yes", "no"],
    ]) assert.notEqual(copy[positive], copy[negative], `${code} · ${positive} / ${negative}`);
  }
});

test("All supplemental catalogs retain dashboard messages, substitutions and pricing bands", async () => {
  let expected;
  // Languages can render words like "two" as numerals. Compare interpolation
  // variables and dollar amounts exactly, and retain every numeric threshold.
  const tokens = value => (value.match(/\{[^}]+\}|\$\d+(?:[.]\d+)?/gu) ?? []).sort();
  for (const { code } of SITE_LANGUAGES) {
    if (code === "en" || code === "he") continue;
    const file = new URL(`../assets/i18n/dashboard/${code}.json`, import.meta.url);
    const catalog = JSON.parse(await readFile(file, "utf8"));
    expected ??= Object.keys(catalog).sort();
    assert.deepEqual(Object.keys(catalog).sort(), expected, code);
    assert.ok(catalog["Confirm your identity"]);
    for (const [message, value] of Object.entries(catalog)) {
      const hint = `${code} · ${message}`;
      assert.ok(value.trim(), hint);
      assert.doesNotMatch(value, /[\u27E6\u27E7\uFFFD]/u, hint);
      assert.deepEqual(tokens(value), tokens(message), hint);
      // One system may read as a word: "Ett system".
      if (message === "1 system") continue;
      for (const boundary of message.match(/\d+/gu) ?? []) assert.ok(value.match(/\d+/gu)?.includes(boundary), hint);
    }
  }
});

test("Dashboard greetings respect local name order and retain names as plain text", () => {
  const name = "Li $& {name} 李";
  for (const { code } of SITE_LANGUAGES) {
    for (const key of ["morning", "afternoon", "evening", "hello"]) {
      const greeting = homeCopy(code, key);
      assert.equal(homeGreeting(code, key), greeting);
      assert.equal(homeGreeting(code, key, ""), greeting);
      const named = homeGreeting(code, key, name);
      assert.ok(named.includes(greeting), code);
      assert.equal(named.split(name).length, 2, code);
    }
  }
  assert.equal(homeGreeting("he", "morning", "נועה"), "בוקר טוב, נועה");
  assert.equal(homeGreeting("ar", "morning", "ريم"), "صباح الخير، ريم");
  assert.equal(homeGreeting("fr", "morning", "Alice"), "Bonjour Alice");
  assert.equal(homeGreeting("zh-hans", "morning", "小明"), "小明，早上好");
  assert.equal(homeGreeting("ja", "afternoon", "真央"), "真央さん、こんにちは");
  assert.equal(homeGreeting("ko", "hello", "유진"), "유진님, 안녕하세요");
  assert.equal(homeGreeting("pt-br", "evening", "Lia"), "Boa noite, Lia");
  assert.equal(homeGreeting("unknown", "morning", "Jane"), "Good morning, Jane");
});
