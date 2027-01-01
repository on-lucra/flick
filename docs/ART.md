# Artwork

The [dark ink](brand/flick.svg) and [light ink](brand/flick-light.svg) wordmarks use hand-drawn paths based on an original ImageGen concept. The Fieldnotes panorama is an original ImageGen illustration.

## Workbench icons

The [workbench sprite](../packages/dev/src/preview/relative.svg) uses the filled variant from Relative Design at `c51711d`. Run `node scripts/workbench-icons.mjs /path/to/relative-design` with a built checkout to refresh it. The sprite belongs to the preview shell. Applications supply their own icons.

## Wordmark prompt

Design a single typographic wordmark logo for 'flick', the name written EXACTLY as flick in lowercase f l i c k — exactly five letters. A straightforward beautiful professional lowercase modern grotesk wordmark in solid charcoal near-black #181918. Short, very bold, chunky Swiss style, taut and optically kerned. Straight upright letterforms, flat bottoms, compact width, a short round graceful f hook, clean circular c, legible k, slight softening of the outlines. The only distinctive flourish is the tiny tittle, the dot above the i alone, replaced by a small vermilion orange #FF4A17 rounded square tilted clockwise about 15 degrees like one small card in mid-flick. This orange tittle is the same visual weight as the other stems, slightly above the i. The stem of the i is solid near-black, all the other letters are solid near-black. Minimal, timeless. NO extra dot after the k. No punctuation at all. No graphic icon to either side. No 3D, shadow, shine, glow, gradient, mockup, stage, border, background, subtitle, tagline, texture, other text, annotations, contrast outlines or additional elements. Flat crisp vector graphic in exactly TWO solid colors. Horizontal landscape layout. Center the horizontal wordmark tightly cropped with a thin even empty safety margin all around it. Fully transparent background, no white backing.

## [Alpine lake](../examples/fieldnotes/src/alpine.webp)

Use case: illustration-story. Produce original wide editorial artwork for a field guide called Fieldnotes, to live as a cropped hero illustration inside a polished example application for the Flick design system. A vintage alpine naturalist's panoramic screen print. One arresting dark spruce on the far right and its taller, cropped companions, a foreground outcropping with a few tiny vermilion alpine flowers, a jade lake curling in from the bottom left, layered pine-green ridges, a broad rugged snow-striped alpine peak just right of center, a small burnt-orange sun in a pale cream sky near the left third. High contrast bold gouache silhouettes, expressive cut paper forms, a little dry ink texture and visible flecks, crisp mid-century Swiss travel poster sensibility with a contemporary palette, sage, inky spruce, jade and ivory. Intentional negative space. Image runs edge to edge without a border, fairly flat, confidently drawn and unmistakable at small sizes. Compose for an extra-wide horizontal banner, ensure ridge lines, sun and distant treeline stay near the middle horizontal band if cropped. No writing, no titles, no stamps, no words, no UI, no people, no lettering, no mockups or objects outside the landscape.

## Allo

Ledger, Hello, Fieldnotes and Wallet use [Allo Variable Friendly](https://allo.joshpuckett.me/) by Josh Puckett. The [font license](../examples/fonts/OFL.txt) includes both his notice and the Inter Project Authors' notice.

The [1.2.5 archive](https://allo.joshpuckett.me/downloads/Allo-1.2.5.zip) contains the Friendly variable face. Flick uses a local Latin subset with weights 100–900, optical size 18, tabular figures and localized punctuation. Arabic uses installed system fonts. Changing `theme.font` leaves the examples independent of any remote font service.

To reproduce the subset with FontTools and Brotli, start in the folder containing the original WOFF2.

```sh
pyftsubset AlloVariableFriendly.woff2 --flavor=woff2 --output-file=AlloVariableFriendly-sm.woff2 \
  --unicodes="U+0020-00FF,U+0131,U+0152-0153,U+0178,U+0300-036F,U+2000-206F,U+20A0-20CF,U+2190-2199,U+2212,U+2713" \
  --layout-features="calt,clig,kern,liga,locl,mark,mkmk,tnum,zero,ss01,ss02" \
  --name-IDs="*" --name-languages="*" --no-hinting
fonttools varLib.instancer AlloVariableFriendly-sm.woff2 opsz=18 -o Allo.woff2
```

| Asset | SHA-256 |
| --- | --- |
| Upstream archive | `301c3bb758b13d5c4f1031a8f41642d2cd3132ec10540f6df68cc80afa5eb5a5` |
| [Example WOFF2](../examples/fonts/Allo.woff2) | `207d6679260fe6f38efaf30a42f84a1946abedfabbb6bea5449ffe601336e092` |

## How it works

The [editable diagram](images/flow.svg) uses example glyphs and the local Allo subset. The [README version](images/flow.png) preserves the lettering on GitHub.

## Invoice comparison

The [comparison](images/comparison.png) shows two live renders of [Ledger’s email template](../examples/ledger/src/catalog-editor.ts). The three orange marks use the positions of elements flagged in the [rendered check](rendering.md#invoice-comparison). The [glyphs](../examples/ui/src/icons.ts) belong to the example kit.
