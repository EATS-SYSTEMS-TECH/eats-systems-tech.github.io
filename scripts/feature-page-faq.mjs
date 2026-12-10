import copy from "./feature-page-copy/faq.json" with { type: "json" };

const nonempty = value => typeof value === "string" && value.trim().length > 0;

// Mirror the number of questions, list items, and notes in the Hebrew pages.
export function featurePageFaq(pageKey, locale) {
  const reference = copy.he[pageKey];
  const items = Object.hasOwn(copy, locale) && copy[locale][pageKey];
  if (!reference || !Array.isArray(items) || items.length !== reference.length) {
    throw new Error(`Missing ${pageKey} questions: ${locale}`);
  }
  return items.map(([question, answer, note], index) => {
    const [, referenceAnswer, referenceNote] = reference[index];
    const list = Array.isArray(referenceAnswer);
    const answerIsValid = list
      ? Array.isArray(answer) && answer.length === referenceAnswer.length && answer.every(nonempty)
      : nonempty(answer);
    if (!nonempty(question) || !answerIsValid || Boolean(referenceNote) !== nonempty(note)) {
      throw new Error(`Incomplete ${pageKey} question ${index + 1}: ${locale}`);
    }
    return { question, answer: list ? answer.join("\n") : answer, ...(list ? { list } : {}), ...(note ? { note } : {}) };
  });
}
