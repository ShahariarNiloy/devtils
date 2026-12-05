import { parseRumBatch } from "@/lib/perf/rum";
import { RUM_ENABLED } from "@/lib/perf/rum-config";

/**
 * Real-user timing sink (see src/lib/perf/rum.ts). Off unless RUM_ENABLED.
 *
 * Accepts only the allow-listed batch shape — a tool slug, "mobile" or
 * "desktop", durations and size buckets — and rejects anything else, so
 * nothing a user typed can arrive here even by mistake. The batch is
 * written as one log line for the host's log drain; nothing is stored by
 * the app and no IP or user agent is recorded with it.
 */
export async function POST(req: Request): Promise<Response> {
  if (!RUM_ENABLED) return new Response(null, { status: 404 });
  const text = await req.text();
  if (text.length > 4096) return new Response(null, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400 });
  }
  const batch = parseRumBatch(body);
  if (!batch) return new Response(null, { status: 400 });
  // The log line is the sink: the host's log drain collects it.
  // eslint-disable-next-line no-console
  console.info(`rum ${JSON.stringify(batch)}`);
  return new Response(null, { status: 204 });
}
