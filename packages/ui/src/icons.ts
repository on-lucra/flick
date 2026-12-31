import type { IconGlyph } from "./icon.js"

// Plain exports keep an unused drawing out of the production bundle.
export const plus: IconGlyph = { path: "M4.5 12h15M12 4.5v15", stroke: true }
export const close: IconGlyph = { path: "M6.25 6.25l11.5 11.5m0-11.5-11.5 11.5", stroke: true }

export const check: IconGlyph = {
  path: "M4 12.2l5.3 5.3L20 6.8",
  stroke: true,
  shift: [0, -0.6],
}

export const arrowRight: IconGlyph = {
  path: "M4 12h16m-6.8-6.8L20 12l-6.8 6.8",
  stroke: true,
  mirror: true,
  shift: [-0.95, 0],
}

export const arrowUpRight: IconGlyph = {
  path: "M5.5 18.5 18.4 5.6M6.4 5.6h12v12",
  stroke: true,
  mirror: true,
  shift: [-0.65, 0.65],
}

export const chevronRight: IconGlyph = {
  path: "M9 5.7 15.3 12 9 18.3",
  stroke: true,
  mirror: true,
  shift: [0.25, 0],
}

export const chevronDown: IconGlyph = {
  path: "M5.7 9 12 15.3 18.3 9",
  stroke: true,
  shift: [0, 0.25],
}

export const calendar: IconGlyph = {
  path: "M8 5.6h8Q21 5.6 21 10.6v5.5q0 5-5 5H8q-5 0-5-5v-5.5Q3 5.6 8 5.6ZM7.8 3v4.5M16.2 3v4.5M3.5 11h17M8 15.8h.1m3.9 0h.1m3.9 0h.1",
  stroke: true,
  shift: [0, -0.35],
}

export const clock: IconGlyph = {
  path: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7.1V12l3.5 2.2",
  stroke: true,
}

export const search: IconGlyph = {
  path: "M16.9 10a6.9 6.9 0 1 1-13.8 0 6.9 6.9 0 1 1 13.8 0Zm-2 4.9 5.7 5.7",
  stroke: true,
  shift: [0.55, 0.55],
}

export const bookmark: IconGlyph = {
  path: "M5.1 8q0-4.5 4.5-4.5h4.8q4.5 0 4.5 4.5v11.5q0 1.8-1.5.9l-4.5-2.9q-.9-.6-1.8 0l-4.5 2.9q-1.5.9-1.5-.9Z",
  stroke: true,
}

export const bookmarkFilled: IconGlyph = {
  path: "M3.9 8q0-5.7 5.7-5.7h4.8q5.7 0 5.7 5.7v11.5c0 2.1-1.7 3-3.4 1.9L12 18.3l-4.7 3.1c-1.7 1.1-3.4.2-3.4-1.9Z",
}

export const undo: IconGlyph = {
  path: "M9.5 4 3.8 9.7l5.7 5.7M4 9.7h10.7a5 5 0 0 1 0 10H12",
  stroke: true,
  mirror: true,
  shift: [0.2, -0.1],
}

export const redo: IconGlyph = {
  path: "m14.5 4 5.7 5.7-5.7 5.7M20 9.7H9.3a5 5 0 0 0 0 10H12",
  stroke: true,
  mirror: true,
  shift: [-0.2, -0.1],
}

export const heart: IconGlyph = {
  path: "M12 5.8C8.3-.1 1.5 2.6 1.5 8.9c0 5.7 5.6 9.8 9.1 11.7q1.4.8 2.8 0c3.5-1.9 9.1-6 9.1-11.7 0-6.3-6.8-9-10.5-3.1Z",
  detail:
    "M4 9.2c.1-1.9 1.1-3.4 2.8-3.9 1.2-.3 1.9 1.4.7 1.9-.9.4-1.4 1.1-1.5 2.2-.1 1.3-2.1 1.2-2-.2Z",
  shift: [0, 0.8],
}

export const star: IconGlyph = {
  path: "M9.7 3.1q2.3-4.3 4.6 0l2.1 4 4.4.7c3.4.5 3.5 2.8 1.4 4.8L19 15.7l.7 4.1q.9 5.2-3.7 2.7l-4-2-4 2q-4.6 2.5-3.7-2.7l.7-4.1-3.2-3.1c-2.1-2-2-4.3 1.4-4.8l4.4-.7Z",
  shift: [0, -0.8],
}

export const sun: IconGlyph = {
  path:
    "M10.8 1.8Q12 -0.6 13.2 1.8L13.9 3.3Q14.4 4.5 15.6 3.8L17 3.1Q19.4 1.8 18.9 4.5L18.6 6Q18.4 7.4 19.7 7.5L21.3 7.7Q24 8.1 22 10L20.9 11.1Q19.9 12 20.9 12.9L22 14Q24 15.9 21.3 16.3L19.7 16.5Q18.4 16.6 18.6 18L18.9 19.5Q19.4 22.2 17 20.9L15.6 20.2Q14.4 19.5 13.9 20.7L13.2 22.2Q12 24.6 10.8 22.2L10.1 20.7Q9.6 19.5 8.4 20.2L7 20.9Q4.6 22.2 5.1 19.5L5.4 18Q5.6 16.6 4.3 16.5L2.7 16.3Q0 15.9 2 14L3.1 12.9Q4.1 12 3.1 11.1L2 10Q0 8.1 2.7 7.7L4.3 7.5Q5.6 7.4 5.4 6L5.1 4.5Q4.6 1.8 7 3.1L8.4 3.8Q9.6 4.5 10.1 3.3Z" +
    "M8.8 10.3a1 1.45 0 1 0 2 0 1 1.45 0 1 0-2 0M13.2 10.3a1 1.45 0 1 0 2 0 1 1.45 0 1 0-2 0M8.5 14.2c-.6-1.1.9-2 1.6-1 1 1.5 2.8 1.5 3.8 0 .7-1 2.2-.1 1.6 1a4.1 4.1 0 0 1-7 0Z",
}

export const flower: IconGlyph = {
  path: "M8.4 6.9C5.6 -0.3 16.2 -1.2 14.6 6.3C19.4 0.3 25.5 9 18.2 11.5C25.8 12.6 21.4 22.2 15.6 17.1C18.4 24.3 7.8 25.2 9.4 17.7C4.6 23.7 -1.5 15 5.8 12.5C-1.8 11.4 2.6 1.8 8.4 6.9ZM8.9 12a3.1 3.1 0 1 0 6.2 0 3.1 3.1 0 1 0-6.2 0Z",
}

export const bolt: IconGlyph = {
  path: "M14.5 1.7 3.9 12.1c-1.3 1.3-.7 3.1 1.3 3.1h4.4l-1.7 5.6c-.6 2.1 1.2 3 2.8 1.4l9.4-10.3c1.2-1.3.8-3.1-1.1-3.1h-4.3l2.1-5.9c.6-1.7-1-2.5-2.3-1.2Z",
}

export const smile: IconGlyph = {
  path: "M22.7 12A10.7 10.7 0 1 1 1.3 12a10.7 10.7 0 1 1 21.4 0ZM7.9 9.3a1.35 2 0 1 0 2.7 0 1.35 2 0 1 0-2.7 0M14.1 8.8a1.35 2 0 1 0 2.7 0 1.35 2 0 1 0-2.7 0M6.2 14.6c-.7-1.6 1.5-2.5 2.2-1.1 1.9 3.5 6.3 3 7.7-.7.6-1.6 2.9-.8 2.3.8-2.1 5.8-9.3 6.5-12.2 1Z",
}

export const spark: IconGlyph = {
  path: "M10.4 2.6c.6-1.9 2.6-1.9 3.2 0C15 7 17 9 21.4 10.4c1.9.6 1.9 2.6 0 3.2C17 15 15 17 13.6 21.4c-.6 1.9-2.6 1.9-3.2 0C9 17 7 15 2.6 13.6c-1.9-.6-1.9-2.6 0-3.2C7 9 9 7 10.4 2.6Z",
}

export const globe: IconGlyph = {
  path: "M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM2.5 12h19M12 2.5c5.2 3.8 5.2 15.2 0 19-5.2-3.8-5.2-15.2 0-19Z",
  stroke: true,
}

export const mail: IconGlyph = {
  path: "M7 3.4h10q6 0 6 6v5.2q0 6-6 6H7q-6 0-6-6V9.4q0-6 6-6Zm-1.6 3c-1.2-.9-2.6 1-1.4 1.9l5.4 4a4.4 4.4 0 0 0 5.2 0l5.4-4c1.2-.9-.2-2.8-1.4-1.9l-5.4 4q-1.2.9-2.4 0Z",
}

export const leaf: IconGlyph = {
  path: "M20.9 2.3c1 1.6 2.5 13.1-3.7 16.7-3.4 2-6.9 1.4-9.5.1l-2.4 3c-1 1.3-3-.2-2.1-1.6l2.3-3.3C-.3 4.4 14.2 5.6 18 2.1q1.8-1.6 2.9.2ZM8.1 14.4c-.8 1.3 1 2.3 1.9 1.2 1.7-2.3 3.5-3.6 5.7-5.1 1.2-.8.3-2.3-1-1.9-2.7 1-5.1 3.3-6.6 5.8Z",
  shift: [-0.8, 0],
}

export const pen: IconGlyph = {
  path: "M13.2 5.3 15.5 3a3.9 3.9 0 0 1 5.5 5.5l-2.3 2.3Zm-1.5 1.5 5.5 5.5-7.9 7.9-5.2 1.4c-1.3.3-2-.4-1.7-1.7l1.4-5.2Z",
}

export const inbox: IconGlyph = {
  path: "M8 3.1h8q3.3 0 4.2 3.1l2 6.8q.3.9.3 2v1q0 4.9-5.2 4.9H6.7q-5.2 0-5.2-4.9v-1q0-1 .3-2l2-6.8Q4.7 3.1 8 3.1ZM6.4 7l-1.6 5h3q1.4 0 1.7 1.2c.8 2.4 4.2 2.4 5 0q.3-1.2 1.7-1.2h3l-1.6-5q-.3-1.2-1.9-1.2H8.3q-1.6 0-1.9 1.2Z",
  shift: [0, -0.5],
}

export const layers: IconGlyph = {
  path: "M2.1 7.1q-1.8-1.1.2-2.1l8-3.5q1.7-.7 3.4 0l8 3.5q2 1 .2 2.1l-8.2 3.8q-1.7.7-3.4 0ZM2.1 13q-1.8-1-.1-2l1.8-.9 6.2 2.8q2 .9 4 0l6.2-2.8 1.8.9q1.7 1-.1 2l-8.2 3.8q-1.7.8-3.4 0ZM2.1 18.9q-1.8-1-.1-2l1.8-.9 6.2 2.8q2 .9 4 0l6.2-2.8 1.8.9q1.7 1-.1 2l-8.2 3.7q-1.7.8-3.4 0Z",
}

export const filter: IconGlyph = {
  path: "M3 6h18M6 12h12m-8.4 6h4.8",
  stroke: true,
  shift: [0, 0.8],
}

export const warning: IconGlyph = {
  path: "M9.4 4.1q2.6-4.8 5.2 0l7.4 13q2 3.9-2.7 3.9H4.7Q0 21 2 17.1ZM10.7 9l.2 4.3a1.1 1.1 0 0 0 2.2 0l.2-4.3c.1-1.8-2.7-1.8-2.6 0Zm-.1 8a1.4 1.4 0 1 0 2.8 0 1.4 1.4 0 1 0-2.8 0Z",
  shift: [0, -0.9],
}

export const person: IconGlyph = {
  path: "M17 6.8a5 5 0 1 1-10 0 5 5 0 1 1 10 0Zm-14 13c0-3.7 4.3-6.2 9-6.2s9 2.5 9 6.2q0 2.1-3 2.1H6q-3 0-3-2.1Z",
  shift: [0, -0.55],
}

export const book: IconGlyph = {
  path: "M1.3 6q0-2.4 2-2.6c2.7-.3 6.1.1 7.6 1.8v16c-1.7-1.5-4-2.1-7.5-1.9q-2.1.2-2.1-1.9Zm21.4 0q0-2.4-2-2.6c-2.7-.3-6.1.1-7.6 1.8v16c1.7-1.5 4-2.1 7.5-1.9q2.1.2 2.1-1.9Z",
}

// Rounded arms keep the mark legible next to a small label.
export const asterisk: IconGlyph = {
  path: "M11.52 2.95A2.35 2.35 0 0 1 16.12 3.93L15.28 7.89Q15.14 8.51 15.74 8.31L19.6 7.06A2.35 2.35 0 0 1 21.05 11.53L17.2 12.78Q16.6 12.98 17.07 13.4L20.07 16.11A2.35 2.35 0 0 1 16.93 19.6L13.92 16.89Q13.45 16.47 13.32 17.09L12.48 21.05A2.35 2.35 0 0 1 7.88 20.07L8.72 16.11Q8.86 15.49 8.26 15.69L4.4 16.94A2.35 2.35 0 0 1 2.95 12.47L6.8 11.22Q7.4 11.02 6.93 10.6L3.93 7.89A2.35 2.35 0 0 1 7.07 4.4L10.08 7.11Q10.55 7.53 10.68 6.91Z",
}
