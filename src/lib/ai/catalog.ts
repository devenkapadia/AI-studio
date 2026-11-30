/**
 * Builds the layout catalog injected into the AI prompt.
 * Everything is derived from the registry at runtime — layout definitions are never duplicated here.
 */
import { LAYOUT_LIST } from '../layouts/registry';
import { describe } from '../layouts/schema';
import { CATEGORIES } from '../layouts/def';
import { ANIM_META } from '../scenes';
import { ANIMS } from '../scriptParser';
import { TRANSITIONS } from '../layouts/validate';

const TEXT_USE = { none: 'not shown (you are on camera)', optional: 'optional', required: 'REQUIRED (shown big)', fallback: 'used as fallback' } as const;

/** One layout, formatted for the prompt: id, purpose, data object name + field list, and the registry's own valid example. */
export function catalogEntry(id: string): string {
  const l = LAYOUT_LIST.find((x) => x.id === id);
  if (!l) return '';
  const rows = l.data ? describe(l.data.schema).filter((r) => r.path !== '(root)') : [];
  const fields = rows.map((r) => `${r.path}:${r.type}${r.required ? '*' : ''}${r.detail ? ` (${r.detail})` : ''}`).join('; ');
  const lines = [
    `### ${l.id} — ${l.label}`,
    `${l.description}`,
    `on-screen text: ${TEXT_USE[l.text]} | default animation: ${l.defaultAnim} | transitions: ${l.transitions.join(', ')}${l.needsMedia ? ' | NEEDS an image/video the author must supply' : ''}`,
    l.data ? `data object "${l.data.key}"${l.data.required ? ' (REQUIRED)' : ' (optional)'}: ${fields}` : 'no data object',
    `valid example: ${JSON.stringify(l.example)}`,
  ];
  return lines.join('\n');
}

/** All 30 layouts grouped by registry category. */
export function buildCatalog(): string {
  return CATEGORIES.map((c) => `## ${c.label} — ${c.blurb}\n\n${LAYOUT_LIST.filter((l) => l.category === c.id).map((l) => catalogEntry(l.id)).join('\n\n')}`).join('\n\n');
}

export const ANIMATION_IDS: string[] = ANIMS;
export const TRANSITION_IDS: string[] = TRANSITIONS;
export const animationTable = () => ANIMS.map((a) => `${a} (${ANIM_META[a]})`).join(', ');

/** Quick-reference table written into docs/AI_SCRIPT_DIRECTOR.md (generated; the registry stays the source of truth). */
export function layoutQuickRef(): string {
  const out: string[] = ['| Layout | `visual` | Category | Use it for | Data object | Needs media |', '|---|---|---|---|---|---|'];
  for (const l of LAYOUT_LIST) {
    out.push(`| ${l.label} | \`${l.id}\` | ${CATEGORIES.find((c) => c.id === l.category)!.label} | ${l.hint} | ${l.data ? `\`${l.data.key}\`${l.data.required ? ' (required)' : ''}` : '—'} | ${l.needsMedia ? 'yes' : ''} |`);
  }
  return out.join('\n');
}
