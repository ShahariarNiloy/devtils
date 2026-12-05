/**
 * Real-user timings switch. OFF by default.
 *
 * When on, each tool page reports INP and its own "input → result" timings
 * with a size bucket — never input content, never the size itself — to
 * /api/rum. Before turning it on:
 *  1. review the draft privacy section in `src/app/privacy/rum-section.tsx`
 *     (it is shown on /privacy only while this flag is on), and
 *  2. point RUM_ENDPOINT at wherever the numbers should be kept.
 */
export const RUM_ENABLED = false;

/** Where batches are sent (navigator.sendBeacon). */
export const RUM_ENDPOINT = "/api/rum";
