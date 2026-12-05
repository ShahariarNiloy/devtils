import type { LegalSection } from "@/components/site/legal";

/**
 * DRAFT — shown on /privacy only while RUM_ENABLED is on
 * (src/lib/perf/rum-config.ts). The site owner reviews this wording before
 * the flag is switched on; until then the live policy is unchanged.
 */
export const RUM_SECTION: LegalSection = {
  id: "speed-measurements",
  title: "Speed measurements",
  body: (
    <>
      <p>
        To check that the tools stay fast on real devices, each tool page sends
        us a few timings when you leave it:
      </p>
      <ul className="m-0 flex list-disc flex-col gap-2 pl-5">
        <li>
          <strong>How long the page took to respond</strong> to your slowest
          click or key press (Interaction to Next Paint).
        </li>
        <li>
          <strong>How long each result took</strong> to appear after your input
          changed, in milliseconds.
        </li>
        <li>
          <strong>A size range</strong> for each of those inputs: under 1 KB,
          1–100 KB, 100 KB–1 MB, 1–10 MB, 10–50 MB, or over 50 MB. Never the
          exact size.
        </li>
        <li>
          <strong>The tool&apos;s name</strong> and whether you were on a touch
          device or a computer.
        </li>
      </ul>
      <p>
        That is all. The timings never include what you typed, pasted or
        uploaded, the output, the page address beyond the tool&apos;s name, or
        anything that identifies you or your device. They are stored as plain
        numbers and used only to find and fix slow tools.
      </p>
    </>
  ),
};
