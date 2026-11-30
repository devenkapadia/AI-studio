import type { AnimationStyle, Scene, SceneRole, TransitionStyle, VisualType } from '@/types';
import type { Field, Issue, IssueLevel } from './schema';

export type CategoryId = 'camera' | 'text' | 'media' | 'numbers' | 'compare' | 'process';

export const CATEGORIES: { id: CategoryId; label: string; blurb: string }[] = [
  { id: 'camera', label: 'On camera', blurb: 'You talking to the lens' },
  { id: 'text', label: 'Text & statements', blurb: 'Words as the visual' },
  { id: 'media', label: 'Media & places', blurb: 'Images, video, products, maps' },
  { id: 'numbers', label: 'Numbers & money', blurb: 'Figures, charts and costs' },
  { id: 'compare', label: 'Compare & decide', blurb: 'Weigh options, score, conclude' },
  { id: 'process', label: 'Process, story & proof', blurb: 'How it works, in order, with evidence' },
];

export type AddIssue = (level: IssueLevel, message: string, path?: string) => void;

/** What a layout's `check` hook sees (works for both raw imported JSON and stored scenes). */
export interface CheckCtx {
  /** validated layout data: raw JSON on import, the stored object in the editor; undefined if absent */
  data: any;
  spoken: string;
  onScreen: string;
  hasMedia: boolean;
}

export interface LayoutDef {
  id: VisualType;
  label: string;
  /** one-line hint shown in the inspector */
  hint: string;
  /** longer description for the gallery */
  description: string;
  category: CategoryId;
  defaultAnim: AnimationStyle;
  /** Transition used when a scene of this layout is created / imported without one. */
  defaultTransition: TransitionStyle;
  /** Transitions that suit this layout (first = recommended default). Others still work. */
  transitions: TransitionStyle[];
  /** Narrative role this layout most often serves (used when adding a scene). */
  role: SceneRole;
  needsMedia?: boolean;
  /** true for the 14 layouts added by the Visual Engine Upgrade */
  isNew: boolean;
  /** Structured data this layout reads. Absent = the layout is driven only by the scene's text/media. */
  data?: {
    /** property name in script JSON and on the Scene (legacy) / inside Scene.layoutData (new) */
    key: string;
    where: 'scene' | 'layoutData';
    /** accepted spellings of the property in script JSON */
    rawKeys: string[];
    schema: Field;
    /** missing data renders an empty scene → reported as an error */
    required: boolean;
  };
  /** How the scene's own text (spoken / on-screen) is used. */
  text: 'none' | 'optional' | 'required' | 'fallback';
  /** items that can be revealed one at a time (manual reveal). 0 / undefined = not revealable. */
  reveal?: (scene: Scene) => number;
  /** extra cross-field rules */
  check?: (c: CheckCtx, add: AddIssue) => void;
  /** a complete, valid scene in script-JSON form (the same shape import accepts) */
  example: Record<string, unknown>;
}

export type { Issue };
