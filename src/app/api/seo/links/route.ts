/**
 * POST /api/seo/links  { url }  →  LinksInfo: the server fetches the page and
 * checks up to 40 of its links (headers only). It reads the links from the
 * page itself, never from the request, and costs 8 rate-limit units, so it
 * can't be used to aim many requests at one site. See links-check.ts.
 */

import { checkTarget, FetchError } from "@/lib/seo-fetch/fetch-page";
import { checkLinks } from "@/lib/seo-fetch/links-check";
import { clientIp, rateLimited } from "@/lib/seo-fetch/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store", "x-robots-tag": "noindex" } });

export async function POST(req: Request): Promise<Response> {
  if (rateLimited(clientIp(req), 8)) return json({ error: "Too many checks in a minute. Wait a moment and try again." }, 429);
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return json({ error: "Send { url } as JSON." }, 400);
  }
  const input = raw && typeof raw === "object" && "url" in raw && typeof raw.url === "string" ? raw.url : "";
  if (!input.trim() || input.length > 2048) return json({ error: "Enter a URL to check." }, 400);
  try {
    return json(await checkLinks(checkTarget(input)));
  } catch (e) {
    if (e instanceof FetchError) return json({ error: e.message }, e.status);
    return json({ error: "The links couldn't be checked." }, 502);
  }
}
