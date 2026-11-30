import type { ConceptId } from '../config';
import type { DrawCtx } from '../draw';

export interface Concept {
  id: ConceptId;
  no: number;
  name: string;
  blurb: string;
  /** 'featured' = the DP is the hero (a monogram stands in when there is no image). 'optional' = small badge only. */
  image: 'optional' | 'featured';
  /** Paints one frame at story time `t` seconds (0 .. STORY_END; real time = t * PACE). Pure: same t, same pixels. */
  draw: (dc: DrawCtx, t: number) => void;
}
