import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {presentationReference} from './lib/presentation-reference.mjs';
import {measureSharedSiteSheet,sharedSiteStyleMatrix} from './shared-site-style-measurement.mjs';

// The Business homepage retired the original Host-only setup. Exercise both
// skins on the shipping shell, keeping the complete historical matrix.
test('shared site presentation retains every base and composed browser case',async()=>{
 const { frozen, compare } = await presentationReference('shared-site');
 assert.equal(frozen.referenceSourceSha256,'f84929bd815e53daedc3c35cc12104b964a7cd6df354a8a3a04f8c972e4f20f2');
 assert.deepEqual(frozen.matrix,sharedSiteStyleMatrix);assert.equal(frozen.cases.length,376);
 let count=0;
 const sheet = await readFile(new URL('../css/styles.css',import.meta.url),'utf8');
 const progress = () => { if (++count % 24 === 0) console.log(`Measured ${count}/376 shared site presentation cases`); };
 const groups = await Promise.all(frozen.matrix.skins.flatMap(skin => frozen.matrix.locales.map(locale =>
   measureSharedSiteSheet(sheet, frozen.publicCustomProperties, progress, { skins:[skin], locales:[locale] })
 )));
 compare(groups.flat());
});
