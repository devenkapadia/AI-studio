/**
 * LAYOUT REGISTRY — the single source of truth for every visual layout.
 *
 * Each entry declares: label/description, default animation + transition, the JSON data it reads
 * (as a schema that also drives validation, the editor form and the docs) and a valid example.
 * `VISUAL_META` (lib/scenes.ts), the parser, the inspector, the gallery and `docs/LAYOUTS.md`
 * are all derived from this file. To add a layout: add its type in types.ts, an entry here, a renderer
 * in engine/layouts/ and a case in Stage.tsx. `scripts/test-layouts.ts` fails if any of those is missing.
 */
import type { LayoutDataMap, NewLayoutId, Scene, VisualType } from '@/types';
import { a, b, blank, coerce, e, n, o, s, type Field } from './schema';
import { FINANCE_KINDS, FINANCE_META } from './financeMeta';
import type { LayoutDef } from './def';

export { CATEGORIES } from './def';
export type { CategoryId, LayoutDef } from './def';

const TONES = ['neutral', 'good', 'bad', 'warn'] as const;
const tone = () => e('Colour of the accent: neutral = series colour, good = green, bad = red, warn = yellow.', TONES, 'neutral');

/* ====================================================================== */
/* The 16 existing layouts. Their data keeps living on the Scene itself,  */
/* so every saved project and script keeps working unchanged.             */
/* ====================================================================== */

const LEGACY: LayoutDef[] = [
  {
    id: 'face_camera',
    label: 'Face camera',
    hint: 'Record on camera — no animation',
    description: 'A framing guide for you speaking straight to the lens. Nothing is drawn over your footage; the visual direction is shown as a prompt.',
    category: 'camera',
    defaultAnim: 'fade_slide',
    defaultTransition: 'fade',
    transitions: ['fade', 'cut'],
    role: 'hook',
    isNew: false,
    text: 'none',
    example: { text: 'Pehle ye video dekho. Sirf ₹50,000 lagao aur lakhon kamao!', type: 'hook', visual: 'face_camera', duration: 4, direction: 'Look into the lens. Slightly sarcastic expression.' },
  },
  {
    id: 'face_camera_overlay',
    label: 'Face camera + text',
    hint: 'On camera with on-screen text overlay',
    description: 'You on camera with a caption bar over the lower third. Uses the scene’s on-screen text (or the spoken line if that is empty).',
    category: 'camera',
    defaultAnim: 'fade_slide',
    defaultTransition: 'fade',
    transitions: ['fade', 'cut', 'slide'],
    role: 'explanation',
    isNew: false,
    text: 'required',
    example: { text: 'Instagram pe ye business 2 minute ka lagta hai. Lekin asli game suno.', onScreen: 'THE REEL VS THE REALITY', type: 'reveal', visual: 'face_camera_overlay', animation: 'keyword_highlight', highlights: ['REALITY'], duration: 5 },
  },
  {
    id: 'animated_text',
    label: 'Animated text',
    hint: 'Typography-only scene',
    description: 'Large typography on the series backdrop. The workhorse for hooks and questions; pick word-by-word, typewriter or keyword highlight.',
    category: 'text',
    defaultAnim: 'word_reveal',
    defaultTransition: 'fade',
    transitions: ['fade', 'cut', 'zoom', 'wipe'],
    role: 'explanation',
    isNew: false,
    text: 'required',
    example: { text: 'But will Indian customers actually pay for it?', type: 'question', visual: 'animated_text', animation: 'typewriter', highlights: ['actually pay'], duration: 4 },
  },
  {
    id: 'product_image',
    label: 'Product image',
    hint: 'Hero image with caption',
    description: 'One hero image with a slow zoom and a caption underneath. Attach the image in the editor; a placeholder shows until you do.',
    category: 'media',
    defaultAnim: 'zoom_in',
    defaultTransition: 'fade',
    transitions: ['fade', 'zoom', 'cut'],
    role: 'explanation',
    needsMedia: true,
    isNew: false,
    text: 'optional',
    example: { text: 'Ye hai wo product jo viral hua.', onScreen: 'THE VIRAL PRODUCT', type: 'explanation', visual: 'product_image', animation: 'zoom_in', duration: 5 },
  },
  {
    id: 'screenshot',
    label: 'Screenshot',
    hint: 'Website / Instagram / document screenshot',
    description: 'A screenshot in a browser-style frame with a caption. Use it as on-screen proof of a claim, a price page or a post.',
    category: 'media',
    defaultAnim: 'documentary_fade',
    defaultTransition: 'fade',
    transitions: ['fade', 'slide', 'cut'],
    role: 'explanation',
    needsMedia: true,
    isNew: false,
    text: 'optional',
    example: { text: 'Creator ke page pe ye claim hai.', onScreen: 'THE ORIGINAL POST', type: 'claim', visual: 'screenshot', duration: 5, source: 'Instagram, public post' },
  },
  {
    id: 'full_video',
    label: 'Full-screen video',
    hint: 'B-roll or clip, full frame',
    description: 'Full-bleed video or image with a gradient and a caption near the bottom. For b-roll and clips.',
    category: 'media',
    defaultAnim: 'documentary_fade',
    defaultTransition: 'fade',
    transitions: ['fade', 'cut', 'zoom'],
    role: 'explanation',
    needsMedia: true,
    isNew: false,
    text: 'optional',
    example: { text: 'Ye footage dekho — ice cream pighal gayi.', onScreen: 'MELTED IN TRANSIT', type: 'explanation', visual: 'full_video', duration: 5 },
  },
  {
    id: 'split_screen',
    label: 'Split screen',
    hint: 'Two images revealed side by side',
    description: 'Two images stacked top and bottom, sliding in from opposite edges, with a caption over the seam.',
    category: 'media',
    defaultAnim: 'split_reveal',
    defaultTransition: 'fade',
    transitions: ['fade', 'wipe', 'cut'],
    role: 'comparison',
    needsMedia: true,
    isNew: false,
    text: 'optional',
    example: { text: 'Instagram pe aisa dikhta hai, reality mein aisa.', onScreen: 'EXPECTATION vs REALITY', type: 'comparison', visual: 'split_screen', animation: 'split_reveal', duration: 5 },
  },
  {
    id: 'big_number',
    label: 'Big number',
    hint: 'One huge animated figure',
    description: 'A single figure that counts up, with a label above and a sub-label below. Use it for the number the whole scene is about.',
    category: 'numbers',
    defaultAnim: 'number_counter',
    defaultTransition: 'fade',
    transitions: ['fade', 'zoom', 'cut'],
    role: 'data',
    isNew: false,
    text: 'optional',
    data: {
      key: 'bigNumber',
      where: 'scene',
      rawKeys: ['big_number'],
      required: true,
      schema: o('Big number', {
        prefix: s('Text before the number, e.g. ₹'),
        value: n('The figure that counts up to', { req: true }),
        suffix: s('Text after the number, e.g. L, Cr, %'),
        decimals: n('Decimal places to show', { int: true, min: 0, max: 3, def: 0 }),
        label: s('Small label above the number', { max: 40 }),
        sublabel: s('Line under the number', { max: 90 }),
        tone: e('neutral = series colour, bad = red, good = green.', ['neutral', 'bad', 'good'], 'neutral'),
      }),
    },
    example: {
      text: '₹199 ka product bechne ka matlab ₹199 profit nahi hota!',
      onScreen: '₹199 SALE ≠ ₹199 PROFIT',
      type: 'hook',
      visual: 'big_number',
      animation: 'number_counter',
      highlights: ['profit'],
      duration: 5,
      bigNumber: { prefix: '₹', value: 199, suffix: '', decimals: 0, label: 'SELLING PRICE', sublabel: 'That is revenue. Not profit.', tone: 'bad' },
    },
  },
  {
    id: 'claim',
    label: 'Instagram claim',
    hint: 'The viral claim as a social card',
    description: 'The claim you are checking, shown as a social-media card with a CLAIMED stamp. The claim text is the scene’s on-screen text.',
    category: 'text',
    defaultAnim: 'fade_slide',
    defaultTransition: 'fade',
    transitions: ['fade', 'slide', 'zoom'],
    role: 'claim',
    isNew: false,
    text: 'required',
    data: {
      key: 'claim',
      where: 'scene',
      rawKeys: [],
      required: false,
      schema: o('Claim card', {
        handle: s('Account name on the card', { def: '@viral.business' }),
        platform: s('Platform name under the handle', { def: 'Instagram' }),
        stat: s('Stat line at the bottom (views, likes, “UNVERIFIED”)'),
      }),
    },
    example: {
      text: 'Sirf ₹50,000 lagao, business shuru karo aur mahine ke ₹2–3 lakh kamao!',
      onScreen: 'INVEST ₹50K. EARN ₹2–3 LAKHS?',
      type: 'claim',
      visual: 'claim',
      animation: 'fade_slide',
      highlights: ['₹50K', '₹2–3'],
      source: 'UNVERIFIED — viral earnings claim',
      duration: 6,
      claim: { handle: '@viral.business', platform: 'Instagram', stat: 'UNVERIFIED INCOME CLAIM' },
    },
  },
  {
    id: 'comparison',
    label: 'Comparison',
    hint: 'Reality vs expectation, A vs B',
    description: 'Two columns with titled rows that appear one at a time. Reality vs expectation, product A vs product B.',
    category: 'compare',
    defaultAnim: 'comparison',
    defaultTransition: 'fade',
    transitions: ['fade', 'slide', 'wipe'],
    role: 'comparison',
    isNew: false,
    text: 'optional',
    data: {
      key: 'comparison',
      where: 'scene',
      rawKeys: [],
      required: true,
      schema: o('Comparison', {
        leftTitle: s('Heading of the left column', { def: 'EXPECTATION', aliases: ['left'], max: 24 }),
        rightTitle: s('Heading of the right column', { def: 'REALITY', aliases: ['right'], max: 24 }),
        rows: a('Rows, top to bottom', o('Row', { label: s('Small caption above the row', { max: 30 }), left: s('Left cell', { max: 40 }), right: s('Right cell', { max: 40 }) }), { req: true, soft: 6 }),
      }),
    },
    example: {
      text: 'Fruit bar aur kaju katli ka farak dekho.',
      onScreen: 'PROBLEM 3: INDIAN MARKET',
      type: 'explanation',
      visual: 'comparison',
      animation: 'comparison',
      duration: 10,
      comparison: {
        leftTitle: '₹300 FRUIT BAR',
        rightTitle: 'KAJU KATLI BOX',
        rows: [
          { label: 'Gifting', left: 'New, unproven', right: 'Familiar, trusted' },
          { label: 'Festive season', left: 'Not yet a habit', right: 'The default' },
        ],
      },
    },
  },
  {
    id: 'graph',
    label: 'Graph',
    hint: 'Animated bar / line chart',
    description: 'A bar, horizontal-bar or line chart that animates in. Values are plain numbers; use prefix and unit for ₹ and %.',
    category: 'numbers',
    defaultAnim: 'graph',
    defaultTransition: 'fade',
    transitions: ['fade', 'wipe', 'cut'],
    role: 'data',
    isNew: false,
    text: 'optional',
    data: {
      key: 'graph',
      where: 'scene',
      rawKeys: [],
      required: true,
      schema: o('Graph', {
        kind: e('Chart type.', ['bar', 'hbar', 'line'], 'bar'),
        title: s('Heading above the chart', { max: 40 }),
        prefix: s('Before every value, e.g. ₹'),
        unit: s('After every value, e.g. %, L'),
        items: a('Data points', o('Point', { label: s('Axis label', { req: true, max: 20 }), value: n('Value (a plain number)', { req: true }) }), { req: true, min: 2, soft: 7 }),
      }),
    },
    example: {
      text: 'Teen saal mein sales kaise badhi.',
      onScreen: 'REVENUE GROWTH',
      type: 'data',
      visual: 'graph',
      animation: 'graph',
      duration: 8,
      graph: { kind: 'bar', title: 'REVENUE (₹ LAKH)', prefix: '₹', unit: 'L', items: [{ label: '2022', value: 12 }, { label: '2023', value: 31 }, { label: '2024', value: 58 }] },
    },
  },
  {
    id: 'financial',
    label: 'Financial calculation',
    hint: 'Unit economics, break-even, margins',
    description: 'One of nine finance graphics (unit economics, break-even, margin, scenarios…) computed live from a few inputs. Which inputs matter depends on `kind`.',
    category: 'numbers',
    defaultAnim: 'graph',
    defaultTransition: 'fade',
    transitions: ['fade', 'wipe', 'cut'],
    role: 'data',
    isNew: false,
    text: 'optional',
    data: {
      key: 'finance',
      where: 'scene',
      rawKeys: [],
      required: true,
      schema: o('Financial graphic', {
        kind: e('Which calculation to draw. Decides which other fields are used.', FINANCE_KINDS, 'break_even'),
        title: s('Heading; defaults to the name of the calculation', { max: 40 }),
        price: n('Selling price per unit (₹)', { min: 0 }),
        variableCost: n('Variable cost per unit (₹)', { min: 0 }),
        fixedCost: n('Fixed cost per month (₹)', { min: 0 }),
        targetProfit: n('Monthly profit target (₹)', { min: 0 }),
        items: a('Cost / volume items — meaning depends on kind', o('Item', { label: s('Item name', { req: true, max: 28 }), value: n('Amount or units', { req: true }) }), { soft: 7 }),
        isEstimate: b('Show the ESTIMATE tag', { def: true }),
        note: s('Footnote next to the tag', { def: 'Estimates based on my assumptions.' }),
      }),
    },
    check: (c, add) => {
      const f = c.data;
      if (!f) return;
      const need = FINANCE_META[f.kind as keyof typeof FINANCE_META]?.fields ?? [];
      for (const k of ['price', 'variableCost', 'fixedCost', 'targetProfit'] as const) if (need.includes(k) && !f[k]) add('warn', `"${f.kind}" uses ${k}, which is 0 or missing.`, `finance.${k}`);
      if (need.includes('items') && !f.items.length) add('warn', `"${f.kind}" needs "items" (${FINANCE_META[f.kind as keyof typeof FINANCE_META].itemsLabel ?? 'values'}).`, 'finance.items');
    },
    example: {
      text: 'Chalo ek pack lete hain. Production cost estimate: ₹88.',
      onScreen: 'PRODUCTION COST PER PACK',
      type: 'data',
      visual: 'financial',
      animation: 'graph',
      source: 'ESTIMATE — illustrative costs, not supplier quotations',
      duration: 12,
      finance: {
        kind: 'unit_economics',
        title: 'PRODUCTION COST PER PACK',
        price: 190,
        items: [{ label: 'Fruit', value: 18 }, { label: 'Chocolate', value: 32 }, { label: 'Packaging', value: 12 }, { label: 'Labour / wastage', value: 26 }],
        isEstimate: true,
        note: 'Illustrative estimates, not supplier quotations.',
      },
    },
  },
  {
    id: 'timeline',
    label: 'Timeline',
    hint: 'Animated chronological events',
    description: 'A vertical timeline that draws itself as events appear. Each event has a date, a title and an optional detail line.',
    category: 'process',
    defaultAnim: 'timeline',
    defaultTransition: 'fade',
    transitions: ['fade', 'slide', 'wipe'],
    role: 'explanation',
    isNew: false,
    text: 'optional',
    data: {
      key: 'timeline',
      where: 'scene',
      rawKeys: [],
      required: true,
      schema: a('Events, oldest first', o('Event', { date: s('Date or period, e.g. “Mar 2021”', { max: 20 }), title: s('What happened', { max: 50 }), detail: s('Optional extra line', { max: 90 }) }), { req: true, min: 2, soft: 5 }),
    },
    example: {
      text: 'Company ka safar teen saal mein.',
      onScreen: 'HOW IT UNFOLDED',
      type: 'explanation',
      visual: 'timeline',
      animation: 'timeline',
      duration: 10,
      timeline: [
        { date: 'Mar 2021', title: 'Founded', detail: 'Two founders, ₹5 lakh' },
        { date: 'Jan 2023', title: 'Viral reel', detail: '12 million views in a week' },
        { date: 'Dec 2023', title: 'Shut down', detail: 'Cold-chain costs ate the margin' },
      ],
    },
  },
  {
    id: 'list',
    label: 'List / factors',
    hint: 'Numbered points, checks or red flags',
    description: 'Points that slide in one by one, numbered, ticked, crossed or bulleted. The classic “3 problems” scene.',
    category: 'process',
    defaultAnim: 'fade_slide',
    defaultTransition: 'fade',
    transitions: ['fade', 'slide', 'cut'],
    role: 'explanation',
    isNew: false,
    text: 'optional',
    data: {
      key: 'list',
      where: 'scene',
      rawKeys: [],
      required: true,
      schema: o('List', {
        style: e('Marker style.', ['numbered', 'check', 'cross', 'dots'], 'numbered'),
        title: s('Small heading above the list', { max: 40 }),
        items: a('Points', o('Point', { text: s('The point', { req: true, max: 60 }), detail: s('Optional smaller line under it', { max: 90 }) }), { req: true, soft: 5, primary: 'text' }),
      }),
    },
    example: {
      text: 'Teen major problems hain.',
      onScreen: '3 PROBLEMS YOU NEED TO SOLVE',
      type: 'explanation',
      visual: 'list',
      animation: 'fade_slide',
      highlights: ['3 PROBLEMS'],
      duration: 6,
      manualReveal: true,
      list: { style: 'numbered', title: 'REALITY CHECK', items: [{ text: 'Cold chain', detail: 'Melts before it arrives' }, { text: 'Recipe', detail: 'Nothing a competitor cannot copy' }, 'Indian market'] },
    },
  },
  {
    id: 'verdict',
    label: 'Verdict / scorecard',
    hint: 'Final verdict or feasibility scorecard',
    description: 'The conclusion: a big verdict stamp (works / it depends / does not work) with an optional scorecard of 0–10 bars beneath it.',
    category: 'compare',
    defaultAnim: 'zoom_in',
    defaultTransition: 'fade',
    transitions: ['fade', 'zoom', 'cut'],
    role: 'verdict',
    isNew: false,
    text: 'optional',
    data: {
      key: 'scorecard',
      where: 'scene',
      rawKeys: [],
      required: false,
      schema: o('Scorecard', {
        title: s('Eyebrow above the verdict', { def: 'VERDICT', max: 30 }),
        verdict: e('Stamp colour and default wording. Empty = no stamp unless verdictLabel is set.', ['', 'go', 'maybe', 'nogo'], ''),
        verdictLabel: s('Custom stamp text, e.g. NOT FOR BEGINNERS', { max: 24 }),
        items: a('Criteria scored 0–10', o('Criterion', { label: s('Criterion', { req: true, max: 30 }), score: n('Score out of 10', { req: true, min: 0, max: 10 }) }), { soft: 6 }),
      }),
    },
    check: (c, add) => {
      const d = c.data;
      if (d && !d.items.length && !d.verdict && !d.verdictLabel && !c.onScreen) add('warn', 'Nothing to show: add a verdict, a verdictLabel or some scored items.', 'scorecard');
    },
    example: {
      text: 'Toh verdict kya hai? Ye ek maybe hai.',
      onScreen: 'Possible — but only with the right numbers.',
      type: 'verdict',
      visual: 'verdict',
      animation: 'zoom_in',
      duration: 10,
      scorecard: { title: 'FEASIBILITY', verdict: 'maybe', verdictLabel: '', items: [{ label: 'Demand', score: 7 }, { label: 'Margins', score: 4 }, { label: 'Execution', score: 5 }] },
    },
  },
  {
    id: 'map',
    label: 'Location map',
    hint: 'Neighbourhood / city location screen',
    description: 'A stylised neighbourhood map with a target pin and competitor / supplier pins that drop in. Not a real map — a location graphic.',
    category: 'media',
    defaultAnim: 'fade_slide',
    defaultTransition: 'fade',
    transitions: ['fade', 'zoom', 'cut'],
    role: 'explanation',
    isNew: false,
    text: 'optional',
    data: {
      key: 'map',
      where: 'scene',
      rawKeys: [],
      required: false,
      schema: o('Location', {
        area: s('Neighbourhood, shown huge', { max: 24 }),
        city: s('City, shown small under the area', { max: 24 }),
        note: s('Eyebrow text above the map', { max: 30 }),
        pins: a('Other places to pin', o('Pin', { label: s('Pin label', { req: true, max: 24 }), kind: e('Pin colour.', ['target', 'competitor', 'supplier'], 'competitor') }), { soft: 6 }),
      }),
    },
    check: (c, add) => {
      const d = c.data;
      if (d && !d.area && !d.city) add('warn', 'Add an "area" or "city" — the map title is empty.', 'map');
    },
    example: {
      text: 'Indiranagar mein already teen competitors hain.',
      onScreen: 'Crowded already.',
      type: 'explanation',
      visual: 'map',
      animation: 'fade_slide',
      duration: 6,
      map: { area: 'Indiranagar', city: 'Bengaluru', note: 'TARGET LOCATION', pins: [{ label: 'Cafe A', kind: 'competitor' }, { label: 'Cafe B', kind: 'competitor' }, { label: 'Cold storage', kind: 'supplier' }] },
    },
  },
];

/* ====================================================================== */
/* The 14 new layouts. Data lives in Scene.layoutData[<id>].              */
/* ====================================================================== */

const newData = (id: NewLayoutId, schema: Field, extraKeys: string[] = []): NonNullable<LayoutDef['data']> => ({
  key: id,
  where: 'layoutData',
  rawKeys: [id.replace(/_([a-z])/g, (_m, ch: string) => ch.toUpperCase()), ...extraKeys],
  schema,
  required: false,
});

const NEW: LayoutDef[] = [
  {
    id: 'headline',
    label: 'Headline',
    hint: 'Big statement with kicker and sub-headline',
    description: 'A huge headline with a small kicker above and a sub-headline below. For hooks, chapter titles and the one line you want remembered.',
    category: 'text',
    defaultAnim: 'word_reveal',
    defaultTransition: 'zoom',
    transitions: ['zoom', 'cut', 'fade', 'wipe'],
    role: 'hook',
    isNew: true,
    text: 'optional',
    data: newData(
      'headline',
      o('Headline', {
        kicker: s('Small line above the headline', { max: 40, ph: 'REALITY CHECK' }),
        headline: s('The headline. Empty = the scene’s on-screen text.', { max: 90 }),
        subhead: s('Smaller line under the headline', { max: 160 }),
        align: e('Text alignment.', ['left', 'center'], 'left'),
        tone: tone(),
      }),
    ),
    check: (c, add) => {
      if (!(c.data && c.data.headline) && !c.onScreen.trim() && !c.spoken.trim()) add('error', 'Nothing to show: set headline.headline or the scene’s on-screen text.', 'headline.headline');
    },
    example: {
      text: 'Ye business sunne mein easy lagta hai. Lekin hai nahi.',
      type: 'hook',
      visual: 'headline',
      animation: 'word_reveal',
      highlights: ['nahi'],
      duration: 5,
      headline: { kicker: 'REALITY CHECK', headline: 'Looks easy. Is not.', subhead: 'What the viral reel does not show you.', align: 'left', tone: 'neutral' },
    },
  },
  {
    id: 'quote',
    label: 'Quote',
    hint: 'A quotation with attribution',
    description: 'A pull-quote with a large quotation mark and who said it. Use it for founders, customers, reviews or the claim in someone else’s words.',
    category: 'text',
    defaultAnim: 'documentary_fade',
    defaultTransition: 'fade',
    transitions: ['fade', 'zoom', 'cut'],
    role: 'reveal',
    isNew: true,
    text: 'optional',
    data: newData(
      'quote',
      o('Quote', {
        quote: s('The words. Empty = the scene’s on-screen text.', { max: 240 }),
        author: s('Who said it', { max: 40 }),
        role: s('Their role or context', { max: 60 }),
        source: s('Where it comes from (shown small)', { max: 60 }),
        tone: tone(),
      }),
    ),
    check: (c, add) => {
      if (!(c.data && c.data.quote) && !c.onScreen.trim() && !c.spoken.trim()) add('error', 'Nothing to show: set quote.quote or the scene’s on-screen text.', 'quote.quote');
    },
    example: {
      text: 'Founder ne khud kaha tha.',
      type: 'reveal',
      visual: 'quote',
      animation: 'documentary_fade',
      duration: 7,
      quote: { quote: 'We sold out in a day. Then we realised we were losing money on every box.', author: 'Co-founder', role: 'Frozen dessert startup', source: 'Podcast interview, 2023', tone: 'neutral' },
    },
  },
  {
    id: 'process_flow',
    label: 'Process flow',
    hint: 'Steps connected top to bottom',
    description: 'Two to six steps connected by arrows that draw in one after another. How an order gets from the kitchen to the customer.',
    category: 'process',
    defaultAnim: 'sequence',
    defaultTransition: 'slide',
    transitions: ['slide', 'fade', 'wipe', 'cut'],
    role: 'explanation',
    isNew: true,
    text: 'optional',
    data: newData(
      'process_flow',
      o('Process flow', {
        title: s('Eyebrow above the flow', { max: 40, ph: 'THE JOURNEY' }),
        showNumbers: b('Number the steps', { def: true }),
        steps: a('Steps, in order', o('Step', { label: s('Step name', { req: true, max: 40 }), detail: s('One short line', { max: 90 }) }), { req: true, min: 2, max: 6, primary: 'label', addLabel: 'Add step' }),
      }),
    ),
    reveal: (sc) => LAYOUT_REVEAL.process_flow(sc),
    example: {
      text: 'Product freezer se customer tak kaise pahunchta hai.',
      onScreen: 'FROM FREEZER TO DOORSTEP',
      type: 'explanation',
      visual: 'process_flow',
      animation: 'sequence',
      duration: 10,
      process_flow: { title: 'THE JOURNEY', showNumbers: true, steps: [{ label: 'Freeze', detail: 'At −18°C in the home freezer' }, { label: 'Pack', detail: 'Insulated box + gel packs' }, { label: 'Deliver', detail: 'Rider picks up within 10 minutes' }, 'Customer'] },
    },
  },
  {
    id: 'funnel',
    label: 'Funnel',
    hint: 'Stages that narrow, with drop-off',
    description: 'A funnel of two to six stages sized by value, with the percentage lost between stages. Reach → clicks → orders → repeat buyers.',
    category: 'numbers',
    defaultAnim: 'sequence',
    defaultTransition: 'wipe',
    transitions: ['wipe', 'fade', 'slide', 'cut'],
    role: 'data',
    isNew: true,
    text: 'optional',
    data: newData(
      'funnel',
      o('Funnel', {
        title: s('Eyebrow above the funnel', { max: 40 }),
        prefix: s('Before every value, e.g. ₹', { max: 3 }),
        unit: s('After every value, e.g. %, K', { max: 4 }),
        showDropOff: b('Show the % lost between stages', { def: true }),
        stages: a('Stages, widest first', o('Stage', { label: s('Stage name', { req: true, max: 28 }), value: n('How many reach this stage', { req: true, min: 0 }), note: s('Optional small note', { max: 40 }) }), { req: true, min: 2, max: 6, addLabel: 'Add stage' }),
      }),
    ),
    check: (c, add) => {
      const st = c.data?.stages as { value: number }[] | undefined;
      if (st && st.some((x, i) => i > 0 && x.value > st[i - 1].value)) add('warn', 'A later stage is larger than the one before it — funnels normally narrow.', 'funnel.stages');
    },
    reveal: (sc) => LAYOUT_REVEAL.funnel(sc),
    example: {
      text: '10,000 log dekhte hain, sirf 40 order karte hain.',
      onScreen: 'WHERE THE CUSTOMERS GO',
      type: 'data',
      visual: 'funnel',
      animation: 'sequence',
      duration: 9,
      funnel: { title: 'REEL TO REPEAT BUYER', prefix: '', unit: '', showDropOff: true, stages: [{ label: 'Views', value: 10000 }, { label: 'Profile visits', value: 900 }, { label: 'First orders', value: 40 }, { label: 'Repeat buyers', value: 6, note: 'after 30 days' }] },
    },
  },
  {
    id: 'flywheel',
    label: 'Flywheel',
    hint: 'A loop that feeds itself',
    description: 'Three to six nodes on a circle joined by arrows, with a label in the centre. For growth loops and vicious circles.',
    category: 'process',
    defaultAnim: 'radial',
    defaultTransition: 'zoom',
    transitions: ['zoom', 'fade', 'cut'],
    role: 'explanation',
    isNew: true,
    text: 'optional',
    data: newData(
      'flywheel',
      o('Flywheel', {
        title: s('Eyebrow above the wheel', { max: 40 }),
        center: s('Text in the middle of the loop', { max: 24, ph: 'GROWTH' }),
        nodes: a('Nodes, clockwise from the top', o('Node', { label: s('Node name', { req: true, max: 24 }) }), { req: true, min: 3, max: 6, primary: 'label', addLabel: 'Add node' }),
      }),
    ),
    reveal: (sc) => LAYOUT_REVEAL.flywheel(sc),
    example: {
      text: 'Ek baar ye chal pada toh khud badhta hai.',
      onScreen: 'THE LOOP',
      type: 'explanation',
      visual: 'flywheel',
      animation: 'radial',
      duration: 9,
      flywheel: { title: 'WHY IT COMPOUNDS', center: 'GROWTH', nodes: ['Lower price', 'More customers', 'Bigger orders', 'Better supplier rates'] },
    },
  },
  {
    id: 'pros_cons',
    label: 'Pros & cons',
    hint: 'Two lists, green and red',
    description: 'A green PROS panel and a red CONS panel stacked on the 9:16 screen; items arrive from opposite sides.',
    category: 'compare',
    defaultAnim: 'wipe_compare',
    defaultTransition: 'slide',
    transitions: ['slide', 'fade', 'wipe', 'cut'],
    role: 'comparison',
    isNew: true,
    text: 'optional',
    data: newData(
      'pros_cons',
      o('Pros & cons', {
        title: s('Eyebrow above the panels', { max: 40 }),
        prosTitle: s('Heading of the green panel', { def: 'PROS', max: 16 }),
        consTitle: s('Heading of the red panel', { def: 'CONS', max: 16 }),
        pros: a('Positives', o('Pro', { text: s('The point', { req: true, max: 70 }) }), { req: true, min: 1, max: 5, primary: 'text', addLabel: 'Add pro' }),
        cons: a('Negatives', o('Con', { text: s('The point', { req: true, max: 70 }) }), { req: true, min: 1, max: 5, primary: 'text', addLabel: 'Add con' }),
      }),
    ),
    reveal: (sc) => LAYOUT_REVEAL.pros_cons(sc),
    example: {
      text: 'Cloud kitchen ke fayde bhi hain aur nuksan bhi.',
      onScreen: 'CLOUD KITCHEN: WORTH IT?',
      type: 'comparison',
      visual: 'pros_cons',
      animation: 'wipe_compare',
      duration: 10,
      pros_cons: { title: '', prosTitle: 'PROS', consTitle: 'CONS', pros: ['No rent for a shop front', 'Start with one kitchen', 'Data on every order'], cons: ['Aggregators take 25–30%', 'No walk-in customers', 'Reviews decide everything'] },
    },
  },
  {
    id: 'matrix',
    label: '2×2 matrix',
    hint: 'Plot items on two axes',
    description: 'A two-by-two grid with labelled axes and quadrants; each item is a dot placed by x and y (0–100). Effort vs impact, price vs quality.',
    category: 'compare',
    defaultAnim: 'pop',
    defaultTransition: 'fade',
    transitions: ['fade', 'zoom', 'cut'],
    role: 'comparison',
    isNew: true,
    text: 'optional',
    data: newData(
      'matrix',
      o('Matrix', {
        title: s('Eyebrow above the matrix', { max: 40 }),
        xLow: s('Label at the left end of the horizontal axis', { def: 'LOW', max: 18 }),
        xHigh: s('Label at the right end of the horizontal axis', { def: 'HIGH', max: 18 }),
        yLow: s('Label at the bottom of the vertical axis', { def: 'LOW', max: 18 }),
        yHigh: s('Label at the top of the vertical axis', { def: 'HIGH', max: 18 }),
        quadrants: o('Optional quadrant names', { topLeft: s('Top-left', { max: 20 }), topRight: s('Top-right', { max: 20 }), bottomLeft: s('Bottom-left', { max: 20 }), bottomRight: s('Bottom-right', { max: 20 }) }),
        items: a('Dots', o('Dot', { label: s('Dot label', { req: true, max: 24 }), x: n('Horizontal position, 0 (left) – 100 (right)', { req: true, min: 0, max: 100, def: 50 }), y: n('Vertical position, 0 (bottom) – 100 (top)', { req: true, min: 0, max: 100, def: 50 }), tone: tone() }), { req: true, min: 1, max: 8, addLabel: 'Add dot' }),
      }),
    ),
    reveal: (sc) => LAYOUT_REVEAL.matrix(sc),
    example: {
      text: 'Kaunsa idea try karna chahiye? Easy aur high-profit wala.',
      onScreen: 'WHICH IDEA FIRST?',
      type: 'comparison',
      visual: 'matrix',
      animation: 'pop',
      duration: 9,
      matrix: {
        title: 'EFFORT VS PROFIT',
        xLow: 'EASY',
        xHigh: 'HARD',
        yLow: 'LOW PROFIT',
        yHigh: 'HIGH PROFIT',
        quadrants: { topLeft: 'DO FIRST', topRight: 'BIG BET', bottomLeft: 'FILLER', bottomRight: 'AVOID' },
        items: [{ label: 'Gift boxes', x: 25, y: 78, tone: 'good' }, { label: 'Home delivery', x: 40, y: 45, tone: 'neutral' }, { label: 'Own factory', x: 85, y: 70, tone: 'warn' }, { label: 'Retail shelf', x: 75, y: 20, tone: 'bad' }],
      },
    },
  },
  {
    id: 'cost_stack',
    label: 'Cost stack',
    hint: 'Costs stacking up against the price',
    description: 'A tall bar that builds cost by cost, with the total on top and an optional line for the selling price showing what is left over (or the loss).',
    category: 'numbers',
    defaultAnim: 'stack',
    defaultTransition: 'wipe',
    transitions: ['wipe', 'fade', 'cut'],
    role: 'data',
    isNew: true,
    text: 'optional',
    data: newData(
      'cost_stack',
      o('Cost stack', {
        title: s('Eyebrow above the bar', { max: 40 }),
        prefix: s('Before every value', { def: '₹', max: 3 }),
        unit: s('After every value, e.g. /pack', { max: 6 }),
        totalLabel: s('Label for the total', { def: 'TOTAL COST', max: 24 }),
        price: n('Selling price. 0 = no price line.', { min: 0, def: 0 }),
        priceLabel: s('Label for the price line', { def: 'SELLING PRICE', max: 24 }),
        items: a('Costs, bottom to top', o('Cost', { label: s('Cost name', { req: true, max: 28 }), value: n('Amount', { req: true, min: 0 }) }), { req: true, min: 2, max: 7, addLabel: 'Add cost' }),
      }),
    ),
    check: (c, add) => {
      const d = c.data;
      if (d && d.price > 0) {
        const total = (d.items as { value: number }[]).reduce((t, x) => t + x.value, 0);
        if (total > d.price) add('info', `Costs (${total}) exceed the price (${d.price}); the graphic will show a loss.`, 'cost_stack.price');
      }
    },
    reveal: (sc) => LAYOUT_REVEAL.cost_stack(sc),
    example: {
      text: '₹199 mein se kitna bachta hai? Chalo stack karte hain.',
      onScreen: 'WHERE THE ₹199 GOES',
      type: 'data',
      visual: 'cost_stack',
      animation: 'stack',
      duration: 11,
      cost_stack: { title: 'PER PACK', prefix: '₹', unit: '', totalLabel: 'TOTAL COST', price: 199, priceLabel: 'SELLING PRICE', items: [{ label: 'Fruit', value: 18 }, { label: 'Chocolate', value: 32 }, { label: 'Packaging', value: 12 }, { label: 'Delivery', value: 25 }, { label: 'Ads', value: 20 }, { label: 'Labour + waste', value: 30 }] },
    },
  },
  {
    id: 'decision_tree',
    label: 'Decision tree',
    hint: 'A question and where each answer leads',
    description: 'A root question with two or three answers, each leading to an outcome or to a follow-up question with its own answers.',
    category: 'compare',
    defaultAnim: 'sequence',
    defaultTransition: 'slide',
    transitions: ['slide', 'fade', 'wipe', 'cut'],
    role: 'explanation',
    isNew: true,
    text: 'optional',
    data: newData(
      'decision_tree',
      o('Decision tree', {
        question: s('The question at the top', { req: true, max: 120 }),
        branches: a(
          'Answers to the question',
          o('Branch', {
            label: s('The answer, e.g. YES / NO', { req: true, max: 20 }),
            outcome: s('What it leads to (a result, or a follow-up question when children are given)', { req: true, max: 64 }),
            tone: tone(),
            children: a('Answers to the follow-up question', o('Child', { label: s('The answer', { req: true, max: 20 }), outcome: s('What it leads to', { req: true, max: 50 }), tone: tone() }), { max: 2 }),
          }),
          { req: true, min: 2, max: 3, addLabel: 'Add branch' },
        ),
      }),
    ),
    reveal: (sc) => LAYOUT_REVEAL.decision_tree(sc),
    example: {
      text: 'Pehle ye decide karo — freezer hai ya nahi.',
      onScreen: 'SHOULD YOU START?',
      type: 'explanation',
      visual: 'decision_tree',
      animation: 'sequence',
      duration: 11,
      decision_tree: {
        question: 'Do you already have a freezer and a fruit supplier?',
        branches: [
          { label: 'YES', outcome: 'Can you sell 50 packs a week?', tone: 'neutral', children: [{ label: 'YES', outcome: 'Run a 4-week pilot', tone: 'good' }, { label: 'NO', outcome: 'Fix demand first', tone: 'warn' }] },
          { label: 'NO', outcome: 'Do not invest yet. Test demand with pre-orders.', tone: 'bad' },
        ],
      },
    },
  },
  {
    id: 'risk_matrix',
    label: 'Risk matrix',
    hint: 'Likelihood × impact heat grid',
    description: 'A 5×5 heat grid (likelihood across, impact up) with numbered risk dots and a legend underneath.',
    category: 'compare',
    defaultAnim: 'pop',
    defaultTransition: 'zoom',
    transitions: ['zoom', 'fade', 'cut'],
    role: 'explanation',
    isNew: true,
    text: 'optional',
    data: newData(
      'risk_matrix',
      o('Risk matrix', {
        title: s('Eyebrow above the grid', { max: 40 }),
        likelihoodLabel: s('Label of the horizontal axis', { def: 'LIKELIHOOD', max: 20 }),
        impactLabel: s('Label of the vertical axis', { def: 'IMPACT', max: 20 }),
        risks: a('Risks', o('Risk', { label: s('Risk name', { req: true, max: 40 }), likelihood: n('1 (rare) – 5 (almost certain)', { req: true, int: true, min: 1, max: 5, def: 3 }), impact: n('1 (minor) – 5 (severe)', { req: true, int: true, min: 1, max: 5, def: 3 }) }), { req: true, min: 1, max: 6, addLabel: 'Add risk' }),
      }),
    ),
    reveal: (sc) => LAYOUT_REVEAL.risk_matrix(sc),
    example: {
      text: 'Sabse bada risk cold chain hai, uske baad demand.',
      onScreen: 'WHAT COULD GO WRONG',
      type: 'explanation',
      visual: 'risk_matrix',
      animation: 'pop',
      duration: 10,
      risk_matrix: { title: 'RISK MAP', likelihoodLabel: 'LIKELIHOOD', impactLabel: 'IMPACT', risks: [{ label: 'Product melts in transit', likelihood: 4, impact: 5 }, { label: 'Demand is seasonal', likelihood: 3, impact: 4 }, { label: 'Recipe copied', likelihood: 5, impact: 2 }, { label: 'Licence delay', likelihood: 2, impact: 3 }] },
    },
  },
  {
    id: 'product_breakdown',
    label: 'Product breakdown',
    hint: 'Image with numbered callouts',
    description: 'Your product image with numbered pins placed on it (x, y in %) and a list of what each pin means, with an optional figure per callout.',
    category: 'media',
    defaultAnim: 'pop',
    defaultTransition: 'zoom',
    transitions: ['zoom', 'fade', 'cut'],
    role: 'explanation',
    needsMedia: true,
    isNew: true,
    text: 'optional',
    data: newData(
      'product_breakdown',
      o('Product breakdown', {
        title: s('Eyebrow above the image', { max: 40 }),
        product: s('Product name (shown if no image is attached)', { max: 40 }),
        callouts: a('Callouts, in order', o('Callout', { label: s('What this part is', { req: true, max: 30 }), detail: s('Short explanation', { max: 70 }), value: s('Optional figure shown on the right, e.g. ₹18', { max: 16 }), x: n('Pin position from the left, 0–100', { min: 0, max: 100, def: 50 }), y: n('Pin position from the top, 0–100', { min: 0, max: 100, def: 50 }) }), { req: true, min: 1, max: 5, addLabel: 'Add callout' }),
      }),
    ),
    reveal: (sc) => LAYOUT_REVEAL.product_breakdown(sc),
    example: {
      text: 'Is ek bar mein ₹88 kaise lagte hain, dekho.',
      onScreen: 'ANATOMY OF A ₹199 BAR',
      type: 'explanation',
      visual: 'product_breakdown',
      animation: 'pop',
      duration: 10,
      product_breakdown: { title: 'COST ANATOMY', product: 'Chocolate fruit bar', callouts: [{ label: 'Fresh fruit', detail: 'Grade-A, cut and dried', value: '₹18', x: 30, y: 35 }, { label: 'Chocolate coat', detail: 'Compound, 2 mm', value: '₹32', x: 65, y: 30 }, { label: 'Packaging', detail: 'Insulated sleeve + tray', value: '₹12', x: 50, y: 78 }] },
    },
  },
  {
    id: 'evidence_board',
    label: 'Evidence board',
    hint: 'Pinned cards of proof, labelled by strength',
    description: 'A board of up to six pinned cards, each tagged VERIFIED, REPORTED, ANALYSIS or CLAIM with its source. Shows how strong each piece of evidence is.',
    category: 'process',
    defaultAnim: 'pop',
    defaultTransition: 'fade',
    transitions: ['fade', 'cut', 'zoom'],
    role: 'reveal',
    isNew: true,
    text: 'optional',
    data: newData(
      'evidence_board',
      o('Evidence board', {
        title: s('Eyebrow above the board', { max: 40 }),
        items: a(
          'Pinned cards',
          o('Card', {
            label: s('The finding', { req: true, max: 50 }),
            detail: s('One line of context', { max: 120 }),
            kind: e('How strong the evidence is.', ['verified', 'reported', 'analysis', 'claim'], 'analysis', { labels: { verified: 'VERIFIED', reported: 'REPORTED', analysis: 'ANALYSIS', claim: 'CLAIM' } }),
            source: s('Where it comes from', { max: 60 }),
          }),
          { req: true, min: 1, max: 6, addLabel: 'Add card' },
        ),
      }),
    ),
    reveal: (sc) => LAYOUT_REVEAL.evidence_board(sc),
    example: {
      text: 'Claim aur proof ke beech ka gap dekho.',
      onScreen: 'WHAT WE CAN ACTUALLY PROVE',
      type: 'reveal',
      visual: 'evidence_board',
      animation: 'pop',
      duration: 10,
      evidence_board: {
        title: 'CLAIM VS PROOF',
        items: [
          { label: '₹2–3 lakh a month', detail: 'No sales data shown', kind: 'claim', source: 'Creator reel' },
          { label: 'Company registered 2021', detail: 'Active, small paid-up capital', kind: 'verified', source: 'MCA filing' },
          { label: '12 million views', detail: 'Views are not revenue', kind: 'reported', source: 'Instagram' },
          { label: 'Margin looks under 20%', detail: 'Based on my unit-economics estimate', kind: 'analysis', source: 'My analysis' },
        ],
      },
    },
  },
  {
    id: 'rating',
    label: 'Rating',
    hint: 'One score with stars or a meter',
    description: 'A single headline score (counts up) shown as stars or a meter, with a one-line verdict and optional sub-scores.',
    category: 'compare',
    defaultAnim: 'number_counter',
    defaultTransition: 'zoom',
    transitions: ['zoom', 'fade', 'cut'],
    role: 'verdict',
    isNew: true,
    text: 'optional',
    data: newData(
      'rating',
      o('Rating', {
        title: s('Eyebrow above the score', { max: 40 }),
        subject: s('What is being rated', { max: 40 }),
        score: n('The score', { req: true, min: 0 }),
        max: n('Top of the scale (3–10)', { int: true, min: 3, max: 10, def: 10 }),
        verdict: s('One-line takeaway under the score', { max: 80 }),
        style: e('stars = five stars, meter = a segmented bar.', ['stars', 'meter'], 'stars'),
        criteria: a('Optional sub-scores, on the same scale', o('Criterion', { label: s('Criterion', { req: true, max: 28 }), score: n('Score', { req: true, min: 0, max: 10 }) }), { max: 6, addLabel: 'Add criterion' }),
      }),
    ),
    check: (c, add) => {
      const d = c.data;
      if (d && d.score > d.max) add('warn', `score (${d.score}) is above max (${d.max}); it will be capped.`, 'rating.score');
    },
    reveal: (sc) => LAYOUT_REVEAL.rating(sc),
    example: {
      text: 'Meri rating: 6 out of 10.',
      onScreen: 'A decent idea with weak margins.',
      type: 'verdict',
      visual: 'rating',
      animation: 'number_counter',
      duration: 8,
      rating: { title: 'FEASIBILITY', subject: 'Frozen fruit bars in India', score: 6, max: 10, verdict: 'Possible — if you fix the cold chain.', style: 'stars', criteria: [{ label: 'Demand', score: 7 }, { label: 'Margins', score: 4 }, { label: 'Ease of start', score: 6 }] },
    },
  },
  {
    id: 'before_after',
    label: 'Before / after',
    hint: 'Two states and the change between them',
    description: 'A muted BEFORE panel above a highlighted AFTER panel with the change in between. Press-to-reveal shows the before first, then the after.',
    category: 'compare',
    defaultAnim: 'wipe_compare',
    defaultTransition: 'wipe',
    transitions: ['wipe', 'fade', 'slide', 'cut'],
    role: 'comparison',
    isNew: true,
    text: 'optional',
    data: newData(
      'before_after',
      o('Before / after', {
        title: s('Eyebrow above the panels', { max: 40 }),
        beforeLabel: s('Heading of the first panel', { def: 'BEFORE', max: 20 }),
        beforeValue: s('The big value of the first panel', { req: true, max: 24 }),
        beforeDetail: s('Smaller line under it', { max: 90 }),
        afterLabel: s('Heading of the second panel', { def: 'AFTER', max: 20 }),
        afterValue: s('The big value of the second panel', { req: true, max: 24 }),
        afterDetail: s('Smaller line under it', { max: 90 }),
        change: s('The change between them, e.g. −62% or +₹40', { max: 16 }),
        tone: tone(),
      }),
    ),
    reveal: (sc) => LAYOUT_REVEAL.before_after(sc),
    example: {
      text: 'Pehle margin ₹62 tha. Delivery aur ads ke baad sirf ₹2.',
      onScreen: 'WHAT SURVIVES',
      type: 'comparison',
      visual: 'before_after',
      animation: 'wipe_compare',
      duration: 8,
      before_after: { title: 'PROFIT PER PACK', beforeLabel: 'ON PAPER', beforeValue: '₹62', beforeDetail: 'Price minus production cost', afterLabel: 'IN REALITY', afterValue: '₹2', afterDetail: 'After delivery, ads and returns', change: '−97%', tone: 'bad' },
    },
  },
];

/* ====================================================================== */

/** Display order: by category, existing layouts first inside each. */
import { CATEGORIES } from './def';
const ALL = [...LEGACY, ...NEW];
export const LAYOUT_LIST: LayoutDef[] = CATEGORIES.flatMap((c) => ALL.filter((l) => l.category === c.id));
export const LAYOUTS = Object.fromEntries(ALL.map((l) => [l.id, l])) as Record<VisualType, LayoutDef>;
export const LAYOUT_IDS = ALL.map((l) => l.id);
export const NEW_LAYOUT_IDS = NEW.map((l) => l.id) as NewLayoutId[];

/** Coerced, render-ready data of one of the 14 new layouts (defaults filled, empty rows dropped, lists capped). */
export function layoutData<K extends NewLayoutId>(scene: Scene, id: K): LayoutDataMap[K] {
  return coerce(LAYOUTS[id].data!.schema, scene.layoutData?.[id], { ids: 'index', render: true }) as LayoutDataMap[K];
}

/** An empty, editable value for a new layout (arrays start with their minimum number of blank rows). */
export function blankLayoutData<K extends NewLayoutId>(id: K): LayoutDataMap[K] {
  return blank(LAYOUTS[id].data!.schema) as LayoutDataMap[K];
}

/** The example's own data, normalised, with fresh ids — used by "Load example data" and the gallery. */
export function exampleLayoutData<K extends NewLayoutId>(id: K): LayoutDataMap[K] {
  const def = LAYOUTS[id];
  return coerce(def.data!.schema, def.example[def.data!.key]) as LayoutDataMap[K];
}

/** How many items each new layout can reveal one by one. Must match what the renderer draws. */
const count = (v: unknown[] | undefined) => v?.length ?? 0;
const LAYOUT_REVEAL: Record<'process_flow' | 'funnel' | 'flywheel' | 'pros_cons' | 'matrix' | 'cost_stack' | 'decision_tree' | 'risk_matrix' | 'product_breakdown' | 'evidence_board' | 'rating' | 'before_after', (sc: Scene) => number> = {
  process_flow: (sc) => count(layoutData(sc, 'process_flow').steps),
  funnel: (sc) => count(layoutData(sc, 'funnel').stages),
  flywheel: (sc) => count(layoutData(sc, 'flywheel').nodes),
  pros_cons: (sc) => {
    const d = layoutData(sc, 'pros_cons');
    return count(d.pros) + count(d.cons);
  },
  matrix: (sc) => count(layoutData(sc, 'matrix').items),
  cost_stack: (sc) => count(layoutData(sc, 'cost_stack').items),
  decision_tree: (sc) => count(layoutData(sc, 'decision_tree').branches),
  risk_matrix: (sc) => count(layoutData(sc, 'risk_matrix').risks),
  product_breakdown: (sc) => count(layoutData(sc, 'product_breakdown').callouts),
  evidence_board: (sc) => count(layoutData(sc, 'evidence_board').items),
  rating: (sc) => count(layoutData(sc, 'rating').criteria),
  before_after: () => 2,
};
