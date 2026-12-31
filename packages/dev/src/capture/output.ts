import { randomUUID } from "node:crypto"
import { lstatSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs"
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path"
import type { CaptureOptions } from "../types.js"

export function destinations(root: string, ids: string[], options: CaptureOptions) {
  const outputs = new Map<string, string>()
  const seen = new Set<string>()
  if (options.output === undefined) return outputs
  if (!options.output.trim()) throw new Error("Choose a PNG path or a batch directory.")
  for (const id of ids) {
    const slug = id.replace(/[^A-Za-z0-9._-]+/g, "-")
    const file = options.id ? options.output : join(options.output, slug + ".png")
    const name = relative(root, resolve(root, file))
    if (!name || isAbsolute(name) || name.startsWith(".." + sep) || !/\.png$/i.test(name))
      throw new Error("Choose a .png path inside this project.")
    if (seen.has(name.toLowerCase())) throw new Error("Two cases would write " + name)
    seen.add(name.toLowerCase())
    outputs.set(id, name)
  }
  for (const name of outputs.values()) {
    let folder = root
    for (const part of dirname(name).split(sep)) {
      folder = join(folder, part)
      const dir = lstatSync(folder, { throwIfNoEntry: false })
      if (dir && !dir.isDirectory()) throw new Error("Expected a real directory for " + name)
      if (!dir) mkdirSync(folder)
    }
    const entry = lstatSync(join(root, name), { throwIfNoEntry: false })
    if (entry && !entry.isFile()) throw new Error("Expected a regular PNG file at " + name)
    if (entry && !canReplace(name, options))
      throw new Error(name + " exists. Use --force to replace it.")
  }
  return outputs
}

function canReplace(name: string, options: CaptureOptions) {
  return options.force || name.startsWith(".flick" + sep)
}

export function save(root: string, name: string, data: Buffer, options: CaptureOptions) {
  const target = join(root, name)
  if (!canReplace(name, options)) {
    writeFileSync(target, data, { flag: "wx" })
    return
  }
  // Replace the directory entry atomically, even for an existing hard link.
  const temp = join(dirname(target), "." + basename(name) + "-" + randomUUID())
  try {
    writeFileSync(temp, data, { flag: "wx" })
    renameSync(temp, target)
  } finally {
    rmSync(temp, { force: true })
  }
}
