import assert from 'node:assert/strict';
import test from 'node:test';
import { sharedSiteCases, sharedSiteSelector, sharedSiteSheets, sharedSiteStyleMatrix } from './shared-site-style-measurement.mjs';
import { compareLook, differenceReport, styleStack } from './lib/presentation-compare.mjs';
import { record, reference } from './lib/presentation-reference.mjs';

const stacks = Object.fromEntries(await Promise.all(Object.entries(sharedSiteSheets).map(async ([skin, paths]) => [skin, await styleStack(paths)])));
const original = await record('fixtures/shared-site-style-contract.json');
const since = `${reference.revision.slice(0, 10)} (${reference.recorded})`;
const measured = { selector: sharedSiteSelector, publicProperties: original.publicCustomProperties };

test('the homepage is measured in all 376 cases of the original contract', async () => {
  await record('fixtures/presentation-20261222.json');
  assert.deepEqual(sharedSiteStyleMatrix, original.matrix);
  assert.deepEqual(sharedSiteCases.map(item => item.name), original.cases.map(item => [item.skin, item.width, item.locale, item.state].join('/')));
});

// Two tests, so that a run by name can take one part: 188 cases each.
for (const [skin, name] of [['base', 'the shared sheet on its own'], ['composed', 'the homepage with all its sheets']]) {
  test(`${name} looks as it did at the reference`, async t => {
    const { changed, then, now } = stacks[skin];
    // Sheets with the same text cannot look different.
    if (!changed.length) return t.diagnostic(`No style sheet here changed since ${since}`);
    const cases = sharedSiteCases.filter(item => item.skin === skin);
    let count = 0;
    const differences = await compareLook({
      ...measured, cases, before: () => then, after: () => now,
      progress: () => { if (++count % 47 === 0) t.diagnostic(`Compared ${count} of ${cases.length} cases`); },
    });
    assert.ok(!differences.length, `${changed.join(', ')} changed since ${since}:\n${differenceReport(differences, cases.length)}`);
  });
}

test('a small change in any style sheet of the homepage is noticed', async () => {
  const cases = Object.keys(stacks).flatMap(skin => stacks[skin].paths.map((path, place) =>
    ({ ...sharedSiteCases.find(item => item.skin === skin), name: `${skin} ${path}`, place })));
  const differences = await compareLook({
    ...measured, cases, before: ({ skin }) => stacks[skin].now,
    after: ({ skin, place }) => stacks[skin].now.map((sheet, index) => index === place ? `${sheet}\nbody { outline-offset: 1px !important; }` : sheet),
  });
  assert.deepEqual(differences.map(({ property, was, is }) => [property, was, is]), [['outline-offset', '0px', '1px']]);
  assert.deepEqual(differences[0].cases.sort(), cases.map(item => item.name).sort());
});
