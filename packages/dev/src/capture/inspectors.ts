import { validationIssue } from "../validation.js"
import { inspectComposition } from "./composition.js"
import { contrastReader } from "./contrast.js"
import { inspectDesign } from "./design.js"
import { inspectDrift } from "./drift.js"
import { inspectEmphasis } from "./emphasis.js"
import { inspectGrouping } from "./grouping.js"
import { readHierarchy } from "./hierarchy.js"
import { inkReader } from "./ink.js"
import { readPatterns } from "./patterns.js"
import { inspectSurfaces } from "./surfaces.js"

// The live workbench imports these functions directly. Capture serializes
// the same functions into the mounted frame over Chrome's private pipe.
export const inspectors = {
  validationIssue,
  inspectDesign,
  inkReader,
  contrastReader,
  inspectComposition,
  inspectDrift,
  inspectEmphasis,
  inspectGrouping,
  readHierarchy,
  inspectSurfaces,
  readPatterns,
}

export type Inspectors = typeof inspectors
