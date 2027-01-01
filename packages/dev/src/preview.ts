import { randomBytes } from "node:crypto"
import { once } from "node:events"
import { readFile, realpath } from "node:fs/promises"
import { createServer as createHttpServer } from "node:http"
import { createRequire } from "node:module"
import { dirname, isAbsolute, join, relative, sep } from "node:path"
import { fileURLToPath } from "node:url"
import { direction } from "@flick/core/locale"
import { glob } from "tinyglobby"
import { createServer, normalizePath, type Plugin } from "vite"
import { declaresEffect } from "./files.js"
import { references, reviewConfig } from "./review-config.js"
import type { FrameOptions, PreviewServer, Project } from "./types.js"

const host = "127.0.0.1"
const assets = fileURLToPath(new URL("./preview/", import.meta.url))
const framePath = "/__flick/frame"
const effectPath = "/__flick/adapter-effect.js"
const previewFile = /\.preview\.[jt]sx?$/u

async function discover(root: string, patterns: readonly string[]) {
  const paths = await glob([...patterns], {
    cwd: root,
    onlyFiles: true,
    followSymbolicLinks: false,
    ignore: ["**/node_modules/**", "**/.git/**", "**/dist/**"],
  })
  return Promise.all(
    paths.sort().map(async (path) => {
      const local = relative(root, await realpath(join(root, path)))
      if (
        isAbsolute(local) ||
        local.startsWith(".." + sep) ||
        local.split(sep).includes("node_modules") ||
        !previewFile.test(local)
      ) {
        throw new Error("Expected a local .preview.ts, .tsx, .js or .jsx file. Check " + path)
      }
      return normalizePath(local)
    }),
  )
}

function routes(project: Project, entries: string[], live: boolean, effect: boolean): Plugin {
  const supported = Object.fromEntries(project.locale.supported.map((tag) => [tag, direction(tag)]))
  const review = live ? reviewConfig(project) : undefined
  return {
    name: "flick:preview",
    enforce: "pre",
    resolveId(id) {
      if (id === "/__flick/client.js") return join(assets, "client.js")
      if (id === "/__flick/shell.js") return join(assets, "shell.js")
      if (effect && id === effectPath) return join(assets, "adapter-effect.js")
      return null
    },
    configureServer(server) {
      let generation = 0
      function refresh(file: string) {
        if (!previewFile.test(file)) return
        const request = ++generation
        void discover(server.config.root, project.previews)
          .then((files) => {
            if (request !== generation || files.join("\n") === entries.join("\n")) return
            entries = files
            server.ws.send({ type: "full-reload", path: "*" })
          })
          .catch(() => {
            if (request !== generation) return
            entries = []
            server.ws.send({ type: "full-reload", path: "*" })
          })
      }
      if (server.config.server.hmr !== false)
        server.watcher.on("add", refresh).on("unlink", refresh)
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
        const dest = req.headers["sec-fetch-dest"]
        if (
          path === "/__open-in-editor" ||
          (!isPage && (dest === "document" || dest === "iframe"))
        ) {
          res.writeHead(403).end()
          return
        }
        const nonce = path === framePath ? randomBytes(16).toString("base64") : ""
        const policy = [
          "default-src 'none'",
          nonce
            ? "script-src 'self' 'wasm-unsafe-eval' 'nonce-" + nonce + "'"
            : "script-src 'self'",
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: blob:",
          "font-src 'self' data:",
          "media-src 'self' blob:",
          "connect-src 'self' ws://" + authority,
          path === "/" ? "frame-src 'self'" : "frame-src 'none'",
          "worker-src 'none'",
          "frame-ancestors 'self'",
          "base-uri 'none'",
          "form-action 'none'",
          // Without allow-forms Chrome suppresses the submit event entirely.
          // The app can now handle it locally. form-action still blocks navigation.
          ...(nonce ? ["sandbox allow-scripts allow-same-origin allow-forms"] : []),
        ].join("; ")
        res.setHeader("Content-Security-Policy", policy)
        res.setHeader("Referrer-Policy", "no-referrer")
        res.setHeader("Cross-Origin-Resource-Policy", "same-origin")
        res.setHeader("X-Content-Type-Options", "nosniff")
        res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()")
        if (
          path === "/__flick/shell.css" ||
          path === "/__flick/wordmark.svg" ||
          path === "/__flick/relative.svg"
        ) {
          const css = path.endsWith(".css")
          res.setHeader("Content-Type", css ? "text/css; charset=utf-8" : "image/svg+xml")
          void readFile(join(assets, path.slice("/__flick/".length))).then(
            (data) => res.end(data),
            next,
          )
          return
        }
        if (!isPage) return next()
        res.setHeader("Content-Type", "text/html; charset=utf-8")
        res.setHeader("Cache-Control", "no-store")
        if (path === "/") {
          void readFile(join(assets, "shell.html")).then((html) => res.end(html), next)
          return
        }
        // A direct request can inspect an undeclared locale without changing the app catalog.
        const params = new URL(req.url ?? "", origin).searchParams
        const raw = params.get("locale") || project.locale.default
        let lang: string | undefined
        try {
          lang = new Intl.Locale(raw.replaceAll("_", "-")).toString()
        } catch {
          // The client reports an invalid tag via the same readiness protocol.
        }
        const dir = lang ? direction(lang) : "ltr"
        const config = JSON.stringify({
          theme: project.theme?.name,
          languages: lang ? { ...supported, [lang]: dir } : null,
          files: entries,
          references: references(project),
          effect: effect ? effectPath : undefined,
          review: params.has("browse") ? review : undefined,
        }).replaceAll("<", "\\u003c")
        res.end(`<!doctype html>
<html lang="${lang ?? "en"}" dir="${dir}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="data:,">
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
  window.dispatchEvent(new Event("flickchange"))
})
</script></body></html>`)
      })
    },
  }
}

function effectRoot(consumer: NodeJS.Require) {
  try {
    // Older versions of Effect can be installed without its UI package.
    consumer.resolve("effect/ui/html/testing/BrowserCase")
    return dirname(consumer.resolve("effect/package.json"))
  } catch {
    return undefined
  }
}

export async function serve(
  project: Project,
  options: { port?: number; hmr?: boolean } = {},
): Promise<PreviewServer> {
  const root = await realpath(project.root)
  const entries = await discover(root, project.previews)
  if (!entries.length)
    throw new Error("No previews found. Add a *.preview.ts file or run flick mock Profile.")
  const consumer = createRequire(join(root, "package.json"))
  const live = options.hmr !== false
  const effect = effectRoot(consumer)
  const allow = [
    root,
    live ? dirname(assets) : assets,
    dirname(consumer.resolve("@flick/core/package.json")),
  ]
  if (effect) allow.push(effect)
  // Owning the listener prevents Vite's process-wide SIGTERM handler from
  // exiting before the CLI closes Chrome and removes its temporary profile.
  const http = createHttpServer()
  // Vite's CSS client opens a socket even with hot updates disabled. Keep
  // the socket on the HTTP listener and check upgrades before they reach Vite.
  http.on("upgrade", (req, socket) => {
    const authority = host + ":" + req.socket.localPort
    if (req.headers.host !== authority || req.headers.origin !== "http://" + authority)
      socket.destroy()
  })
  const server = await createServer({
    root,
    appType: "custom",
    configFile: false,
    cacheDir: "node_modules/.vite-flick",
    publicDir: false,
    envFile: false,
    envDir: false,
    envPrefix: [],
    css: { postcss: { plugins: [] } },
    clearScreen: false,
    logLevel: "silent",
    resolve: { dedupe: effect ? ["@flick/core", "effect"] : ["@flick/core"] },
    plugins: [routes(project, entries, live, !!effect)],
    optimizeDeps: {
      entries,
      include:
        effect && declaresEffect(project)
          ? ["effect/Effect", "effect/ui/testing/Case", "effect/ui/html/testing/BrowserCase"]
          : [],
    },
    server: {
      host,
      middlewareMode: true,
      cors: false,
      fs: { strict: "extended", allow },
      ws: { server: http },
      hmr: live ? { overlay: false } : false,
      ...(live ? {} : { watch: null }),
    },
  })
  http.on("request", server.middlewares)
  async function close() {
    const stopped = new Promise<void>((resolve) => http.close(() => resolve()))
    http.closeAllConnections()
    await Promise.all([stopped, server.close()])
  }
  try {
    await once(http.listen(options.port ?? 0, host), "listening")
    const address = http.address()
    if (!address || typeof address === "string") throw new Error("Flick needs a local HTTP port.")
    const url = "http://" + host + ":" + address.port + "/"
    return {
      url,
      frame(id: string | undefined, options: FrameOptions & { timeout?: number }) {
        const frame = new URL(framePath, url)
        if (id !== undefined) frame.searchParams.set("case", id)
        frame.searchParams.set("mode", options.mode)
        frame.searchParams.set("locale", options.locale)
        if (options.textScale !== undefined)
          frame.searchParams.set("textScale", String(options.textScale))
        if (options.timeout !== undefined)
          frame.searchParams.set("timeout", String(options.timeout))
        if (options.reducedMotion) frame.searchParams.set("motion", "reduced")
        return frame.href
      },
      close,
    }
  } catch (error) {
    await close()
    throw error
  }
}
