export function element<T extends HTMLElement = HTMLElement>(id: string) {
  const node = document.querySelector<T>("#" + id)
  if (!node) throw new Error("Missing preview control: " + id)
  return node
}

// Relative Design is scoped to the workbench. A case supplies its own glyphs.
export function glyph(name: string) {
  const ns = "http://www.w3.org/2000/svg"
  const svg = document.createElementNS(ns, "svg")
  svg.setAttribute("aria-hidden", "true")
  svg.classList.add("rd", name)
  const use = document.createElementNS(ns, "use")
  use.setAttribute("href", "/__flick/relative.svg#" + name)
  svg.append(use)
  return svg
}
