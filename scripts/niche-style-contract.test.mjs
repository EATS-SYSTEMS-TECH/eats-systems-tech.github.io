import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {measureNicheSheet} from './niche-style-measurement.mjs';
import {presentationReference} from './lib/presentation-reference.mjs';

// Include the shipping skip target and scroll clearance. Older layouts
// predate that accessibility work and used another Chromium property set.
test('use-case presentation preserves all 280 real-browser cases',async()=>{
  const { frozen: expected, compare } = await presentationReference('niche');
  assert.equal(expected.referenceSourceSha256,'d72b3bb739675369ee4c5175ee24e600724f42e45acfb729ecf92f99ccdc6a7f');
  assert.equal(expected.cases.length,280);
  let measured=0;
  const actual=await measureNicheSheet(await readFile(new URL('../css/niche.css',import.meta.url),'utf8'),()=>{
    if(++measured%56===0) console.log(`Measured ${measured}/280 use-case presentation cases`);
  });
  compare(actual);
});
