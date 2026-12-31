import { spawn } from "node:child_process"
import { accessSync, constants, statSync } from "node:fs"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { delimiter, isAbsolute, join } from "node:path"
import { Readable, Writable } from "node:stream"
import type { CaptureOptions } from "../types.js"

function executable(explicit: string | undefined): string {
  const paths = (process.env.PATH ?? "").split(delimiter).filter(isAbsolute)
  const names =
    process.platform === "win32"
      ? ["chrome.exe", "chromium.exe"]
      : ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"]
  const choices = explicit
    ? isAbsolute(explicit)
      ? [explicit]
      : paths.map((dir) => join(dir, explicit))
    : [
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/Applications/Chromium.app/Contents/MacOS/Chromium",
        ...paths.flatMap((dir) => names.map((name) => join(dir, name))),
        ...[process.env.PROGRAMFILES, process.env.LOCALAPPDATA].flatMap((path) =>
          path ? [join(path, "Google/Chrome/Application/chrome.exe")] : [],
        ),
      ]
  for (const candidate of choices) {
    try {
      accessSync(candidate, constants.X_OK)
      if (statSync(candidate).isFile()) return candidate
    } catch {
      /* Try the next installed binary. */
    }
  }
  throw new Error("Chrome or Chromium not found. Pass --browser with its executable path.")
}

interface Response {
  id?: number
  result?: unknown
  error?: { message: string }
  sessionId?: string
  method?: string
  params?: unknown
}
export interface Chrome {
  send<T = unknown>(method: string, params?: object, sessionId?: string): Promise<T>
  onEvent?: (event: Response) => void
  fail: (error: Error) => void
}

// Chrome reads null-delimited commands on child fd 3 and writes replies on fd 4.
// No debugger socket, browser discovery, existing profile or external driver.
export async function withChrome<T>(
  options: CaptureOptions,
  run: (chrome: Chrome) => Promise<T>,
): Promise<T> {
  options.signal?.throwIfAborted()
  const bin = executable(options.browser)
  const profile = await mkdtemp(join(tmpdir(), "flick-chrome-"))
  try {
    const child = spawn(
      bin,
      [
        "--headless",
        "--remote-debugging-pipe",
        "--user-data-dir=" + profile,
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-extensions",
        "--disable-sync",
        "--disable-background-networking",
        "--disable-component-update",
        "--no-proxy-server",
        "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
        "--disable-default-apps",
        "--lang=" + options.locale,
        "about:blank",
      ],
      {
        stdio: ["ignore", "ignore", "pipe", "pipe", "pipe"],
        windowsHide: true,
        // Pass only platform paths and locale. Keep shell credentials out of Chrome.
        env: {
          PATH: process.env.PATH,
          HOME: process.env.HOME,
          LANG: process.env.LANG,
          TMPDIR: process.env.TMPDIR,
          SystemRoot: process.env.SystemRoot,
          TEMP: process.env.TEMP,
          TMP: process.env.TMP,
        },
      },
    )
    let stderr = ""
    child.stderr?.setEncoding("utf8").on("data", (s: string) => {
      stderr = (stderr + s).slice(-2048)
    })
    const exited = new Promise<void>((resolve) => child.once("close", () => resolve()))
    let next = 0
    let fatal: Error | undefined
    const pending = new Map<
      number,
      { resolve: (value: unknown) => void; reject: (error: Error) => void }
    >()
    function fail(error: Error) {
      fatal ??= error
      for (const request of pending.values()) request.reject(fatal)
      pending.clear()
    }
    child.once("error", fail)
    child.once("exit", () =>
      fail(
        new Error(
          "Chrome exited early. Check the installed browser and sandbox. " +
            stderr.trim().split("\n").at(-1),
        ),
      ),
    )
    const input = child.stdio[3]
    const output = child.stdio[4]
    if (!(input instanceof Writable && output instanceof Readable)) {
      child.kill()
      await exited
      throw new Error("Chrome did not open its private capture pipe.")
    }
    input.on("error", fail)
    output.on("error", fail)
    const write = (method: string, params: object = {}, sessionId?: string) => {
      const id = ++next
      input.write(JSON.stringify({ id, method, params, sessionId }) + "\0")
      return id
    }
    const chrome: Chrome = {
      fail,
      send<T>(method: string, params?: object, sessionId?: string): Promise<T> {
        if (fatal) return Promise.reject(fatal)
        return new Promise<T>((resolve, reject) => {
          const id = write(method, params, sessionId)
          pending.set(id, { resolve: (value) => resolve(value as T), reject })
        })
      },
    }
    let buffer = ""
    output.setEncoding("utf8").on("data", (chunk: string) => {
      let start = 0
      let end: number
      while ((end = chunk.indexOf("\0", start)) >= 0) {
        const raw = buffer + chunk.slice(start, end)
        start = end + 1
        buffer = ""
        if (!raw) continue
        try {
          const packet: Response = JSON.parse(raw)
          if (packet.id === undefined) {
            chrome.onEvent?.(packet)
            continue
          }
          const request = pending.get(packet.id)
          pending.delete(packet.id)
          if (packet.error) request?.reject(new Error(packet.error.message))
          else request?.resolve(packet.result)
        } catch {
          fail(new Error("Invalid reply from Chrome."))
        }
      }
      buffer += chunk.slice(start)
    })
    const abort = () => fail(new Error("Capture cancelled."))
    options.signal?.addEventListener("abort", abort, { once: true })
    try {
      options.signal?.throwIfAborted()
      const value = await run(chrome)
      if (fatal) throw fatal
      return value
    } finally {
      options.signal?.removeEventListener("abort", abort)
      delete chrome.onEvent
      if (!input.destroyed) write("Browser.close")
      const kill = setTimeout(() => child.kill("SIGKILL"), 1500)
      try {
        await exited
      } finally {
        clearTimeout(kill)
      }
    }
  } finally {
    await rm(profile, { force: true, recursive: true, maxRetries: 5 })
  }
}
