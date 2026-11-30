/** Generates docs/LAYOUTS.md from the registry.   node scripts/run.mjs gen-layout-docs */
import fs from 'node:fs';
import { CATEGORIES, LAYOUT_LIST } from '@/lib/layouts/registry';
import { describe } from '@/lib/layouts/schema';
import { ANIM_META } from '@/lib/scenes';

const out: string[] = [];
const w = (s = '') => out.push(s);

w('# Layout reference');
w();
w('> Generated from `src/lib/layouts/registry.ts` by `node scripts/run.mjs gen-layout-docs`. Do not edit by hand.');
w();
w(`The studio has **${LAYOUT_LIST.length} layouts** (${LAYOUT_LIST.filter((l) => !l.isNew).length} original, ${LAYOUT_LIST.filter((l) => l.isNew).length} added by the Visual Engine Upgrade). Every layout renders on the fixed 1080×1920 canvas inside the safe area (84 px sides, 210 px top, 400 px bottom).`);
w();
w('## How scene data is written');
w();
w('A scene in script JSON has the common fields `text`, `onScreen`, `type`, `visual`, `animation`, `transition`, `duration`, `highlights`, `source`, `manualReveal`, plus **one data object named after the layout** where the layout needs structured data (for example `"funnel": { ... }`).');
w();
w('- Validation is advisory. It reports problems on import and in the editor but never blocks an import or rewrites your data.');
w('- Property names accept camelCase or snake_case. A list of simple items accepts bare strings.');
w('- Layouts in the gallery (`/layouts`) can be previewed live with the example below.');
w();
w('## Index');
w();
w('| Layout | `visual` | Category | Default animation | Default transition | Data object |');
w('|---|---|---|---|---|---|');
for (const l of LAYOUT_LIST) w(`| ${l.label}${l.isNew ? ' **(new)**' : ''} | \`${l.id}\` | ${CATEGORIES.find((c) => c.id === l.category)!.label} | ${ANIM_META[l.defaultAnim]} | ${l.defaultTransition} | ${l.data ? `\`${l.data.key}\`${l.data.required ? ' (required)' : ''}` : 'none'} |`);
w();

for (const c of CATEGORIES) {
  w(`## ${c.label}`);
  w();
  for (const l of LAYOUT_LIST.filter((x) => x.category === c.id)) {
    w(`### ${l.label} (\`${l.id}\`)${l.isNew ? ' - new' : ''}`);
    w();
    w(l.description);
    w();
    w(`- **Default animation:** ${ANIM_META[l.defaultAnim]} (\`${l.defaultAnim}\`)`);
    w(`- **Transitions:** default \`${l.defaultTransition}\`; suits ${l.transitions.map((t) => `\`${t}\``).join(', ')}`);
    w(`- **Manual reveal:** ${l.reveal ? 'supported' : 'not applicable'}`);
    w(`- **Scene text:** ${{ none: 'not used', optional: 'optional', required: 'required', fallback: 'used as a fallback' }[l.text]}`);
    if (l.needsMedia) w('- **Media:** needs an image or video attached');
    w();
    if (l.data) {
      w(`Data object \`${l.data.key}\`${l.data.required ? ' (required)' : ''}:`);
      w();
      w('| Field | Type | Required | Notes |');
      w('|---|---|---|---|');
      for (const r of describe(l.data.schema)) w(`| \`${r.path}\` | ${r.type} | ${r.required ? 'yes' : ''} | ${[r.doc, r.detail].filter(Boolean).join('. ').replace(/\|/g, '\\|')} |`);
      w();
    } else {
      w('No structured data object.');
      w();
    }
    w('Example:');
    w();
    w('```json');
    w(JSON.stringify(l.example, null, 2));
    w('```');
    w();
  }
}

fs.mkdirSync('docs', { recursive: true });
fs.writeFileSync('docs/LAYOUTS.md', out.join('\n'), 'utf8');
console.log(`docs/LAYOUTS.md written (${out.length} lines)`);
