export type RecurrenceFreq = "DAILY" | "WEEKLY" | "MONTHLY";

export interface RecurrenceInput {
  startAt: Date;
  endAt: Date;
  rrule: RecurrenceFreq | null | undefined;
  timezone: string;
  rangeStart: Date;
  rangeEnd: Date;
}

function getTzOffsetMinutes(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "shortOffset",
  }).formatToParts(date);
  const tzPart = parts.find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  const match = tzPart.match(/GMT([+-])(\d{1,2})(?::?(\d{2}))?/);
  if (!match) return 0;
  const sign = match[1] === "-" ? -1 : 1;
  const hours = Number(match[2] ?? 0);
  const mins = Number(match[3] ?? 0);
  return sign * (hours * 60 + mins);
}

/**
 * Expands a recurring event into occurrences within [rangeStart, rangeEnd],
 * preserving wall-clock time across DST transitions in the target IANA timezone.
 */
export function expandRecurringOccurrences(input: RecurrenceInput): Array<{
  startAt: Date;
  endAt: Date;
}> {
  const { startAt, endAt, rrule, timezone, rangeStart, rangeEnd } = input;
  const durationMs = Math.max(0, endAt.getTime() - startAt.getTime());

  if (!rrule) {
    if (endAt >= rangeStart && startAt <= rangeEnd) {
      return [{ startAt, endAt }];
    }
    return [];
  }

  const baseOffset = getTzOffsetMinutes(startAt, timezone);
  const results: Array<{ startAt: Date; endAt: Date }> = [];
  const maxIterations = 400;

  for (let i = 0; i < maxIterations; i++) {
    const candidate = new Date(startAt.getTime());
    if (rrule === "DAILY") {
      candidate.setUTCDate(candidate.getUTCDate() + i);
    } else if (rrule === "WEEKLY") {
      candidate.setUTCDate(candidate.getUTCDate() + i * 7);
    } else if (rrule === "MONTHLY") {
      candidate.setUTCMonth(candidate.getUTCMonth() + i);
    }

    // Adjust for DST offset difference so wall-clock hour/minute stays constant
    const candidateOffset = getTzOffsetMinutes(candidate, timezone);
    const dstDeltaMs = (baseOffset - candidateOffset) * 60_000;
    const occStart = new Date(candidate.getTime() + dstDeltaMs);
    const occEnd = new Date(occStart.getTime() + durationMs);

    if (occStart > rangeEnd) break;
    if (occEnd >= rangeStart) {
      results.push({ startAt: occStart, endAt: occEnd });
    }
  }

  return results;
}
