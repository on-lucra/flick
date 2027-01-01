import type { Finding } from "./dom.js"
import type { Pattern } from "./patterns.js"

type Vote = { pattern: Pattern; value: string }

// A window is indexed by the roles it contains, without their order. Peers
// can gain a leading icon or trailing action and still share a local phrase.
// Each row (or screen in a batch) gets one vote per phrase. Conflicting votes
// within that row are ambiguous, e.g. a form with two different field groups.
export function comparePatterns(
  patterns: readonly Pattern[],
  emit: (row: Pattern, finding: Finding) => void,
  screens?: ReadonlyMap<Pattern, string>,
) {
  const orders = new Map<string, Vote[]>()
  const spaces = new Map<string, Vote[]>()
  function add(index: Map<string, Vote[]>, key: string, pattern: Pattern, value: string) {
    const entries = index.get(key)
    if (entries) entries.push({ pattern, value })
    else index.set(key, [{ pattern, value }])
  }
  for (const row of patterns) {
    const { tokens } = row
    // Cross-screen comparisons need a distinctive subtree. A label and an
    // input alone are common to too many unrelated forms.
    if (screens && (tokens.length < 3 || new Set(tokens).size < 3)) continue
    const scope = (screens ? "" : row.parent + ":") + row.context + ":"
    add(spaces, scope + tokens.join("/"), row, row.spacing.join(","))
    if (row.context.endsWith("/wrapped")) continue
    for (let i = 0; i < tokens.length - 1; i++) {
      const gram = tokens.slice(i, i + 3)
      if ((gram.length < 3 && tokens.length > 2) || new Set(gram).size < 2) continue
      add(orders, scope + [...gram].sort().join("/"), row, gram.join("/"))
    }
  }

  function consensus(
    groups: Map<string, Vote[]>,
    warn: (row: Pattern, current: string, expected: string, votes: number) => void,
  ) {
    const seen = new Set<Pattern>()
    const minimum = screens ? 4 : 3
    for (const entries of groups.values()) {
      if (entries.length < minimum) continue
      const byOwner = new Map<string | Pattern, Vote | null>()
      for (const entry of entries) {
        const owner = screens?.get(entry.pattern) ?? entry.pattern
        const prior = byOwner.get(owner)
        if (prior === undefined) byOwner.set(owner, entry)
        else if (prior?.value !== entry.value) byOwner.set(owner, null)
      }
      const counts = new Map<string, number>()
      let total = 0
      let winner = ""
      let most = 0
      for (const vote of byOwner.values()) {
        if (!vote) continue
        total++
        const count = (counts.get(vote.value) ?? 0) + 1
        counts.set(vote.value, count)
        if (count > most) {
          most = count
          winner = vote.value
        }
      }
      if (total < minimum || most === total || most < Math.ceil(total * (screens ? 0.75 : 2 / 3)))
        continue
      for (const vote of entries) {
        const voter = screens?.get(vote.pattern) ?? vote.pattern
        if (!byOwner.get(voter) || vote.value === winner || seen.has(vote.pattern)) continue
        // The exception itself repeats, so it may be another intentional variant.
        if (counts.get(vote.value) !== 1) continue
        seen.add(vote.pattern)
        warn(vote.pattern, vote.value, winner, most)
      }
    }
  }

  const peers = screens ? " other screens" : " similar groups"
  consensus(orders, (row, _current, expected, votes) => {
    const phrase = (value: string) =>
      value.replaceAll("/", " → ").replaceAll("+", " and ").replaceAll("strong", "bold text")
    emit(row, {
      selector: row.selector,
      rule: "inconsistent-order",
      severity: "warning",
      message: "Unexpected order",
      hint: votes + peers + " use " + phrase(expected) + ".",
    })
  })
  consensus(spaces, (row, current, expected, votes) => {
    const normal = expected.split(",").map(Number)
    const labels = ["Top padding", "Bottom padding", "Start padding", "End padding", "Gap"]
    let delta = 0
    let message = ""
    let hint = ""
    for (const [i, px] of current.split(",").map(Number).entries()) {
      const ref = normal[i]
      if (ref === undefined) continue
      // Lists often omit the outer inset where an internal divider ends.
      if (px < ref && ((row.first && (i === 0 || i === 2)) || (row.last && (i === 1 || i === 3))))
        continue
      const difference = Math.abs(px - ref)
      if (difference > delta && difference >= Math.max(6, Math.min(px, ref) * 0.5)) {
        delta = difference
        message = labels[i] + " is " + px + "px"
        hint = votes + peers + " use " + ref + "px."
      }
    }
    if (message)
      emit(row, {
        selector: row.selector,
        rule: "inconsistent-spacing",
        severity: "warning",
        message,
        hint,
      })
  })
}
