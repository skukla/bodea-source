# Guided Selling Luxe

## Overview

`guided-selling-luxe` is the flagship Bodea guided-selling advisor for server racks,
network enclosures, and adjacent infrastructure categories.

It is schema-driven, persona-scored, and visually premium by default:

- cinematic intro state
- 5-step guided decision flow
- weighted persona scoring with tie-break rules
- inline ranked results
- live product hydration via the product-discovery `search()` API

## Authoring

The block uses a DA key-value model.

| Key | Required | Default | Description |
| --- | --- | --- | --- |
| `schema-url` | Yes | `/data/guided-selling/bodea-rack-finder.json` | Relative JSON schema path for hero copy, questions, personas, and result modules |
| `eyebrow-text` | No | `Bodea Rack Finder` | Small label used while the experience is loading or when schema hero copy omits an eyebrow |
| `title` | No | built-in title | Loading/fallback title |
| `subtitle` | No | built-in subtitle | Loading/fallback subtitle |
| `primary-cta-label` | No | `Start the rack finder` | Loading/fallback primary CTA label |
| `secondary-cta-label` | No | `Talk to a Bodea specialist` | Loading/fallback secondary CTA label |
| `secondary-cta-href` | No | `/contact` | Loading/fallback consult destination |
| `stage-eyebrow` | No | `Rack theatre` | Small label on the panel with the cabinet drawing, beside the intro |
| `stage-title` | No | `Cinematic rack planning` | Title on that panel |
| `stage-body` | No | `A premium advisor built for teams choosing among server racks, enclosures, cooling, and cable-management add-ons.` | Text on that panel |
| `stage-tags` | No | `Server racks, Network enclosures, Power and cooling` | Tags on that panel, separated by commas, up to three |
| `loading-text` | No | `Loading the Bodea rack finder experience...` | Shown while the questions load |
| `compare-cta-label` | No | `Compare all server racks` | First button on the results |
| `consult-cta-label` | No | `Talk to a Bodea specialist` | Second button on the results |
| `related-title` | No | `Round out the solution across the Bodea catalog` | Heading above the related categories on the results |
| `error-eyebrow` | No | `Rack finder unavailable` | Small label when the questions cannot load |
| `error-text` | No | the reason, with the schema's address | Sentence shown when the questions cannot load |
| `error-cta-label` | No | `Browse server racks` | Button when the questions cannot load |
| `error-cta-href` | No | `/server-racks?sort=position_DESC` | Where that button goes |
| `theme` | No | `emerald` | Accent palette (`emerald`, `gold`) |

Write each text cell as one paragraph of plain text: a link in a cell is read as its address, and
paragraphs are joined with a comma.

## Schema Contract

**Required.** `rankPersonas` dereferences these directly, so the block throws at the
results step without them:

- `personaOrder[]` — persona ids, in scoring order; `answers[].weights` keys are looked
  up against this list. **Every persona in `personas[]` must appear here**, or scoring
  throws on the one that is missing (measured: dropping an id gives
  `TypeError: Cannot read properties of undefined (reading 'total')`). A surplus id that
  has no matching persona is harmless.
- `personas[]` and `personas[].collection`
- `questions[]`, `questions[].answers[]`, `questions[].answers[].weights`
- `tieBreakerOrder[]` — question ids, consulted in order when totals tie

Optional:

- `id`, `version`, `theme`, `contactHref`, `compareHref`, `hero`
- `crossCategoryModules[]`
- `media` objects on hero, questions, personas, and modules

### Product hydration

`collection.search` and each cross-category module accept `categoryPath[]` and/or
`skus[]`. Both are matched against Adobe Commerce natively — `categoryPath` takes the
**full** path (`products/racks`, not `racks`), and a `visibility` filter is always
appended. Point these at categories that actually exist, or the result tiles render
empty: the block cannot tell a wrong path from an empty one.

## Runtime Behavior

1. Loads the linked schema file.
2. Restores session state from `sessionStorage` when available.
3. Scores all chosen answers against fixed personas.
4. Breaks ties using the configured question order, then persona schema order.
5. Renders a hero collection, two alternates, and adjacent category modules.
6. Hydrates live product cards for result modules using `search()` with a non-PLP scope.

## Analytics

The block emits these events when data layers are present:

- `quiz_start`
- `quiz_step_view`
- `quiz_answer_select`
- `quiz_complete`
- `quiz_result_view`
- `quiz_result_click`
- `quiz_restart`

Each payload includes `persona_id`, `persona_rankings`, and `collection_targets`.
