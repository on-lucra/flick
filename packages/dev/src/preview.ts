import { randomBytes } from "node:crypto"
import { realpath } from "node:fs/promises"
import { createRequire } from "node:module"
import { dirname, isAbsolute, join, relative, sep } from "node:path"
import { fileURLToPath } from "node:url"
import { glob } from "tinyglobby"
import { createServer, normalizePath, type Plugin } from "vite"
import type { FrameOptions, PreviewServer, Project } from "./types.js"

const host = "127.0.0.1"
const assets = fileURLToPath(new URL("./preview/", import.meta.url))
const framePath = "/__flick/frame"

async function discover(root: string, patterns: readonly string[]) {
  const paths = await glob([...patterns], {
    cwd: root,
    onlyFiles: true,
    followSymbolicLinks: false,
    ignore: ["**/node_modules/**", "**/.git/**", "**/dist/**"],
  })
  if (paths.length === 0) {
    throw new Error("No previews found. Add a *.preview.ts file or run flick mock.")
  }
  return Promise.all(
    paths.sort().map(async (path) => {
      const local = relative(root, await realpath(join(root, path)))
      if (
        isAbsolute(local) ||
        local.startsWith(".." + sep) ||
        local.split(sep).includes("node_modules") ||
        !local.endsWith(".preview.ts")
      ) {
        throw new Error("Expected a local *.preview.ts file. Check " + path)
      }
      return normalizePath(local)
    }),
  )
}

function routes(project: Project, entries: string[]): Plugin {
  return {
    name: "flick:preview",
    enforce: "pre",
    resolveId(id) {
      if (id === "/__flick/client.js") return join(assets, "client.js")
      return null
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const authority = host + ":" + req.socket.localPort
        const origin = "http://" + authority
        if (
          req.headers.host !== authority ||
          (req.headers.origin && req.headers.origin !== origin) ||
          (req.method !== "GET" && req.method !== "HEAD")
        ) {
          res.writeHead(403).end()
          return
        }
        const path = req.url?.split("?")[0]
        const isPage = path === "/" || path === framePath
        const nonce = isPage ? randomBytes(16).toString("base64") : ""
        const policy = [
          "default-src 'none'",
          nonce ? "script-src 'self' 'nonce-" + nonce + "'" : "script-src 'self'",
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: blob:",
          "font-src 'self' data:",
          "media-src 'self' blob:",
          "connect-src 'self' ws://" + authority,
          "frame-src 'self'",
          "frame-ancestors 'self'",
          "base-uri 'none'",
          "form-action 'none'",
        ].join("; ")
        res.setHeader("Content-Security-Policy", policy)
        res.setHeader("Referrer-Policy", "no-referrer")
        res.setHeader("Cross-Origin-Resource-Policy", "same-origin")
        if (!isPage) return next()
        const config = JSON.stringify({
          theme: project.theme.name,
          locale: project.copy.locale ?? "en",
          files: entries.map((entry) => "/" + entry.split("/").map(encodeURIComponent).join("/")),
        }).replaceAll("<", "\\u003c")
        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        })
        res.end(`<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Flick</title><style>body{margin:0}#flick-error{padding:2rem;font:1rem/1.6 system-ui;white-space:pre-wrap}</style></head>
<body><div id="flick-root"></div><div id="flick-error" role="alert" hidden></div>
<script type="application/json" id="flick-config">${config}</script>
<script type="module" src="/@vite/client"></script>
<script type="module" nonce="${nonce}">
import("/__flick/client.js").catch(error => {
  const message = "Could not load the preview client. " + error.message
  const box = document.getElementById("flick-error")
  box.textContent = message
  box.hidden = false
  window.__flickReady = { state: "error", message }
})
</script></body></html>`)
      })
    },
  }
}

export async function serve(
  project: Project,
  options: { port?: number } = {},
): Promise<PreviewServer> {
  const root = await realpath(project.root)
  const entries = await discover(root, project.previews)
  const consumer = createRequire(join(root, "package.json"))
  const allow = [root, assets, dirname(consumer.resolve("effect/package.json"))]
  try {
    allow.push(dirname(consumer.resolve("@flick/ui/package.json")))
  } catch {
    // A standalone Effect Case does not require the optional UI peer.
  }
  const server = await createServer({
    root,
    appType: "custom",
    configFile: false,
    cacheDir: "node_modules/.vite-flick",
    publicDir: false,
    envDir: false,
    envPrefix: [],
    css: { postcss: { plugins: [] } },
    clearScreen: false,
    logLevel: "silent",
    resolve: { dedupe: ["effect", "@flick/ui"] },
    plugins: [routes(project, entries)],
    optimizeDeps: {
      entries,
      include: ["effect/Effect", "effect/ui/testing/Case", "effect/ui/html/testing/BrowserCase"],
    },
    server: {
      host,
      port: options.port ?? 0,
      strictPort: true,
      cors: false,
      fs: { strict: "extended", allow },
      hmr: { overlay: false },
    },
  })
  try {
    await server.listen()
    const address = server.httpServer?.address()
    if (!address || typeof address === "string") throw new Error("Flick needs a local HTTP port.")
    const url = "http://" + host + ":" + address.port + "/"
    return {
      url,
      frame(id: string | undefined, options: FrameOptions) {
        const frame = new URL(framePath, url)
        if (id !== undefined) frame.searchParams.set("case", id)
        frame.searchParams.set("mode", options.mode)
        frame.searchParams.set("locale", options.locale)
        if (options.reducedMotion) frame.searchParams.set("motion", "reduced")
        return frame.href
      },
      close: () => server.close(),
    }
  } catch (error) {
    await server.close()
    throw error
  }
}
