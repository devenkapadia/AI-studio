/**
 * Regenerates the layout quick-reference table inside docs/AI_SCRIPT_DIRECTOR.md from the live registry.
 *   node scripts/run.mjs gen-ai-docs            writes the file
 *   node scripts/run.mjs gen-ai-docs --check    exits 1 if the table is out of date (used by test-ai)
 */
import fs from 'node:fs';
import { layoutQuickRef } from '../src/lib/ai/catalog';

const FILE = 'docs/AI_SCRIPT_DIRECTOR.md';
const BEGIN = '<!-- BEGIN GENERATED:layouts -->';
const END = '<!-- END GENERATED:layouts -->';

const doc = fs.readFileSync(FILE, 'utf8');
const a = doc.indexOf(BEGIN);
const b = doc.indexOf(END);
if (a < 0 || b < a) {
  console.error(`${FILE}: generated-table markers not found.`);
  process.exit(1);
}
const next = `${doc.slice(0, a + BEGIN.length)}\n${layoutQuickRef()}\n${doc.slice(b)}`;
if (process.argv.includes('--check')) {
  if (next !== doc) {
    console.error(`${FILE} layout table is out of date. Run: node scripts/run.mjs gen-ai-docs`);
    process.exit(1);
  }
  console.log('layout table is current');
} else {
  fs.writeFileSync(FILE, next);
  console.log(`updated ${FILE}`);
}
