import { execFileSync } from "node:child_process"
import { lstatSync, readFileSync, realpathSync } from "node:fs"
import { isAbsolute, join, relative, resolve, sep } from "node:path"
import { matchesSource } from "./policy.js"
import type { Project } from "./types.js"

export function localFile(root: string, path: string): string {
  const file = resolve(root, path)
  const rel = relative(root, file)
  if (
    !rel ||
    isAbsolute(rel) ||
    rel.split(sep).some((part) => ["..", ".git", "node_modules"].includes(part))
  )
    throw new Error("Expected a file inside the project. Check " + path + ".")
  let cursor = root
  for (const part of rel.split(sep)) {
    cursor = join(cursor, part)
    if (lstatSync(cursor, { throwIfNoEntry: false })?.isSymbolicLink())
      throw new Error("Refusing a symbolic link at " + path + ".")
  }
  return file
}

// A hoisted copy may belong to an unrelated app in the workspace.
export function declaresEffect(project: Project) {
  const path = localFile(project.root, "package.json")
  if (!lstatSync(path, { throwIfNoEntry: false })?.isFile()) return false
  const pkg = JSON.parse(readFileSync(path, "utf8"))
  return ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"].some(
    (field) => typeof pkg?.[field]?.effect === "string",
  )
}

function changedFiles({ root, catalogPath }: Project): string[] | undefined {
  function git(...args: string[]) {
    return execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 16 * 1024 * 1024,
    })
      .split("\0")
      .filter(Boolean)
  }
  try {
    const paths = [
      ...new Set([
        ...git(
          "diff",
          "--cached",
          "--name-only",
          "--relative",
          "--no-renames",
          "-z",
          "HEAD",
          "--",
          ".",
        ),
        ...git("diff", "--name-only", "--relative", "--no-renames", "-z", "--", "."),
        ...git("ls-files", "--others", "--exclude-standard", "-z", "--", "."),
      ]),
    ]
    if (
      paths.some(
        (file) =>
          resolve(root, file) === catalogPath ||
          /(?:^|\/)(?:flick\.config\.json|flick\.theme\.css|flick\.locale\.ts|tsconfig.*\.json|package\.json|.*lock.*|.*theme.*|.*token.*|.*\.css)$/i.test(
            file,
          ) ||
          !lstatSync(resolve(root, file), { throwIfNoEntry: false }),
      )
    )
      return
    return paths
  } catch {
    return
  }
}

export async function filesFor(project: Project, paths: readonly string[] = [], changed = false) {
  const root = project.root
  const requested = paths.map((path) => {
    const resolved = resolve(root, path)
    if (resolved === root) return ""
    const file = localFile(root, path)
    const stat = lstatSync(file, { throwIfNoEntry: false })
    if (!stat) throw new Error("Missing input " + path + ".")
    if (stat.isFile() && !matchesSource(project, file))
      throw new Error(path + " is outside configured sources.")
    return relative(root, file).split(sep).join("/") + (stat.isDirectory() ? "/" : "")
  })
  const delta = changed ? changedFiles(project) : undefined
  let found: string[]
  if (delta) found = delta
  else if (requested.length && requested.every((path) => path && !path.endsWith("/")))
    found = requested
  else {
    const { glob } = await import("tinyglobby")
    found = await glob([...project.sources], {
      cwd: root,
      followSymbolicLinks: false,
      onlyFiles: true,
      ignore: ["**/node_modules/**", "**/.git/**", "**/.flick/**", "**/dist/**"],
    })
  }
  const files: string[] = []
  for (const name of new Set(found)) {
    if (!matchesSource(project, name)) continue
    if (
      requested.length &&
      !requested.some(
        (path) => path === "" || name === path || (path.endsWith("/") && name.startsWith(path)),
      )
    )
      continue
    const path = localFile(root, name)
    if (realpathSync(path) !== path) throw new Error("Expected a local file at " + name + ".")
    files.push(path)
  }
  if (!files.length && !delta) throw new Error("No files match the configured sources.")
  return { files: files.sort(), scope: delta ? "changed" : requested.length ? "selected" : "full" }
}
