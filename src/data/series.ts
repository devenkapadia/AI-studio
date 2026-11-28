import type { Scene, SceneRole, SeriesId, VisualType, AnimationStyle } from '@/types';
import { createScene, newFinance } from '@/lib/scenes';
import { uid } from '@/lib/ids';

export type FieldType = 'text' | 'textarea' | 'url' | 'date' | 'number';

export interface FieldDef {
  key: string;
  label: string;
  type?: FieldType;
  placeholder?: string;
  /** Marks the field's evidence class (Business Autopsy). */
  evidence?: 'verified' | 'reported' | 'analysis';
  wide?: boolean;
}

export interface FieldGroup {
  title: string;
  fields: FieldDef[];
}

export interface Beat {
  role: SceneRole;
  visual: VisualType;
  animation?: AnimationStyle;
  title: string;
  prompt: string;
}

export interface VisualTemplate {
  id: string;
  label: string;
  make: () => Partial<Scene>;
}

export type Pattern = 'grid' | 'dots' | 'lines' | 'diag' | 'blueprint' | 'rings';

export interface SeriesDef {
  id: SeriesId;
  letter: string;
  name: string;
  short: string;
  tagline: string;
  description: string;
  purpose: string;
  tone: string;
  accent: string;
  accent2: string;
  pattern: Pattern;
  kicker: string;
  /** Series that are research tools first, reels second. */
  workspace: 'reel' | 'supplier';
  fieldGroups: FieldGroup[];
  beats: Beat[];
  visualTemplates: VisualTemplate[];
  hookExamples: string[];
  defaultReels: string[];
}

const Y = '#F7D44A';
const R = '#F05B52';
const G = '#7BD6A2';

const li = (text: string, detail = '') => ({ id: uid(), text, detail });

/* ------------------------------------------------------------------ */

const REALITY: SeriesDef = {
  id: 'reality-check',
  letter: 'A',
  name: 'Reality Check',
  short: 'REALITY CHECK',
  tagline: 'Business ideas versus actual execution.',
  description: 'Business ideas versus actual execution.',
  purpose: 'Challenge the easy-money narrative surrounding business ideas.',
  tone: 'Conversational, sarcastic, credible and investigative.',
  accent: R,
  accent2: Y,
  pattern: 'diag',
  kicker: 'REALITY CHECK',
  workspace: 'reel',
  fieldGroups: [
    {
      title: 'The claim',
      fields: [
        { key: 'claim', label: 'Viral business claim', type: 'textarea', placeholder: 'What exactly is being promised?', wide: true },
        { key: 'claimSource', label: 'Where it was claimed', type: 'url', placeholder: 'Instagram / YouTube link' },
        { key: 'claimedProfit', label: 'Claimed profit / income', placeholder: 'e.g. ₹1 lakh/month' },
        { key: 'hidden', label: "What the creator doesn't tell you", type: 'textarea', wide: true },
      ],
    },
    {
      title: 'Execution',
      fields: [
        { key: 'mfg', label: 'Manufacturing / sourcing challenges', type: 'textarea' },
        { key: 'investment', label: 'Investment requirements', type: 'textarea' },
        { key: 'packaging', label: 'Packaging & logistics', type: 'textarea' },
        { key: 'acquisition', label: 'Customer acquisition', type: 'textarea' },
      ],
    },
    {
      title: 'Numbers & verdict',
      fields: [
        { key: 'unitEconomics', label: 'Actual unit economics', type: 'textarea' },
        { key: 'breakEven', label: 'Break-even calculation', type: 'textarea' },
        { key: 'verdict', label: 'Final verdict', type: 'textarea', wide: true },
      ],
    },
  ],
  beats: [
    { role: 'hook', visual: 'face_camera', title: 'Hook', prompt: 'Open on camera: the claim you are about to test.' },
    { role: 'claim', visual: 'claim', title: 'Viral business claim', prompt: 'Show the Instagram claim exactly as it was made.' },
    { role: 'reveal', visual: 'comparison', animation: 'comparison', title: "What the creator doesn't tell you", prompt: 'Expectation vs reality.' },
    { role: 'explanation', visual: 'product_image', title: 'Manufacturing / sourcing challenges', prompt: 'What does it really take to make or source this?' },
    { role: 'data', visual: 'big_number', title: 'Investment requirements', prompt: 'The real upfront number.' },
    { role: 'explanation', visual: 'list', title: 'Packaging & logistics', prompt: 'Hidden costs: packaging, cold chain, delivery.' },
    { role: 'explanation', visual: 'animated_text', title: 'Customer acquisition', prompt: 'How do you actually get customers, and at what cost?' },
    { role: 'data', visual: 'financial', title: 'Actual unit economics', prompt: 'Selling price vs real cost per unit.' },
    { role: 'data', visual: 'financial', title: 'Break-even calculation', prompt: 'Units per month to break even.' },
    { role: 'verdict', visual: 'verdict', title: 'Final verdict', prompt: 'Your verdict. Be fair and specific.' },
  ],
  visualTemplates: [
    { id: 'claim', label: 'Instagram claim', make: () => ({ visual: 'claim', role: 'claim', animation: 'fade_slide', claim: { handle: '@viral.business', platform: 'Instagram', stat: '' } }) },
    {
      id: 'rve',
      label: 'Reality vs expectation',
      make: () => ({
        visual: 'comparison',
        role: 'reveal',
        animation: 'comparison',
        comparison: { leftTitle: 'EXPECTATION', rightTitle: 'REALITY', rows: [{ id: uid(), label: '', left: '', right: '' }] },
      }),
    },
    { id: 'invest', label: 'Big investment number', make: () => ({ visual: 'big_number', role: 'data', animation: 'number_counter', bigNumber: { prefix: '₹', value: 0, suffix: '', decimals: 0, label: 'UPFRONT INVESTMENT', sublabel: 'Estimate — add your source', tone: 'bad' } }) },
    { id: 'hidden', label: 'Hidden costs', make: () => ({ visual: 'list', role: 'reveal', animation: 'fade_slide', list: { style: 'cross', title: 'HIDDEN COSTS', items: [{ id: uid(), text: '', detail: '' }] } }) },
    { id: 'costbreak', label: 'Animated cost breakdown', make: () => ({ visual: 'financial', role: 'data', animation: 'graph', finance: newFinance('investment') }) },
    { id: 'profit', label: 'Profit calculation', make: () => ({ visual: 'financial', role: 'data', animation: 'graph', finance: newFinance('unit_economics') }) },
    { id: 'be', label: 'Break-even graph', make: () => ({ visual: 'financial', role: 'data', animation: 'graph', finance: newFinance('break_even') }) },
    { id: 'verdict', label: 'Final verdict', make: () => ({ visual: 'verdict', role: 'verdict', animation: 'zoom_in', scorecard: { title: 'VERDICT', items: [], verdict: '', verdictLabel: '' } }) },
  ],
  hookExamples: ['Instagram kehta hai ye business ₹50,000 mein shuru ho jata hai. Chalo check karte hain.'],
  defaultReels: ['Reality Check', 'How to Start', 'Actual Unit Economics'],
};

/* ------------------------------------------------------------------ */

const ABROAD: SeriesDef = {
  id: 'found-abroad',
  letter: 'B',
  name: 'Found Abroad',
  short: 'FOUND ABROAD',
  tagline: 'Interesting businesses discovered in other countries.',
  description: 'Interesting businesses discovered in other countries.',
  purpose: 'Discover businesses operating in other countries that could inspire opportunities in India.',
  tone: 'Curious, observational, analytical.',
  accent: Y,
  accent2: G,
  pattern: 'rings',
  kicker: 'FOUND ABROAD',
  workspace: 'reel',
  fieldGroups: [
    {
      title: 'The business',
      fields: [
        { key: 'website', label: 'Website', type: 'url' },
        { key: 'social', label: 'Social media links', type: 'textarea', placeholder: 'One per line' },
        { key: 'description', label: 'Product / service description', type: 'textarea', wide: true },
        { key: 'operates', label: 'How the business operates', type: 'textarea' },
        { key: 'customers', label: 'Target customers', type: 'textarea' },
        { key: 'revenueModel', label: 'Revenue model', type: 'textarea' },
        { key: 'interesting', label: 'Why it is interesting', type: 'textarea' },
      ],
    },
    {
      title: 'India angle',
      fields: [
        { key: 'indiaPresence', label: 'Current presence in India', type: 'textarea' },
        { key: 'indianCompetitors', label: 'Potential Indian competitors', type: 'textarea' },
        { key: 'adaptation', label: 'Possible adaptation for India', type: 'textarea' },
        { key: 'challenges', label: 'Challenges in entering the Indian market', type: 'textarea' },
      ],
    },
  ],
  beats: [
    { role: 'hook', visual: 'face_camera', title: 'Hook', prompt: 'I found an interesting business in [country].' },
    { role: 'explanation', visual: 'product_image', title: 'Show the product / business', prompt: 'Product or website footage.' },
    { role: 'explanation', visual: 'animated_text', title: 'What they actually sell', prompt: 'Strip away the marketing.' },
    { role: 'data', visual: 'list', title: 'How the business makes money', prompt: 'Revenue model diagram.' },
    { role: 'explanation', visual: 'comparison', animation: 'comparison', title: 'Why it works in that market', prompt: 'Market conditions that make it work.' },
    { role: 'question', visual: 'comparison', animation: 'comparison', title: 'Does India have similar demand?', prompt: 'Demand signals in India.' },
    { role: 'explanation', visual: 'list', title: 'What would need to change', prompt: 'Adaptation for India.' },
    { role: 'verdict', visual: 'verdict', title: 'Opportunity and risks', prompt: 'Final opportunity assessment.' },
  ],
  visualTemplates: [
    { id: 'country', label: 'Country introduction', make: () => ({ visual: 'map', role: 'hook', animation: 'fade_slide', map: { area: '', city: '', note: 'COUNTRY', pins: [] } }) },
    { id: 'showcase', label: 'Product showcase', make: () => ({ visual: 'product_image', role: 'explanation', animation: 'zoom_in' }) },
    { id: 'model', label: 'Business model explanation', make: () => ({ visual: 'list', role: 'explanation', animation: 'fade_slide', list: { style: 'numbered', title: 'HOW IT WORKS', items: [{ id: uid(), text: '', detail: '' }] } }) },
    { id: 'revenue', label: 'Revenue model diagram', make: () => ({ visual: 'graph', role: 'data', animation: 'graph', graph: { kind: 'hbar', title: 'WHERE THE MONEY COMES FROM', prefix: '', unit: '%', items: [] } }) },
    { id: 'web', label: 'Website screenshots', make: () => ({ visual: 'screenshot', role: 'explanation', animation: 'documentary_fade' }) },
    { id: 'market', label: 'International market comparison', make: () => ({ visual: 'comparison', role: 'comparison', animation: 'comparison', comparison: { leftTitle: 'ABROAD', rightTitle: 'INDIA', rows: [{ id: uid(), label: '', left: '', right: '' }] } }) },
    { id: 'india', label: 'India adaptation', make: () => ({ visual: 'list', role: 'explanation', animation: 'fade_slide', list: { style: 'check', title: 'WHAT CHANGES FOR INDIA', items: [{ id: uid(), text: '', detail: '' }] } }) },
    { id: 'opp', label: 'Final opportunity assessment', make: () => ({ visual: 'verdict', role: 'verdict', animation: 'zoom_in', scorecard: { title: 'OPPORTUNITY', items: [], verdict: '', verdictLabel: '' } }) },
  ],
  hookExamples: ['Maine [country] mein ek interesting business dekha. Kya India mein ye chalega?'],
  defaultReels: ['Found Abroad'],
};

/* ------------------------------------------------------------------ */

const SUPPLIER: SeriesDef = {
  id: 'supplier',
  letter: 'C',
  name: "Let's Talk to the Supplier",
  short: "LET'S TALK TO THE SUPPLIER",
  tagline: 'Real supplier conversations and sourcing research.',
  description: 'Real supplier conversations and sourcing research.',
  purpose: 'Investigate sourcing, manufacturing and actual supplier economics.',
  tone: 'Direct, practical, transparent.',
  accent: G,
  accent2: Y,
  pattern: 'lines',
  kicker: 'SUPPLIER TALK',
  workspace: 'supplier',
  fieldGroups: [
    {
      title: 'Sourcing brief',
      fields: [
        { key: 'product', label: 'Product being sourced', wide: true },
        { key: 'targetPrice', label: 'Target landed cost', placeholder: 'e.g. ₹60 / unit' },
        { key: 'targetQty', label: 'Target first order', placeholder: 'e.g. 500 units' },
        { key: 'findings', label: 'Key findings so far', type: 'textarea', wide: true },
      ],
    },
  ],
  beats: [
    { role: 'hook', visual: 'face_camera', title: 'Hook', prompt: 'What I asked the supplier.' },
    { role: 'explanation', visual: 'screenshot', title: 'The conversation', prompt: 'Chat / call screenshots.' },
    { role: 'data', visual: 'financial', title: 'The quotation', prompt: 'Unit price at 100 / 500 / 1,000.' },
    { role: 'reveal', visual: 'list', title: 'Red flags', prompt: 'Promises vs. quote.' },
    { role: 'verdict', visual: 'verdict', title: 'Takeaway', prompt: 'What this means for the business.' },
  ],
  visualTemplates: [
    { id: 'chat', label: 'Conversation screenshot', make: () => ({ visual: 'screenshot', role: 'explanation', animation: 'documentary_fade' }) },
    { id: 'quote', label: 'Quotation breakdown', make: () => ({ visual: 'financial', role: 'data', animation: 'graph', finance: newFinance('unit_economics') }) },
    { id: 'flags', label: 'Red flags', make: () => ({ visual: 'list', role: 'reveal', animation: 'fade_slide', list: { style: 'cross', title: 'RED FLAGS', items: [{ id: uid(), text: '', detail: '' }] } }) },
  ],
  hookExamples: ['Maine supplier se seedha pooch liya: asli rate kya hai?'],
  defaultReels: ['Supplier Conversation'],
};

/* ------------------------------------------------------------------ */

const AUTOPSY: SeriesDef = {
  id: 'autopsy',
  letter: 'D',
  name: 'Business Autopsy',
  short: 'BUSINESS AUTOPSY',
  tagline: 'Investigating failed businesses and understanding why they failed.',
  description: 'Investigating failed businesses and understanding why they failed.',
  purpose: 'Investigate businesses that failed and explain the actual reasons behind their failure.',
  tone: 'Measured, documentary, evidence-first. Separate facts from interpretation.',
  accent: R,
  accent2: '#A3A5AD',
  pattern: 'dots',
  kicker: 'BUSINESS AUTOPSY',
  workspace: 'reel',
  fieldGroups: [
    {
      title: 'The company',
      fields: [
        { key: 'founders', label: 'Founders', evidence: 'verified' },
        { key: 'industry', label: 'Industry' },
        { key: 'launch', label: 'Launch date', type: 'date', evidence: 'verified' },
        { key: 'closure', label: 'Closure date', type: 'date', evidence: 'verified' },
        { key: 'model', label: 'Business model', type: 'textarea', wide: true },
        { key: 'funding', label: 'Funding history', type: 'textarea', evidence: 'verified' },
        { key: 'peak', label: 'Peak scale', type: 'textarea', evidence: 'verified' },
        { key: 'competitors', label: 'Key competitors', type: 'textarea' },
      ],
    },
    {
      title: 'Evidence ledger',
      fields: [
        { key: 'verifiedFacts', label: 'Verified facts', type: 'textarea', evidence: 'verified', placeholder: 'Only what you can source (filings, official statements)', wide: true },
        { key: 'reportedReasons', label: 'Reported reasons for failure', type: 'textarea', evidence: 'reported', placeholder: 'What media / insiders say — attribute each one', wide: true },
        { key: 'analysis', label: 'My analysis', type: 'textarea', evidence: 'analysis', placeholder: 'Your own interpretation. Label it as yours on screen.', wide: true },
        { key: 'lessons', label: 'Lessons for entrepreneurs', type: 'textarea', wide: true },
      ],
    },
  ],
  beats: [
    { role: 'hook', visual: 'big_number', title: 'Hook', prompt: 'This business raised millions but still failed.' },
    { role: 'explanation', visual: 'product_image', title: 'Introduce the company', prompt: 'Who they were.' },
    { role: 'explanation', visual: 'list', title: 'Business model', prompt: 'How it was supposed to make money.' },
    { role: 'data', visual: 'timeline', animation: 'timeline', title: 'Growth', prompt: 'The rise.' },
    { role: 'reveal', visual: 'timeline', animation: 'timeline', title: 'What went wrong?', prompt: 'The turning point.' },
    { role: 'data', visual: 'financial', title: 'Financial & operational problems', prompt: 'Numbers — verified only.' },
    { role: 'comparison', visual: 'comparison', animation: 'comparison', title: 'Competition & market conditions', prompt: 'Who and what they were up against.' },
    { role: 'verdict', visual: 'list', title: 'Why it ultimately failed', prompt: 'Failure factors. Mark which are reported vs your analysis.' },
    { role: 'lesson', visual: 'list', title: 'Lessons', prompt: 'For someone starting a similar business.' },
  ],
  visualTemplates: [
    { id: 'intro', label: 'Company introduction', make: () => ({ visual: 'product_image', role: 'explanation', animation: 'documentary_fade', evidence: 'verified' }) },
    { id: 'timeline', label: 'Timeline animation', make: () => ({ visual: 'timeline', role: 'data', animation: 'timeline', timeline: [{ id: uid(), date: '', title: '', detail: '', evidence: 'verified' }] }) },
    { id: 'funding', label: 'Funding & revenue numbers', make: () => ({ visual: 'big_number', role: 'data', animation: 'number_counter', evidence: 'verified', bigNumber: { prefix: '$', value: 0, suffix: 'M', decimals: 0, label: 'RAISED', sublabel: 'Source required', tone: 'neutral' } }) },
    { id: 'competition', label: 'Market competition', make: () => ({ visual: 'comparison', role: 'comparison', animation: 'comparison', comparison: { leftTitle: 'THEM', rightTitle: 'COMPETITOR', rows: [{ id: uid(), label: '', left: '', right: '' }] } }) },
    { id: 'model', label: 'Business model diagram', make: () => ({ visual: 'list', role: 'explanation', animation: 'fade_slide', list: { style: 'numbered', title: 'HOW IT WAS MEANT TO WORK', items: [{ id: uid(), text: '', detail: '' }] } }) },
    { id: 'factors', label: 'Failure factors', make: () => ({ visual: 'list', role: 'verdict', animation: 'fade_slide', evidence: 'reported', list: { style: 'cross', title: 'WHY IT FAILED', items: [{ id: uid(), text: '', detail: '' }] } }) },
    { id: 'lessons', label: 'Final lessons', make: () => ({ visual: 'list', role: 'lesson', animation: 'fade_slide', evidence: 'analysis', list: { style: 'check', title: 'LESSONS', items: [{ id: uid(), text: '', detail: '' }] } }) },
  ],
  hookExamples: ['Is company ne crores raise kiye. Phir bhi band ho gayi. Kyun?'],
  defaultReels: ['Business Autopsy'],
};

/* ------------------------------------------------------------------ */

const BENGALURU: SeriesDef = {
  id: 'bengaluru',
  letter: 'E',
  name: 'Bengaluru Test',
  short: 'BENGALURU TEST',
  tagline: 'Can this business work in Bengaluru?',
  description: 'Can this business work in Bengaluru?',
  purpose: 'Evaluate whether a business idea can work in Bengaluru.',
  tone: 'Practical, local, numbers-first.',
  accent: G,
  accent2: Y,
  pattern: 'grid',
  kicker: 'BENGALURU TEST',
  workspace: 'reel',
  fieldGroups: [
    {
      title: 'The idea',
      fields: [
        { key: 'idea', label: 'Business idea', type: 'textarea', wide: true },
        { key: 'targetCustomer', label: 'Target customer', type: 'textarea' },
        { key: 'neighbourhood', label: 'Target neighbourhood', placeholder: 'e.g. Indiranagar, HSR Layout' },
        { key: 'competitors', label: 'Existing competitors', type: 'textarea' },
        { key: 'demand', label: 'Customer demand', type: 'textarea' },
        { key: 'priceSensitivity', label: 'Price sensitivity', type: 'textarea' },
      ],
    },
    {
      title: 'Operations',
      fields: [
        { key: 'sourcing', label: 'Sourcing requirements', type: 'textarea' },
        { key: 'localSuppliers', label: 'Local suppliers', type: 'textarea' },
        { key: 'rent', label: 'Rent & operating costs', type: 'textarea' },
        { key: 'staffing', label: 'Staffing costs', type: 'textarea' },
        { key: 'logistics', label: 'Logistics', type: 'textarea' },
        { key: 'marketing', label: 'Marketing requirements', type: 'textarea' },
      ],
    },
    {
      title: 'Numbers & risks',
      fields: [
        { key: 'investment', label: 'Estimated investment', placeholder: '₹' },
        { key: 'revenue', label: 'Revenue assumptions', type: 'textarea' },
        { key: 'breakEven', label: 'Break-even estimate', type: 'textarea' },
        { key: 'risks', label: 'Major risks', type: 'textarea', wide: true },
      ],
    },
  ],
  beats: [
    { role: 'hook', visual: 'face_camera', title: 'Hook', prompt: 'Can this business actually work in Bengaluru?' },
    { role: 'explanation', visual: 'product_image', title: 'The opportunity', prompt: 'What is the idea?' },
    { role: 'explanation', visual: 'list', title: 'Potential customers', prompt: 'Who would buy this?' },
    { role: 'comparison', visual: 'comparison', animation: 'comparison', title: 'Existing competition', prompt: 'Who is already doing this here?' },
    { role: 'data', visual: 'comparison', animation: 'comparison', title: 'Willingness to pay', prompt: 'Local price comparison.' },
    { role: 'data', visual: 'financial', title: 'Startup costs', prompt: 'Investment breakdown.' },
    { role: 'data', visual: 'financial', title: 'Operating expenses', prompt: 'Monthly expense breakdown.' },
    { role: 'data', visual: 'financial', title: 'Potential profitability', prompt: 'Break-even.' },
    { role: 'verdict', visual: 'verdict', title: 'Feasibility verdict', prompt: 'Scorecard + verdict.' },
  ],
  visualTemplates: [
    { id: 'map', label: 'Bengaluru map / location', make: () => ({ visual: 'map', role: 'explanation', animation: 'fade_slide', map: { area: '', city: 'Bengaluru', note: '', pins: [] } }) },
    { id: 'comp', label: 'Competitor comparison', make: () => ({ visual: 'comparison', role: 'comparison', animation: 'comparison', comparison: { leftTitle: 'COMPETITOR A', rightTitle: 'COMPETITOR B', rows: [{ id: uid(), label: '', left: '', right: '' }] } }) },
    { id: 'segment', label: 'Customer segment', make: () => ({ visual: 'list', role: 'explanation', animation: 'fade_slide', list: { style: 'dots', title: 'WHO BUYS THIS', items: [{ id: uid(), text: '', detail: '' }] } }) },
    { id: 'price', label: 'Local price comparison', make: () => ({ visual: 'graph', role: 'data', animation: 'graph', graph: { kind: 'hbar', title: 'LOCAL PRICES', prefix: '₹', unit: '', items: [] } }) },
    { id: 'invest', label: 'Investment breakdown', make: () => ({ visual: 'financial', role: 'data', animation: 'graph', finance: newFinance('investment') }) },
    { id: 'opex', label: 'Monthly expense breakdown', make: () => ({ visual: 'financial', role: 'data', animation: 'graph', finance: newFinance('opex') }) },
    { id: 'be', label: 'Break-even calculation', make: () => ({ visual: 'financial', role: 'data', animation: 'graph', finance: newFinance('break_even') }) },
    { id: 'score', label: 'Feasibility scorecard', make: () => ({ visual: 'verdict', role: 'verdict', animation: 'zoom_in', scorecard: { title: 'FEASIBILITY', items: [{ id: uid(), label: 'Demand', score: 5 }, { id: uid(), label: 'Competition', score: 5 }, { id: uid(), label: 'Margins', score: 5 }, { id: uid(), label: 'Capital needed', score: 5 }], verdict: '', verdictLabel: '' } }) },
  ],
  hookExamples: ['Kya ye business Bengaluru mein actually chal sakta hai?'],
  defaultReels: ['Bengaluru Test'],
};

/* ------------------------------------------------------------------ */

const BORING: SeriesDef = {
  id: 'boring',
  letter: 'F',
  name: 'The Boring Business Series',
  short: 'THE BORING BUSINESS SERIES',
  tagline: 'Overlooked businesses and their economics.',
  description: 'Exploring overlooked businesses and their economics.',
  purpose: 'Explore businesses that are not glamorous or viral but may have interesting economics.',
  tone: 'Deadpan, curious, quietly impressed.',
  accent: Y,
  accent2: G,
  pattern: 'blueprint',
  kicker: 'BORING BUSINESS',
  workspace: 'reel',
  fieldGroups: [
    {
      title: 'The business',
      fields: [
        { key: 'what', label: 'What the business does', type: 'textarea', wide: true },
        { key: 'whoPays', label: 'Who pays for this service?', type: 'textarea' },
        { key: 'acquisition', label: 'How it acquires customers', type: 'textarea' },
        { key: 'infrastructure', label: 'Infrastructure required', type: 'textarea' },
        { key: 'costs', label: 'Investment & operating costs', type: 'textarea' },
        { key: 'revenueModel', label: 'Revenue model', type: 'textarea' },
        { key: 'profitability', label: 'Profitability & scalability', type: 'textarea' },
        { key: 'why', label: 'Why it deserves attention', type: 'textarea' },
      ],
    },
  ],
  beats: [
    { role: 'hook', visual: 'animated_text', animation: 'typewriter', title: 'Hook', prompt: 'Nobody makes Instagram reels about this business.' },
    { role: 'explanation', visual: 'product_image', title: 'What the business does', prompt: 'Behind-the-scenes operations.' },
    { role: 'explanation', visual: 'list', title: 'Who pays', prompt: 'The customer.' },
    { role: 'explanation', visual: 'list', title: 'Customer acquisition', prompt: 'How it finds customers.' },
    { role: 'explanation', visual: 'product_image', title: 'Infrastructure', prompt: 'Equipment and machinery.' },
    { role: 'data', visual: 'financial', title: 'Investment & operating costs', prompt: 'Cost breakdown.' },
    { role: 'data', visual: 'graph', title: 'Revenue model', prompt: 'How it earns.' },
    { role: 'data', visual: 'financial', title: 'Profitability & scalability', prompt: 'Margins and scale.' },
    { role: 'verdict', visual: 'animated_text', title: 'Why it deserves attention', prompt: 'Close.' },
  ],
  visualTemplates: [
    { id: 'intro', label: 'Industry introduction', make: () => ({ visual: 'animated_text', role: 'hook', animation: 'typewriter' }) },
    { id: 'bts', label: 'Behind-the-scenes operations', make: () => ({ visual: 'full_video', role: 'explanation', animation: 'documentary_fade' }) },
    { id: 'equip', label: 'Equipment & machinery', make: () => ({ visual: 'product_image', role: 'explanation', animation: 'zoom_in' }) },
    { id: 'cust', label: 'Customer acquisition', make: () => ({ visual: 'list', role: 'explanation', animation: 'fade_slide', list: { style: 'numbered', title: 'WHERE CUSTOMERS COME FROM', items: [{ id: uid(), text: '', detail: '' }] } }) },
    { id: 'rev', label: 'Revenue model', make: () => ({ visual: 'graph', role: 'data', animation: 'graph', graph: { kind: 'bar', title: 'REVENUE STREAMS', prefix: '₹', unit: '', items: [] } }) },
    { id: 'cost', label: 'Cost breakdown', make: () => ({ visual: 'financial', role: 'data', animation: 'graph', finance: newFinance('opex') }) },
    { id: 'profit', label: 'Profitability', make: () => ({ visual: 'financial', role: 'data', animation: 'graph', finance: newFinance('revenue_profit') }) },
    { id: 'scale', label: 'Business scalability', make: () => ({ visual: 'financial', role: 'data', animation: 'graph', finance: newFinance('scenarios') }) },
  ],
  hookExamples: ['Is business ke baare mein koi reel nahi banata. Lekin numbers interesting hain.'],
  defaultReels: ['Boring Business'],
};

export const SERIES: SeriesDef[] = [REALITY, ABROAD, SUPPLIER, AUTOPSY, BENGALURU, BORING];

export const SERIES_MAP = Object.fromEntries(SERIES.map((s) => [s.id, s])) as Record<SeriesId, SeriesDef>;

export function getSeries(id: SeriesId): SeriesDef {
  return SERIES_MAP[id] ?? SERIES[0];
}

/** Builds the skeleton scenes for a new reel from the series' story structure. */
export function beatScenes(series: SeriesDef): Scene[] {
  return series.beats.map((b) => {

    return createScene({
      role: b.role,
      visual: b.visual,
      animation: b.animation,
      direction: `${b.title} — ${b.prompt}`,
      duration: b.visual === 'face_camera' ? 5 : 4,
      ...(b.visual === 'financial' ? { finance: newFinance(/break/i.test(b.title) ? 'break_even' : /operat/i.test(b.title) ? 'opex' : /invest|startup|cost/i.test(b.title) ? 'investment' : 'unit_economics') } : {}),
      ...(b.visual === 'comparison' ? { comparison: { leftTitle: 'LEFT', rightTitle: 'RIGHT', rows: [{ id: uid(), label: '', left: '', right: '' }] } } : {}),
      ...(b.visual === 'timeline' ? { timeline: [{ id: uid(), date: '', title: '', detail: '', evidence: 'verified' as const }] } : {}),
      ...(b.visual === 'list' ? { list: { style: 'numbered' as const, title: b.title.toUpperCase(), items: [li('')] } } : {}),
      ...(b.visual === 'big_number' ? { bigNumber: { prefix: '', value: 0, suffix: '', decimals: 0, label: b.title.toUpperCase(), sublabel: '', tone: 'neutral' as const } } : {}),
      ...(b.visual === 'graph' ? { graph: { kind: 'bar' as const, title: b.title.toUpperCase(), prefix: '', unit: '', items: [] } } : {}),
      ...(b.visual === 'verdict' ? { scorecard: { title: 'VERDICT', items: [], verdict: '' as const, verdictLabel: '' } } : {}),
      ...(b.visual === 'claim' ? { claim: { handle: '', platform: 'Instagram', stat: '' } } : {}),
    });
  });
}
