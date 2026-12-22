import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

// The reconstruction contracts are historical evidence. Keep all original
// rows and their order, including every breakpoint, interaction and locale.
// The December measurements were taken independently on the published site
// sources, before the skip-link and map changes. No test writes expectations.
const release = JSON.parse(await readFile(new URL('../fixtures/presentation-20261222.json', import.meta.url), 'utf8'));
const digest = text => createHash('sha256').update(text.replace(/\r\n/g, '\n')).digest('hex');
const key = row => [row.skin, row.width, row.locale ?? row.direction, row.state].filter(Boolean).join('/');

export async function presentationReference(name) {
  const shared = name === 'shared-site';
  const file = shared ? 'shared-site-style-contract' : 'niche-presentation-contract';
  const legacy = await readFile(new URL(`../fixtures/${file}.json`, import.meta.url), 'utf8');
  assert.equal(digest(legacy), shared
    ? '9e58a8d3557acc13b0c7d7a9af6e8623724bd2f8d5e1929fcc70bddd2d2a5810'
    : 'f09934f308a2fed721a8207d173c051efa110ee3c3572d3437de161cc65fee25',
  'The original rendering evidence must remain unchanged');
  const frozen = JSON.parse(legacy);
  const measurement = await readFile(new URL(`../${name}-style-measurement.mjs`, import.meta.url), 'utf8');
  assert.equal(digest(measurement), release[name].measurementSha256, 'Unexpected change to browser probes');
  const facts = release[name].facts;
  assert.deepEqual(Object.keys(facts), frozen.cases.map(key));
  return { frozen, compare(rows) {
    const observed = new Map(rows.map(row => [key(row), row]));
    assert.equal(rows.length, frozen.cases.length);
    assert.equal(observed.size, rows.length, 'Duplicated rendering case');
    const differences = [];
    for (const original of frozen.cases) {
      const id = key(original);
      const row = observed.get(id);
      assert.ok(row, `Unmeasured rendering case: ${id}`);
      const actual = shared ? [row.elements, row.serializedBytes, row.sha256] : [row.elements, row.sha256];
      if (JSON.stringify(actual) !== JSON.stringify(facts[id])) differences.push(id);
    }
    assert.deepEqual(differences, [], `${differences.length} changed cases against ${release.revision} (${release.browser}): ${differences.slice(0, 8).join(', ')}`);
  }};
}
