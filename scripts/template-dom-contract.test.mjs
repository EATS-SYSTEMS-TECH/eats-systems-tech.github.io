import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from 'cheerio';
import { record, reference, versions } from './lib/presentation-reference.mjs';

// The complete parsed template, one line for each node: elements with all their
// attributes, and every text. Comments, indentation and the order of attributes
// do not matter. Neither does the ?v= that makes browsers fetch a changed file
// again; the file it belongs to does.
function model(html) {
  const lines = [];
  const visit = (node, depth) => {
    const line = text => lines.push(`${'  '.repeat(depth)}${text}`);
    if (node.type === 'comment' || node.type === 'text' && !node.data.trim()) return;
    if (node.type === 'text') line(JSON.stringify(node.data));
    else if (node.name) {
      const attributes = Object.entries(node.attribs ?? {}).sort(([left], [right]) => left.localeCompare(right))
        .map(([name, value]) => ` ${name}=${JSON.stringify(/^(?:href|src)$/.test(name) ? value.replace(/\?v=[\w-]+$/, '') : value)}`);
      line(`<${node.name}${attributes.join('')}>`);
    }
    for (const child of node.children ?? []) visit(child, depth + 1);
  };
  visit(load(html).root()[0], 0);
  return lines;
}

const { files } = await record('template-dom-contract.json');
for (const filename of Object.keys(files)) {
  test(`complete template structure is as it was at the reference: ${filename}`, async () => {
    const { then, now } = await versions(filename);
    assert.deepEqual(model(now), model(then), `${filename} changed since ${reference.revision.slice(0, 10)} (${reference.recorded})`);
  });
}
