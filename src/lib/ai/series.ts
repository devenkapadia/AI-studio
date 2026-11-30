/** The series text sent to the AI: built from the app's own series definitions, never re-typed. */
import { getSeries } from '@/data/series';
import { LAYOUTS } from '@/lib/layouts/registry';
import type { SeriesId } from '@/types';

export function seriesBrief(id: SeriesId): string {
  const s = getSeries(id);
  const beats = s.beats.map((b, i) => `${i + 1}. ${b.title} — ${b.prompt} (usually ${LAYOUTS[b.visual]?.label ?? b.visual})`).join('\n');
  return [`Name: ${s.name}`, `Purpose: ${s.purpose}`, `Tone: ${s.tone}`, `Typical hooks: ${s.hookExamples.join(' | ')}`, `Story beats:\n${beats}`].join('\n');
}
