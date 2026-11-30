export type SeriesId =
  | 'reality-check'
  | 'found-abroad'
  | 'supplier'
  | 'autopsy'
  | 'bengaluru'
  | 'boring';

export const STATUSES = [
  'Idea',
  'Researching',
  'Script Writing',
  'Ready to Record',
  'Recording',
  'Editing',
  'Published',
  'Archived',
] as const;
export type Status = (typeof STATUSES)[number];

export const IN_PROGRESS: Status[] = ['Researching', 'Script Writing', 'Ready to Record', 'Recording', 'Editing'];

export const RESEARCH_CATEGORIES = [
  'Market',
  'Customers',
  'Competitors',
  'Sourcing',
  'Manufacturing',
  'Logistics',
  'Marketing',
  'Financials',
  'Other',
] as const;
export type ResearchCategory = (typeof RESEARCH_CATEGORIES)[number];

export type ResearchKind =
  | 'note'
  | 'url'
  | 'article'
  | 'screenshot'
  | 'image'
  | 'pdf'
  | 'quotation'
  | 'assumption'
  | 'competitor';

export type Evidence = 'verified' | 'reported' | 'analysis';

export interface ResearchItem {
  id: string;
  category: ResearchCategory;
  kind: ResearchKind;
  title: string;
  content: string;
  url?: string;
  assetId?: string;
  fileName?: string;
  value?: string;
  unit?: string;
  evidence?: Evidence;
  createdAt: number;
}

export interface Attachment {
  id: string;
  name: string;
  kind: 'image' | 'video' | 'pdf' | 'file';
  assetId: string;
}

/* ------------------------------ media ------------------------------ */

export type MediaMotion = 'none' | 'zoom_in' | 'zoom_out' | 'pan_left' | 'pan_right' | 'pan_up' | 'pan_down';

export interface MediaRef {
  assetId?: string;
  url?: string;
  name: string;
  kind: 'image' | 'video';
  fit?: 'cover' | 'contain';
  zoom: number; // 1..3
  x: number; // focus 0..100
  y: number; // focus 0..100
  motion: MediaMotion;
  crop: { t: number; r: number; b: number; l: number }; // percent inset
}

/* ------------------------------ scenes ----------------------------- */

export type VisualType =
  | 'face_camera'
  | 'face_camera_overlay'
  | 'animated_text'
  | 'product_image'
  | 'screenshot'
  | 'full_video'
  | 'split_screen'
  | 'big_number'
  | 'claim'
  | 'comparison'
  | 'graph'
  | 'financial'
  | 'timeline'
  | 'list'
  | 'verdict'
  | 'map'
  // P1 — Visual Engine Upgrade
  | 'headline'
  | 'quote'
  | 'process_flow'
  | 'funnel'
  | 'flywheel'
  | 'pros_cons'
  | 'matrix'
  | 'cost_stack'
  | 'decision_tree'
  | 'risk_matrix'
  | 'product_breakdown'
  | 'evidence_board'
  | 'rating'
  | 'before_after';

export type SceneRole =
  | 'hook'
  | 'explanation'
  | 'question'
  | 'claim'
  | 'reveal'
  | 'data'
  | 'comparison'
  | 'verdict'
  | 'lesson'
  | 'cta';

export type AnimationStyle =
  | 'fade_slide'
  | 'word_reveal'
  | 'typewriter'
  | 'keyword_highlight'
  | 'number_counter'
  | 'split_reveal'
  | 'zoom_in'
  | 'documentary_fade'
  | 'timeline'
  | 'comparison'
  | 'graph'
  // P1 — entrance styles used by the new item-based layouts
  | 'sequence' // items arrive one after another with connectors drawing in
  | 'pop' // items spring in
  | 'stack' // items build upward
  | 'radial' // items spin in around a centre
  | 'wipe_compare'; // sides sweep in from opposite edges

export type TransitionStyle = 'fade' | 'slide' | 'zoom' | 'wipe' | 'cut';

export interface LabeledNumber {
  id: string;
  label: string;
  value: number;
}

export type FinanceKind =
  | 'investment'
  | 'unit_economics'
  | 'price_vs_cost'
  | 'gross_margin'
  | 'opex'
  | 'revenue_profit'
  | 'break_even'
  | 'sales_target'
  | 'scenarios';

export interface FinanceData {
  kind: FinanceKind;
  title: string;
  price: number;
  variableCost: number;
  fixedCost: number;
  targetProfit: number;
  items: LabeledNumber[];
  isEstimate: boolean;
  note: string;
}

export interface TimelineEvent {
  id: string;
  date: string;
  title: string;
  detail: string;
  evidence?: Evidence;
}

export interface ComparisonData {
  leftTitle: string;
  rightTitle: string;
  rows: { id: string; label: string; left: string; right: string }[];
}

export interface GraphData {
  kind: 'bar' | 'hbar' | 'line';
  title: string;
  prefix: string;
  unit: string;
  items: LabeledNumber[];
}

export interface BigNumberData {
  prefix: string;
  value: number;
  suffix: string;
  decimals: number;
  label: string;
  sublabel: string;
  tone: 'neutral' | 'bad' | 'good';
}

export interface ListData {
  style: 'numbered' | 'check' | 'cross' | 'dots';
  title: string;
  items: { id: string; text: string; detail: string }[];
}

export interface ScorecardData {
  title: string;
  items: { id: string; label: string; score: number }[];
  verdict: '' | 'go' | 'maybe' | 'nogo';
  verdictLabel: string;
}

export interface MapData {
  area: string;
  city: string;
  note: string;
  pins: { id: string; label: string; kind: 'target' | 'competitor' | 'supplier' }[];
}

export interface ClaimData {
  handle: string;
  platform: string;
  stat: string;
}

/* ---------------- P1 layout data (stored in Scene.layoutData) ---------------- */

export type Tone = 'neutral' | 'good' | 'bad' | 'warn';

export interface HeadlineData {
  kicker: string;
  headline: string;
  subhead: string;
  align: 'left' | 'center';
  tone: Tone;
}
export interface QuoteData {
  quote: string;
  author: string;
  role: string;
  source: string;
  tone: Tone;
}
export interface ProcessFlowData {
  title: string;
  showNumbers: boolean;
  steps: { id: string; label: string; detail: string }[];
}
export interface FunnelData {
  title: string;
  prefix: string;
  unit: string;
  showDropOff: boolean;
  stages: { id: string; label: string; value: number; note: string }[];
}
export interface FlywheelData {
  title: string;
  center: string;
  nodes: { id: string; label: string }[];
}
export interface ProsConsData {
  title: string;
  prosTitle: string;
  consTitle: string;
  pros: { id: string; text: string }[];
  cons: { id: string; text: string }[];
}
export interface MatrixData {
  title: string;
  xLow: string;
  xHigh: string;
  yLow: string;
  yHigh: string;
  quadrants: { topLeft: string; topRight: string; bottomLeft: string; bottomRight: string };
  items: { id: string; label: string; x: number; y: number; tone: Tone }[];
}
export interface CostStackData {
  title: string;
  prefix: string;
  unit: string;
  totalLabel: string;
  price: number;
  priceLabel: string;
  items: { id: string; label: string; value: number }[];
}
export interface DecisionNode {
  id: string;
  label: string;
  outcome: string;
  tone: Tone;
}
export interface DecisionTreeData {
  question: string;
  /** Answers to the root question. A branch's `outcome` is either a result or a follow-up question whose answers are `children`. */
  branches: (DecisionNode & { children: DecisionNode[] })[];
}
export interface RiskMatrixData {
  title: string;
  likelihoodLabel: string;
  impactLabel: string;
  risks: { id: string; label: string; likelihood: number; impact: number }[];
}
export interface ProductBreakdownData {
  title: string;
  product: string;
  callouts: { id: string; label: string; detail: string; value: string; x: number; y: number }[];
}
export type EvidenceKind = 'verified' | 'reported' | 'analysis' | 'claim';
export interface EvidenceBoardData {
  title: string;
  items: { id: string; label: string; detail: string; kind: EvidenceKind; source: string }[];
}
export interface RatingData {
  title: string;
  subject: string;
  score: number;
  max: number;
  verdict: string;
  style: 'stars' | 'meter';
  criteria: { id: string; label: string; score: number }[];
}
export interface BeforeAfterData {
  title: string;
  beforeLabel: string;
  beforeValue: string;
  beforeDetail: string;
  afterLabel: string;
  afterValue: string;
  afterDetail: string;
  change: string;
  tone: Tone;
}

export interface LayoutDataMap {
  headline: HeadlineData;
  quote: QuoteData;
  process_flow: ProcessFlowData;
  funnel: FunnelData;
  flywheel: FlywheelData;
  pros_cons: ProsConsData;
  matrix: MatrixData;
  cost_stack: CostStackData;
  decision_tree: DecisionTreeData;
  risk_matrix: RiskMatrixData;
  product_breakdown: ProductBreakdownData;
  evidence_board: EvidenceBoardData;
  rating: RatingData;
  before_after: BeforeAfterData;
}
export type NewLayoutId = keyof LayoutDataMap;
export type LayoutData = { [K in NewLayoutId]?: LayoutDataMap[K] };

export interface Scene {
  id: string;
  role: SceneRole;
  visual: VisualType;
  spoken: string;
  onScreen: string;
  direction: string;
  animation: AnimationStyle;
  transition: TransitionStyle;
  duration: number;
  media?: MediaRef;
  media2?: MediaRef;
  highlights: string[];
  source: string;
  /** List / comparison / timeline only: items appear one at a time on a key press instead of on a timer. */
  manualReveal?: boolean;
  /** Timed reveal: seconds from scene start at which item 1, 2, 3… appear. Ignored when manualReveal is on. */
  revealAt?: number[];
  evidence?: Evidence;
  finance?: FinanceData;
  timeline?: TimelineEvent[];
  comparison?: ComparisonData;
  graph?: GraphData;
  bigNumber?: BigNumberData;
  list?: ListData;
  scorecard?: ScorecardData;
  map?: MapData;
  claim?: ClaimData;
  /** P1 layouts keep their structured data here, keyed by layout id. Older layouts keep their own fields above. */
  layoutData?: LayoutData;
}

/* ------------------------------ projects --------------------------- */

export interface SourceRef {
  id: string;
  title: string;
  url: string;
  note: string;
}

/** A recorded or uploaded voice-over for a reel. The audio blob lives in IndexedDB (`blobs`) under `assetId`. */
export interface VoiceRef {
  assetId: string;
  name: string;
  /** length in seconds */
  duration: number;
}

export interface Reel {
  id: string;
  part: number;
  title: string;
  series?: SeriesId;
  status: Status;
  scriptTitle: string;
  scenes: Scene[];
  voice?: VoiceRef;
  caption: string;
  sources: SourceRef[];
  publishedAt?: string;
  instagramUrl?: string;
  createdAt: number;
  updatedAt: number;
}

export interface Tier {
  id: string;
  qty: number;
  price: number;
}

export interface ConvoEntry {
  id: string;
  kind: 'qa' | 'promise' | 'quotation' | 'followup' | 'redflag' | 'note';
  question: string;
  text: string;
  date: string;
  done?: boolean;
}

export interface Supplier {
  id: string;
  name: string;
  contact: string;
  website: string;
  location: string;
  product: string;
  moq: number;
  unitPrice: number;
  sampleCost: number;
  customization: string;
  packagingCost: number;
  shipping: number;
  leadTime: string;
  paymentTerms: string;
  capacity: string;
  notes: string;
  tiers: Tier[];
  convo: ConvoEntry[];
  createdAt: number;
}

export interface Project {
  id: string;
  title: string;
  businessName: string;
  location: string;
  category: string;
  series: SeriesId;
  status: Status;
  tags: string[];
  fields: Record<string, string>;
  researchNotes: string;
  research: ResearchItem[];
  attachments: Attachment[];
  timeline: TimelineEvent[];
  reels: Reel[];
  suppliers: Supplier[];
  createdAt: number;
  updatedAt: number;
}

/* ------------------------------ misc ------------------------------- */

export interface AssetMeta {
  id: string;
  name: string;
  folder: string;
  kind: 'image' | 'video' | 'pdf' | 'file';
  mime: string;
  size: number;
  createdAt: number;
}

export interface Question {
  id: string;
  text: string;
}

export interface ScriptTemplate {
  id: string;
  name: string;
  series?: SeriesId;
  scenes: Scene[];
  createdAt: number;
}

export interface Settings {
  faceCamBg: 'dark' | 'chroma';
  showTeleprompter: boolean;
  showChrome: boolean;
  showEvidenceChips: boolean;
  creatorHandle: string;
}

export const DEFAULT_SETTINGS: Settings = {
  faceCamBg: 'dark',
  showTeleprompter: true,
  showChrome: true,
  showEvidenceChips: true,
  creatorHandle: '@businessunfilteredbydeven',
};

export const ASSET_FOLDERS = [
  'products',
  'manufacturing',
  'packaging',
  'logistics',
  'marketing',
  'businesses',
  'countries',
  'bengaluru',
  'graphs',
  'backgrounds',
  'miscellaneous',
] as const;
