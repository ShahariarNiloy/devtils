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
