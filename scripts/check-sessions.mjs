// Checks every session in sessions/ against the rules in SESSION_FORMAT.md (see src/validate.js).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateSession, estimateMinutes } from '../src/validate.js';

const dir = new URL('../sessions/', import.meta.url).pathname;
let bad = 0;
for (const f of readdirSync(dir).filter((x) => x.endsWith('.json'))) {
  let s;
  try { s = JSON.parse(readFileSync(join(dir, f), 'utf8')); } catch (e) { console.error(`${f}: bad JSON: ${e.message}`); bad++; continue; }
  const errs = validateSession(s, f);
  for (const e of errs) console.error(`${f}: ${e}`);
  if (errs.length) bad++;
  else console.log(`${f}: ok (${s.steps.length} steps, about ${Math.round(s.steps.reduce((t, st) => t + estimateMinutes(st), 0))} minutes)`);
}
process.exit(bad ? 1 : 0);
