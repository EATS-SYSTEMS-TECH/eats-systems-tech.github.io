import test from "node:test";
import assert from "node:assert/strict";
import { LANGUAGE_NAMES, languageNameIn } from "../js/language-names.js";
import { SITE_LANGUAGES } from "./site-languages.mjs";

const codes = SITE_LANGUAGES.map(({ code }) => code);

test("every website language names all 40 website languages", () => {
  assert.equal(codes.length, 40);
  assert.deepEqual(Object.keys(LANGUAGE_NAMES), codes);
  for (const locale of codes) {
    assert.deepEqual(Object.keys(LANGUAGE_NAMES[locale]), codes, locale);
    for (const code of codes) {
      const name = LANGUAGE_NAMES[locale][code];
      assert.equal(typeof name, "string", `${locale}/${code}`);
      assert.ok(name.trim(), `${locale}/${code}`);
      assert.doesNotMatch(name, /[<>]/, `${locale}/${code}`);
      assert.notEqual(name.toLowerCase(), code.toLowerCase(), `${locale}/${code} is a raw code`);
    }
  }
});

test("names are written in the page language and fall back to English", () => {
  assert.equal(languageNameIn("he", "de"), "גרמנית");
  assert.equal(languageNameIn("en", "he"), "Hebrew");
  assert.equal(languageNameIn("de", "fr"), "Französisch");
  assert.equal(languageNameIn("xx", "de"), "German");
  assert.equal(languageNameIn("he", "xx", "fallback"), "fallback");
});
