import assert from 'node:assert/strict';
import test from 'node:test';
import { nicheCases, nicheSelector, nicheSheets } from './niche-style-measurement.mjs';
import { compareLook, differenceReport, styleStack } from './lib/presentation-compare.mjs';
import { record, reference } from './lib/presentation-reference.mjs';

const stack = await styleStack(nicheSheets);
const since = `${reference.revision.slice(0, 10)} (${reference.recorded})`;

test('use-case pages look as they did at the reference in all 280 cases', async t => {
  const original = await record('fixtures/niche-presentation-contract.json');
  await record('fixtures/presentation-20261222.json');
  assert.deepEqual(nicheCases.map(item => item.name), original.cases.map(item => [item.width, item.direction, item.state].join('/')));
  if (!stack.changed.length) return t.diagnostic(`No style sheet of these pages changed since ${since}`);
  let measured = 0;
  const differences = await compareLook({
    cases: nicheCases, selector: nicheSelector, before: () => stack.then, after: () => stack.now,
    progress: () => { if (++measured % 56 === 0) t.diagnostic(`Compared ${measured} of 280 cases`); },
  });
  assert.ok(!differences.length, `${stack.changed.join(', ')} changed since ${since}:\n${differenceReport(differences, nicheCases.length)}`);
});

test('a small change in any style sheet of a use-case page is noticed', async () => {
  const [item] = nicheCases;
  const cases = stack.paths.map((path, place) => ({ ...item, name: path, place }));
  const differences = await compareLook({
    cases, selector: nicheSelector, before: () => stack.now,
    after: ({ place }) => stack.now.map((sheet, index) => index === place ? `${sheet}\nmain { outline-offset: 1px !important; }` : sheet),
  });
  assert.deepEqual(differences.map(({ element, property, was, is }) => [element, property, was, is]),
    [['main#main-content.niche-main', 'outline-offset', '0px', '1px']]);
  assert.deepEqual(differences[0].cases.sort(), [...stack.paths].sort());
});
