import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

// A build takes the whole machine for a while: exports run one after another,
// and a screen already being exported is not built again.
let queue: Promise<unknown> = Promise.resolve();
const pending = new Map<string, Promise<string>>();

export function exportFileName(screen: string): string {
  return `${screen.replaceAll("/", "-")}.html`;
}

// Builds the screen as one HTML file in a process of its own and returns the file's text.
export function exportScreen(root: string, screen: string): Promise<string> {
  const key = `${root}\0${screen}`;
  const running = pending.get(key);
  if (running) {
    return running;
  }
  const run = queue.then(() => buildExport(root, screen)).finally(() => pending.delete(key));
  pending.set(key, run);
  queue = run.catch(() => undefined);
  return run;
}

async function buildExport(root: string, screen: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "studio-export-"));
  const output = join(dir, exportFileName(screen));
  try {
    await new Promise<void>((resolvePromise, reject) => {
      const child = spawn(process.execPath, ["scripts/export-screen.mjs", screen, output, join(dir, "build")], {
        cwd: root,
        env: { ...process.env, NODE_ENV: "production" },
        stdio: ["ignore", "ignore", "pipe"],
      });
      let errors = "";
      child.stderr.on("data", (chunk: Buffer) => {
        errors = (errors + chunk.toString()).slice(-4000);
      });
      child.on("error", reject);
      child.on("close", (code) => {
        if (code === 0) {
          resolvePromise();
        } else {
          reject(new Error(errors.trim() || `Export exited with code ${code}.`));
        }
      });
    });
    return await readFile(output, "utf8");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
