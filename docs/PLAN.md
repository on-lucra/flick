# Flick implementation plan

> Historical design document. The [current package boundaries](DELIVERY.md#what-ships) supersede the original UI library and starter decisions.

> Make a good interface the easiest thing to build. Give a person or an agent fast, specific feedback when a change makes it worse.

This is the build contract for the first installable release. The owner’s follow-up on first-run design, canonical components, language, currency and documentation is part of this contract through the [design amendment](EXTENSION.md) and [type and icon decisions](EXPRESSION.md). The [source notes](SOURCES.md) identify the practices behind it. The independent review and its resolutions are recorded in [REVIEW.md](REVIEW.md). Public instructions and product copy stay short. This document carries the implementation detail.

## 1. Outcomes and boundaries

**A first use should fit in one sitting.** Open an existing Effect UI project. Install the runtime, import CSS once and use a typed view function. Add development tools only when needed. Initialize a small project policy, discover a composition by intent, preview a real screen with fake services and get a source-linked correction for a bad change. Someone reviewing the result can see what the screen actually does.

| Who | Job | Evidence |
| --- | --- | --- |
| Application author | Build a dense responsive view with sensible controls and a coherent theme | A small consuming app with real messages and state |
| Maintainer | Set brand, typography, density, motion, language and enforcement once | Two unrelated projects using the same exported components |
| Agent | Discover the right building block, compose, check, correct | Examples and diagnostics in terminal and JSON |
| Reviewer | Inspect the actual states, costs and limitations | Reproducible previews, pictures, size reports and CI output |
| Library maintainer | Keep changes cheap across dependency upgrades | Isolated package entry points, exact tooling pins, real downstream builds |

### Decisions already made

- TypeScript and Effect UI are the public programming model. Adopt Effect's HTML vocabulary, messages, pure view functions, state, commands and layers.
- Give every consumer the same neutral foundation. A product can override its visual language, approved building blocks and local policy. No built-in Lucra data, services, branding or business rules.
- Ship linting early. Prefer types for invalid states, a narrow syntax rule for certain mistakes, and visible guidance for aesthetic judgment. Short copy is a product requirement.
- Keep deterministic mocks, real previews, screenshot export and rendered inspection. No unit tests, test runners, Playwright dependency, Playwright automation or replacement unit suite.
- Keep the package graph small. Use the standalone Vite, Oxlint and Oxfmt tools. Avoid a meta-package that pulls in an unused test stack. Prefer fast native TypeScript tooling and the official TypeScript compiler for release checks.
- No special language, bespoke compiler, alternate UI framework, hosted inference, research database, embedding store, design memory service, standalone Studio, visual prop editor, recording system, automatic aesthetic scoring, custom animation engine or mandatory MCP server.
- Use a new private repository. Distribution is private and tarball-only. Build installable artifacts with one checkout command and retain workflow artifacts for convenience. Set `private: true` and an explicit non-public publish registry. Never tell consumers to download a bare `@flick` name from a public registry. Install both local tarballs explicitly. Public npm publication, an open-source license, an external deployment and changes to an existing app need separate decisions.

### Release boundary

This delivery covers a usable web system, a separately compiled native example, and developer tools. Web is the reference host. The native surface is experimental until real device evidence supports specific claims. The native adapter and web layer share semantics, never fake a mobile renderer with a browser frame. The screen catalog demonstrates both practical and unusual states. The long component inventory in the original proposal is a direction for growth. Add a new public control when it eliminates duplicated decisions in a real composition.

## 2. Starting evidence and constraints

- The existing consumer uses Effect 4.2.1 with Vite 8.3.7 and TypeScript 5.9. The upstream Effect version observed during planning is 4.2.3. Effect UI is experimental even across patch releases. Pin 4.2.1 exactly across the workspace and peer contracts. Upgrade through one deliberate compatibility change at a time.
- Use `Html.H<Msg>`, `View.Children`, `UiSchema.TaggedEnum`, `Html.component` and `effect/ui/kit` rather than inventing a builder API. Preserve the caller's message type and any child service requirements. Actions send messages. Views never run mutations.
- `Case.make` and `BrowserCase.mount` exist. A supplied model replaces the result of initialization, including initial commands. Mount completion can precede service completion. A visually plausible case alone cannot prove that users can reach it.
- Keep a fixture state distinct from a working journey. At least one example must reach its alternate states through actual controls. Keep data local. Never provide a real account service to a mock.
- Performance numbers below are initial engineering budgets. Record observations separately. A local result cannot establish remote CI latency or cross-device performance.

## 3. Package boundaries

| Directory | Responsibility | Runtime dependencies |
| --- | --- | --- |
| `packages/ui` | Theme types, tokens, layout, controls, compositions and motion | Effect as a peer. Native spike isolated in a separate consuming example |
| `packages/dev` | CLI, guard rules, config parsing, discovery, case browser, mock scaffolding, capture | Node tools, Vite peer, Effect peer and runtime theme entry. The UI never imports dev |
| `examples/ledger` | Dense finance and operations workflow using fictional data | Public UI entry and project theme |
| `examples/fieldnotes` | Editorial or outdoor project with a distinct visual grammar | Same public UI entry and a different project theme |
| `scripts` | Repository-only checks, cost reporting and delivery | Absent from consumer bundles |
| `docs` | Plan, decisions, usage, diagrams and actual preview images | Static |

- Root workspace uses pnpm, a lockfile, ESM and strict TypeScript. CI pins a supported Node version and pnpm. Resolve tools locally. No global installation for users.
- Build conventional ES modules plus type declarations. Use explicit export maps. Preserve tree shaking and CSS side effects. Provide a narrow button entry where useful for measuring one control. Separate development imports, host-specific code and heavyweight overlays.
- `@flick/ui` includes ordinary web components and shared contracts. `@flick/ui/styles.css` is imported once. `@flick/ui/theme` exposes the theme contract and defaults. The experimental native helpers live in `examples/native`. Require real device evidence before exposing a native runtime entry.
- `@flick/dev` provides the `flick` binary and a documented Oxlint plugin entry. It imports preview and inspection machinery lazily. A changed-source lint should never initialize Vite or a browser.
- Development code may import production code. The reverse edge is forbidden. No fixture discovery in production modules. No import-time network or file access from UI. No hard-coded monorepo paths in shipped files.
- Use the packed distribution for the final consumer exercise. Resolve its own public imports and assets outside the workspace. Include generated styles and their references in the package. Resolve consumer Effect as a peer to avoid duplicate runtimes.

## 4. Capability and compatibility gate

1. Confirm that a typed view helper composes inside a real `Html.component` without forced casts or lost message types.
2. Check controlled inputs and a kit button against the installed Effect version. Check a stateful kit interaction such as a dialog for focus and dismissal semantics.
3. Exercise the upstream workbench before selecting a thin local shell. Ensure a named Case can be mounted in a real document, reset and remounted cleanly. Confirm a local layer can provide a service without real credentials.
4. Build a production consumer. Enumerate included modules. Detect unexpected UI devtools, mock data, fixtures, native bindings or CLI dependencies by module identity. Inspect actual output bytes.
5. Compile the optional native import separately with the corresponding Effect Native vocabulary. Record what was type-checked and what was rendered. Never infer platform parity.
6. Build downstream apps against exact Effect 4.2.1. Check emitted declarations with both the current compiler and the consumer TypeScript generation before release. Record later Effect patches as separate upgrade work.
7. Keep technical adjustments in a decision log with the failure, evidence, resolution and implication. No silent deviations from the reviewed product scope.

## 5. Design language

### Token graph

Use internal scales for neutral, accent and semantic colors, typography, spacing, control height, radius, elevation, layer and motion. Named semantic roles resolve to real values. Components reference roles. App code chooses intent.

| Category | Exposed decisions | Default behavior |
| --- | --- | --- |
| Color | canvas, surface, inset, text, muted, line, accent, on-accent, danger, positive, warning, focus | Paired foregrounds and backgrounds for light and dark |
| Typography | body and display family, heading, body, label, small, metric | System fonts by default, tabular amounts, readable line heights |
| Rhythm | named gap and inset steps, density, control geometry | Logical axes, room for wrapping and zoom |
| Shape | field, control, surface, large surface | One coherent radius scale, restrained shadows |
| Motion | press, reveal, dismiss, focus and preference | Short CSS transitions, no animation-controlled state |
| Platform | pointer, hover, coarse target, safe area, contrast, direction | Presence of hover never required for an action |

### Project configuration

One declarative `flick.config.json` per consumer. `flick init` creates a small useful starting file and a local preview without replacing existing work. Supply a schema for editor completion. Resolve all paths relative to the config. Support an explicit project path for monorepos. The configuration is data and does not execute user scripts.

- Separate the project's name and brand from UI roles. Validate theme keys, color syntax, enum choices, numeric bounds, duplicate identifiers and rule levels. Reject unknown keys with the full path. Reject values that can escape CSS declarations.
- Allow per-mode palettes, typography, radius and density. Support project-specific motion preferences that can further limit motion. The user's reduced-motion preference always wins.
- `flick theme` compiles validated project values into deterministic scoped CSS. Keep light, dark and system selection. No per-render token conversion. Use CSS custom properties with defaults and document stylesheet order.
- Wrap author styles in `@layer flick`. Define the public root attributes `data-flick`, `data-flick-theme` and `data-flick-mode`. Use `fl-` classes and `--fl-` custom properties. Never add audit-only data attributes. Emit variables for a specific theme scope. A nested theme or adjacent project must not leak colors or typography across boundaries. Keep Effect’s default top-layer behavior so the active design variables and direction inherit.
- Check required color pairs in both modes at generation time. State the contrast calculation and limitations. Prefer failing unsafe text combinations to guessing a brand color. Preserve text and field state under forced colors.
- Consumer policy can set lint severity, scanning roots, copy budgets, custom component metadata, precise exceptions and optional preview patterns. Keep product-specific copy and references out of the reusable library.
- Keep the defaults useful with no config for an ordinary runtime import. Importing two appearances should never require changing the library source.

### Presentation constraints

1. Every control exposes a visible focus indicator. Keyboard, touch and pointer access use the same semantic element. Use native browser behavior or a kit control.
2. Layout primitives handle intrinsic shrinking, min inline size, long identifiers, wrapping and responsive reflow. Allow scoped scrolling for wide data without scrolling the whole document sideways.
3. Use logical CSS. Support RTL, safe viewport padding, high zoom, coarse pointers, system color scheme, forced colors and reduced motion. Respect text scaling. Keep state recognizable without color.
4. Use size-limited entrances and feedback transitions. An interruption must leave the model and focus correct. Restrict decorative hover motion to capable inputs. Avoid mandatory timers, heavy filters and global transitions.
5. Use no global reset on an app's unrelated DOM. Namespace classes and variables. Use component selectors that remain overridable by the documented theme.
6. Long content wraps by default. Truncation is opt-in and has an explicit way to recover full text. Amounts, validation messages and critical errors must remain usable. Never silently shorten copy.
7. Keep a clear visual hierarchy. Avoid redundant headings, nested framed surfaces, decorative chips, explanatory subtitles, large empty hero panels in products and repetitive placeholder text.

## 6. Public authoring model

A common use should read as `Button(h, { label: "Save", onPress: Message.Save() })`. A layout takes `h`, a small props object and typed children. Keep state in the consuming component. A controlled field sends a message through an input callback. No callback may launch a service in a view.

### Initial surface

| Family | Deliver | Important constraints |
| --- | --- | --- |
| Structure | Screen, Container, Stack, Inline, Cluster, Grid, Split, Section, ScrollArea, Spacer | Named space and widths. Intrinsic wrapping and logical padding |
| Text | Text, Heading, Link, Label, Divider | Explicit heading level, meaningful link destination, real label association |
| Actions | Button, IconButton, ButtonGroup | A label always exists. Loading prevents repeat activation. Submit is explicit |
| Fields | TextField, TextArea, SearchField, Select, Checkbox, Switch, RadioGroup | Controlled values, id-to-label and error references, keyboard semantics |
| Surfaces | Card, Badge, Avatar, Metric, Progress, Skeleton | No interactive divs. Numeric values remain readable. Decorative skeletons are hidden |
| Tasks | PageHeader, SettingsGroup, EmptyState, ErrorState, DataView, DataTable | Structured intent and meaningful states. Restrict row actions and handle width |
| Navigation and feedback | Tabs, ConfirmDialog, Notice, Breadcrumbs | Keyboard behavior, title and dismissal, intent and recovery |
| Native slice | Native screen, stack, text, actionable button and a controlled field where supported | Actual native vocabulary and shared intent. No DOM imports |

- Start with useful finite variants and a small typed surface. Avoid a generic `style` prop, a free-form class override everywhere, or boolean switches for every possible appearance.
- Use discriminated unions for success/error/loading states, action intents and meaningful slot combinations. A missing required name or invalid value should fail in TypeScript. Empty strings and dynamic translation issues also need runtime review.
- Prefer compact compositions where repetition is clear. Let a consumer compose lower-level pieces for unusual screens. Project-specific components are discoverable through metadata.
- Provide an explicit, reason-bearing style escape for specialized drawing or third-party surfaces. Enforce approved locations through the guard. No global opt-out used to make the demos pass.
- Follow the kit's actual composition signatures. Preserve message inference, focus restoration and active state. Do not clone keyboard navigation to style an overlay. No calls to browser globals at module initialization.
- Avoid cognitive surprises in destructive flows. Require clear action naming, safe cancellation and an explicit destructive intent when applicable. The caller owns the asynchronous operation.
- Each public family appears in a real preview through a small `Html.component` consumer. Pass that component to `Case.make`. Never treat a bare view function as a Case. Check public component use in examples before release. PageHeader and SettingsGroup omit descriptions. A confirmation can provide a consequence when needed. The reference catalog provides meaningful variants and a discoverable example for each export, including those beyond the two hero workflows.

## 7. Guard and concise copy

### Enforcement model

Use cheap TypeScript checks first. Implement the code rules once in an Oxlint JS plugin. Invoke the same plugin in the editor and the CLI. Parse Oxlint JSON in the CLI. Use standalone checks only for CSS, Markdown and translations. Read scoped policy and exact reason-bearing exceptions from the same project configuration. No second TypeScript parser. A user should not have to start a Vite server to check one source file.

| Finding | Initial action | Why |
| --- | --- | --- |
| Raw interactive control available as Flick control | Error in governed view files | Keep labels, focus and control behavior consistent |
| Raw style, spacing, color or unauthorized escape | Error at the actual use | Keep brand values and specialized styling in their proper homes |
| Invalid theme configuration or contrast pair | Error with project key | One correction fixes all consumers |
| Empty icon label, unsafe link or invalid structure with strong evidence | Error | Missing behavior or inaccessible control |
| A static actionable label exceeds its agreed budget | Error by default | Overlong actions cause wrapping and hesitation |
| Verbose heading, helper, empty state, tooltip, notice, locale or body | Error with measured count and role | Longer essential text needs a scoped reason |
| Repeated heading text, filler lead-in, unnecessary nested surface | Warning if unambiguous | Judgment remains with a human |
| Visible text produced dynamically | Render audit with role and location | Syntax alone cannot see all rendered values |

**Precision.** Identify actual imports from Flick, local aliases and namespace use. Know which argument is props or child text. Trace straightforward constants where safe. Leave uncertain program logic unchanged. Ignore code comments, internal messages, marketing data models and unrelated string literals. Never rewrite text on behalf of the author. An agent must see the actual file, line, rule, role, count, limit, suggested next step and a safe excerpt. Print a compact summary, with an explicit machine-readable mode and a meaningful exit status.

### Copy contract

The policy applies equally to agents and humans. Aim for one idea per surface. A label identifies an action. A hint supplies missing information. A notice names the result or next step. Keep the language users need to make a safe decision. No automatic shortening. No truncating screen-reader names to hit a score.

| Role | Initial upper word guideline | Examples |
| --- | ---: | --- |
| Action | 3 | Save changes, Add entry |
| Tab or navigation item | 3 | Activity, Billing history |
| Badge | 3 | In review |
| Label or placeholder | 5 | Project name |
| Heading | 7 | Where should we send updates? |
| Title attribute | 10 | Copy this link |
| Notice | 14 | Transfer paused. Update your billing details. |
| Hint, field error or description | 16 | Enter a date after today. |
| Body paragraph or empty state | 32 | Give one useful next step |

- Add role-specific character bounds so unbroken strings and non-space scripts cannot evade review. Count user-visible graphemes and locale-aware words when available. Normalize whitespace. Distinguish common placeholder syntax from prose. Support per-project limits and locale overrides. Use predictable fallbacks when a language or segmentation feature is unavailable.
- Map native HTML builder calls, chained children and headings to visible roles, including text inside unstyled wrappers. Use class or tag semantics for rendered copy. Never treat an author-supplied attribute as a blanket exemption. Inspect literal props, visible literal children, static templates, translation dictionaries in configured roots and other configured copy paths. Review intentional front-facing Markdown, such as the README, with a paragraph or block policy. Exclude fences, URLs, badges, source snippets and the long engineering plan. Avoid interpreting filenames or arbitrary configuration as copy.
- The render inspector covers text the source pass cannot resolve. Avoid counting an entire panel as one sentence. Distinguish headings, buttons, labels, short help text and paragraphs. Report dynamic and unknown cases as evidence with scope, never promise perfect natural-language detection.
- Support narrow exceptions by rule, file or message key and a written reason, such as contract text or a regulated warning. Keep a way to see exceptions. Do not weaken the whole repository for one example. No hidden blanket suppression.
- In distribution verification, keep a small intentionally non-compliant downstream sample outside app build inputs. Exercise installed CLI policy on the whole consumer, including a verbose control, a raw control and a locale. Require expected rule IDs and failure exit status before using the corrected project. This single downstream check establishes that policy is active. No per-function tests, test runner or unit harness. CI denies unapproved warnings in changed UI files.

## 8. Project discovery and commands

The following is the target user experience. Short commands serve both people and agents. Errors go to stderr in human mode. JSON output is parseable without stripping progress text.

| Command | Result |
| --- | --- |
| `flick init` | Scaffold a config, starter theme and real preview in an existing project. Safe to repeat |
| `flick theme` | Validate config and write deterministic scoped CSS. A check mode detects stale output |
| `flick find <intent>` | Rank built-ins and project entries with tokens, aliases, category and purpose |
| `flick inspect <name>` | Return purpose, import, contract, constraints, sample usage, platform and related options |
| `flick check [paths] [--changed] [--json]` | Local guard and copy diagnostics. Cover staged, unstaged and new sources |
| `flick mock <name>` | Create a separate editable local Case composition with safe data. Reject traversal and collisions |
| `flick dev` | Local case browser with state, viewport and theme controls, keyboard access, reset and a shareable local URL |
| `flick render <case>` | Export a PNG and audit from the actual mounted UI. Support width, height, mode and output path. Batch cases in one process |
| `flick verify [case]` | Use the render pipeline without writing PNGs. Report measured issues in text or JSON |
| `flick --help` | Show common commands and options, compatible project assumptions and exit conventions |

- Validate paths. Never overwrite a user-owned file without an explicit option. Reject unsafe names, symlink escapes for writes and invalid numeric values. Unsupported input should produce a clear correction. Handle spaces in paths. Use project-local files for application config. No telemetry or automatic uploads.
- Use plain local discovery and a finite metadata catalog. Source prop declarations remain authoritative. Reference real examples and avoid large duplicate hand-maintained signatures. Check the catalog against built exports. Include aliases and intent phrases. Unknown entries receive suggestions.
- Incremental checking must broaden on policy or design foundation changes. An unresolved Git base falls back to full verification. Do not treat Git failures or missing files as a clean result.
- Distinguish skipped work from successful work. For user-requested missing cases, hosts, tools and invalid output locations, exit nonzero with an actionable reason.

## 9. Preview, mock and rendering design

### One component, different data

- Author production views in normal modules. Colocate named `*.preview.ts` exports using `Case.make` and fixtures. Keep these isolated from public runtime barrels. A minimal wrapper may attach review metadata without inventing a second state format.
- Discover cases only from approved project locations. Preserve stable readable identifiers such as `Ledger/empty`. Detect conflicts. Lazy-load selected modules when practical. Do not import the entire user's production application into the CLI.
- Use Vite and `BrowserCase.mount` for an HTML preview. Reuse the host and hot updates. Do not duplicate the model inspector. A small local shell is justified by theme, viewport and diagnostics needs. A direct frame route renders only the selected case for capture.
- Reset disposes scopes, listeners and timers. Cancel earlier mounts before showing the next state. A slow case should never overwrite a newer selection. A broken case shows a useful failure and lets the user choose another.
- The fixture layer owns local data and simulated service responses. Use deterministic identities, dates, quantities and context. Loading is an explicit stable state. Error includes recovery. A mock begins with real Flick components, is separate from application entry points and can be reused when approved by moving its view and replacing its services.
- Interactions in mocks must affect the visible view. Give meaningful controls a real result. Omit inert decoration that looks like a control. Make the copy self-contained and brief.

### Isolation

1. Use a dedicated local-only origin, bind to loopback and reject unwanted hosts. Keep preview data fictional. Restrict Vite file access and avoid reading consumer Vite config, env files and automatic application entry modules. Avoid exposing local filesystem paths in production HTML.
2. Use a restricted frame with a policy for local modules, generated styles and local assets. Block unexpected external network access, form submission and navigation in capture. Keep hot reload on the local origin. Give the preview no production service layer or real account credentials.
3. Export through the installed Chrome or Chromium binary, in a fresh temporary user profile. Prefer a private debugging pipe. Reuse one browser for batch capture in the same invocation. Never attach to an existing session. Bind any debugging endpoint to loopback and tear down child processes, frames, servers and profiles on success or failure. Never attach to a person's existing browser session, disable its protections or send user data anywhere.
4. Keep configuration and preview source trusted local code. State the limits clearly. A friendly preview environment cannot sandbox intentionally malicious source code. Never suggest it can safely execute arbitrary downloaded projects.
5. No production secrets in workflows. PR builds use read-only permissions and synthetic data. Third-party fonts, trackers, live services, external image dependencies and real accounts do not belong in examples.

### Readiness and visual inspection

- Wait for a successfully mounted case, the expected state when provided, loaded fonts and stable rendering turns. A pending-service preview can explicitly declare itself ready while pending. Surface exceptions and timeouts. Fixed sleeps, a DOM commit alone and network idle are insufficient.
- Capture a viewport with an explicit mode, locale and dimension. Avoid browser chrome or preview UI. Offer deterministic reduced motion. Include the case ID and measured dimensions in machine output. An empty or failed frame cannot become a successful screenshot.
- Inspect page-level horizontal overflow, clipped visible content, missing accessible names, broken associations, disabled state, duplicate IDs and short-copy contracts. Recognize scoped scroll regions and intentional truncation. Avoid false assurance about animation, reading order, assistive technology or full accessibility.
- During development inspect real screenshots at narrow and wide widths, both modes, a long name and an enlarged-text or RTL example. Operate representative actions, cancel a dialog, retry a failure and switch a state. Confirm the visible result. No pixel-golden suite or shadow UI.
- Screenshots are review artifacts. Keep the strongest images in docs. Avoid committing temporary browser state or every local run.

## 10. Applications and visual bar

### Ledger

Design a compact financial operations workspace with a calm neutral palette, distinct typography, strong numeric hierarchy and restrained accent. Give the reader one clear task. Use synthetic transfers or accounts and a stable currency format. A meaningful filter and action should visibly change results. Keep pending, failed, empty, populated and long-content states. Include a keyboard-accessible dialog or editor and a recovery path. A narrow width must preserve amounts and access to actions.

### Fieldnotes

Design a materially different project around nature, fieldwork, reading or cataloging. Use an editorial typographic scale, a less dense layout, warm paper or botanical surfaces and a visual motif unique to the example. Include a meaningful saved or selection state, a filter or search, detail content and one form. Use project-owned compositional logic and the same runtime. A color swap of Ledger fails this objective.

### Reference surfaces

- Include compact views of primitives, states, controls and recipes not visible on either main screen. Keep catalog content useful as importable examples.
- Add a shared theme stress surface to check nested theme boundaries, direction, long content, keyboard and motion. Reuse it when useful instead of growing a matrix of nearly identical cases.
- Real examples are independent consumers. They should build as applications without case files. Never modify an existing Lucra checkout. Demonstrate local project policy, component aliases and custom theme fallbacks.
- Public README includes a distinctive graphic, a short diagram communicating the runtime and development split, real captured images from both projects, a minimal entry point and a handful of deep links. Keep images local and accessible with alt text. No unnecessary badges or decorative filler. Keep the detailed setup and API guide elsewhere.

## 11. Performance contract

Budget what a user waits for. Separate cold processes, warm updates and remote scheduling. Keep the suite small and repeatable. Record the machine, OS, versions, dataset, sample count, median, p95 and scope. Include CSS, adapters and service overhead when measuring realistic apps.

| Path | Target | How to interpret it |
| --- | --- | --- |
| Production tooling | 0 development modules | Hard failure on an import of the guard, fixtures, workbench or CLI |
| One simple control | <5 KiB added gzip JS versus comparable Effect control | Use paired minimal production builds. Show style payload separately |
| Combined stylesheet | ≤12 KiB gzip | Hard cap on minified library CSS, excluding custom project themes |
| Cold single-file guard | <350 ms desired | Include CLI and plugin startup in every sample |
| Warm changed source lint | <100 ms | Report only if an actual warm host was measured |
| Warm local changed checks | <2 s | Source checks and relevant types. No browser launch for a spelling edit |
| Warm case switch | <200 ms | From selection to ready content. Exclude intentional service delay |
| Warm edit to paint | <500 ms | Real source update to visible changed content. Report if not measured |
| Single screenshot | <2 s per warm batch item | Report full cold invocation separately, including Vite and browser startup |
| PR feedback | <60 s desired | Record queue time separately. Use actual hosted runs |
| Main interaction | Within the display frame when feasible | Profile the whole frame. Avoid deriving smoothness from a CSS duration |

### Measurement method

- Compare equal outputs. Build the same small action and a representative screen, using the same production mode, bundler, imports and compressor. Report baseline, total, marginal bytes and CSS. Check a real visual result before interpreting a small bundle as success.
- For changed-file cost, include realistic imports and a correction. Warm paths should avoid repeated process startup where feasible. Use monotonic clocks. Separate filesystem and browser boot costs. Do not call a fresh spawn a warm call. Avoid hiding outliers or a failed attempt.
- Collect timing observations as data, never as hard-coded performance claims. Deterministic checks can block immediately. Gate noisy wall time only once there is enough stable representative evidence. Use an explicit ceiling and regression report before tightening limits.
- Avoid custom dependency graphs, remote caches, global daemons or rewrite projects until profiles show the reason. Prefer the package manager store, Vite cache, incremental compiler metadata and cheap affected paths. Re-run actual benchmarks instead of reusing a cached result.

## 12. CI and delivery

### Same commands in the checkout and in CI

1. **Edit.** Run scoped syntax and copy checks. Type errors surface in the editor. A local `check:changed` command includes new files and checks impacted code. Keep stdout concise, return failures early and provide a command to reproduce.
2. **Branch.** Verify changed files and affected packages including dependents. Changes to shared UI, CSS, tokens, build config or workspace dependency pins have wide impact. Documentation-only changes still check relevant copy, image references and local links. Unknown changes and missing merge bases widen coverage.
3. **Pull request.** Cancel superseded work. Check format, Oxlint, Flick Guard, official TypeScript declarations and distribution boundaries. Build relevant consuming apps. Compare bundle sizes. Inspect selected actual renders where relevant. Preserve artifacts for review. Use independent lanes when faster, with limited concurrency and one stable required result.
4. **Default branch.** Run the broad path. Keep all pushed revisions auditable. Include real package build, downstream themes, declaration compatibility, Chrome rendering if supported by the runner, size reports and unambiguous summaries.
5. **Release or manual broad run.** Exercise packed packages in a clean consumer, optional host and pinned Effect declarations. Stage versioned tarballs and useful verification evidence as GitHub Actions artifacts. Avoid automatic publication, secrets and new recurring schedules. A tag must not accidentally publish under an unowned registry scope.

### Reliability

- Pin direct package versions and a frozen lockfile. Keep runner setup minimal. Use a supported Node release and package-manager cache. Limit CI to a fast check job and a conditional render job with one summary if needed. Use a fixed mapping for the two examples. Reject forbidden test/browser runner packages in the lockfile. Avoid expensive duplicate installs for very small jobs. Limit parallel memory pressure.
- Prefer checkout at the trigger SHA. Compute the merge base for affected scope or compare the PR merge with its first parent. Include renamed and removed paths. Changes on default branches always choose the broad path.
- Scope jobs intentionally. Skips must have a reason. Missing or cancelled required checks fail the aggregate. Keep a bounded timeout and useful failure summary. A project should be able to run the underlying checks without GitHub.
- Read-only workflow permissions by default. Avoid privileged fork events. Do not interpolate untrusted PR titles or filenames into shell source. Do not reuse artifacts from an untrusted branch for a release.
- The checked-in development policy forbids adding unit suites or browser automation dependencies. The workflow contains no hidden test lane. A named running application, an artifact, a renderer diagnostic or a compiler is the source of evidence.

## 13. Delivery order and ownership

| Sequence | Work | Exit |
| --- | --- | --- |
| A | Confirm project root, organization, exact runtime APIs and dependency cost. Write this plan | A reviewer can trace the design to the brief and references |
| B | Independent Claude Fable cross-check | Findings resolved in writing before implementation |
| C | Establish workspace and a vertical slice with a stack, field, button, theme, copy rule, a real Ledger case and captured render | A hosted green run verifies the thin path before expansion. See the runner contingency below |
| D | Parallel expansion of layout, themes, controls, higher compositions, guard, copy, CLI, rendering and native slice | Packages build and examples consume the real exports |
| E | Compose the two projects and exercise the complete experience | Real actions, states and distinct visual systems verified |
| F | Verify distribution, performance, copy and affected CI, inspect pictures, fix issues | Real measurements and limitations recorded |
| G | Finish short README, visual assets, guides and source links | Fresh checkout can reproduce the workflow |
| H | Push the complete implementation to `on-lucra/flick` and follow the hosted workflow | Repository and default branch confirmed, CI status reported honestly |

### Runner contingency · 31 December 2026

[The first hosted run](https://github.com/on-lucra/flick/actions/runs/53038791863) was denied before GitHub allocated a runner. The organization reported an account payment or spending limit. No project runner was available. For this external block only, a fresh clone of the pushed revision with the pinned lockfile must pass the same build, lint, copy check and real Chrome render on Node 24 before work proceeds. Validate the workflow with actionlint. Keep hosted verification outstanding and retry with the completed push. Leave billing, runner registration and visibility to the owner.

A cross-cutting issue returns to its owning layer. Examples must not work around a broken contract with casts, one-off styles or rule suppression. Keep changes local to this repository. Changes to the agreed design need a clear rationale and resolution. Track evidence and constraints in a separate delivery note so this document remains the plan.

## 14. Acceptance checklist

See [verification notes](DELIVERY.md) for measurements, visual evidence and the outstanding hosted run.

### Installation and ownership

- [x] Standalone local folder `Flick` and private GitHub repo `on-lucra/flick`. No modifications in parent products.
- [x] Clean install, documented commands and declaration builds with a pinned lockfile.
- [x] Both tarballs install in a temporary consuming project. No missing assets or unresolved workspace protocols.
- [x] Real app starts with default and custom appearances. Repeated init preserves edits.
- [x] Runtime has no required dev server, agent, native or test dependency.

### Design behavior

- [x] The public examples show responsive composition, meaningful state changes and actual controls.
- [x] Type signatures preserve messages. Icon actions have names, controls have labels and errors are associated.
- [x] Keyboard focus, reduced motion, long text, small screens, dark schemes and project overrides have recorded evidence.
- [x] Lint catches a known raw control and excess words. Localization and dynamic content have coverage and documented limits.
- [x] Native import is isolated. Compatibility report identifies actual host verification.

### Developer experience

- [x] A previously unfamiliar person or agent can go from a project checkout to a specific real preview through short commands.
- [x] Project components appear beside built-ins. A query by intent returns usable examples. Errors include a remedy.
- [x] Mock creation, preview reset, direct PNG export and rendered inspection work with local data.
- [x] No credentials, external calls or live mutations in the supplied examples. No hidden dependency on production apps.
- [x] Runtime and dev costs are measured. Slow paths, unsupported platforms and unverified targets are explicit.

### Handoff

- [x] A short README uses an original graphic, clear diagram and rendered pictures with accessible alt text.
- [x] Downstream examples, source links, review decisions and performance notes are reachable.
- [ ] Hosted checks run against the pushed revision. No unit suite, browser testing framework or publishing credentials are required.
- [x] The final report distinguishes completed functionality, actual measurements and remaining limits.

## 15. Deferred scope

Defer custom rendering, interactive prop editing, animation tuning, automated aesthetic scoring, research ingestion, general-purpose component generation and browser matrix orchestration. Do not treat these as a mandatory roadmap. Admit a new abstraction when repeated usage or a measured failure warrants it. Additional native controls, a fully adaptive navigation shell, complex date pickers, virtualized grids, a combobox and haptics need real host design and evidence. Third-party distribution and licensing remain owner decisions.
