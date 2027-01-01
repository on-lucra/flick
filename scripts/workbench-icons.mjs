// Optional regeneration from @relative/design (c51711d). The workbench only
// needs this static subset. Consumer installs never load the source package.
import { writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { pathToFileURL } from "node:url"

const source = process.argv[2]
if (!source) throw new Error("Run node scripts/workbench-icons.mjs /path/to/relative-design")
const dist = pathToFileURL(resolve(source, "dist") + "/")
const { inner } = await import(new URL("index.js", dist))
const names = [
  "sidebar",
  "search",
  "keyboard",
  "monitor",
  "palette",
  "globe",
  "rotate-left",
  "external-link",
  "chevron-right",
  "cross-circle",
  "check-circle",
  "alert-circle",
  "alert-triangle",
  "info-circle",
  "type",
  "mouse-pointer-click",
  "layers",
  "focus",
  "book-open",
  "align-left",
  "arrow-up-down",
  "ruler",
  "eye",
  "refresh",
]

// Resolve the library's default pen, including thinner cuts and the extra
// clearance separating overlapping shapes. Discard only motion metadata.
function pen(_, style) {
  const width = style.match(/stroke-width:([^;]+)/)?.[1]
  if (!width) return ""
  const fixed = width.replace(/var\(--ic-(?:stroke|gap),([\d.]+)px\)/g, "$1")
  const scale = /^calc\(([\d.]+) \* ([\d.]+)\)$/.exec(fixed)
  const gap = /^calc\(([\d.]+) \+ 2 \* ([\d.]+)\)$/.exec(fixed)
  const px = scale
    ? Number(scale[1]) * Number(scale[2])
    : gap
      ? Number(gap[1]) + 2 * Number(gap[2])
      : Number(fixed)
  if (!Number.isFinite(px)) throw new Error("Unknown Relative icon width " + width)
  return ` stroke-width="${Number(px.toFixed(6))}"`
}

const symbols = []
for (const name of names) {
  const { default: icon } = await import(new URL(`icons/${name}.js`, dist))
  const content = inner(icon, "fill", "rd-mask-" + name)
    .replace(/ class="[^"]*"/g, "")
    .replace(/ style="([^"]*)"/g, pen)
    .replace(/<g>((?:<(?:path|circle|ellipse|rect) [^>]*\/>)+)<\/g>/g, "$1")
  symbols.push(`  <symbol id="${name}" viewBox="0 0 24 24" stroke="none">${content}</symbol>`)
}

writeFileSync(
  new URL("../packages/dev/src/preview/relative.svg", import.meta.url),
  ['<svg xmlns="http://www.w3.org/2000/svg">', ...symbols, "</svg>", ""].join("\n"),
)
