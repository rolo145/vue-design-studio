import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { withScreenStatus } from "../shared/screenStatus";
import { scanDesigns } from "../server/utils/designs";
import { updateScreenStatus } from "../server/utils/screenStatus";

let root: string;
const roundFile = () => join(root, "designs/sample/01/round.json");

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "vue-design-studio-"));
  await mkdir(join(root, "designs/sample/01"), { recursive: true });
  await writeFile(join(root, "designs/sample/01/a.vue"), "");
  await writeFile(join(root, "designs/sample/01/b.vue"), "");
  await writeFile(join(root, "designs/sample/flat.vue"), "");
});

describe("withScreenStatus", () => {
  it("sets a status and keeps the other fields", () => {
    const text = withScreenStatus(JSON.stringify({ title: "T", sources: { b: "01/a" } }), "b", "chosen");
    expect(JSON.parse(text)).toEqual({ title: "T", sources: { b: "01/a" }, status: { b: "chosen" } });
  });

  it("drops the status field when the last one is cleared", () => {
    expect(JSON.parse(withScreenStatus(JSON.stringify({ status: { a: "rejected" } }), "a", null))).toEqual({});
  });

  it("refuses a file that is not an object", () => {
    expect(() => withScreenStatus("[1]", "a", "chosen")).toThrow();
    expect(() => withScreenStatus("{bad", "a", "chosen")).toThrow();
  });
});

describe("screen status on a canvas", () => {
  it("writes round.json and shows up in the tree", async () => {
    await updateScreenStatus(root, "sample", "01/b", "approved");
    expect(JSON.parse(await readFile(roundFile(), "utf8"))).toEqual({ status: { b: "approved" } });
    const node = (await scanDesigns(root))[0]!;
    expect(node.rounds.find((round) => round.name === "01")!.status).toEqual({ "01/b": "approved" });
  });

  it("ignores statuses of missing screens and unknown values", async () => {
    await writeFile(roundFile(), JSON.stringify({ status: { a: "chosen", gone: "chosen", b: "maybe" } }));
    expect((await scanDesigns(root))[0]!.rounds.find((round) => round.name === "01")!.status).toEqual({ "01/a": "chosen" });
  });

  it("refuses screens outside a round, unknown screens and a broken round.json", async () => {
    await expect(updateScreenStatus(root, "sample", "flat", "chosen")).rejects.toMatchObject({ statusCode: 400 });
    await expect(updateScreenStatus(root, "sample", "01/missing", "chosen")).rejects.toMatchObject({ statusCode: 400 });
    await writeFile(roundFile(), "{bad");
    await expect(updateScreenStatus(root, "sample", "01/a", "chosen")).rejects.toMatchObject({ statusCode: 422 });
    expect(await readFile(roundFile(), "utf8")).toBe("{bad");
  });
});
