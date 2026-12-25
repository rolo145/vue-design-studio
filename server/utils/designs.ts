import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { isSafeName } from "../../shared/board";
import { isRoundName, parseRoundMeta, roundNumber, type DesignNode, type DesignRound } from "../../shared/designTree";

type Scanned = { name: string; screens: { id: string; mtime: number }[]; round: DesignRound };

async function listNotes(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => entry.name.slice(0, -".md".length))
    .filter(isSafeName)
    .sort();
}

async function listVue(dir: string, prefix: string): Promise<{ id: string; mtime: number }[]> {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  const files = entries.filter((entry) => entry.isFile() && entry.name.endsWith(".vue")).map((entry) => entry.name).map((name) => name.slice(0, -".vue".length)).filter(isSafeName).sort();
  return Promise.all(files.map(async (file) => ({
    id: `${prefix}${file}`,
    mtime: (await stat(join(dir, `${file}.vue`)).catch(() => null))?.mtimeMs ?? 0,
  })));
}

function modifiedTimes(screens: { id: string; mtime: number }[]): Record<string, number> {
  return Object.fromEntries(screens.map((s) => [s.id, s.mtime]));
}

async function scanNode(dir: string, name: string, path: string): Promise<DesignNode> {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  const directories = entries.filter((entry) => entry.isDirectory() && isSafeName(entry.name)).map((entry) => entry.name).sort();
  const roundNames = directories.filter(isRoundName).sort((a, b) => roundNumber(a) - roundNumber(b) || (a < b ? -1 : a > b ? 1 : 0));
  const notes = await listNotes(dir);

  const scanned: Scanned[] = [];
  const flat = await listVue(dir, "");
  if (flat.length > 0) {
    scanned.push({
      name: "",
      screens: flat,
      round: { name: null, title: "Screens", description: "", invalid: false, screens: flat.map((s) => s.id), sources: {}, modified: modifiedTimes(flat) },
    });
  }
  const metas = new Map<string, Record<string, string>>();
  for (const roundName of roundNames) {
    const screens = await listVue(join(dir, roundName), `${roundName}/`);
    const roundNotes = await listNotes(join(dir, roundName));
    const { meta, invalid } = parseRoundMeta(await readFile(join(dir, roundName, "round.json"), "utf8").catch(() => null));
    metas.set(roundName, meta.sources ?? {});
    scanned.push({
      name: roundName,
      screens,
      round: {
        name: roundName,
        title: meta.title?.trim() ? meta.title : `Round ${roundNumber(roundName)}`,
        description: meta.description ?? "",
        invalid,
        screens: screens.map((s) => s.id),
        sources: {},
        modified: modifiedTimes(screens),
        status: Object.fromEntries(Object.entries(meta.status ?? {})
          .map(([local, status]) => [`${roundName}/${local}`, status] as const)
          .filter(([id]) => screens.some((s) => s.id === id))),
        ...(roundNotes.length > 0 ? { notes: roundNotes } : {}),
      },
    });
  }
  const known = new Set(scanned.flatMap((s) => s.round.screens));
  for (const item of scanned) {
    for (const [local, target] of Object.entries(metas.get(item.name) ?? {})) {
      const id = `${item.name}/${local}`;
      if (item.round.screens.includes(id) && known.has(target) && target !== id) {
        item.round.sources[id] = target;
      }
    }
  }

  const children: DesignNode[] = [];
  for (const childName of directories.filter((d) => !isRoundName(d))) {
    children.push(await scanNode(join(dir, childName), childName, `${path}/${childName}`));
  }
  const own = scanned.flatMap((s) => s.screens);
  return {
    name,
    path,
    isCanvas: scanned.length > 0,
    rounds: scanned.map((s) => s.round),
    notes,
    children,
    screens: own.length + children.reduce((sum, child) => sum + child.screens, 0),
    updatedAt: Math.max(0, ...own.map((s) => s.mtime), ...children.map((child) => child.updatedAt)),
  };
}

export async function scanDesigns(root: string): Promise<DesignNode[]> {
  const base = join(root, "designs");
  const entries = await readdir(base, { withFileTypes: true }).catch(() => []);
  const names = entries.filter((entry) => entry.isDirectory() && isSafeName(entry.name)).map((entry) => entry.name).sort();
  return Promise.all(names.map((name) => scanNode(join(base, name), name, name)));
}
