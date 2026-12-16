import assert from "node:assert/strict";
import test from "node:test";
import { illustrationCopy } from "../js/dashboard-illustration-copy.js";
import { SITE_LANGUAGES } from "../js/site-languages.js";

test("the illustration picker has a complete translation for every website language", () => {
  const keys = [
    "edit", "title", "neutral", "man", "woman", "save", "cancel",
    "saving", "saved", "failed", "hint", "preview",
  ].sort();
  const english = illustrationCopy("en");
  for (const { code } of SITE_LANGUAGES) {
    const copy = illustrationCopy(code);
    assert.deepEqual(Object.keys(copy).sort(), keys, code);
    if (code !== "en") assert.notDeepEqual(copy, english, `${code} uses the English fallback`);
    assert.deepEqual(illustrationCopy(code.toLowerCase()), copy, code);
    for (const key of keys) {
      assert.equal(typeof copy[key], "string", `${code} · ${key}`);
      assert.ok(copy[key].length > 0 && copy[key] === copy[key].trim(), `${code} · ${key}`);
      assert.doesNotMatch(copy[key], /[<>\uFFFD]/u);
    }
    assert.equal(new Set([copy.neutral, copy.man, copy.woman]).size, 3, code);
    assert.equal(new Set([copy.saving, copy.saved, copy.failed]).size, 3, code);
    assert.notEqual(copy.save, copy.cancel, code);
    assert.notEqual(copy.preview, copy.hint, code);
  }
});

test("the picker follows site locale codes and defaults to English for unsupported inputs", () => {
  const he = illustrationCopy("he");
  assert.deepEqual([he.edit, he.title, he.neutral, he.man, he.woman],
    ["החלפת איור הפרופיל", "בחירת איור", "ניטרלי", "גבר", "אישה"]);
  assert.equal(illustrationCopy("pt").save, "Guardar");
  assert.equal(illustrationCopy("PT-br").save, "Salvar");
  assert.equal(illustrationCopy("zh-hant").save, "儲存");
  assert.equal(illustrationCopy("zh-hans").save, "保存");
  for (const unsupported of [undefined, null, "", "unknown", "__proto__", "constructor", 1]) {
    assert.deepEqual(illustrationCopy(unsupported), illustrationCopy("en"));
  }
});
