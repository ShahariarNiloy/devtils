/** Generated inputs, cached on disk by payload key (perf/.cache/inputs, git-ignored). */
import fs from "node:fs";
import path from "node:path";
import type { Payload } from "./tools";

export const CACHE = path.resolve(__dirname, "..", ".cache", "inputs");

/** Write the payload to the cache if it isn't there yet; returns its path. */
export async function materialise(p: Payload): Promise<string> {
  const file = path.join(CACHE, p.key);
  if (!fs.existsSync(file)) {
    fs.mkdirSync(CACHE, { recursive: true });
    const data = await p.make();
    fs.writeFileSync(file + ".tmp", typeof data === "string" ? data : Buffer.from(data));
    fs.renameSync(file + ".tmp", file);
  }
  return file;
}

export function materialiseAll(ps: Payload[]): Promise<string[]> {
  return Promise.all(ps.map(materialise));
}
