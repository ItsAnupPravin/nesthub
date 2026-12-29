export interface ParsedIcsEvent {
  externalId: string;
  title: string;
  location?: string;
  startAt: Date;
  endAt: Date;
  allDay: boolean;
}

function parseIcsDate(raw: string): { date: Date; allDay: boolean } | null {
  const clean = raw.trim();
  // YYYYMMDD (all-day)
  if (/^\d{8}$/.test(clean)) {
    const y = Number(clean.slice(0, 4));
    const m = Number(clean.slice(4, 6)) - 1;
    const d = Number(clean.slice(6, 8));
    return { date: new Date(Date.UTC(y, m, d, 0, 0, 0)), allDay: true };
  }
  // YYYYMMDDTHHMMSSZ or YYYYMMDDTHHMMSS
  const match = clean.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/);
  if (!match) return null;
  const [, yy, mm, dd, hh, mi, ss] = match;
  const date = new Date(
    Date.UTC(Number(yy), Number(mm) - 1, Number(dd), Number(hh), Number(mi), Number(ss))
  );
  return { date, allDay: false };
}

/**
 * Parses VEVENT blocks from an iCalendar (.ics) payload.
 */
export function parseIcsEvents(icsText: string): ParsedIcsEvent[] {
  const unfolded = icsText.replace(/\r?\n[ \t]/g, "");
  const lines = unfolded.split(/\r?\n/);
  const events: ParsedIcsEvent[] = [];

  let current: Partial<ParsedIcsEvent> | null = null;
  for (const line of lines) {
    if (line === "BEGIN:VEVENT") {
      current = {};
      continue;
    }
    if (line === "END:VEVENT") {
      if (current?.externalId && current.title && current.startAt) {
        events.push({
          externalId: current.externalId,
          title: current.title,
          location: current.location,
          startAt: current.startAt,
          endAt: current.endAt ?? new Date(current.startAt.getTime() + 3600_000),
          allDay: current.allDay ?? false,
        });
      }
      current = null;
      continue;
    }
    if (!current) continue;

    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).split(";")[0].toUpperCase();
    const val = line.slice(colonIdx + 1).trim();

    if (key === "UID") current.externalId = val;
    else if (key === "SUMMARY") current.title = val;
    else if (key === "LOCATION") current.location = val;
    else if (key === "DTSTART") {
      const parsed = parseIcsDate(val);
      if (parsed) {
        current.startAt = parsed.date;
        current.allDay = parsed.allDay;
      }
    } else if (key === "DTEND") {
      const parsed = parseIcsDate(val);
      if (parsed) current.endAt = parsed.date;
    }
  }

  return events;
}

export function getProviderCapability(provider: string, mode: "LIVE" | "MOCK") {
  if (mode === "MOCK") {
    return {
      status: "MOCK" as const,
      isSimulated: true,
      message: "Simulated adapter fixture (no external network calls).",
    };
  }

  switch (provider) {
    case "ICS_CALENDAR":
      return {
        status: "CONNECTED" as const,
        isSimulated: false,
        message: "Read-only ICS feed configured.",
      };
    case "HOME_ASSISTANT":
      if (process.env.HA_URL && process.env.HA_TOKEN) {
        return { status: "CONNECTED" as const, isSimulated: false, message: "Configured via env." };
      }
      return {
        status: "DISCONNECTED" as const,
        isSimulated: false,
        message: "Missing HA_URL or HA_TOKEN environment variables.",
      };
    case "IMMICH":
      if (process.env.IMMICH_URL && process.env.IMMICH_API_KEY) {
        return { status: "CONNECTED" as const, isSimulated: false, message: "Configured via env." };
      }
      return {
        status: "DISCONNECTED" as const,
        isSimulated: false,
        message: "Missing IMMICH_URL or IMMICH_API_KEY environment variables.",
      };
    default:
      return {
        status: "DISCONNECTED" as const,
        isSimulated: false,
        message: `${provider} live OAuth/API credentials not configured in environment.`,
      };
  }
}

export function getMockWeatherSnapshot(city = "Stockholm") {
  return {
    city,
    temperatureC: 2,
    condition: "Partly cloudy",
    isSimulated: true,
    updatedAt: new Date().toISOString(),
  };
}

export function getMockSmartHomeEntities() {
  return [
    { id: "light.living_room", name: "Living Room Lamp", state: "on", room: "Living Room", isSimulated: true },
    { id: "climate.hallway", name: "Hallway Thermostat", state: "21.0°C", room: "Hallway", isSimulated: true },
    { id: "lock.front_door", name: "Front Door", state: "locked", room: "Entry", sensitive: true, isSimulated: true },
  ];
}
