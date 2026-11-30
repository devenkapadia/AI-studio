# Layout reference

> Generated from `src/lib/layouts/registry.ts` by `node scripts/run.mjs gen-layout-docs`. Do not edit by hand.

The studio has **30 layouts** (16 original, 14 added by the Visual Engine Upgrade). Every layout renders on the fixed 1080×1920 canvas inside the safe area (84 px sides, 210 px top, 400 px bottom).

## How scene data is written

A scene in script JSON has the common fields `text`, `onScreen`, `type`, `visual`, `animation`, `transition`, `duration`, `highlights`, `source`, `manualReveal`, plus **one data object named after the layout** where the layout needs structured data (for example `"funnel": { ... }`).

- Validation is advisory. It reports problems on import and in the editor but never blocks an import or rewrites your data.
- Property names accept camelCase or snake_case. A list of simple items accepts bare strings.
- Layouts in the gallery (`/layouts`) can be previewed live with the example below.

## Index

| Layout | `visual` | Category | Default animation | Default transition | Data object |
|---|---|---|---|---|---|
| Face camera | `face_camera` | On camera | Fade & slide | fade | none |
| Face camera + text | `face_camera_overlay` | On camera | Fade & slide | fade | none |
| Animated text | `animated_text` | Text & statements | Word-by-word reveal | fade | none |
| Instagram claim | `claim` | Text & statements | Fade & slide | fade | `claim` |
| Headline **(new)** | `headline` | Text & statements | Word-by-word reveal | zoom | `headline` |
| Quote **(new)** | `quote` | Text & statements | Documentary fade | fade | `quote` |
| Product image | `product_image` | Media & places | Zoom-in | fade | none |
| Screenshot | `screenshot` | Media & places | Documentary fade | fade | none |
| Full-screen video | `full_video` | Media & places | Documentary fade | fade | none |
| Split screen | `split_screen` | Media & places | Split-screen reveal | fade | none |
| Location map | `map` | Media & places | Fade & slide | fade | `map` |
| Product breakdown **(new)** | `product_breakdown` | Media & places | Pop-in | zoom | `product_breakdown` |
| Big number | `big_number` | Numbers & money | Number counter | fade | `bigNumber` (required) |
| Graph | `graph` | Numbers & money | Graph animation | fade | `graph` (required) |
| Financial calculation | `financial` | Numbers & money | Graph animation | fade | `finance` (required) |
| Funnel **(new)** | `funnel` | Numbers & money | Sequence (step by step) | wipe | `funnel` |
| Cost stack **(new)** | `cost_stack` | Numbers & money | Stack build | wipe | `cost_stack` |
| Comparison | `comparison` | Compare & decide | Animated comparison | fade | `comparison` (required) |
| Verdict / scorecard | `verdict` | Compare & decide | Zoom-in | fade | `scorecard` |
| Pros & cons **(new)** | `pros_cons` | Compare & decide | Side-by-side sweep | slide | `pros_cons` |
| 2×2 matrix **(new)** | `matrix` | Compare & decide | Pop-in | fade | `matrix` |
| Decision tree **(new)** | `decision_tree` | Compare & decide | Sequence (step by step) | slide | `decision_tree` |
| Risk matrix **(new)** | `risk_matrix` | Compare & decide | Pop-in | zoom | `risk_matrix` |
| Rating **(new)** | `rating` | Compare & decide | Number counter | zoom | `rating` |
| Before / after **(new)** | `before_after` | Compare & decide | Side-by-side sweep | wipe | `before_after` |
| Timeline | `timeline` | Process, story & proof | Timeline animation | fade | `timeline` (required) |
| List / factors | `list` | Process, story & proof | Fade & slide | fade | `list` (required) |
| Process flow **(new)** | `process_flow` | Process, story & proof | Sequence (step by step) | slide | `process_flow` |
| Flywheel **(new)** | `flywheel` | Process, story & proof | Radial spin-in | zoom | `flywheel` |
| Evidence board **(new)** | `evidence_board` | Process, story & proof | Pop-in | fade | `evidence_board` |

## On camera

### Face camera (`face_camera`)

A framing guide for you speaking straight to the lens. Nothing is drawn over your footage; the visual direction is shown as a prompt.

- **Default animation:** Fade & slide (`fade_slide`)
- **Transitions:** default `fade`; suits `fade`, `cut`
- **Manual reveal:** not applicable
- **Scene text:** not used

No structured data object.

Example:

```json
{
  "text": "Pehle ye video dekho. Sirf ₹50,000 lagao aur lakhon kamao!",
  "type": "hook",
  "visual": "face_camera",
  "duration": 4,
  "direction": "Look into the lens. Slightly sarcastic expression."
}
```

### Face camera + text (`face_camera_overlay`)

You on camera with a caption bar over the lower third. Uses the scene’s on-screen text (or the spoken line if that is empty).

- **Default animation:** Fade & slide (`fade_slide`)
- **Transitions:** default `fade`; suits `fade`, `cut`, `slide`
- **Manual reveal:** not applicable
- **Scene text:** required

No structured data object.

Example:

```json
{
  "text": "Instagram pe ye business 2 minute ka lagta hai. Lekin asli game suno.",
  "onScreen": "THE REEL VS THE REALITY",
  "type": "reveal",
  "visual": "face_camera_overlay",
  "animation": "keyword_highlight",
  "highlights": [
    "REALITY"
  ],
  "duration": 5
}
```

## Text & statements

### Animated text (`animated_text`)

Large typography on the series backdrop. The workhorse for hooks and questions; pick word-by-word, typewriter or keyword highlight.

- **Default animation:** Word-by-word reveal (`word_reveal`)
- **Transitions:** default `fade`; suits `fade`, `cut`, `zoom`, `wipe`
- **Manual reveal:** not applicable
- **Scene text:** required

No structured data object.

Example:

```json
{
  "text": "But will Indian customers actually pay for it?",
  "type": "question",
  "visual": "animated_text",
  "animation": "typewriter",
  "highlights": [
    "actually pay"
  ],
  "duration": 4
}
```

### Instagram claim (`claim`)

The claim you are checking, shown as a social-media card with a CLAIMED stamp. The claim text is the scene’s on-screen text.

- **Default animation:** Fade & slide (`fade_slide`)
- **Transitions:** default `fade`; suits `fade`, `slide`, `zoom`
- **Manual reveal:** not applicable
- **Scene text:** required

Data object `claim`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `handle` | text |  | Account name on the card. default "@viral.business" |
| `platform` | text |  | Platform name under the handle. default "Instagram" |
| `stat` | text |  | Stat line at the bottom (views, likes, “UNVERIFIED”) |

Example:

```json
{
  "text": "Sirf ₹50,000 lagao, business shuru karo aur mahine ke ₹2–3 lakh kamao!",
  "onScreen": "INVEST ₹50K. EARN ₹2–3 LAKHS?",
  "type": "claim",
  "visual": "claim",
  "animation": "fade_slide",
  "highlights": [
    "₹50K",
    "₹2–3"
  ],
  "source": "UNVERIFIED — viral earnings claim",
  "duration": 6,
  "claim": {
    "handle": "@viral.business",
    "platform": "Instagram",
    "stat": "UNVERIFIED INCOME CLAIM"
  }
}
```

### Headline (`headline`) - new

A huge headline with a small kicker above and a sub-headline below. For hooks, chapter titles and the one line you want remembered.

- **Default animation:** Word-by-word reveal (`word_reveal`)
- **Transitions:** default `zoom`; suits `zoom`, `cut`, `fade`, `wipe`
- **Manual reveal:** not applicable
- **Scene text:** optional

Data object `headline`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `kicker` | text |  | Small line above the headline. ≤ 40 chars recommended |
| `headline` | text |  | The headline. Empty = the scene’s on-screen text.. ≤ 90 chars recommended |
| `subhead` | text |  | Smaller line under the headline. ≤ 160 chars recommended |
| `align` | one of |  | Text alignment.. left \| center; default left |
| `tone` | one of |  | Colour of the accent: neutral = series colour, good = green, bad = red, warn = yellow.. neutral \| good \| bad \| warn; default neutral |

Example:

```json
{
  "text": "Ye business sunne mein easy lagta hai. Lekin hai nahi.",
  "type": "hook",
  "visual": "headline",
  "animation": "word_reveal",
  "highlights": [
    "nahi"
  ],
  "duration": 5,
  "headline": {
    "kicker": "REALITY CHECK",
    "headline": "Looks easy. Is not.",
    "subhead": "What the viral reel does not show you.",
    "align": "left",
    "tone": "neutral"
  }
}
```

### Quote (`quote`) - new

A pull-quote with a large quotation mark and who said it. Use it for founders, customers, reviews or the claim in someone else’s words.

- **Default animation:** Documentary fade (`documentary_fade`)
- **Transitions:** default `fade`; suits `fade`, `zoom`, `cut`
- **Manual reveal:** not applicable
- **Scene text:** optional

Data object `quote`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `quote` | text |  | The words. Empty = the scene’s on-screen text.. ≤ 240 chars recommended |
| `author` | text |  | Who said it. ≤ 40 chars recommended |
| `role` | text |  | Their role or context. ≤ 60 chars recommended |
| `source` | text |  | Where it comes from (shown small). ≤ 60 chars recommended |
| `tone` | one of |  | Colour of the accent: neutral = series colour, good = green, bad = red, warn = yellow.. neutral \| good \| bad \| warn; default neutral |

Example:

```json
{
  "text": "Founder ne khud kaha tha.",
  "type": "reveal",
  "visual": "quote",
  "animation": "documentary_fade",
  "duration": 7,
  "quote": {
    "quote": "We sold out in a day. Then we realised we were losing money on every box.",
    "author": "Co-founder",
    "role": "Frozen dessert startup",
    "source": "Podcast interview, 2023",
    "tone": "neutral"
  }
}
```

## Media & places

### Product image (`product_image`)

One hero image with a slow zoom and a caption underneath. Attach the image in the editor; a placeholder shows until you do.

- **Default animation:** Zoom-in (`zoom_in`)
- **Transitions:** default `fade`; suits `fade`, `zoom`, `cut`
- **Manual reveal:** not applicable
- **Scene text:** optional
- **Media:** needs an image or video attached

No structured data object.

Example:

```json
{
  "text": "Ye hai wo product jo viral hua.",
  "onScreen": "THE VIRAL PRODUCT",
  "type": "explanation",
  "visual": "product_image",
  "animation": "zoom_in",
  "duration": 5
}
```

### Screenshot (`screenshot`)

A screenshot in a browser-style frame with a caption. Use it as on-screen proof of a claim, a price page or a post.

- **Default animation:** Documentary fade (`documentary_fade`)
- **Transitions:** default `fade`; suits `fade`, `slide`, `cut`
- **Manual reveal:** not applicable
- **Scene text:** optional
- **Media:** needs an image or video attached

No structured data object.

Example:

```json
{
  "text": "Creator ke page pe ye claim hai.",
  "onScreen": "THE ORIGINAL POST",
  "type": "claim",
  "visual": "screenshot",
  "duration": 5,
  "source": "Instagram, public post"
}
```

### Full-screen video (`full_video`)

Full-bleed video or image with a gradient and a caption near the bottom. For b-roll and clips.

- **Default animation:** Documentary fade (`documentary_fade`)
- **Transitions:** default `fade`; suits `fade`, `cut`, `zoom`
- **Manual reveal:** not applicable
- **Scene text:** optional
- **Media:** needs an image or video attached

No structured data object.

Example:

```json
{
  "text": "Ye footage dekho — ice cream pighal gayi.",
  "onScreen": "MELTED IN TRANSIT",
  "type": "explanation",
  "visual": "full_video",
  "duration": 5
}
```

### Split screen (`split_screen`)

Two images stacked top and bottom, sliding in from opposite edges, with a caption over the seam.

- **Default animation:** Split-screen reveal (`split_reveal`)
- **Transitions:** default `fade`; suits `fade`, `wipe`, `cut`
- **Manual reveal:** not applicable
- **Scene text:** optional
- **Media:** needs an image or video attached

No structured data object.

Example:

```json
{
  "text": "Instagram pe aisa dikhta hai, reality mein aisa.",
  "onScreen": "EXPECTATION vs REALITY",
  "type": "comparison",
  "visual": "split_screen",
  "animation": "split_reveal",
  "duration": 5
}
```

### Location map (`map`)

A stylised neighbourhood map with a target pin and competitor / supplier pins that drop in. Not a real map — a location graphic.

- **Default animation:** Fade & slide (`fade_slide`)
- **Transitions:** default `fade`; suits `fade`, `zoom`, `cut`
- **Manual reveal:** not applicable
- **Scene text:** optional

Data object `map`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `area` | text |  | Neighbourhood, shown huge. ≤ 24 chars recommended |
| `city` | text |  | City, shown small under the area. ≤ 24 chars recommended |
| `note` | text |  | Eyebrow text above the map. ≤ 30 chars recommended |
| `pins` | list |  | Other places to pin. ≤ 6 recommended |
| `pins[].label` | text | yes | Pin label. ≤ 24 chars recommended |
| `pins[].kind` | one of |  | Pin colour.. target \| competitor \| supplier; default competitor |

Example:

```json
{
  "text": "Indiranagar mein already teen competitors hain.",
  "onScreen": "Crowded already.",
  "type": "explanation",
  "visual": "map",
  "animation": "fade_slide",
  "duration": 6,
  "map": {
    "area": "Indiranagar",
    "city": "Bengaluru",
    "note": "TARGET LOCATION",
    "pins": [
      {
        "label": "Cafe A",
        "kind": "competitor"
      },
      {
        "label": "Cafe B",
        "kind": "competitor"
      },
      {
        "label": "Cold storage",
        "kind": "supplier"
      }
    ]
  }
}
```

### Product breakdown (`product_breakdown`) - new

Your product image with numbered pins placed on it (x, y in %) and a list of what each pin means, with an optional figure per callout.

- **Default animation:** Pop-in (`pop`)
- **Transitions:** default `zoom`; suits `zoom`, `fade`, `cut`
- **Manual reveal:** supported
- **Scene text:** optional
- **Media:** needs an image or video attached

Data object `product_breakdown`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `title` | text |  | Eyebrow above the image. ≤ 40 chars recommended |
| `product` | text |  | Product name (shown if no image is attached). ≤ 40 chars recommended |
| `callouts` | list | yes | Callouts, in order. min 1; max 5 |
| `callouts[].label` | text | yes | What this part is. ≤ 30 chars recommended |
| `callouts[].detail` | text |  | Short explanation. ≤ 70 chars recommended |
| `callouts[].value` | text |  | Optional figure shown on the right, e.g. ₹18. ≤ 16 chars recommended |
| `callouts[].x` | number |  | Pin position from the left, 0–100. 0–100; default 50 |
| `callouts[].y` | number |  | Pin position from the top, 0–100. 0–100; default 50 |

Example:

```json
{
  "text": "Is ek bar mein ₹88 kaise lagte hain, dekho.",
  "onScreen": "ANATOMY OF A ₹199 BAR",
  "type": "explanation",
  "visual": "product_breakdown",
  "animation": "pop",
  "duration": 10,
  "product_breakdown": {
    "title": "COST ANATOMY",
    "product": "Chocolate fruit bar",
    "callouts": [
      {
        "label": "Fresh fruit",
        "detail": "Grade-A, cut and dried",
        "value": "₹18",
        "x": 30,
        "y": 35
      },
      {
        "label": "Chocolate coat",
        "detail": "Compound, 2 mm",
        "value": "₹32",
        "x": 65,
        "y": 30
      },
      {
        "label": "Packaging",
        "detail": "Insulated sleeve + tray",
        "value": "₹12",
        "x": 50,
        "y": 78
      }
    ]
  }
}
```

## Numbers & money

### Big number (`big_number`)

A single figure that counts up, with a label above and a sub-label below. Use it for the number the whole scene is about.

- **Default animation:** Number counter (`number_counter`)
- **Transitions:** default `fade`; suits `fade`, `zoom`, `cut`
- **Manual reveal:** not applicable
- **Scene text:** optional

Data object `bigNumber` (required):

| Field | Type | Required | Notes |
|---|---|---|---|
| `prefix` | text |  | Text before the number, e.g. ₹ |
| `value` | number | yes | The figure that counts up to |
| `suffix` | text |  | Text after the number, e.g. L, Cr, % |
| `decimals` | integer |  | Decimal places to show. 0–3; default 0 |
| `label` | text |  | Small label above the number. ≤ 40 chars recommended |
| `sublabel` | text |  | Line under the number. ≤ 90 chars recommended |
| `tone` | one of |  | neutral = series colour, bad = red, good = green.. neutral \| bad \| good; default neutral |

Example:

```json
{
  "text": "₹199 ka product bechne ka matlab ₹199 profit nahi hota!",
  "onScreen": "₹199 SALE ≠ ₹199 PROFIT",
  "type": "hook",
  "visual": "big_number",
  "animation": "number_counter",
  "highlights": [
    "profit"
  ],
  "duration": 5,
  "bigNumber": {
    "prefix": "₹",
    "value": 199,
    "suffix": "",
    "decimals": 0,
    "label": "SELLING PRICE",
    "sublabel": "That is revenue. Not profit.",
    "tone": "bad"
  }
}
```

### Graph (`graph`)

A bar, horizontal-bar or line chart that animates in. Values are plain numbers; use prefix and unit for ₹ and %.

- **Default animation:** Graph animation (`graph`)
- **Transitions:** default `fade`; suits `fade`, `wipe`, `cut`
- **Manual reveal:** not applicable
- **Scene text:** optional

Data object `graph` (required):

| Field | Type | Required | Notes |
|---|---|---|---|
| `kind` | one of |  | Chart type.. bar \| hbar \| line; default bar |
| `title` | text |  | Heading above the chart. ≤ 40 chars recommended |
| `prefix` | text |  | Before every value, e.g. ₹ |
| `unit` | text |  | After every value, e.g. %, L |
| `items` | list | yes | Data points. min 2; ≤ 7 recommended |
| `items[].label` | text | yes | Axis label. ≤ 20 chars recommended |
| `items[].value` | number | yes | Value (a plain number) |

Example:

```json
{
  "text": "Teen saal mein sales kaise badhi.",
  "onScreen": "REVENUE GROWTH",
  "type": "data",
  "visual": "graph",
  "animation": "graph",
  "duration": 8,
  "graph": {
    "kind": "bar",
    "title": "REVENUE (₹ LAKH)",
    "prefix": "₹",
    "unit": "L",
    "items": [
      {
        "label": "2022",
        "value": 12
      },
      {
        "label": "2023",
        "value": 31
      },
      {
        "label": "2024",
        "value": 58
      }
    ]
  }
}
```

### Financial calculation (`financial`)

One of nine finance graphics (unit economics, break-even, margin, scenarios…) computed live from a few inputs. Which inputs matter depends on `kind`.

- **Default animation:** Graph animation (`graph`)
- **Transitions:** default `fade`; suits `fade`, `wipe`, `cut`
- **Manual reveal:** not applicable
- **Scene text:** optional

Data object `finance` (required):

| Field | Type | Required | Notes |
|---|---|---|---|
| `kind` | one of |  | Which calculation to draw. Decides which other fields are used.. investment \| unit_economics \| price_vs_cost \| gross_margin \| opex \| revenue_profit \| break_even \| sales_target \| scenarios; default break_even |
| `title` | text |  | Heading; defaults to the name of the calculation. ≤ 40 chars recommended |
| `price` | number |  | Selling price per unit (₹). 0– |
| `variableCost` | number |  | Variable cost per unit (₹). 0– |
| `fixedCost` | number |  | Fixed cost per month (₹). 0– |
| `targetProfit` | number |  | Monthly profit target (₹). 0– |
| `items` | list |  | Cost / volume items — meaning depends on kind. ≤ 7 recommended |
| `items[].label` | text | yes | Item name. ≤ 28 chars recommended |
| `items[].value` | number | yes | Amount or units |
| `isEstimate` | true/false |  | Show the ESTIMATE tag. default true |
| `note` | text |  | Footnote next to the tag. default "Estimates based on my assumptions." |

Example:

```json
{
  "text": "Chalo ek pack lete hain. Production cost estimate: ₹88.",
  "onScreen": "PRODUCTION COST PER PACK",
  "type": "data",
  "visual": "financial",
  "animation": "graph",
  "source": "ESTIMATE — illustrative costs, not supplier quotations",
  "duration": 12,
  "finance": {
    "kind": "unit_economics",
    "title": "PRODUCTION COST PER PACK",
    "price": 190,
    "items": [
      {
        "label": "Fruit",
        "value": 18
      },
      {
        "label": "Chocolate",
        "value": 32
      },
      {
        "label": "Packaging",
        "value": 12
      },
      {
        "label": "Labour / wastage",
        "value": 26
      }
    ],
    "isEstimate": true,
    "note": "Illustrative estimates, not supplier quotations."
  }
}
```

### Funnel (`funnel`) - new

A funnel of two to six stages sized by value, with the percentage lost between stages. Reach → clicks → orders → repeat buyers.

- **Default animation:** Sequence (step by step) (`sequence`)
- **Transitions:** default `wipe`; suits `wipe`, `fade`, `slide`, `cut`
- **Manual reveal:** supported
- **Scene text:** optional

Data object `funnel`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `title` | text |  | Eyebrow above the funnel. ≤ 40 chars recommended |
| `prefix` | text |  | Before every value, e.g. ₹. ≤ 3 chars recommended |
| `unit` | text |  | After every value, e.g. %, K. ≤ 4 chars recommended |
| `showDropOff` | true/false |  | Show the % lost between stages. default true |
| `stages` | list | yes | Stages, widest first. min 2; max 6 |
| `stages[].label` | text | yes | Stage name. ≤ 28 chars recommended |
| `stages[].value` | number | yes | How many reach this stage. 0– |
| `stages[].note` | text |  | Optional small note. ≤ 40 chars recommended |

Example:

```json
{
  "text": "10,000 log dekhte hain, sirf 40 order karte hain.",
  "onScreen": "WHERE THE CUSTOMERS GO",
  "type": "data",
  "visual": "funnel",
  "animation": "sequence",
  "duration": 9,
  "funnel": {
    "title": "REEL TO REPEAT BUYER",
    "prefix": "",
    "unit": "",
    "showDropOff": true,
    "stages": [
      {
        "label": "Views",
        "value": 10000
      },
      {
        "label": "Profile visits",
        "value": 900
      },
      {
        "label": "First orders",
        "value": 40
      },
      {
        "label": "Repeat buyers",
        "value": 6,
        "note": "after 30 days"
      }
    ]
  }
}
```

### Cost stack (`cost_stack`) - new

A tall bar that builds cost by cost, with the total on top and an optional line for the selling price showing what is left over (or the loss).

- **Default animation:** Stack build (`stack`)
- **Transitions:** default `wipe`; suits `wipe`, `fade`, `cut`
- **Manual reveal:** supported
- **Scene text:** optional

Data object `cost_stack`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `title` | text |  | Eyebrow above the bar. ≤ 40 chars recommended |
| `prefix` | text |  | Before every value. default "₹"; ≤ 3 chars recommended |
| `unit` | text |  | After every value, e.g. /pack. ≤ 6 chars recommended |
| `totalLabel` | text |  | Label for the total. default "TOTAL COST"; ≤ 24 chars recommended |
| `price` | number |  | Selling price. 0 = no price line.. 0–; default 0 |
| `priceLabel` | text |  | Label for the price line. default "SELLING PRICE"; ≤ 24 chars recommended |
| `items` | list | yes | Costs, bottom to top. min 2; max 7 |
| `items[].label` | text | yes | Cost name. ≤ 28 chars recommended |
| `items[].value` | number | yes | Amount. 0– |

Example:

```json
{
  "text": "₹199 mein se kitna bachta hai? Chalo stack karte hain.",
  "onScreen": "WHERE THE ₹199 GOES",
  "type": "data",
  "visual": "cost_stack",
  "animation": "stack",
  "duration": 11,
  "cost_stack": {
    "title": "PER PACK",
    "prefix": "₹",
    "unit": "",
    "totalLabel": "TOTAL COST",
    "price": 199,
    "priceLabel": "SELLING PRICE",
    "items": [
      {
        "label": "Fruit",
        "value": 18
      },
      {
        "label": "Chocolate",
        "value": 32
      },
      {
        "label": "Packaging",
        "value": 12
      },
      {
        "label": "Delivery",
        "value": 25
      },
      {
        "label": "Ads",
        "value": 20
      },
      {
        "label": "Labour + waste",
        "value": 30
      }
    ]
  }
}
```

## Compare & decide

### Comparison (`comparison`)

Two columns with titled rows that appear one at a time. Reality vs expectation, product A vs product B.

- **Default animation:** Animated comparison (`comparison`)
- **Transitions:** default `fade`; suits `fade`, `slide`, `wipe`
- **Manual reveal:** not applicable
- **Scene text:** optional

Data object `comparison` (required):

| Field | Type | Required | Notes |
|---|---|---|---|
| `leftTitle` | text |  | Heading of the left column. default "EXPECTATION"; ≤ 24 chars recommended |
| `rightTitle` | text |  | Heading of the right column. default "REALITY"; ≤ 24 chars recommended |
| `rows` | list | yes | Rows, top to bottom. ≤ 6 recommended |
| `rows[].label` | text |  | Small caption above the row. ≤ 30 chars recommended |
| `rows[].left` | text |  | Left cell. ≤ 40 chars recommended |
| `rows[].right` | text |  | Right cell. ≤ 40 chars recommended |

Example:

```json
{
  "text": "Fruit bar aur kaju katli ka farak dekho.",
  "onScreen": "PROBLEM 3: INDIAN MARKET",
  "type": "explanation",
  "visual": "comparison",
  "animation": "comparison",
  "duration": 10,
  "comparison": {
    "leftTitle": "₹300 FRUIT BAR",
    "rightTitle": "KAJU KATLI BOX",
    "rows": [
      {
        "label": "Gifting",
        "left": "New, unproven",
        "right": "Familiar, trusted"
      },
      {
        "label": "Festive season",
        "left": "Not yet a habit",
        "right": "The default"
      }
    ]
  }
}
```

### Verdict / scorecard (`verdict`)

The conclusion: a big verdict stamp (works / it depends / does not work) with an optional scorecard of 0–10 bars beneath it.

- **Default animation:** Zoom-in (`zoom_in`)
- **Transitions:** default `fade`; suits `fade`, `zoom`, `cut`
- **Manual reveal:** not applicable
- **Scene text:** optional

Data object `scorecard`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `title` | text |  | Eyebrow above the verdict. default "VERDICT"; ≤ 30 chars recommended |
| `verdict` | one of |  | Stamp colour and default wording. Empty = no stamp unless verdictLabel is set.. "" \| go \| maybe \| nogo; default "" |
| `verdictLabel` | text |  | Custom stamp text, e.g. NOT FOR BEGINNERS. ≤ 24 chars recommended |
| `items` | list |  | Criteria scored 0–10. ≤ 6 recommended |
| `items[].label` | text | yes | Criterion. ≤ 30 chars recommended |
| `items[].score` | number | yes | Score out of 10. 0–10 |

Example:

```json
{
  "text": "Toh verdict kya hai? Ye ek maybe hai.",
  "onScreen": "Possible — but only with the right numbers.",
  "type": "verdict",
  "visual": "verdict",
  "animation": "zoom_in",
  "duration": 10,
  "scorecard": {
    "title": "FEASIBILITY",
    "verdict": "maybe",
    "verdictLabel": "",
    "items": [
      {
        "label": "Demand",
        "score": 7
      },
      {
        "label": "Margins",
        "score": 4
      },
      {
        "label": "Execution",
        "score": 5
      }
    ]
  }
}
```

### Pros & cons (`pros_cons`) - new

A green PROS panel and a red CONS panel stacked on the 9:16 screen; items arrive from opposite sides.

- **Default animation:** Side-by-side sweep (`wipe_compare`)
- **Transitions:** default `slide`; suits `slide`, `fade`, `wipe`, `cut`
- **Manual reveal:** supported
- **Scene text:** optional

Data object `pros_cons`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `title` | text |  | Eyebrow above the panels. ≤ 40 chars recommended |
| `prosTitle` | text |  | Heading of the green panel. default "PROS"; ≤ 16 chars recommended |
| `consTitle` | text |  | Heading of the red panel. default "CONS"; ≤ 16 chars recommended |
| `pros` | list | yes | Positives. min 1; max 5; a bare string means { text } |
| `pros[].text` | text | yes | The point. ≤ 70 chars recommended |
| `cons` | list | yes | Negatives. min 1; max 5; a bare string means { text } |
| `cons[].text` | text | yes | The point. ≤ 70 chars recommended |

Example:

```json
{
  "text": "Cloud kitchen ke fayde bhi hain aur nuksan bhi.",
  "onScreen": "CLOUD KITCHEN: WORTH IT?",
  "type": "comparison",
  "visual": "pros_cons",
  "animation": "wipe_compare",
  "duration": 10,
  "pros_cons": {
    "title": "",
    "prosTitle": "PROS",
    "consTitle": "CONS",
    "pros": [
      "No rent for a shop front",
      "Start with one kitchen",
      "Data on every order"
    ],
    "cons": [
      "Aggregators take 25–30%",
      "No walk-in customers",
      "Reviews decide everything"
    ]
  }
}
```

### 2×2 matrix (`matrix`) - new

A two-by-two grid with labelled axes and quadrants; each item is a dot placed by x and y (0–100). Effort vs impact, price vs quality.

- **Default animation:** Pop-in (`pop`)
- **Transitions:** default `fade`; suits `fade`, `zoom`, `cut`
- **Manual reveal:** supported
- **Scene text:** optional

Data object `matrix`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `title` | text |  | Eyebrow above the matrix. ≤ 40 chars recommended |
| `xLow` | text |  | Label at the left end of the horizontal axis. default "LOW"; ≤ 18 chars recommended |
| `xHigh` | text |  | Label at the right end of the horizontal axis. default "HIGH"; ≤ 18 chars recommended |
| `yLow` | text |  | Label at the bottom of the vertical axis. default "LOW"; ≤ 18 chars recommended |
| `yHigh` | text |  | Label at the top of the vertical axis. default "HIGH"; ≤ 18 chars recommended |
| `quadrants` | object |  | Optional quadrant names |
| `quadrants.topLeft` | text |  | Top-left. ≤ 20 chars recommended |
| `quadrants.topRight` | text |  | Top-right. ≤ 20 chars recommended |
| `quadrants.bottomLeft` | text |  | Bottom-left. ≤ 20 chars recommended |
| `quadrants.bottomRight` | text |  | Bottom-right. ≤ 20 chars recommended |
| `items` | list | yes | Dots. min 1; max 8 |
| `items[].label` | text | yes | Dot label. ≤ 24 chars recommended |
| `items[].x` | number | yes | Horizontal position, 0 (left) – 100 (right). 0–100; default 50 |
| `items[].y` | number | yes | Vertical position, 0 (bottom) – 100 (top). 0–100; default 50 |
| `items[].tone` | one of |  | Colour of the accent: neutral = series colour, good = green, bad = red, warn = yellow.. neutral \| good \| bad \| warn; default neutral |

Example:

```json
{
  "text": "Kaunsa idea try karna chahiye? Easy aur high-profit wala.",
  "onScreen": "WHICH IDEA FIRST?",
  "type": "comparison",
  "visual": "matrix",
  "animation": "pop",
  "duration": 9,
  "matrix": {
    "title": "EFFORT VS PROFIT",
    "xLow": "EASY",
    "xHigh": "HARD",
    "yLow": "LOW PROFIT",
    "yHigh": "HIGH PROFIT",
    "quadrants": {
      "topLeft": "DO FIRST",
      "topRight": "BIG BET",
      "bottomLeft": "FILLER",
      "bottomRight": "AVOID"
    },
    "items": [
      {
        "label": "Gift boxes",
        "x": 25,
        "y": 78,
        "tone": "good"
      },
      {
        "label": "Home delivery",
        "x": 40,
        "y": 45,
        "tone": "neutral"
      },
      {
        "label": "Own factory",
        "x": 85,
        "y": 70,
        "tone": "warn"
      },
      {
        "label": "Retail shelf",
        "x": 75,
        "y": 20,
        "tone": "bad"
      }
    ]
  }
}
```

### Decision tree (`decision_tree`) - new

A root question with two or three answers, each leading to an outcome or to a follow-up question with its own answers.

- **Default animation:** Sequence (step by step) (`sequence`)
- **Transitions:** default `slide`; suits `slide`, `fade`, `wipe`, `cut`
- **Manual reveal:** supported
- **Scene text:** optional

Data object `decision_tree`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `question` | text | yes | The question at the top. ≤ 120 chars recommended |
| `branches` | list | yes | Answers to the question. min 2; max 3 |
| `branches[].label` | text | yes | The answer, e.g. YES / NO. ≤ 20 chars recommended |
| `branches[].outcome` | text | yes | What it leads to (a result, or a follow-up question when children are given). ≤ 64 chars recommended |
| `branches[].tone` | one of |  | Colour of the accent: neutral = series colour, good = green, bad = red, warn = yellow.. neutral \| good \| bad \| warn; default neutral |
| `branches[].children` | list |  | Answers to the follow-up question. max 2 |
| `branches[].children[].label` | text | yes | The answer. ≤ 20 chars recommended |
| `branches[].children[].outcome` | text | yes | What it leads to. ≤ 50 chars recommended |
| `branches[].children[].tone` | one of |  | Colour of the accent: neutral = series colour, good = green, bad = red, warn = yellow.. neutral \| good \| bad \| warn; default neutral |

Example:

```json
{
  "text": "Pehle ye decide karo — freezer hai ya nahi.",
  "onScreen": "SHOULD YOU START?",
  "type": "explanation",
  "visual": "decision_tree",
  "animation": "sequence",
  "duration": 11,
  "decision_tree": {
    "question": "Do you already have a freezer and a fruit supplier?",
    "branches": [
      {
        "label": "YES",
        "outcome": "Can you sell 50 packs a week?",
        "tone": "neutral",
        "children": [
          {
            "label": "YES",
            "outcome": "Run a 4-week pilot",
            "tone": "good"
          },
          {
            "label": "NO",
            "outcome": "Fix demand first",
            "tone": "warn"
          }
        ]
      },
      {
        "label": "NO",
        "outcome": "Do not invest yet. Test demand with pre-orders.",
        "tone": "bad"
      }
    ]
  }
}
```

### Risk matrix (`risk_matrix`) - new

A 5×5 heat grid (likelihood across, impact up) with numbered risk dots and a legend underneath.

- **Default animation:** Pop-in (`pop`)
- **Transitions:** default `zoom`; suits `zoom`, `fade`, `cut`
- **Manual reveal:** supported
- **Scene text:** optional

Data object `risk_matrix`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `title` | text |  | Eyebrow above the grid. ≤ 40 chars recommended |
| `likelihoodLabel` | text |  | Label of the horizontal axis. default "LIKELIHOOD"; ≤ 20 chars recommended |
| `impactLabel` | text |  | Label of the vertical axis. default "IMPACT"; ≤ 20 chars recommended |
| `risks` | list | yes | Risks. min 1; max 6 |
| `risks[].label` | text | yes | Risk name. ≤ 40 chars recommended |
| `risks[].likelihood` | integer | yes | 1 (rare) – 5 (almost certain). 1–5; default 3 |
| `risks[].impact` | integer | yes | 1 (minor) – 5 (severe). 1–5; default 3 |

Example:

```json
{
  "text": "Sabse bada risk cold chain hai, uske baad demand.",
  "onScreen": "WHAT COULD GO WRONG",
  "type": "explanation",
  "visual": "risk_matrix",
  "animation": "pop",
  "duration": 10,
  "risk_matrix": {
    "title": "RISK MAP",
    "likelihoodLabel": "LIKELIHOOD",
    "impactLabel": "IMPACT",
    "risks": [
      {
        "label": "Product melts in transit",
        "likelihood": 4,
        "impact": 5
      },
      {
        "label": "Demand is seasonal",
        "likelihood": 3,
        "impact": 4
      },
      {
        "label": "Recipe copied",
        "likelihood": 5,
        "impact": 2
      },
      {
        "label": "Licence delay",
        "likelihood": 2,
        "impact": 3
      }
    ]
  }
}
```

### Rating (`rating`) - new

A single headline score (counts up) shown as stars or a meter, with a one-line verdict and optional sub-scores.

- **Default animation:** Number counter (`number_counter`)
- **Transitions:** default `zoom`; suits `zoom`, `fade`, `cut`
- **Manual reveal:** supported
- **Scene text:** optional

Data object `rating`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `title` | text |  | Eyebrow above the score. ≤ 40 chars recommended |
| `subject` | text |  | What is being rated. ≤ 40 chars recommended |
| `score` | number | yes | The score. 0– |
| `max` | integer |  | Top of the scale (3–10). 3–10; default 10 |
| `verdict` | text |  | One-line takeaway under the score. ≤ 80 chars recommended |
| `style` | one of |  | stars = five stars, meter = a segmented bar.. stars \| meter; default stars |
| `criteria` | list |  | Optional sub-scores, on the same scale. max 6 |
| `criteria[].label` | text | yes | Criterion. ≤ 28 chars recommended |
| `criteria[].score` | number | yes | Score. 0–10 |

Example:

```json
{
  "text": "Meri rating: 6 out of 10.",
  "onScreen": "A decent idea with weak margins.",
  "type": "verdict",
  "visual": "rating",
  "animation": "number_counter",
  "duration": 8,
  "rating": {
    "title": "FEASIBILITY",
    "subject": "Frozen fruit bars in India",
    "score": 6,
    "max": 10,
    "verdict": "Possible — if you fix the cold chain.",
    "style": "stars",
    "criteria": [
      {
        "label": "Demand",
        "score": 7
      },
      {
        "label": "Margins",
        "score": 4
      },
      {
        "label": "Ease of start",
        "score": 6
      }
    ]
  }
}
```

### Before / after (`before_after`) - new

A muted BEFORE panel above a highlighted AFTER panel with the change in between. Press-to-reveal shows the before first, then the after.

- **Default animation:** Side-by-side sweep (`wipe_compare`)
- **Transitions:** default `wipe`; suits `wipe`, `fade`, `slide`, `cut`
- **Manual reveal:** supported
- **Scene text:** optional

Data object `before_after`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `title` | text |  | Eyebrow above the panels. ≤ 40 chars recommended |
| `beforeLabel` | text |  | Heading of the first panel. default "BEFORE"; ≤ 20 chars recommended |
| `beforeValue` | text | yes | The big value of the first panel. ≤ 24 chars recommended |
| `beforeDetail` | text |  | Smaller line under it. ≤ 90 chars recommended |
| `afterLabel` | text |  | Heading of the second panel. default "AFTER"; ≤ 20 chars recommended |
| `afterValue` | text | yes | The big value of the second panel. ≤ 24 chars recommended |
| `afterDetail` | text |  | Smaller line under it. ≤ 90 chars recommended |
| `change` | text |  | The change between them, e.g. −62% or +₹40. ≤ 16 chars recommended |
| `tone` | one of |  | Colour of the accent: neutral = series colour, good = green, bad = red, warn = yellow.. neutral \| good \| bad \| warn; default neutral |

Example:

```json
{
  "text": "Pehle margin ₹62 tha. Delivery aur ads ke baad sirf ₹2.",
  "onScreen": "WHAT SURVIVES",
  "type": "comparison",
  "visual": "before_after",
  "animation": "wipe_compare",
  "duration": 8,
  "before_after": {
    "title": "PROFIT PER PACK",
    "beforeLabel": "ON PAPER",
    "beforeValue": "₹62",
    "beforeDetail": "Price minus production cost",
    "afterLabel": "IN REALITY",
    "afterValue": "₹2",
    "afterDetail": "After delivery, ads and returns",
    "change": "−97%",
    "tone": "bad"
  }
}
```

## Process, story & proof

### Timeline (`timeline`)

A vertical timeline that draws itself as events appear. Each event has a date, a title and an optional detail line.

- **Default animation:** Timeline animation (`timeline`)
- **Transitions:** default `fade`; suits `fade`, `slide`, `wipe`
- **Manual reveal:** not applicable
- **Scene text:** optional

Data object `timeline` (required):

| Field | Type | Required | Notes |
|---|---|---|---|
| `(root)` | list | yes | Events, oldest first. min 2; ≤ 5 recommended |
| `[].date` | text |  | Date or period, e.g. “Mar 2021”. ≤ 20 chars recommended |
| `[].title` | text |  | What happened. ≤ 50 chars recommended |
| `[].detail` | text |  | Optional extra line. ≤ 90 chars recommended |

Example:

```json
{
  "text": "Company ka safar teen saal mein.",
  "onScreen": "HOW IT UNFOLDED",
  "type": "explanation",
  "visual": "timeline",
  "animation": "timeline",
  "duration": 10,
  "timeline": [
    {
      "date": "Mar 2021",
      "title": "Founded",
      "detail": "Two founders, ₹5 lakh"
    },
    {
      "date": "Jan 2023",
      "title": "Viral reel",
      "detail": "12 million views in a week"
    },
    {
      "date": "Dec 2023",
      "title": "Shut down",
      "detail": "Cold-chain costs ate the margin"
    }
  ]
}
```

### List / factors (`list`)

Points that slide in one by one, numbered, ticked, crossed or bulleted. The classic “3 problems” scene.

- **Default animation:** Fade & slide (`fade_slide`)
- **Transitions:** default `fade`; suits `fade`, `slide`, `cut`
- **Manual reveal:** not applicable
- **Scene text:** optional

Data object `list` (required):

| Field | Type | Required | Notes |
|---|---|---|---|
| `style` | one of |  | Marker style.. numbered \| check \| cross \| dots; default numbered |
| `title` | text |  | Small heading above the list. ≤ 40 chars recommended |
| `items` | list | yes | Points. ≤ 5 recommended; a bare string means { text } |
| `items[].text` | text | yes | The point. ≤ 60 chars recommended |
| `items[].detail` | text |  | Optional smaller line under it. ≤ 90 chars recommended |

Example:

```json
{
  "text": "Teen major problems hain.",
  "onScreen": "3 PROBLEMS YOU NEED TO SOLVE",
  "type": "explanation",
  "visual": "list",
  "animation": "fade_slide",
  "highlights": [
    "3 PROBLEMS"
  ],
  "duration": 6,
  "manualReveal": true,
  "list": {
    "style": "numbered",
    "title": "REALITY CHECK",
    "items": [
      {
        "text": "Cold chain",
        "detail": "Melts before it arrives"
      },
      {
        "text": "Recipe",
        "detail": "Nothing a competitor cannot copy"
      },
      "Indian market"
    ]
  }
}
```

### Process flow (`process_flow`) - new

Two to six steps connected by arrows that draw in one after another. How an order gets from the kitchen to the customer.

- **Default animation:** Sequence (step by step) (`sequence`)
- **Transitions:** default `slide`; suits `slide`, `fade`, `wipe`, `cut`
- **Manual reveal:** supported
- **Scene text:** optional

Data object `process_flow`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `title` | text |  | Eyebrow above the flow. ≤ 40 chars recommended |
| `showNumbers` | true/false |  | Number the steps. default true |
| `steps` | list | yes | Steps, in order. min 2; max 6; a bare string means { label } |
| `steps[].label` | text | yes | Step name. ≤ 40 chars recommended |
| `steps[].detail` | text |  | One short line. ≤ 90 chars recommended |

Example:

```json
{
  "text": "Product freezer se customer tak kaise pahunchta hai.",
  "onScreen": "FROM FREEZER TO DOORSTEP",
  "type": "explanation",
  "visual": "process_flow",
  "animation": "sequence",
  "duration": 10,
  "process_flow": {
    "title": "THE JOURNEY",
    "showNumbers": true,
    "steps": [
      {
        "label": "Freeze",
        "detail": "At −18°C in the home freezer"
      },
      {
        "label": "Pack",
        "detail": "Insulated box + gel packs"
      },
      {
        "label": "Deliver",
        "detail": "Rider picks up within 10 minutes"
      },
      "Customer"
    ]
  }
}
```

### Flywheel (`flywheel`) - new

Three to six nodes on a circle joined by arrows, with a label in the centre. For growth loops and vicious circles.

- **Default animation:** Radial spin-in (`radial`)
- **Transitions:** default `zoom`; suits `zoom`, `fade`, `cut`
- **Manual reveal:** supported
- **Scene text:** optional

Data object `flywheel`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `title` | text |  | Eyebrow above the wheel. ≤ 40 chars recommended |
| `center` | text |  | Text in the middle of the loop. ≤ 24 chars recommended |
| `nodes` | list | yes | Nodes, clockwise from the top. min 3; max 6; a bare string means { label } |
| `nodes[].label` | text | yes | Node name. ≤ 24 chars recommended |

Example:

```json
{
  "text": "Ek baar ye chal pada toh khud badhta hai.",
  "onScreen": "THE LOOP",
  "type": "explanation",
  "visual": "flywheel",
  "animation": "radial",
  "duration": 9,
  "flywheel": {
    "title": "WHY IT COMPOUNDS",
    "center": "GROWTH",
    "nodes": [
      "Lower price",
      "More customers",
      "Bigger orders",
      "Better supplier rates"
    ]
  }
}
```

### Evidence board (`evidence_board`) - new

A board of up to six pinned cards, each tagged VERIFIED, REPORTED, ANALYSIS or CLAIM with its source. Shows how strong each piece of evidence is.

- **Default animation:** Pop-in (`pop`)
- **Transitions:** default `fade`; suits `fade`, `cut`, `zoom`
- **Manual reveal:** supported
- **Scene text:** optional

Data object `evidence_board`:

| Field | Type | Required | Notes |
|---|---|---|---|
| `title` | text |  | Eyebrow above the board. ≤ 40 chars recommended |
| `items` | list | yes | Pinned cards. min 1; max 6 |
| `items[].label` | text | yes | The finding. ≤ 50 chars recommended |
| `items[].detail` | text |  | One line of context. ≤ 120 chars recommended |
| `items[].kind` | one of |  | How strong the evidence is.. verified \| reported \| analysis \| claim; default analysis |
| `items[].source` | text |  | Where it comes from. ≤ 60 chars recommended |

Example:

```json
{
  "text": "Claim aur proof ke beech ka gap dekho.",
  "onScreen": "WHAT WE CAN ACTUALLY PROVE",
  "type": "reveal",
  "visual": "evidence_board",
  "animation": "pop",
  "duration": 10,
  "evidence_board": {
    "title": "CLAIM VS PROOF",
    "items": [
      {
        "label": "₹2–3 lakh a month",
        "detail": "No sales data shown",
        "kind": "claim",
        "source": "Creator reel"
      },
      {
        "label": "Company registered 2021",
        "detail": "Active, small paid-up capital",
        "kind": "verified",
        "source": "MCA filing"
      },
      {
        "label": "12 million views",
        "detail": "Views are not revenue",
        "kind": "reported",
        "source": "Instagram"
      },
      {
        "label": "Margin looks under 20%",
        "detail": "Based on my unit-economics estimate",
        "kind": "analysis",
        "source": "My analysis"
      }
    ]
  }
}
```
