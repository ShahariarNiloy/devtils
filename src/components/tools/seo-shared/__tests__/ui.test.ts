/**
 * SEO tools in a real browser (A4, A6, F1, F3, I4, K3–K5): renders each tool
 * page and drives it — picks dropdown values, loads presets, switches modes,
 * reads the footer badge — at desktop width and at 390 px (touch, so the
 * dropdowns are the phone's native picker).
 *
 * Needs a running app (`pnpm dev`); point BASE_URL at it (default
 * http://localhost:3000). Every request off that origin is blocked or mocked,
 * so nothing reaches the internet: /api/seo/fetch is answered with a canned
 * page, and the Open Graph sample image with a local PNG.
 *
 * Run: npx tsx src/components/tools/seo-shared/__tests__/ui.test.ts
 */
import fs from "node:fs";
import path from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
/* eslint-disable no-console */

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const ORIGIN = new URL(BASE).origin;
const PNG = fs.readFileSync(path.join(__dirname, "..", "..", "..", "..", "..", "public", "og", "default.png"));

let pass = 0;
let fail = 0;
function check(name: string, ok: boolean, hint?: unknown) {
  if (ok) {
    pass++;
    console.log(`  ✓ ${name}`);
  } else {
    fail++;
    console.error(`  ✗ ${name}`);
    if (hint !== undefined) console.error(`      ${typeof hint === "string" ? hint : JSON.stringify(hint)}`);
  }
}

const SEO_TOOLS = [
  "hreflang-generator",
  "hreflang-validator",
  "hreflang-sitemap",
  "canonical-generator",
  "robots-txt-generator",
  "sitemap-validator",
  "meta-preview",
  "open-graph-generator",
  "json-ld-generator",
] as const;
/** Tools that send nothing anywhere: the only ones allowed to say "Local-only" (A6). */
const LOCAL_ONLY = new Set(["canonical-generator", "hreflang-sitemap", "json-ld-generator"]);

const VIEWPORTS = [
  { name: "desktop", viewport: { width: 1280, height: 900 }, hasTouch: false, isMobile: false },
  { name: "390 px", viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
] as const;

const PASTED = (title: string) =>
  `<!doctype html><html lang="en"><head><title>${title}</title><meta name="description" content="A page about pricing plans for teams of every size."></head><body><h1>Pricing</h1></body></html>`;

const FETCHED = {
  page: {
    hops: [{ url: "https://example.com/", status: 200 }],
    finalUrl: "https://example.com/",
    status: 200,
    headers: { "content-type": "text/html" },
    contentType: "text/html",
    body: PASTED("Fetched page title"),
    truncated: false,
    ms: 12,
  },
  robots: null,
};

async function newContext(browser: Browser, vp: (typeof VIEWPORTS)[number]): Promise<{ ctx: BrowserContext; offsite: string[] }> {
  const ctx = await browser.newContext({ viewport: vp.viewport, hasTouch: vp.hasTouch, isMobile: vp.isMobile });
  const offsite: string[] = [];
  await ctx.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin === ORIGIN) {
      if (url.pathname === "/api/seo/fetch") return route.fulfill({ json: FETCHED });
      if (url.pathname === "/api/seo/assets") return route.fulfill({ json: { assets: [] } });
      return route.continue();
    }
    offsite.push(url.href);
    if (/\.(png|jpe?g|webp|gif)$/i.test(url.pathname)) return route.fulfill({ body: PNG, contentType: "image/png" });
    return route.abort();
  });
  return { ctx, offsite };
}

async function open(page: Page, slug: string) {
  await page.goto(`${BASE}/tools/${slug}`, { waitUntil: "domcontentloaded", timeout: 120_000 });
  // The tool is a client chunk; wait until it has hydrated and drawn its footer.
  const badge = page.getByText(/Local-only|our server|loads the image|Our server fetches/).first();
  await badge.waitFor({ timeout: 60_000 });
  // Server HTML shows up before React takes over; typing before then is lost.
  await until(() => badge.evaluate((el) => Object.keys(el).some((k) => k.startsWith("__reactFiber"))), 60_000);
  // On touch screens the dropdowns swap to the native picker right after.
  if (await page.evaluate("matchMedia('(pointer: coarse)').matches")) await page.locator("main select:not([aria-hidden=true])").first().waitFor({ state: "attached", timeout: 10_000 }).catch(() => undefined);
}

/** Every visible control in the page's tool area that has no accessible name. */
function unnamedControls(page: Page): Promise<string[]> {
  // A string, not a function: tsx's name helpers don't exist inside the page.
  return page.evaluate<string[]>(`(() => {
    const root = document.querySelector("main") ?? document.body;
    const text = (ids) => (ids ? ids.split(/\\s+/).map((i) => document.getElementById(i)?.textContent?.trim() ?? "").join(" ").trim() : "");
    const out = [];
    for (const el of root.querySelectorAll("button, input, textarea, select, [role=combobox]")) {
      if (el.offsetParent === null || el.type === "hidden" || el.closest("[aria-hidden=true]")) continue;
      const label = el.closest("label");
      const forLabel = el.id ? document.querySelector('label[for="' + CSS.escape(el.id) + '"]') : null;
      const name =
        el.getAttribute("aria-label")?.trim() ||
        text(el.getAttribute("aria-labelledby")) ||
        (el.tagName === "BUTTON" ? el.textContent?.trim() : "") ||
        label?.textContent?.trim() ||
        forLabel?.textContent?.trim() ||
        el.getAttribute("title")?.trim() ||
        "";
      if (!name) out.push(el.outerHTML.slice(0, 120));
    }
    return out;
  })()`);
}

/** Polls until `cond` holds (React renders after the event), up to 5 s. */
async function until(cond: () => Promise<boolean>, ms = 5000): Promise<boolean> {
  const end = Date.now() + ms;
  for (;;) {
    if (await cond()) return true;
    if (Date.now() > end) return false;
    await new Promise((res) => setTimeout(res, 100));
  }
}
const bodyText = (page: Page) => page.locator("body").innerText();

/** Picks a value in one of our dropdowns: Radix on desktop, the native picker on touch. */
async function pick(page: Page, name: string, option: string, touch: boolean) {
  if (touch) {
    await page.getByRole("combobox", { name }).selectOption({ label: option });
  } else {
    await page.getByRole("combobox", { name }).click();
    await page.getByRole("option", { name: option, exact: true }).click();
  }
}

async function run(browser: Browser, vp: (typeof VIEWPORTS)[number]) {
  const touch = vp.hasTouch;
  const tag = `[${vp.name}]`;
  const { ctx, offsite } = await newContext(browser, vp);
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  console.log(`${tag} A4 and A6 — every SEO tool`);
  for (const slug of SEO_TOOLS) {
    await open(page, slug);
    const unnamed = await unnamedControls(page);
    check(`${tag} A4 ${slug}: every button, input and dropdown has a name`, unnamed.length === 0, unnamed);
    const localOnly = await page.getByText("Local-only", { exact: true }).count();
    const sends = await page.getByText(/our server|loads the image from its host/).count();
    if (LOCAL_ONLY.has(slug)) check(`${tag} A6 ${slug}: badge reads "Local-only"`, localOnly === 1 && sends === 0, { localOnly, sends });
    else check(`${tag} A6 ${slug}: badge says what is sent, not "Local-only"`, localOnly === 0 && sends > 0, { localOnly, sends });
  }

  console.log(`${tag} A4 — row labels and icon-only buttons`);
  await open(page, "robots-txt-generator");
  check(`${tag} A4 row inputs are named "<column>, row N"`, (await page.getByRole("textbox", { name: "User-agent, row 1", exact: true }).count()) === 1 && (await page.getByRole("textbox", { name: "Path, row 2", exact: true }).count()) === 1);
  const ua = page.getByRole("textbox", { name: "User-agent, row 1", exact: true });
  check(`${tag} A4 the example stays a placeholder, not the label`, (await ua.getAttribute("placeholder")) === "*");
  const before = await page.getByRole("button", { name: /^Remove row \d+$/ }).count();
  await page.getByRole("button", { name: "Remove row 1", exact: true }).click();
  check(`${tag} A4 "Remove row 1" is a named icon button that removes the row`, (await page.getByRole("button", { name: /^Remove row \d+$/ }).count()) === before - 1);
  await page.getByRole("button", { name: "More actions", exact: true }).click();
  check(`${tag} A4 "More actions" is a named icon button that opens the menu`, (await page.getByRole("menuitem").count()) > 0);
  await page.keyboard.press("Escape");

  console.log(`${tag} J — JSON-LD generator: every schema type renders`);
  await open(page, "json-ld-generator");
  const types = page.getByRole("group", { name: "Schema type" });
  const typeNames = await types.getByRole("button").allTextContents();
  const crashed: string[] = [];
  for (const name of typeNames) {
    await types.getByRole("button", { name, exact: true }).click();
    if (!(await until(async () => (await page.getByRole("group", { name: "Schema type" }).count()) === 1, 3000))) {
      crashed.push(name);
      await open(page, "json-ld-generator");
    }
  }
  // Product and SoftwareApplication have dropdowns with an empty "Choose…" option (value ""),
  // which Radix Select rejects by throwing: the page used to crash on switching to them.
  check(`${tag} J every one of the ${typeNames.length} schema types opens without crashing`, typeNames.length === 10 && crashed.length === 0, { typeNames, crashed });

  console.log(`${tag} F1 — rule type is a dropdown`);
  await open(page, "robots-txt-generator");
  const typeBox = page.getByRole("combobox", { name: "Rule type, row 1" });
  check(`${tag} F1 row 1's rule type is a dropdown, not a text box`, (await typeBox.count()) === 1 && (await page.getByRole("textbox", { name: "Rule type, row 1" }).count()) === 0);
  if (touch) {
    const labels = await typeBox.locator("option").allTextContents();
    check(`${tag} F1 the native picker offers exactly Allow and Disallow`, labels.join(",") === "Allow,Disallow", labels);
  } else {
    await typeBox.click();
    const labels = await page.getByRole("option").allTextContents();
    check(`${tag} F1 the list offers exactly Allow and Disallow`, labels.join(",") === "Allow,Disallow", labels);
    await page.keyboard.press("Escape");
  }
  const outBefore = await page.locator("body").innerText();
  await pick(page, "Rule type, row 1", "Allow", touch);
  const rewritten = await until(async () => {
    const t = await bodyText(page);
    return /(^|\n)\s*Allow: \/admin\//.test(t) && !/Disallow: \/admin\//.test(t);
  });
  check(`${tag} F1 choosing Allow rewrites the rule in the output`, /Disallow: \/admin\//.test(outBefore) && rewritten);

  console.log(`${tag} F3 — a preset resets sitemap and crawl-delay`);
  await open(page, "robots-txt-generator");
  await page.getByRole("textbox", { name: "Crawl-delay in seconds" }).fill("10");
  const sitemapBox = page.getByRole("textbox", { name: "Sitemap URL" });
  check(`${tag} F3 setup: sitemap and crawl-delay are in the output`, await until(async () => /Sitemap: https:\/\/example\.com\/sitemap\.xml/.test(await bodyText(page)) && /Crawl-delay: 10/.test(await bodyText(page))));
  await page.getByRole("button", { name: "Block everything", exact: true }).click();
  const afterPreset = await page.locator("body").innerText();
  check(`${tag} F3 after "Block everything" the sitemap and crawl-delay fields are empty`, (await sitemapBox.inputValue()) === "" && (await page.getByRole("textbox", { name: "Crawl-delay in seconds" }).inputValue()) === "");
  check(`${tag} F3 and the output has neither`, !/Sitemap:|Crawl-delay:/.test(afterPreset) && /Disallow: \/(\n|$)/.test(afterPreset));

  console.log(`${tag} I4 — the Open Graph badge is honest about the image request`);
  offsite.length = 0;
  await open(page, "open-graph-generator");
  const badge = page.getByText(/The preview loads the image from its host/);
  check(`${tag} I4 the badge says the preview loads the image from its host`, (await badge.count()) === 1 && (await page.getByText("Local-only", { exact: true }).count()) === 0);
  await page.waitForTimeout(500);
  check(`${tag} I4 and the preview does request the sample image from its host`, offsite.some((u) => u === "https://utilyx.dev/og/default.png"), offsite);

  console.log(`${tag} K3–K5 — SEO checker paste mode`);
  await page.goto(`${BASE}/tools/seo-checker`, { waitUntil: "domcontentloaded", timeout: 120_000 });
  const modes = page.getByRole("group", { name: "What to check" });
  await modes.waitFor({ timeout: 60_000 });
  // The buttons are server-rendered; keep clicking until hydration makes them work.
  await until(async () => {
    await modes.getByRole("button", { name: "Paste source" }).click();
    return (await page.getByRole("textbox", { name: "Page source" }).count()) === 1;
  }, 60_000);
  check(`${tag} K4 paste mode's empty state reads "Paste a page's HTML to check it."`, (await page.getByText("Paste a page's HTML to check it.", { exact: true }).count()) === 1);
  check(`${tag} K3 paste mode has no "Check page" button`, (await page.getByRole("button", { name: "Check page" }).count()) === 0);
  await page.getByRole("textbox", { name: "Page source" }).fill(PASTED("First title"));
  const serp = page.getByRole("region", { name: "Google result preview" });
  await serp.getByText("First title").waitFor({ timeout: 10_000 }).catch(() => undefined);
  check(`${tag} K3 a report appears from the paste alone, no button pressed`, (await serp.getByText("First title").count()) > 0);
  await page.getByRole("textbox", { name: "Page source" }).fill(PASTED("Second title"));
  await serp.getByText("Second title").waitFor({ timeout: 10_000 }).catch(() => undefined);
  check(`${tag} K3 editing the source updates the report`, (await serp.getByText("Second title").count()) > 0 && (await serp.getByText("First title").count()) === 0);
  await modes.getByRole("button", { name: "Live URL" }).click();
  check(`${tag} K5 switching to Live URL clears the paste report`, (await page.getByRole("region", { name: "Google result preview" }).count()) === 0 && (await page.getByRole("heading", { name: "What it checks" }).count()) === 1);
  check(`${tag} K3 Live URL keeps its "Check page" button`, (await page.getByRole("button", { name: "Check page" }).count()) === 1);
  await page.getByRole("textbox", { name: "Page URL" }).fill("example.com");
  await page.getByRole("button", { name: "Check page" }).click();
  await page.getByRole("region", { name: "Google result preview" }).getByText("Fetched page title").waitFor({ timeout: 10_000 }).catch(() => undefined);
  check(`${tag} K5 setup: a (mocked) live check shows its report`, (await page.getByRole("region", { name: "Google result preview" }).getByText("Fetched page title").count()) > 0);
  await modes.getByRole("button", { name: "Paste source" }).click();
  check(`${tag} K5 switching to Paste source clears the live report`, (await page.getByText("Fetched page title").count()) === 0);
  await modes.getByRole("button", { name: "Live URL" }).click();
  check(`${tag} K5 and switching back doesn't bring it back`, (await page.getByText("Fetched page title").count()) === 0 && (await page.getByRole("heading", { name: "What it checks" }).count()) === 1);

  check(`${tag} no page errors`, errors.length === 0, errors);
  await ctx.close();
}

async function main() {
  try {
    const res = await fetch(BASE, { method: "HEAD" });
    if (!res.ok && res.status !== 405) throw new Error(String(res.status));
  } catch (e) {
    console.error(`No app at ${BASE} (${e instanceof Error ? e.message : String(e)}). Start it with \`pnpm dev\` or set BASE_URL.`);
    process.exit(2);
  }
  const browser = await chromium.launch();
  try {
    for (const vp of VIEWPORTS) await run(browser, vp);
  } finally {
    await browser.close();
  }
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) process.exit(1);
}

void main();
