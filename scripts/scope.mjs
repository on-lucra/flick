import { execFileSync } from "node:child_process"
import { existsSync } from "node:fs"

export const apps = ["ledger", "fieldnotes", "hello", "plain"]

function git(...args) {
  return execFileSync("git", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 16 * 1024 * 1024,
  })
    .split("\0")
    .filter(Boolean)
}

function paths(mode) {
  if (mode === "pr") {
    // Pull requests run on GitHub's merge commit. The first parent is the base.
    const base = process.env.FLICK_BASE
    if (!/^[0-9a-f]{40}$/u.test(base ?? "")) throw new Error("Missing PR base.")
    return git("diff", "--name-only", "--no-renames", "-z", base, "HEAD", "--")
  }
  return [
    ...git("diff", "--cached", "--name-only", "--no-renames", "-z", "HEAD", "--"),
    ...git("diff", "--name-only", "--no-renames", "-z", "--"),
    ...git("ls-files", "--others", "--exclude-standard", "-z", "--"),
  ]
}

function broad(reason) {
  return { kind: "all", apps, native: true, files: [], reason }
}

/** One scope decision for the editor loop, hosted checks and rendered evidence. */
export function select(mode) {
  if (mode === "all") return broad("full checkout")
  if (mode !== "pr" && mode !== "changed") throw new Error("Unknown check mode.")
  let files
  try {
    files = [...new Set(paths(mode))].sort()
  } catch {
    return broad("unresolved Git base")
  }
  if (!files.length) {
    return mode === "pr"
      ? broad("empty PR diff")
      : { kind: "none", apps: [], native: false, files, reason: "no local edits" }
  }
  const selected = new Set()
  let native = false
  for (const file of files) {
    if (!existsSync(file)) return broad("deleted or renamed files")
    if (/^(?:docs\/|README\.md$|packages\/(?:core|dev)\/README\.md$)/u.test(file)) continue
    if (file.startsWith("examples/native/")) {
      native = true
      continue
    }
    const app = apps.find((name) => file.startsWith("examples/" + name + "/"))
    if (!app || /(?:^|\/)(?:package\.json|tsconfig.*\.json|.*lock.*)$/u.test(file))
      return broad("shared source, dependencies or unknown path")
    selected.add(app)
  }
  return {
    kind: selected.size || native ? "affected" : "docs",
    apps: [...selected],
    native,
    files,
    reason: selected.size || native ? "affected consumers" : "documentation only",
  }
}

// This also runs before dependency setup on a hosted runner.
if (import.meta.main) {
  const scope = select(process.env.GITHUB_EVENT_NAME === "pull_request" ? "pr" : "all")
  console.log("web=" + (scope.apps.length > 0))
  console.log("full=" + (scope.kind === "all"))
}
