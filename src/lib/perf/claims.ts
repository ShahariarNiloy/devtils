/**
 * Speed wording on the site, generated from the harness results so every
 * number is a measured one (the speed plan's claim rules: name a number,
 * take it from the harness, state the conditions — the benchmarks page
 * linked beside each claim lists machine, browser, date and method).
 * Server-only (reads the results file).
 */
import { benchFor } from "./results";

const jsonOneMb = benchFor("json-formatter")?.cases.find((c) => c.id === "size-1MB" && c.condition === "desktop" && c.ok === c.runs && c.runs > 0);

/** The home page "Fast." card: the JSON formatter's median time to open a 1 MB file on desktop. */
export const FAST_CLAIM = jsonOneMb ? `A 1 MB JSON file opens in ${jsonOneMb.ttr[0]} ms.` : "Every tool timed — see the benchmarks.";

const jsonBig = benchFor("json-formatter")?.cases.find((c) => c.id === "size-49.9MB" && c.condition === "desktop" && c.ok === c.runs && c.runs > 0);

/** "277 ms", "1.3 seconds": milliseconds under a second, else seconds to one decimal. */
function spoken(ms: number): string {
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} seconds`;
}

/**
 * The home page speed sentence, split so the measured part can be set apart:
 * the JSON formatter's median time to open its largest accepted file (49.9 MB,
 * just under the 50 MB limit) on desktop. Null without a clean measurement.
 */
export const SPEED_SENTENCE = jsonBig ? { lead: "A 50 MB JSON file opens in", value: spoken(jsonBig.ttr[0]) } : null;
