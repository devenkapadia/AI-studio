/**
 * Project profile schema (P1). PURE DATA + PURE FUNCTIONS: no imports from src/ or server/, no I/O, no React.
 * Nothing in the running application reads this yet; wiring starts in P2.
 *
 * A profile describes a content project (brand, locale, series, layout policy, Director settings).
 * Script Lab is a workspace that runs against a selected profile; it is NOT a profile.
 */

export const PROFILE_SCHEMA_VERSION = 1 as const;

/** The Director's fallback layout. It is always permitted, whatever the layout policy says (server/ai/director.ts). */
export const FALLBACK_LAYOUT = 'animated_text';

/** Same value the Director enforces today (src/lib/ai/source.ts MAX_SCENE_WORDS). */
export const DEFAULT_MAX_SCENE_WORDS = 40;

export const WORKSPACES = ['reel-studio', 'supplier', 'research', 'assets', 'intro', 'script-lab'] as const;
export type WorkspaceId = (typeof WORKSPACES)[number];

export type CatalogExamples = 'registry' | 'neutral' | 'profile';

export type LayoutMode = 'all' | 'allow' | 'prefer';

/**
 * Layout policy. Exactly one meaning per mode, so a configuration cannot be ambiguous:
 *
 *   mode 'all'    every registry layout is allowed, none preferred. `allow` and `prefer` must be absent.
 *   mode 'allow'  HARD whitelist. `allow` is required and non-empty. `prefer` is optional and must be a subset of `allow`.
 *                 Allowed = allow + the fallback layout.
 *   mode 'prefer' SELECTION HINT only. `prefer` is required and non-empty. `allow` must be absent.
 *                 Allowed = every registry layout. Preferred = prefer. The Director may still use any layout.
 *
 * There is deliberately no `deny` list: "everything except X" is expressed as an explicit `allow`, so a layout can never be
 * both allowed and denied. The fallback layout is always allowed and may be listed explicitly or left out.
 */
export interface LayoutPolicy {
  mode: LayoutMode;
  allow?: string[];
  prefer?: string[];
}

export interface ProfileSeries {
  id: string;
  name: string;
  short: string;
  kicker: string;
  workspace: 'reel' | 'supplier';
}

export interface ProjectProfile {
  schemaVersion: typeof PROFILE_SCHEMA_VERSION;
  /** Lower-case kebab id, e.g. 'business-unfiltered'. */
  id: string;
  name: string;
  tagline?: string;
  brand: { logoText: string; handle: string; introBrand?: string[] };
  locale: {
    language: string;
    numberLocale: string;
    currency: { symbol: string; code: string };
    numberWords?: string[];
  };
  /** Capabilities available for this project. */
  workspaces: WorkspaceId[];
  series: ProfileSeries[];
  /** Asset library folders. */
  assetFolders?: string[];
  layouts: LayoutPolicy;
  director: {
    /** Path relative to the studio root. */
    instructionsFile: string;
    /** Spoken words per scene above which the application splits a scene after the model replies. */
    maxSceneWords: number;
    /**
     * How the layout catalog examples are produced.
     *  'registry' each layout's built-in example (today's prompt, byte-for-byte).
     *  'neutral'  a profile-neutral example set (default for new profiles).
     *  'profile'  `layoutExamples` where given, neutral for the rest.
     */
    catalogExamples: CatalogExamples;
    /** layoutId -> example data. Allowed only when catalogExamples is 'profile'. */
    layoutExamples?: Record<string, unknown>;
    promptContext?: Record<string, string>;
  };
  /** Added in P7; absent today. */
  writer?: { instructionsFile: string; groundingRequired: boolean };
  /** Logical canvas in pixels (src/engine/Canvas.tsx CANVAS_W/CANVAS_H). */
  output: { aspect: '9:16'; width: number; height: number };
  /** Identifiers that must never change: renaming them orphans saved data and old backups. */
  storage: { legacyDb: string; backupApp: string };
  ai: { provider: 'gemini'; modelChain?: string[]; timeoutMs?: number };
}

/** What a profile author writes. Omitted fields take the defaults applied by `normalizeProfile`. */
export type ProfileInput = Omit<ProjectProfile, 'schemaVersion' | 'layouts' | 'director'> & {
  schemaVersion?: typeof PROFILE_SCHEMA_VERSION;
  layouts?: LayoutPolicy;
  director: Omit<ProjectProfile['director'], 'maxSceneWords' | 'catalogExamples'> & {
    maxSceneWords?: number;
    catalogExamples?: CatalogExamples;
  };
};

/** Defaults: layouts 'all', maxSceneWords 40 (today's enforced value), catalogExamples 'neutral' for new profiles. */
export function normalizeProfile(input: ProfileInput): ProjectProfile {
  return {
    ...input,
    schemaVersion: PROFILE_SCHEMA_VERSION,
    layouts: input.layouts ?? { mode: 'all' },
    director: {
      ...input.director,
      maxSceneWords: input.director.maxSceneWords ?? DEFAULT_MAX_SCENE_WORDS,
      catalogExamples: input.director.catalogExamples ?? 'neutral',
    },
  };
}

/* --------------------------------- layouts -------------------------------- */

export interface ResolvedLayouts {
  /** Layout ids the Director and the UI may use, in registry order. Always contains the fallback layout. */
  allowed: string[];
  /** Layout ids to favour, in registry order. Always a subset of `allowed`. Empty when mode is 'all'. */
  preferred: string[];
}

function dupes(list: string[]): string[] {
  return list.filter((x, i) => list.indexOf(x) !== i);
}

/** Validates the layout policy against the registry's layout ids. Returns human-readable errors (empty = valid). */
export function validateLayoutPolicy(p: LayoutPolicy, knownIds: readonly string[]): string[] {
  const errs: string[] = [];
  const known = new Set(knownIds);
  if (!known.has(FALLBACK_LAYOUT)) errs.push(`layouts: registry has no fallback layout "${FALLBACK_LAYOUT}"`);
  if (p.mode !== 'all' && p.mode !== 'allow' && p.mode !== 'prefer') {
    errs.push(`layouts.mode must be 'all', 'allow' or 'prefer' (got ${JSON.stringify(p.mode)})`);
    return errs;
  }
  for (const k of Object.keys(p)) if (k !== 'mode' && k !== 'allow' && k !== 'prefer') errs.push(`layouts.${k} is not a recognised key (only mode, allow, prefer; there is no deny list)`);
  const check = (name: 'allow' | 'prefer', list: string[] | undefined) => {
    if (list === undefined) return;
    if (!Array.isArray(list)) return void errs.push(`layouts.${name} must be an array`);
    for (const id of list) if (!known.has(id)) errs.push(`layouts.${name} has unknown layout "${id}"`);
    for (const id of new Set(dupes(list))) errs.push(`layouts.${name} lists "${id}" more than once`);
  };
  check('allow', p.allow);
  check('prefer', p.prefer);

  if (p.mode === 'all') {
    if (p.allow !== undefined) errs.push("layouts.allow is not allowed when mode is 'all'");
    if (p.prefer !== undefined) errs.push("layouts.prefer is not allowed when mode is 'all'");
  } else if (p.mode === 'allow') {
    if (!p.allow || p.allow.length === 0) errs.push("layouts.allow is required and must be non-empty when mode is 'allow'");
    if (p.prefer !== undefined && p.allow) {
      const set = new Set(p.allow);
      for (const id of p.prefer) if (!set.has(id) && id !== FALLBACK_LAYOUT) errs.push(`layouts.prefer "${id}" is not in layouts.allow`);
    }
  } else {
    if (!p.prefer || p.prefer.length === 0) errs.push("layouts.prefer is required and must be non-empty when mode is 'prefer'");
    if (p.allow !== undefined) errs.push("layouts.allow is not allowed when mode is 'prefer' (a hint never restricts)");
  }
  return errs;
}

/** Resolves a VALID policy to concrete id lists. Throws if the policy is invalid, so callers can never act on an ambiguous one. */
export function resolveLayouts(p: LayoutPolicy, registryIds: readonly string[]): ResolvedLayouts {
  const errs = validateLayoutPolicy(p, registryIds);
  if (errs.length) throw new Error('Invalid layout policy: ' + errs.join('; '));
  const inOrder = (set: Set<string>) => registryIds.filter((id) => set.has(id));
  if (p.mode === 'all') return { allowed: [...registryIds], preferred: [] };
  if (p.mode === 'allow') {
    const allowed = inOrder(new Set([...(p.allow ?? []), FALLBACK_LAYOUT]));
    const preferred = inOrder(new Set(p.prefer ?? []));
    return { allowed, preferred: preferred.filter((id) => allowed.includes(id)) };
  }
  return { allowed: [...registryIds], preferred: inOrder(new Set(p.prefer ?? [])) };
}

/* --------------------------------- profile -------------------------------- */

const ID_RE = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

/** Structural validation of a normalized profile. Pure: does not touch the file system, so it cannot check that files exist. */
export function validateProfile(p: ProjectProfile, registryIds: readonly string[]): string[] {
  const errs: string[] = [];
  const need = (cond: boolean, msg: string) => {
    if (!cond) errs.push(msg);
  };
  const str = (v: unknown) => typeof v === 'string' && v.trim().length > 0;

  need(p.schemaVersion === PROFILE_SCHEMA_VERSION, `schemaVersion must be ${PROFILE_SCHEMA_VERSION}`);
  need(str(p.id) && ID_RE.test(p.id), `id must be lower-case kebab-case (got ${JSON.stringify(p.id)})`);
  need(p.id !== 'script-lab', "id 'script-lab' is reserved: Script Lab is a workspace, not a profile");
  need(str(p.name), 'name is required');
  need(str(p.brand?.logoText) && str(p.brand?.handle), 'brand.logoText and brand.handle are required');
  need(str(p.locale?.language) && str(p.locale?.numberLocale), 'locale.language and locale.numberLocale are required');
  need(str(p.locale?.currency?.symbol) && str(p.locale?.currency?.code), 'locale.currency.symbol and .code are required');

  need(Array.isArray(p.workspaces) && p.workspaces.length > 0, 'workspaces must be a non-empty array');
  for (const w of p.workspaces ?? []) need((WORKSPACES as readonly string[]).includes(w), `unknown workspace "${w}"`);
  for (const w of new Set(dupes([...(p.workspaces ?? [])]))) errs.push(`workspace "${w}" listed more than once`);

  need(Array.isArray(p.series), 'series must be an array');
  const ids = (p.series ?? []).map((s) => s.id);
  for (const s of p.series ?? []) {
    need(str(s.id) && ID_RE.test(s.id), `series id ${JSON.stringify(s.id)} must be kebab-case`);
    need(str(s.name) && str(s.short) && str(s.kicker), `series "${s.id}" needs name, short and kicker`);
    need(s.workspace === 'reel' || s.workspace === 'supplier', `series "${s.id}" workspace must be 'reel' or 'supplier'`);
  }
  for (const id of new Set(dupes(ids))) errs.push(`series id "${id}" is duplicated`);

  errs.push(...validateLayoutPolicy(p.layouts, registryIds));

  need(str(p.director?.instructionsFile), 'director.instructionsFile is required');
  need(Number.isInteger(p.director?.maxSceneWords) && p.director.maxSceneWords >= 5, 'director.maxSceneWords must be an integer >= 5');
  need(['registry', 'neutral', 'profile'].includes(p.director?.catalogExamples), "director.catalogExamples must be 'registry', 'neutral' or 'profile'");
  const le = p.director?.layoutExamples;
  if (p.director?.catalogExamples === 'profile') {
    need(!!le && Object.keys(le).length > 0, "director.layoutExamples is required and non-empty when catalogExamples is 'profile'");
    for (const id of Object.keys(le ?? {})) need(registryIds.includes(id), `director.layoutExamples has unknown layout "${id}"`);
  } else {
    need(le === undefined, "director.layoutExamples is only allowed when catalogExamples is 'profile'");
  }

  need(p.output?.aspect === '9:16', "output.aspect must be '9:16'");
  need(Number.isInteger(p.output?.width) && Number.isInteger(p.output?.height) && p.output.width > 0 && p.output.height > p.output.width, 'output.width/height must be positive integers with height > width (portrait)');
  if (p.assetFolders !== undefined) {
    need(p.assetFolders.every(str), 'assetFolders must be non-empty strings');
    for (const f of new Set(dupes(p.assetFolders))) errs.push(`assetFolders lists "${f}" more than once`);
  }

  need(str(p.storage?.legacyDb) && str(p.storage?.backupApp), 'storage.legacyDb and storage.backupApp are required');
  need(p.ai?.provider === 'gemini', "ai.provider must be 'gemini'");
  if (p.ai?.modelChain !== undefined) need(p.ai.modelChain.length > 0 && p.ai.modelChain.every(str), 'ai.modelChain must be a non-empty list of model ids');
  if (p.ai?.timeoutMs !== undefined) need(Number.isInteger(p.ai.timeoutMs) && p.ai.timeoutMs >= 1000, 'ai.timeoutMs must be an integer >= 1000');
  return errs;
}
