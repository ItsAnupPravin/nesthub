"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AuthGate } from "@/components/AuthGate";
import { useHouseholdStream } from "@/lib/useHouseholdStream";

interface CalendarEvent {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  startAt: string;
  endAt: string;
  allDay: boolean;
  color: string;
}

export default function CalendarPage() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [household, setHousehold] = useState<{ name: string; timezone: string }>({
    name: "NestHub",
    timezone: "Europe/Stockholm",
  });
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [title, setTitle] = useState("");
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [location, setLocation] = useState("");
  const [error, setError] = useState<string | null>(null);

  const loadCalendar = useCallback(async () => {
    const meRes = await fetch("/api/v1/auth/me");
    if (!meRes.ok) {
      const err = await meRes.json().catch(() => ({ needsSetup: false }));
      setAuthenticated(false);
      setNeedsSetup(Boolean(err.needsSetup));
      return;
    }
    const meData = await meRes.json();
    setAuthenticated(true);
    setHousehold({
      name: meData.auth.householdName,
      timezone: meData.auth.householdTimezone,
    });

    const calRes = await fetch("/api/v1/calendar");
    if (calRes.ok) {
      const data = await calRes.json();
      setEvents(data.events ?? []);
    }
  }, []);

  useEffect(() => {
    loadCalendar();
  }, [loadCalendar]);

  const sseConnected = useHouseholdStream(Boolean(authenticated), loadCalendar);

  async function createEvent(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!startAt || !endAt) {
      setError("Please select start and end date/time.");
      return;
    }

    const res = await fetch("/api/v1/calendar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        location: location || undefined,
        startAt: new Date(startAt).toISOString(),
        endAt: new Date(endAt).toISOString(),
        timezone: household.timezone,
      }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Failed to create event");
      return;
    }

    setTitle("");
    setLocation("");
    loadCalendar();
  }

  async function deleteEvent(id: string) {
    await fetch(`/api/v1/calendar/${id}`, { method: "DELETE" });
    loadCalendar();
  }

  if (authenticated === null) {
    return (
      <div className="min-h-screen bg-nest-bg grid place-items-center text-nest-muted">
        Loading Calendar...
      </div>
    );
  }

  if (!authenticated) {
    return <AuthGate needsSetup={needsSetup} onAuthenticated={loadCalendar} />;
  }

  return (
    <AppShell
      householdName={household.name}
      timezone={household.timezone}
      sseConnected={sseConnected}
    >
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <section className="bg-nest-surface border border-nest-line rounded-[18px] p-5">
          <h1 className="text-2xl font-serif font-medium tracking-tight mb-4">
            Household Calendar
          </h1>
          {events.length === 0 ? (
            <p className="text-sm text-nest-muted">No events scheduled yet.</p>
          ) : (
            <ul className="space-y-3">
              {events.map((ev) => (
                <li
                  key={ev.id}
                  className="p-4 rounded-xl bg-nest-paper border border-nest-line flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold">{ev.title}</div>
                    <div className="text-xs text-nest-muted mt-0.5">
                      {new Date(ev.startAt).toLocaleString("en-GB", {
                        timeZone: household.timezone,
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}{" "}
                      –{" "}
                      {new Date(ev.endAt).toLocaleTimeString("en-GB", {
                        timeZone: household.timezone,
                        timeStyle: "short",
                      })}
                      {ev.location ? ` · ${ev.location}` : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteEvent(ev.id)}
                    className="min-h-[40px] min-w-[40px] rounded-xl border border-nest-line hover:bg-nest-rose grid place-items-center"
                    aria-label={`Delete ${ev.title}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-nest-surface border border-nest-line rounded-[18px] p-5 h-fit">
          <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
            <Plus className="w-4 h-4" />
            <span>New Event</span>
          </h2>
          <form onSubmit={createEvent} className="space-y-3">
            <input
              type="text"
              required
              placeholder="Event title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-nest-paper border border-nest-line"
            />
            <input
              type="text"
              placeholder="Location (optional)"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-nest-paper border border-nest-line"
            />
            <div>
              <label className="block text-xs text-nest-muted mb-1">Start</label>
              <input
                type="datetime-local"
                required
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-nest-paper border border-nest-line"
              />
            </div>
            <div>
              <label className="block text-xs text-nest-muted mb-1">End</label>
              <input
                type="datetime-local"
                required
                value={endAt}
                onChange={(e) => setEndAt(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-nest-paper border border-nest-line"
              />
            </div>
            {error ? (
              <div className="p-2.5 rounded-xl bg-nest-rose text-xs font-medium">{error}</div>
            ) : null}
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-nest-accent text-white font-semibold"
            >
              Add event
            </button>
          </form>
        </section>
      </div>
    </AppShell>
  );
}
