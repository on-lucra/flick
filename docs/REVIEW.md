# Independent design review

> This review covered the original design. The [current package boundaries](DELIVERY.md#what-ships) supersede the original UI library and starter decisions.

Claude Fable 5.2 reviewed the original proposal, implementation plan, source notes and integration agreement before implementation. The first verdict requested changes. A second Claude Fable 5.2 review cleared the revised plan for implementation after all eight blockers were resolved. This was a design review, not a review of finished code. Fable checked the linked written sources and did not view the conference video. Source notes use the public chapter index and written pstack guidance.

## Required changes

| Finding | Resolution |
| --- | --- |
| Long static copy was merely advisory | Role and character budgets block by default. CI rejects unresolved UI warnings. The library never edits content. A policy downgrade is visible in CLI output. |
| Optional descriptions invited filler | No descriptions on page headers or settings group titles. Confirmation details are optional. Title attributes still have a budget because they present user-visible text |
| Raw HTML could bypass copy checks | Cover raw text children, common builder chains and localized data. Never authorize a skip through an HTML attribute |
| Two guard engines could disagree | One Oxlint plugin for source code. The CLI consumes its JSON. Share config, role logic and exceptions. Keep separate file adapters for CSS, Markdown and locale data |
| A silent plugin failure could pass CI | Run the installed CLI on a deliberately nonconforming downstream example before checking a clean one. Verify nonzero status and named findings in one integration exercise. Check lockfile boundaries |
| No verified registry channel | Distribute private tarballs, pin a non-public registry and document local installs only. No public scope or ownership assumption |
| Effect patch ambiguity | Pin 4.2.1, including peer contracts. No broad compatibility assertion or patch matrix |
| Plain functions cannot become Cases | Wrap real view helpers in typed host components. Call Case.make on those components only |

## Other findings

- **Workbench.** An isolated trial of Effect 4.2.1’s workbench displayed the selected Case and marked the document ready. It also started DevTools and MCP with its overlay disabled. Its stock page imports every case, accepts duplicate names via map replacement and signals on commit. Reuse the lower-level BrowserCase mount for the thin frame. Keep loopback, a restricted asset policy, explicit readiness and a throwaway Chrome profile. The review suggested dropping browser restrictions. We retain them to reduce accidental service calls. This is a trusted source environment.
- **Capture.** One command can reuse a browser for a batch. Separate cold and warm timing. A verify command shares the same pipeline without writing images. Do not connect to unrelated running browser sessions.
- **Themes.** Keep a short exact namespace, use a cascade layer, prove theme compilation is absent from the app and measure the compressed style sheet. Keep overlays in the host’s normal top layer. Avoid audit-only attributes in production.
- **CI.** Two main tasks, a small path map, a fast local equivalent, one broad manual path and documented artifacts. Establish a first working hosted slice before investing in more controls. Only expose components with a consumer example.
- **Native.** Keep a standalone type-checked experiment. Public native distribution waits on real device evidence. The 4.2.1 native package's manifest accepts React Native 0.83 while its guide asks for 0.88. Observe the stricter guidance for host setup.
- **Dependency boundaries.** Vite is a developer peer. Runtime CSS is the only intentional side-effect import. T3 and Cloudflare promote the combined Vite+ suite. Flick selects its individual tools to honor the owner's dependency constraint.

## Verification boundary

No unit tests, browser test framework, automated journey suite or public package publication. The evidence consists of compiler and lint diagnostics, real applications, controlled previews, screenshots, size comparisons, downstream installation and observed workflows. A clean render report is not an accessibility certification.

## Amendment review

Claude Fable 5.2 gave a conditional go after reviewing the initial gallery images and [the extension](EXTENSION.md). It found five issues. The amended contract adds visual acceptance criteria, removes fuzzy panel matching, fixes the supported catalog and plural grammar, defines exact currency scaling and resolves conflicting locale sources. The starter itself is the international example. Its captures, the gallery and the size report are evidence for the owner, who retains final aesthetic judgment.

## Visual reference review

Claude Fable 5.2 asked for structural optical safeguards and a font distribution check. The [decisions](EXPRESSION.md#review-decisions) add both, along with a labeled alignment case, source checks, typed icons and production asset budgets. The additional scale and swatches stay project-scoped.
