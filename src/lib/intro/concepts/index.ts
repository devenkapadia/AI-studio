import { ideaToReality } from './c1IdeaToReality';
import { personalBrand } from './c2PersonalBrand';
import { businessEquation } from './c3BusinessEquation';
import { unfilteredStamp } from './c4UnfilteredStamp';
import { lensReveal } from './c5LensReveal';
import type { Concept } from './types';

export type { Concept } from './types';

export const CONCEPTS: Concept[] = [ideaToReality, personalBrand, businessEquation, unfilteredStamp, lensReveal];
export const conceptById = (id: string) => CONCEPTS.find((c) => c.id === id) ?? CONCEPTS[0];
