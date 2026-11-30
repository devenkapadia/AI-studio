/**
 * Shared types for the AI Script Director. Used by the browser UI and by the server pipeline (server/ai/*),
 * so this file must stay free of browser- and node-only imports.
 */
import type { Issue } from '../layouts/schema';
import type { SeriesId } from '../../types';

export type AssetKind = 'image' | 'video' | 'screenshot' | 'data' | 'source' | 'other';
export const ASSET_KINDS: AssetKind[] = ['image', 'video', 'screenshot', 'data', 'source', 'other'];

export interface MissingAsset {
  kind: AssetKind;
  note: string;
}

/**
 * One scene while it is being reviewed. `raw` is a scene in *script-JSON form* (exactly what the importer accepts),
 * so import = the existing parser, and validation = the existing registry validator.
 * `raw.text` (the spoken dialogue) is written by the app from the author's own sentences, never by the AI.
 */
export interface DraftScene {
  id: string;
  raw: Record<string, unknown>;
  /** one line: why this layout */
  rationale: string;
  missing: MissingAsset[];
  /** locked scenes are never touched by regenerate / auto-correct */
  locked: boolean;
  /** layout/data may no longer match the dialogue (after split / merge / dialogue edit) */
  stale: boolean;
  /** dialogue exactly as generated (to show "edited") */
  originalSpoken: string;
  /** text the author typed during review; treated as author-supplied fact for the grounding check */
  authored: string;
  /** what the automatic correction changed */
  fixes: string[];
  issues: Issue[];
}

export interface StoryAnalysis {
  hook: string;
  arc: string[];
  approach: string;
}

/* ------------------------------ API wire ----------------------------- */

export interface Common {
  provider?: string;
  model?: string;
  series: SeriesId;
  /** series name, tone, purpose and beats (built by the app from src/data/series.ts) */
  seriesBrief: string;
  /** optional author JSON: facts / existing scenes the AI may reuse (the only allowed source of facts besides the script) */
  referenceJson?: string;
  instructions: string;
}

/** The script is a sequence of blocks: scenes to keep exactly as they are, and dialogue still to be directed. */
export type Block = { kind: 'locked'; draft: DraftScene } | { kind: 'open'; sentences: string[] };

export interface GenerateBody extends Common {
  blocks: Block[];
}

export interface SceneBrief {
  visual: string;
  onScreen: string;
  spoken: string;
}

export interface SceneBody extends Common {
  /** the dialogue of the one scene to (re)direct */
  spoken: string;
  /** the scene being replaced, if any (its data is a hint, its dialogue is NOT to be changed) */
  current?: Record<string, unknown>;
  index: number;
  total: number;
  before: SceneBrief[];
  after: SceneBrief[];
  /** the user picked this layout: use it */
  forceLayout?: string;
  /** the user asked for another take: prefer something different from these layouts */
  avoid?: string[];
  /** text the author typed during review (counts as supplied facts) */
  authored?: string;
}

export interface DirectStats {
  provider: string;
  model: string;
  calls: number;
  repairRounds: number;
  ms: number;
  inputTokens?: number;
  outputTokens?: number;
}

export interface DirectResult {
  title: string;
  analysis: StoryAnalysis;
  /** complete, ordered list (locked scenes passed through unchanged) */
  drafts: DraftScene[];
  /** script-level findings (variety, coverage) that do not belong to one scene */
  notes: string[];
  stats: DirectStats;
}

export interface SceneResult {
  draft: DraftScene;
  stats: DirectStats;
}

export type ApiError = { code: string; message: string; retryable?: boolean };
export type ApiResponse<T> = ({ ok: true } & T) | { ok: false; error: ApiError };

export interface ProviderStatus {
  id: string;
  label: string;
  configured: boolean;
  defaultModel: string;
  models: string[];
  hint?: string;
}
export interface StatusResult {
  providers: ProviderStatus[];
  default: string;
}

export type { Issue, SeriesId };
