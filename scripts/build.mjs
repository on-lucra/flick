import { execFileSync } from "node:child_process"
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs"
import { dirname, join, relative, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { apps } from "./scope.mjs"

const root = fileURLToPath(new URL("../", import.meta.url))
process.chdir(root)
function run(name, ...args) {
  try {
    execFileSync(resolve("node_modules/.bin", name), args, { stdio: "inherit" })
  } catch (error) {
    process.exit(error.status || 1)
  }
}

run("tsc", "-b", "--pretty", "false")
const ui = "examples/ui/src"
const styles = readdirSync(ui)
  .filter((name) => name.endsWith(".css"))
  .sort()
const css = styles.map((name) => readFileSync(join(ui, name), "utf8")).join("\n")
// The examples share a private kit. Neither distributable contains its styles.
writeFileSync("examples/ui/dist/styles.css", "@layer flick {\n" + css + "\n}\n")

const dev = "packages/dev/src"
for (const file of readdirSync(dev, { recursive: true, withFileTypes: true })) {
  if (!file.isFile() || file.name.endsWith(".ts")) continue
  const source = join(file.parentPath, file.name)
  const target = join("packages/dev/dist", relative(dev, source))
  mkdirSync(dirname(target), { recursive: true })
  copyFileSync(source, target)
}

const { schema } = await import("./schema.mjs")
writeFileSync("packages/dev/dist/schema.json", JSON.stringify(schema, null, 2) + "\n")

if (!process.argv.includes("--packages")) {
  const { loadProject, themeFile } = await import("../packages/dev/dist/index.js")
  for (const name of [...apps, "starter"]) {
    const app = "examples/" + name
    themeFile(loadProject(app), process.argv.includes("--check"))
    run("tsc", "-p", app, "--pretty", "false")
    if (name !== "starter") run("vite", "build", app, "--logLevel", "warn")
  }
}
