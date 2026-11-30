import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../', import.meta.url);
const data = JSON.parse(readFileSync(new URL('../docs/feature-requirements.json', import.meta.url), 'utf8'));
const html = readFileSync(new URL('../docs/feature-requirements.html', import.meta.url), 'utf8');
const csv = readFileSync(new URL('../docs/qa-requirements.csv', import.meta.url), 'utf8').trimEnd().split(/\r?\n/);
const errors = [];
const ids = new Set();
const numbers = new Set();
const strict = process.argv.includes('--require-linked');
if (!html.includes("fetch('./feature-requirements.json')")) errors.push('HTML does not load the inventory');
if (!data.repository || !data.owner || !data.scope) errors.push('Missing inventory metadata');
if (csv[0] !== 'capability_id,capability,feature_number,requirement_number,requirement_url') errors.push('CSV header mismatch');
const rows = csv.slice(1);
for (const c of data.capabilities) {
  if (ids.has(c.id)) errors.push(`Duplicate capability ${c.id}`);
  ids.add(c.id);
  if (!c.name || !c.outcome || !c.flow || c.criteria?.length < 3 || c.criteria.length > 5 || !c.exceptions || !c.integrations || !c.regression || !c.openQuestions) errors.push(`Incomplete capability ${c.id}`);
  for (const source of c.sources ?? []) if (!existsSync(new URL(`../${source}`, import.meta.url))) errors.push(`Missing source ${c.id}: ${source}`);
  const issues = c.issues ?? {};
  if (strict && (!issues.feature || !issues.requirement || !issues.task)) errors.push(`Missing issue links ${c.id}`);
  for (const kind of ['feature','requirement','task']) if (issues[kind]) {
    if (!Number.isInteger(issues[kind])) errors.push(`Invalid ${kind} number ${c.id}`);
    const key = `${kind}:${issues[kind]}`; if (numbers.has(key)) errors.push(`Duplicate issue ${key}`); numbers.add(key);
  }
  const row = rows.find(r => r.startsWith(`${c.id},`));
  if (issues.requirement && !row) errors.push(`CSV missing ${c.id}`);
  if (!issues.requirement && row) errors.push(`CSV has unlinked ${c.id}`);
  if (row) {
    const parts = row.match(/^([^,]+),"((?:[^"]|"")*)",([^,]*),([^,]*),(.+)$/);
    if (!parts || Number(parts[3]) !== issues.feature || Number(parts[4]) !== issues.requirement || parts[5] !== `https://github.com/${data.repository}/issues/${issues.requirement}`) errors.push(`CSV mismatch ${c.id}`);
  }
}
if (rows.length !== data.capabilities.filter(c => c.issues?.requirement).length) errors.push('CSV row count mismatch');
if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
else console.log(`Verified ${data.capabilities.length} capabilities, ${rows.length} QA transfer rows, and all source paths.`);
