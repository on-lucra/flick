# Type, icons and optical alignment

> Historical design document. The [current package boundaries](DELIVERY.md#what-ships) supersede the original UI library and starter decisions.

This [amendment](EXTENSION.md) follows the owner's visual references. [Jelly](https://madeofjelly.com/) pairs a quiet canvas with strong lettering, soft controls and expressive icons. [Allo](https://allo.joshpuckett.me/) uses large, closely spaced words with varied weights and color. Borrow that restraint and energy. Draw original symbols. Keep the small Flick wordmark and short copy.

## 1. Project defaults

- Keep `theme.font` and `theme.display`. Add `theme.mono`, an optional `theme.typography` object and `theme.controlShape`. Default to pill actions. Fields, selects, search, segmented choices and tabs share the project's field radius. A project can choose rounded actions instead. Retain useful multiline fields, focus rings and hit areas.
- Give the existing scale named sizes for caption, label, body, title and display. Add poster for short expressive headlines. Define the base sizes in logical pixels, generate rem, and allow a constrained ascending set of overrides. Let a project set normal, label and display weights. Use the same tokens for body copy, fields, actions, headers, labels, amounts, tables, status, dialogs and navigation.
- Let `Text` use the configured mono family. Let a `Heading` take an optional visual size independent of its semantic level. Preserve copy rules and default output. Avoid new competing text components, numeric style props and per-use fonts.
- Add a small matched set of color swatches for decorative icons and large lettering. Provide project overrides in both palettes. Keep semantic state and ordinary text on their contrast-checked roles. Use large colored text only with sufficient contrast. Decorative icons need no role in understanding a control.
- Include the [Allo font](https://github.com/joshpuckett/allo) as an optional local CSS import, under its bundled SIL Open Font License. Use one small variable-weight web subset with punctuation, currency signs, French and tabular figures. Pin its provenance, transformation and bytes. Load it in the examples, starter, mocks and workbench. A library import alone requests no font. Use a local fallback for Arabic. Keep the library independent of the font and provide fallbacks. Project fonts work through ordinary local font faces and family stacks.

## 2. One icon path

- Add `Icon` to `@flick/ui` with typed glyph data. Use it for named imports from `@flick/ui/icons` and for an app's own glyphs. Draw a small family of original rounded line and solid symbols. Reuse them in all three examples, the starter and the gallery. Keep illustrations, brand marks and data graphics distinct.
- Use fixed view boxes, current color, size tokens and optional contrast details. Every icon is explicitly decorative or has a nonempty label. Buttons own their accessible name. A directional arrow can mirror in RTL. A clock or identified brand keeps its orientation.
- Model alignment on the actual ink. Center each glyph's visual mass in its square, including subtle corrections for angled arrows, right-heavy symbols and asymmetric outlines. Keep these adjustments in the glyph definition, in view-box units. Align inline icons with the surrounding capitals. Keep the icon wrapper, baseline and focus target stable. Check the first and last letters, leading and trailing space around curved controls, the perceived center of grouped labels, badge ink, avatars and numeral columns. Correct the glyph or the shared component. Avoid page-by-page pixel nudges.
- Allow short, interruptible press and state feedback. Honor both system and project reduced motion. Avoid autoplay, perpetual bounce, canvas libraries, global listeners and mandatory client code.
- Extend the discoverable component guides, typed exports, package checks, generated schema, CLI, editor and rendered copy checks. Check meaningful labels on `Icon`. Direct use of a raw icon in a canonical action slot should get a precise remedy where the syntax is unambiguous. Keep legitimate illustrations and external components legal. Maintain a project-level escape with a recorded reason.

## 3. Use the language

1. **Ledger.** Use rounded type, a compact playful symbol, a clear amount, bright original recipient marks, quiet rails and soft capsule controls. Make the transfer flow feel crafted. Retain the same data, filters, approval, focus handling, all cases and the preferred panel. Target the earlier CSS reduction through shared components.
2. **Fieldnotes.** Keep the hand-illustrated mountain scene and all working notebook states. Pair expressive display lettering and nature symbols with a spacious, minimal header, tactile save controls and legible writing. Give it a distinct voice.
3. **Hello.** Create a small local greeting composer as the clearest demonstration of both references. Lead with one oversized typographic composition, intentional bursts of color and playful, optically centered symbols. Let the reader choose a phrase, symbol or language and see a real change. Keep controls compact and purposeful. No accounts or network. Include real editable and alternate language cases. Add this independent consumer to the existing scope and size checks.
4. **Starter and previews.** Show the icon and typography conventions in generated examples with zero custom CSS. Apply the spacing principles to the preview chrome and gallery. Preserve existing imports, language, currency, keyboard behavior and component ownership.

## 4. Acceptance

- Inspect actual screenshots at desktop and narrow sizes in both schemes. Look at ink centers and negative space in icon buttons, icon/text pairs, large titles, segmented choices, selects, amounts and rows. Check enlarged text, long translations, focus, RTL and the same controls without optional fonts. Optical judgment remains a human check.
- Check that a one-button app imports no icon data, optional font or locale helpers. Measure the individual cost of a single glyph, the opt-in font asset and generated styles. Stay within the 5 KiB Button and 12 KiB stylesheet caps. Aim for under 100 KiB for the optional font. Report the effect of the additional features on the earlier CSS target.
- Recheck strict source rules, package installation, exports, generated-project types, rendering, affected scope, two compiler versions and unchanged production boundaries. Record measured costs, source acknowledgments and remaining limits. Keep the no-unit-suite and no-browser-test-framework requirements.

## Review decisions

- Keep optical corrections with their glyph or shared control. Use cap/em sizing and progressive `text-box` trimming where it improves single-line Latin ink. Keep regular line layout for multiline or complex scripts. Require token references for governed type sizes, weights and families. Guard explicit margin, position and transform nudges on private control and icon selectors. Include a dedicated `Hello/optics` case with center guides, alongside manual visual inspection. No assertion can guarantee what looks centered to every person.
- Type Button and IconButton icon slots to the shared Icon result. Keep custom paths possible through the same type. Remove raw placeholder icons from examples and guides. Update the command examples and ensure the editor shares the same diagnostics.
- Keep three type weights, the constrained scale, mono family and two control shapes. Add no configuration for per-icon tweaks. Place those in glyph definitions.
- The official 1.2.5 archive includes no Reserved Font Name declaration. Retain the copyright and OFL in the packed folder. Include French punctuation and spacing. Match a Latin fallback to Allo's metrics. Use system Arabic faces explicitly and avoid applying Latin trimming there. Verify glyph availability, the font import, and its absence from a plain button in the shipped package.


## Preview navigation

The owner likes the examples and wants a better sidebar. Keep each screen intact. Change the frame around it.

- Group cases by screen. Show readable labels with a small shared glyph and a softer selected row. Support an optional `navigation` record beside `previews`. Keep the Effect identifier stable for URLs, scripts and search. Cases without metadata need no edits.
- Let people collapse a group or put the sidebar away. Preserve the running view as the board resizes. Keep search, key commands, narrow-screen navigation, focus return and visible selection in forced colors.
- Use one type family and a quiet toolbar. Align glyphs, labels and controls by eye. Check both color schemes, a short list, multiple groups, the phone drawer, keyboard navigation and long labels. Keep case metadata out of the app bundle.


## One colorful design

The annotated Ledger screenshot supersedes the earlier treatments for forms and panels.

- Use the same inset fill for fields, segmented choices and tabs. Remove idle borders and hover borders from text inputs, search, selects and text areas. Keep error text, clear keyboard focus, distinguishable choices and high-contrast support.
- Lead the transfer inspector with the selected recipient and amount. Keep the details, memo and action on one surface with no separate bands. Make the hierarchy work at the 948 × 658 viewport in the screenshot, compact widths and large text.
- Use the expressive rounded typography, bright marks and quiet backgrounds throughout. Keep functional cases and project configuration. Retire alternate showcase skins.

## Reusable safeguards

The next review targets hierarchy, control edges and compact layouts throughout Flick. Prefer shared defaults over app styling. The inspector, editor, gallery, starter and unconstrained downstream project all need to work.

- Use compact page titles, smaller section titles and calm labels. Keep display artwork opt-in. Expose a single consistent field radius and padding rhythm across text, multiline, search and selection. Editing should grow with content where supported. Preserve required semantics, keyboard cues and text enlargement.
- Show short status text with small semantic accents. Avoid capsules around ordinary metadata. Match the visual centers of columns, icons, words and amounts. Keep outer spacing responsive and avoid a second frame on a small screen.
- Guard page overrides that undo component geometry. Flag accidentally oversized task headings and visibly divergent field styles. Use semantic roles and resolved theme tokens. Protect custom artwork, explicit display compositions, forced colors, focus and errors. Never match an example, a particular label, an app path or a specific palette.
- Check the packed consumer with both safe and rejected project overrides. Inspect real cases at narrow, medium and wide sizes, with 200% type, dark and light, and in RTL. Make evidence easy to review. No automated behavior suite.
