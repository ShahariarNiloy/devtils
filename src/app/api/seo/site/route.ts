/**
 * POST /api/seo/site  { url }  →  SiteInfo: how the site's home page answers
 * on http/https and with/without www, whether the page is in the sitemap,
 * and whether the site has an llms.txt. About eight small requests, through
 * the same locked-down fetcher as /api/seo/fetch (see fetch-page.ts).
 */

import { checkTarget, FetchError } from "@/lib/seo-fetch/fetch-page";
import { clientIp, rateLimited } from "@/lib/seo-fetch/rate-limit";
import { checkSite } from "@/lib/seo-fetch/site-check";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store", "x-robots-tag": "noindex" } });

export async function POST(req: Request): Promise<Response> {
  if (rateLimited(clientIp(req), 3)) return json({ error: "Too many checks in a minute. Wait a moment and try again." }, 429);
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return json({ error: "Send { url } as JSON." }, 400);
  }
  const input = raw && typeof raw === "object" && "url" in raw && typeof raw.url === "string" ? raw.url : "";
  if (!input.trim() || input.length > 2048) return json({ error: "Enter a URL to check." }, 400);
  try {
    return json(await checkSite(checkTarget(input)));
  } catch (e) {
    if (e instanceof FetchError) return json({ error: e.message }, e.status);
    return json({ error: "The site couldn't be checked." }, 502);
  }
}
