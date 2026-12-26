import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// The reference is a commit, not a fingerprint: its files come from Git and are
// shown in the same browser as today's. A new Chrome version changes both
// alike, so only a change of the site itself is reported.
//
// After a change made on purpose, add a new dated file beside this one with the
// commit that made it and the reason, and name that file here. No test writes a
// reference.
export const reference = JSON.parse(await readFile(new URL('../fixtures/presentation-20261226.json', import.meta.url), 'utf8'));

const root = new URL('../../', import.meta.url);
const plain = source => source.replace(/\r\n/g, '\n');

export async function versions(path) {
  const now = plain(await readFile(new URL(path, root), 'utf8'));
  try {
    const then = plain(execFileSync('git', ['show', `${reference.revision}:${path}`],
      { cwd: fileURLToPath(root), encoding: 'utf8', maxBuffer: 2 ** 26, stdio: ['ignore', 'pipe', 'ignore'] }));
    return { path, then, now };
  } catch {
    throw new Error(`Git does not hold ${path} of ${reference.revision}: this check needs the complete history`);
  }
}

// Earlier records are evidence and stay as they are: October 2026 for the
// independent replacement of earlier developers' code, 22 December for the
// release that followed it.
const records = {
  'fixtures/shared-site-style-contract.json': '9e58a8d3557acc13b0c7d7a9af6e8623724bd2f8d5e1929fcc70bddd2d2a5810',
  'fixtures/niche-presentation-contract.json': 'f09934f308a2fed721a8207d173c051efa110ee3c3572d3437de161cc65fee25',
  'fixtures/presentation-20261222.json': 'bb5867881a7acdf8bd16355f052fc73d0cab96a919a7b5452a30c1a7e7a3d4cc',
  'template-dom-contract.json': '1cf827e63ecb00587efadf05e25e55b237b13d2141a9a7e4271724c8336e178a',
};
export async function record(name) {
  const source = plain(await readFile(new URL(`scripts/${name}`, root), 'utf8'));
  assert.equal(createHash('sha256').update(source).digest('hex'), records[name], `${name} is evidence and must stay unchanged`);
  return JSON.parse(source);
}
