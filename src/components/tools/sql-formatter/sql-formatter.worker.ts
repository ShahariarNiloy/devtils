import { serveStreamTask } from "@/lib/perf/worker-task";
import { format, formatBatched, type DialectId, type SqlFormatOptions } from "./sql-formatter.lib";

/**
 * Below this, streaming gains nothing (two or three batches) and only adds a
 * render: measured at 100 KB, a second render cost a 62–133 ms freeze.
 */
const STREAM_MIN_CHARS = 256_000;

/**
 * The early batch: more than a screen of output, small enough to paint
 * inside one frame budget (a 64 KB first batch made a ~60 ms freeze).
 */
const FIRST_BATCH_CHARS = 16_000;

/**
 * Large scripts are formatted a batch of statements at a time, and the first
 * batch's output is sent as soon as it is ready so the first screen appears
 * early. Only the first: re-sending the growing output after every batch
 * re-rendered the panel each time (1.4 s total blocked at 1 MB, 4× CPU).
 */
serveStreamTask<{ sql: string; dialect: DialectId; options: SqlFormatOptions }, Awaited<ReturnType<typeof format>>, string>(
  ({ sql, dialect, options }, emit) => {
    if (sql.length < STREAM_MIN_CHARS) return format(sql, dialect, options);
    let sent = false;
    return formatBatched(sql, dialect, options, (chunk) => {
      if (sent) return;
      sent = true;
      emit(chunk);
    }, 64_000, FIRST_BATCH_CHARS);
  },
);
