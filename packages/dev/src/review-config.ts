import { catalogFor } from "./guard/catalog.js"
import type { ReviewConfig } from "./preview/review.js"
import type { Project } from "./types.js"

// Pass the minimum policy data to the live iframe. No filesystem paths,
// modules, example code, application state or network transport.
export function reviewConfig(project: Project): ReviewConfig {
  const { rules, copy, exceptions } = project
  const design = project.design && {
    ...project.design,
    patterns: (project.design.patterns ?? []).map(
      ({ name, preview, states, guidance, checks }) => ({
        name,
        preview,
        ...(states ? { states } : {}),
        ...(guidance ? { guidance } : {}),
        ...(checks ? { checks } : {}),
      }),
    ),
  }
  return {
    hooks: [...catalogFor(project).classes],
    rules,
    copy,
    exceptions: exceptions.map(({ file, rule, key }) => ({
      file,
      rule,
      ...(key ? { key } : {}),
      reason: "",
    })),
    ...(design ? { design } : {}),
  }
}

export function references(project: Project) {
  return [
    ...new Set([
      ...project.components.flatMap((c) => (c.preview ? [c.preview] : [])),
      ...(project.design?.patterns ?? []).flatMap((p) => [p.preview, ...(p.states ?? [])]),
    ]),
  ]
}
