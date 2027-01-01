import { audit } from "../audit.js"
import { inspectors, type Inspectors } from "./inspectors.js"
import { forCase } from "../report.js"
import type { DesignRule } from "../design-rules.js"
import { catalogFor } from "../guard/catalog.js"
import { inspectDom, type Hooks } from "./dom.js"
import type { CaptureOptions, PreviewServer, Project } from "../types.js"
import type { Chrome } from "./chrome.js"

const inspectorSource =
  "{" +
  Object.entries(inspectors)
    .map(([key, fn]) => JSON.stringify(key) + ":" + fn.toString())
    .join(",") +
  "}"

// Runs in this project's frame. The preview host publishes readiness after
// mounting the selected state, decoding its images, loading fonts and painting.
async function readFrame(
  inspect: typeof inspectDom,
  hooks: Hooks,
  tools: Inspectors,
  checks: readonly DesignRule[],
  ignored: ReturnType<typeof forCase>["ignored"],
  critique: boolean,
) {
  while (!window.__flickReady) await new Promise(requestAnimationFrame)
  const status = window.__flickReady
  if (status.state === "error") throw new Error(status.message)
  if (status.state !== "ready") throw new Error("The preview is not ready.")
  let evidence: ReturnType<typeof inspectDom> | undefined
  if (status.id) {
    const root = document.getElementById("flick-root")
    const visible =
      root &&
      Array.from(root.querySelectorAll("*")).some((node) => {
        if (!node.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false
        const rect = node.getBoundingClientRect()
        if (
          !rect.width ||
          !rect.height ||
          rect.bottom <= 0 ||
          rect.right <= 0 ||
          rect.left >= innerWidth ||
          rect.top >= innerHeight
        )
          return false
        if (node.matches("img,svg,canvas,video,button,input,select,textarea,progress,meter,hr"))
          return true
        if (
          Array.from(node.childNodes).some(
            (child) => child.nodeType === Node.TEXT_NODE && child.textContent?.trim(),
          )
        )
          return true
        const css = getComputedStyle(node)
        return (
          css.backgroundImage !== "none" ||
          (node.childElementCount === 0 &&
            (css.backgroundColor !== "rgba(0, 0, 0, 0)" || css.borderStyle !== "none"))
        )
      })
    if (!visible || !root) throw new Error("The selected view is empty.")
    evidence = inspect(root, hooks, tools, checks, ignored, critique)
  }
  return {
    evidence,
    href: location.href,
    id: status.id,
    cases: window.__flickCases,
    width: innerWidth,
    height: innerHeight,
  }
}

interface Evaluation<T> {
  result: { value: T }
  exceptionDetails?: { text: string; exception?: { description?: string } }
}

function previewError(detail: NonNullable<Evaluation<unknown>["exceptionDetails"]>) {
  const message = detail.exception?.description?.split("\n")[0] || detail.text
  return new Error(message.replace(/^Error: /, ""))
}

interface Request {
  requestId: string
  resourceType: string
  request: { url: string; method: string }
}

function allowed({ request, resourceType }: Request, frame: URL): boolean {
  if (request.method !== "GET" && request.method !== "HEAD") return false
  const url = new URL(request.url)
  if (resourceType === "Document") return url.href === frame.href
  return url.protocol === "data:" || url.origin === frame.origin
}

function checkPng(data: string, options: CaptureOptions) {
  const png = Buffer.from(data, "base64")
  if (
    png.length < 24 ||
    !png.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")) ||
    png.readUInt32BE(16) !== options.width ||
    png.readUInt32BE(20) !== options.height
  )
    throw new Error("Chrome did not return the requested PNG dimensions.")
  return png
}

export async function frame(
  chrome: Chrome,
  project: Project,
  server: PreviewServer,
  id: string | undefined,
  options: CaptureOptions,
) {
  const url = new URL(server.frame(id, options))
  if (
    url.protocol !== "http:" ||
    url.hostname !== "127.0.0.1" ||
    !url.port ||
    url.origin !== new URL(server.url).origin ||
    url.username ||
    url.password
  )
    throw new Error("Capture requires the project's local preview server.")
  const deadline = setTimeout(
    () => chrome.fail(new Error("Timed out waiting for " + (id ?? "case discovery") + ".")),
    options.timeout,
  )
  try {
    const { browserContextId } = await chrome.send<{ browserContextId: string }>(
      "Target.createBrowserContext",
    )
    const { targetId } = await chrome.send<{ targetId: string }>("Target.createTarget", {
      url: "about:blank",
      browserContextId,
    })
    const { sessionId } = await chrome.send<{ sessionId: string }>("Target.attachToTarget", {
      targetId,
      flatten: true,
    })
    const send = <T = unknown>(method: string, params?: object) =>
      chrome.send<T>(method, params, sessionId)
    chrome.onEvent = (event) => {
      if (event.sessionId !== sessionId) return
      if (event.method === "Fetch.requestPaused") {
        const request = event.params as Request
        const requestId = request.requestId
        if (allowed(request, url))
          void send("Fetch.continueRequest", { requestId }).catch(chrome.fail)
        else {
          void send("Fetch.failRequest", { requestId, errorReason: "BlockedByClient" }).catch(
            chrome.fail,
          )
          chrome.fail(new Error("Blocked a request outside the local preview."))
        }
      } else if (event.method === "Runtime.exceptionThrown") {
        const { exceptionDetails: error } = event.params as Required<Evaluation<unknown>>
        chrome.fail(previewError(error))
      } else if (
        event.method === "Page.windowOpen" ||
        event.method === "Page.frameRequestedNavigation" ||
        event.method === "Page.javascriptDialogOpening"
      ) {
        chrome.fail(new Error("Blocked navigation or a dialog during capture."))
      } else if (event.method === "Log.entryAdded") {
        const { entry } = event.params as { entry: { source: string; level: string } }
        if (entry.source === "security" && entry.level === "error")
          chrome.fail(new Error("The preview violated its local content policy."))
      }
    }
    await Promise.all([
      chrome.send("Browser.setDownloadBehavior", { behavior: "deny", browserContextId }),
      send("Page.enable"),
      send("Runtime.enable"),
      send("Log.enable"),
      send("Fetch.enable"),
      send("Network.setBypassServiceWorker", { bypass: true }),
      send("Emulation.setDeviceMetricsOverride", {
        width: options.width,
        height: options.height,
        deviceScaleFactor: 1,
        mobile: !!options.mobile,
      }),
      ...(options.mobile ? [send("Emulation.setTouchEmulationEnabled", { enabled: true })] : []),
      send("Emulation.setLocaleOverride", { locale: options.locale }),
      send("Emulation.setEmulatedMedia", {
        features: [
          {
            name: "prefers-reduced-motion",
            value: options.reducedMotion ? "reduce" : "no-preference",
          },
          ...(options.mode === "system"
            ? []
            : [{ name: "prefers-color-scheme", value: options.mode }]),
        ],
      }),
    ])
    const { errorText } = await send<{ errorText?: string }>("Page.navigate", { url: url.href })
    if (errorText) throw new Error("Could not load the preview. " + errorText)
    // Resolve class aliases once. Only the selected state's design checks
    // and relevant exclusions need to travel with the DOM hooks.
    const hooks = id ? [...catalogFor(project).classes] : []
    const { checks, ignored } = id ? forCase(project, id) : { checks: [], ignored: [] }
    const { result, exceptionDetails } = await send<
      Evaluation<Awaited<ReturnType<typeof readFrame>>>
    >("Runtime.evaluate", {
      expression:
        "(" +
        readFrame.toString() +
        ")(" +
        inspectDom.toString() +
        "," +
        JSON.stringify(hooks) +
        "," +
        (id ? inspectorSource : "undefined") +
        "," +
        JSON.stringify(checks) +
        "," +
        JSON.stringify(ignored) +
        "," +
        (options.critique ? "true" : "false") +
        ")",
      awaitPromise: true,
      returnByValue: true,
    })
    if (exceptionDetails) throw previewError(exceptionDetails)
    const page = result.value
    if (!page || page.href !== url.href || page.id !== (id ?? ""))
      throw new Error("Chrome returned a different preview than requested.")
    if (page.width !== options.width || page.height !== options.height)
      throw new Error("Chrome returned a different viewport than requested.")
    if (id && !page.evidence) throw new Error("No rendered view to inspect.")
    const diagnostics = id && page.evidence ? await audit(project, id, page.evidence, send) : []
    let png: Buffer | undefined
    if (id && options.output !== undefined) {
      const { data } = await send<{ data: string }>("Page.captureScreenshot", {
        format: "png",
        fromSurface: true,
        captureBeyondViewport: false,
      })
      png = checkPng(data, options)
    }
    if (id) {
      // A late host failure must invalidate the image even if capture succeeded.
      const { result } = await send<Evaluation<typeof window.__flickReady>>("Runtime.evaluate", {
        expression: "window.__flickReady",
        returnByValue: true,
      })
      const status = result.value
      if (status?.state === "error") throw new Error(status.message)
      if (status?.state !== "ready" || status.id !== id)
        throw new Error("The preview changed during capture.")
    }
    delete chrome.onEvent
    await chrome.send("Target.disposeBrowserContext", { browserContextId })
    return {
      cases: page.cases,
      width: page.width,
      height: page.height,
      display: page.evidence?.display,
      patterns: page.evidence?.composition.patterns ?? [],
      critique: page.evidence?.composition.critique ?? [],
      coverage:
        page.evidence && page.evidence.source
          ? {
              scope: "mounted-state" as const,
              source: page.evidence.source,
              inspected: page.evidence.count,
              controls: page.evidence.controls.length,
              fields: page.evidence.fieldCount,
              validationDeclared: page.evidence.declared,
              validationOptional: page.evidence.optional,
              checks: page.evidence.measuredChecks,
              composition: {
                elements: page.evidence.composition.elements,
                groups: page.evidence.composition.patterns.length,
              },
              skipped: page.evidence.skipped,
            }
          : undefined,
      png,
      diagnostics,
    }
  } finally {
    clearTimeout(deadline)
    delete chrome.onEvent
  }
}
