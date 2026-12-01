/**
 * Profile registry (P1). Pure data lookup: nothing in the application imports this yet.
 * Adding a content project = add a folder under profiles/ and register it here.
 */
import type { ProjectProfile } from './schema';
import { businessUnfiltered } from './business-unfiltered/profile';

/** Profile used when a project has no profile id (every project saved before profiles existed). */
export const DEFAULT_PROFILE_ID = 'business-unfiltered';

const PROFILES: readonly ProjectProfile[] = [businessUnfiltered];

export function listProfiles(): readonly ProjectProfile[] {
  return PROFILES;
}

/** Exact lookup. Returns undefined for an unknown id. */
export function getProfile(id: string): ProjectProfile | undefined {
  return PROFILES.find((p) => p.id === id);
}

/**
 * Lookup for a stored project. A missing id means "saved before profiles existed" => the default profile, no warning.
 * An id that is present but unknown falls back to the default AND reports `fellBack`, so callers can warn. It never throws
 * and never changes what is stored.
 */
export function resolveProfile(id: string | undefined | null): { profile: ProjectProfile; fellBack: boolean } {
  const def = getProfile(DEFAULT_PROFILE_ID)!;
  if (id === undefined || id === null || id === '') return { profile: def, fellBack: false };
  const found = getProfile(id);
  return found ? { profile: found, fellBack: false } : { profile: def, fellBack: true };
}

export { businessUnfiltered };
export type { ProjectProfile } from './schema';
