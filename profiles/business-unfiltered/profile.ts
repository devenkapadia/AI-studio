/**
 * BUSINESS UNFILTERED: the existing content project, described as pure data (P1).
 *
 * EVERY VALUE HERE MIRRORS AN EXISTING VALUE IN THE CODE. Nothing reads this file yet, so the application's behaviour is unchanged.
 * scripts/test-profiles.ts asserts each value against its source of truth, so this file cannot silently drift from the app:
 *   series            src/data/series.ts (SERIES)
 *   brand.handle      src/types.ts (DEFAULT_SETTINGS.creatorHandle)
 *   brand.introBrand  src/lib/intro/config.ts (DEFAULT_CONFIG.brand)
 *   assetFolders      src/types.ts (ASSET_FOLDERS)
 *   maxSceneWords     src/lib/ai/source.ts (MAX_SCENE_WORDS)
 *   modelChain        server/ai/gemini.ts (MODELS)
 *   storage           src/lib/db.ts (DB_NAME) and src/lib/backup.ts (BackupFile.app)
 *   output            src/engine/Canvas.tsx (CANVAS_W / CANVAS_H)
 *
 * director.instructionsFile points at the EXISTING docs/AI_SCRIPT_DIRECTOR.md. It is deliberately not copied: a second copy
 * would be a second source of truth that could drift from the file the Director actually loads.
 */
import { normalizeProfile } from '../schema';

export const businessUnfiltered = normalizeProfile({
  id: 'business-unfiltered',
  name: 'BUSINESS UNFILTERED',
  tagline: 'The business behind the business.',
  brand: {
    logoText: 'BUSINESS UNFILTERED.',
    handle: '@businessunfilteredbydeven',
    introBrand: ['BUSINESS', 'UNFILTERED', 'BY DEVEN'],
  },
  locale: {
    language: 'Hinglish',
    numberLocale: 'en-IN',
    currency: { symbol: '\u20B9', code: 'INR' },
    numberWords: ['lakh', 'crore'],
  },
  // 'script-lab' is declared for the approved target; the Script Lab workspace does not exist yet (P6).
  workspaces: ['reel-studio', 'supplier', 'research', 'assets', 'intro', 'script-lab'],
  series: [
    { id: 'reality-check', name: 'Reality Check', short: 'REALITY CHECK', kicker: 'REALITY CHECK', workspace: 'reel' },
    { id: 'found-abroad', name: 'Found Abroad', short: 'FOUND ABROAD', kicker: 'FOUND ABROAD', workspace: 'reel' },
    { id: 'supplier', name: "Let's Talk to the Supplier", short: "LET'S TALK TO THE SUPPLIER", kicker: 'SUPPLIER TALK', workspace: 'supplier' },
    { id: 'autopsy', name: 'Business Autopsy', short: 'BUSINESS AUTOPSY', kicker: 'BUSINESS AUTOPSY', workspace: 'reel' },
    { id: 'bengaluru', name: 'Bengaluru Test', short: 'BENGALURU TEST', kicker: 'BENGALURU TEST', workspace: 'reel' },
    { id: 'boring', name: 'The Boring Business Series', short: 'THE BORING BUSINESS SERIES', kicker: 'BORING BUSINESS', workspace: 'reel' },
  ],
  assetFolders: ['products', 'manufacturing', 'packaging', 'logistics', 'marketing', 'businesses', 'countries', 'bengaluru', 'graphs', 'backgrounds', 'miscellaneous'],
  layouts: { mode: 'all' },
  director: {
    instructionsFile: 'docs/AI_SCRIPT_DIRECTOR.md',
    maxSceneWords: 40,
    catalogExamples: 'registry',
  },
  output: { aspect: '9:16', width: 1080, height: 1920 },
  storage: { legacyDb: 'business-actually', backupApp: 'business-actually' },
  ai: { provider: 'gemini', modelChain: ['gemini-3-flash-preview', 'gemini-3.5-flash', 'gemini-3.1-flash-lite'] },
});
