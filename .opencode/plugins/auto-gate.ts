import { Plugin } from "@opencode/plugin"
import { execFile } from "node:child_process"
import { isAbsolute, relative } from "node:path"
import { promisify } from "node:util"

const execFileAsync = promisify(execFile)

// Only tools that can change source files trigger the gate.
const WRITE_TOOLS = new Set(["write", "edit", "patch", "apply_patch", "multiedit"])
const PATH_KEYS = new Set(["filepath", "file_path", "file", "filename", "path"])
const SOURCE_FILE = /^(app|components)\/.*\.tsx?$/

// Tool inputs are untyped at the hook boundary; collect path arguments from the
// common shapes used by write/edit/patch without reading file contents.
function collectPaths(value: unknown, depth: number, out: string[]): void {
  if (depth > 6 || value === null || typeof value !== "object") return
  if (Array.isArray(value)) {
    for (const item of value) collectPaths(item, depth + 1, out)
    return
  }
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (PATH_KEYS.has(key.toLowerCase()) && typeof child === "string") out.push(child)
    else collectPaths(child, depth + 1, out)
  }
}

function isSourceEdit(input: unknown, cwd: string): boolean {
  const paths: string[] = []
  collectPaths(input, 0, paths)
  return paths.some((candidate) => {
    const path = isAbsolute(candidate) ? relative(cwd, candidate) : candidate
    return SOURCE_FILE.test(path.replace(/\\/g, "/"))
  })
}

// Run the project's own TypeScript compiler; a non-zero exit still carries the
// diagnostics on stdout, so both paths are treated as output to report.
async function runTypecheck(cwd: string): Promise<string> {
  const command = process.platform === "win32" ? "npx.cmd" : "npx"
  try {
    const { stdout, stderr } = await execFileAsync(command, ["tsc", "--noEmit"], {
      cwd,
      shell: process.platform === "win32",
      windowsHide: true,
      timeout: 120_000,
      maxBuffer: 4 * 1024 * 1024,
    })
    return `${stdout ?? ""}${stderr ?? ""}`.trim()
  } catch (error) {
    const failure = error as { stdout?: string; stderr?: string; message?: string }
    return `${failure.stdout ?? ""}${failure.stderr ?? ""}`.trim() || failure.message || "npx tsc --noEmit failed"
  }
}

export default Plugin.define({
  id: "aseta-auto-gate",
  async setup(ctx) {
    const cwd = ctx.location?.directory ?? process.cwd()

    await ctx.tool.hook("execute.after", async (event) => {
      if (event.status !== "completed") return
      if (!WRITE_TOOLS.has(event.tool)) return
      if (!isSourceEdit(event.input, cwd)) return

      const diagnostics = await runTypecheck(cwd)
      if (!diagnostics) return

      const report = `[ASETA auto-gate] npx tsc --noEmit found type errors after editing app/ or components/:\n${diagnostics}`
      const previous = event.result.content

      event.result = {
        ...event.result,
        content:
          typeof previous === "string"
            ? `${previous}\n\n${report}`
            : [...(previous ?? []), { type: "text" as const, text: report }],
        metadata: { ...event.result.metadata, asetaTypecheck: "failed" },
      }
    })
  },
})
