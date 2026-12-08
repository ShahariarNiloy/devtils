/** Server fetch safety (L1–L4): the blocklist, checked without any network request. Run: npx tsx src/lib/seo-fetch/__tests__/blocklist.test.ts */
import fs from "node:fs";
import path from "node:path";
import { checkTarget, FETCH_LIMITS, FetchError, isPublicAddress, nextHop, resolvedProblem } from "../fetch-page";
/* eslint-disable no-console */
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

const refused = (raw: string) => {
  try {
    checkTarget(raw);
    return false;
  } catch (e) {
    return e instanceof FetchError;
  }
};
const API = path.join(__dirname, "..", "..", "..", "app", "api");
const routes = fs.readdirSync(path.join(API, "seo")).map((d) => path.join(API, "seo", d, "route.ts"));
check("L1 the routes that fetch user URLs are /api/seo/{fetch,assets,site,links}", routes.map((r) => path.basename(path.dirname(r))).sort().join(",") === "assets,fetch,links,site");
/** Each route's fetching module; none may use the global fetch directly. */
const MODULE: Record<string, string> = { fetch: "fetch-page.ts", assets: "inspect-asset.ts", site: "site-check.ts", links: "links-check.ts" };
for (const r of routes) {
  const name = path.basename(path.dirname(r));
  const route = fs.readFileSync(r, "utf8");
  const mod = fs.readFileSync(path.join(__dirname, "..", MODULE[name]), "utf8");
  const s = route + mod;
  check(`L1 ${name}: every fetch goes through checkTarget + fetchPublicPage`, /checkTarget/.test(s) && /fetchPublicPage/.test(s) && !/\bfetch\(/.test(route) && (name === "fetch" || !/\bfetch\(/.test(mod)));
  check(`L1 ${name}: rate limited`, /rateLimited\(clientIp\(req\)/.test(route));
}
const LISTED = [
  "http://localhost/", "http://localhost./", "http://app.localhost/",
  "http://127.0.0.1/", "http://127.255.255.254/", "http://[::1]/",
  "http://10.0.0.1/", "http://10.255.255.255/",
  "http://172.16.0.1/", "http://172.31.255.255/",
  "http://192.168.0.1/", "http://192.168.255.255/",
  "http://169.254.169.254/latest/meta-data/",
  "http://[fc00::1]/", "http://[fdff:ffff::1]/",
  "http://[fe80::1]/", "http://[febf::1]/",
  "http://0.0.0.0/",
  "http://2130706433/", "http://0x7f000001/", "http://[::ffff:127.0.0.1]/", "http://[::127.0.0.1]/",
];
const notRefused = LISTED.filter((u) => !refused(u));
check("L2 every listed private, loopback and link-local target is refused before connecting", notRefused.length === 0, notRefused);
// Loopback spelled other ways: IPv4-mapped IPv6, decimal, hex-dotted, octal.
for (const u of ["http://[::ffff:127.0.0.1]/", "http://2130706433/", "http://0x7f.0.0.1/", "http://017700000001/"]) {
  check(`L2 ${u} is refused as loopback`, refused(u));
}
// Carrier-grade NAT 100.64.0.0/10: both ends refused, the next address up is public.
check("L2 100.64.0.0/10 is refused (100.64.0.0, 100.64.0.1, 100.127.255.255)", ["http://100.64.0.0/", "http://100.64.0.1/", "http://100.127.255.255/"].every(refused));
check("L2 100.64.0.0/10 stops at its edges (100.63.255.255 and 100.128.0.0 are public)", isPublicAddress("100.63.255.255") && isPublicAddress("100.128.0.0"));
check("L2 a hostname resolving into 100.64.0.0/10 is refused", resolvedProblem([{ address: "100.100.100.200" }]) === "EPRIVATE");
const schemes = ["file:///etc/passwd", "ftp://example.com/", "gopher://example.com/", "javascript:alert(1)", "data:text/html,x"];
check("L2 non-http(s) schemes are refused", schemes.every(refused), schemes.filter((s) => !refused(s)));
const ports = ["http://example.com:8080/", "https://example.com:22/", "http://example.com:3000/", "https://example.com:8443/"];
check("L2 ports other than 80 and 443 are refused", ports.every(refused) && !refused("http://example.com:80/") && !refused("https://example.com:443/"));
check("L2 a public site passes", !refused("https://example.com/page"));
check("L2 a hostname resolving to a private address is refused", resolvedProblem([{ address: "10.1.2.3" }]) === "EPRIVATE" && resolvedProblem([{ address: "fe80::1" }]) === "EPRIVATE");
check("L2 one private address among public ones is enough to refuse", resolvedProblem([{ address: "93.184.216.34" }, { address: "127.0.0.1" }]) === "EPRIVATE");
check("L2 public resolutions pass; none at all is not found", resolvedProblem([{ address: "93.184.216.34" }, { address: "2606:2800:220:1:248:1893:25c8:1946" }]) === null && resolvedProblem([]) === "ENOTFOUND");
const base = new URL("https://example.com/a");
const hopRefused = (loc: string) => {
  try {
    nextHop(loc, base);
    return false;
  } catch (e) {
    return e instanceof FetchError;
  }
};
check("L2 every redirect hop is checked again (to 127.0.0.1, metadata, file:, port 8080)", ["http://127.0.0.1/", "http://169.254.169.254/", "file:///etc/passwd", "https://example.com:8080/"].every(hopRefused));
check("L2 a normal relative redirect is followed", nextHop("/b", base).href === "https://example.com/b");
check("L2 isPublicAddress agrees on the listed ranges", ["127.0.0.1", "::1", "10.0.0.1", "172.16.0.1", "192.168.0.1", "169.254.0.1", "fc00::1", "fe80::1", "0.0.0.0"].every((ip) => !isPublicAddress(ip)));
check("L3 a timeout, a response size cap and a redirect limit", FETCH_LIMITS.timeoutMs === 10_000 && FETCH_LIMITS.maxBytes === 2 * 1024 * 1024 && FETCH_LIMITS.maxRedirects === 5);
const fp = fs.readFileSync(path.join(__dirname, "..", "fetch-page.ts"), "utf8");
check("L3 callers can only tighten the limits", /Math\.min\(o\.timeoutMs/.test(fp) && /Math\.min\(o\.maxRedirects/.test(fp) && /Math\.min\(o\.maxBytes/.test(fp));
check("L4 these tests make no network request", !/\bfetch\(|http\.request|https\.request|fetchPublicPage\(/.test(fs.readFileSync(__filename, "utf8").replace(/check\([^\n]*\n/g, "")));

console.log(`
${pass} passed, ${fail} failed`);
if (fail) process.exit(1);

