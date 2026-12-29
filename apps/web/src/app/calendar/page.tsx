"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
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
  rrule?: "DAILY" | "WEEKLY" | "MONTHLY" | null;
  color: string;
}

interface MemberItem {
  id: string;
  displayName: string;
  avatarColor: string;
}

interface ScheduledTask {
  id: string;
  title: string;
  status: "TODO" | "IN_PROGRESS" | "DONE";
  durationMin: number;
  assignee?: { id: string; displayName: string; avatarColor: string } | null;
  schedule: { scheduledAt: string; durationMin: number } | null;
}

type ViewMode = "week" | "day" | "month" | "family" | "agenda";

function startOfMondayWeek(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function sameDayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

export default function CalendarPage() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [household, setHousehold] = useState<{ name: string; timezone: string }>({
    name: "NestHub",
    timezone: "Europe/Stockholm",
  });
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [scheduledTasks, setScheduledTasks] = useState<ScheduledTask[]>([]);
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [view, setView] = useState<ViewMode>("week");
  const [anchorDate, setAnchorDate] = useState(() => new Date());

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [location, setLocation] = useState("");
  const [rrule, setRrule] = useState<"" | "DAILY" | "WEEKLY" | "MONTHLY">("");
  const [error, setError] = useState<string | null>(null);
  const [dragItem, setDragItem] = useState<{ kind: "event" | "task"; id: string } | null>(null);
  const [dragOverDay, setDragOverDay] = useState<string | null>(null);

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
    setMembers(meData.members ?? []);

    const calRes = await fetch("/api/v1/calendar");
    if (calRes.ok) {
      const data = await calRes.json();
      setEvents(data.events ?? []);
      setScheduledTasks(data.scheduledTasks ?? []);
    }
  }, []);

  useEffect(() => {
    loadCalendar();
  }, [loadCalendar]);

  const sseConnected = useHouseholdStream(Boolean(authenticated), loadCalendar);

  async function saveEvent(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!startAt || !endAt) {
      setError("Please select start and end date/time.");
      return;
    }

    const url = editingId ? `/api/v1/calendar/${editingId}` : "/api/v1/calendar";
    const method = editingId ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        location: location || undefined,
        startAt: new Date(startAt).toISOString(),
        endAt: new Date(endAt).toISOString(),
        timezone: household.timezone,
        rrule: rrule || null,
      }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Failed to save event");
      return;
    }

    setEditingId(null);
    setTitle("");
    setLocation("");
    setRrule("");
    loadCalendar();
  }

  function startEditEvent(ev: CalendarEvent) {
    setEditingId(ev.id);
    setTitle(ev.title);
    setLocation(ev.location ?? "");
    setRrule(ev.rrule ?? "");
    setStartAt(new Date(ev.startAt).toISOString().slice(0, 16));
    setEndAt(new Date(ev.endAt).toISOString().slice(0, 16));
  }

  async function deleteEvent(id: string) {
    await fetch(`/api/v1/calendar/${id}`, { method: "DELETE" });
    loadCalendar();
  }

  async function toggleTask(task: ScheduledTask) {
    await fetch(`/api/v1/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: task.status === "DONE" ? "TODO" : "DONE" }),
    });
    loadCalendar();
  }

  async function shiftItemByDays(kind: "event" | "task", id: string, deltaDays: number) {
    if (kind === "event") {
      const ev = events.find((e) => e.id === id);
      if (!ev) return;
      const newStart = new Date(new Date(ev.startAt).getTime() + deltaDays * 86400_000);
      const newEnd = new Date(new Date(ev.endAt).getTime() + deltaDays * 86400_000);
      await fetch(`/api/v1/calendar/${ev.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ startAt: newStart.toISOString(), endAt: newEnd.toISOString() }),
      });
      loadCalendar();
    } else {
      const task = scheduledTasks.find((t) => t.id === id);
      if (!task?.schedule) return;
      const newSched = new Date(new Date(task.schedule.scheduledAt).getTime() + deltaDays * 86400_000);
      await fetch(`/api/v1/tasks/${task.id}/schedule`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scheduledAt: newSched.toISOString(),
          durationMin: task.schedule.durationMin,
          timezone: household.timezone,
        }),
      });
      loadCalendar();
    }
  }

  async function handleDropOnDay(targetDay: Date) {
    const item = dragItem;
    setDragItem(null);
    setDragOverDay(null);
    if (!item) return;

    if (item.kind === "event") {
      const ev = events.find((e) => e.id === item.id);
      if (!ev) return;
      const oldStart = new Date(ev.startAt);
      const durationMs = new Date(ev.endAt).getTime() - oldStart.getTime();
      const newStart = new Date(targetDay);
      newStart.setHours(oldStart.getHours(), oldStart.getMinutes(), 0, 0);
      const newEnd = new Date(newStart.getTime() + Math.max(0, durationMs));

      await fetch(`/api/v1/calendar/${ev.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startAt: newStart.toISOString(),
          endAt: newEnd.toISOString(),
        }),
      });
      loadCalendar();
    } else if (item.kind === "task") {
      const task = scheduledTasks.find((t) => t.id === item.id);
      if (!task?.schedule) return;
      const oldSched = new Date(task.schedule.scheduledAt);
      const newSched = new Date(targetDay);
      newSched.setHours(oldSched.getHours(), oldSched.getMinutes(), 0, 0);

      await fetch(`/api/v1/tasks/${task.id}/schedule`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scheduledAt: newSched.toISOString(),
          durationMin: task.schedule.durationMin,
          timezone: household.timezone,
        }),
      });
      loadCalendar();
    }
  }

  const weekDays = useMemo(() => {
    const start = startOfMondayWeek(anchorDate);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [anchorDate]);

  const monthDays = useMemo(() => {
    const first = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
    const start = startOfMondayWeek(first);
    return Array.from({ length: 35 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [anchorDate]);

  function stepRange(dir: -1 | 1) {
    const next = new Date(anchorDate);
    if (view === "day") next.setDate(next.getDate() + dir);
    else if (view === "month") next.setMonth(next.getMonth() + dir);
    else next.setDate(next.getDate() + dir * 7);
    setAnchorDate(next);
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

  const todayKey = sameDayKey(new Date());

  const itemsForDay = (day: Date) => {
    const key = sameDayKey(day);
    const dayEvents = events.filter((ev) => sameDayKey(new Date(ev.startAt)) === key);
    const dayTasks = scheduledTasks.filter(
      (t) => t.schedule && sameDayKey(new Date(t.schedule.scheduledAt)) === key
    );
    return { dayEvents, dayTasks };
  };

  const daysToRender =
    view === "day" ? [anchorDate] : view === "week" ? weekDays : monthDays;

  return (
    <AppShell
      householdName={household.name}
      timezone={household.timezone}
      sseConnected={sseConnected}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => stepRange(-1)}
              className="min-h-[42px] min-w-[42px] rounded-xl border border-nest-line bg-nest-surface grid place-items-center"
              aria-label="Previous"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setAnchorDate(new Date())}
              className="min-h-[42px] px-3.5 rounded-xl border border-nest-line bg-nest-surface text-sm font-semibold"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => stepRange(1)}
              className="min-h-[42px] min-w-[42px] rounded-xl border border-nest-line bg-nest-surface grid place-items-center"
              aria-label="Next"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <h1 className="text-xl sm:text-2xl font-serif font-medium tracking-tight ml-2">
              {anchorDate.toLocaleDateString("en-GB", {
                month: "long",
                year: "numeric",
              })}
            </h1>
          </div>

          <div className="inline-flex bg-nest-line p-1 rounded-xl gap-1">
            {(["day", "week", "month", "family", "agenda"] as ViewMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setView(mode)}
                className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold capitalize ${
                  view === mode
                    ? "bg-nest-surface text-nest-text shadow-sm"
                    : "text-nest-muted"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[2.2fr_1fr]">
          {view === "family" ? (
            <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              <div className="rounded-2xl border border-nest-line bg-nest-surface p-4 space-y-2">
                <h2 className="font-semibold text-sm">Shared Events</h2>
                {events.map((ev, idx) => (
                  <div
                    key={`${ev.id}-${idx}`}
                    className="p-2.5 rounded-xl bg-nest-blue text-xs flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{ev.title}</div>
                      <div className="opacity-75">
                        {new Date(ev.startAt).toLocaleString("en-GB", {
                          timeZone: household.timezone,
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => startEditEvent(ev)}
                      className="p-1.5 rounded-lg hover:bg-black/10"
                      aria-label={`Edit ${ev.title}`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              {members.map((m) => {
                const memberTasks = scheduledTasks.filter((t) => t.assignee?.id === m.id);
                return (
                  <div
                    key={m.id}
                    className="rounded-2xl border border-nest-line bg-nest-surface p-4 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: m.avatarColor }}
                      />
                      <h2 className="font-semibold text-sm">{m.displayName}</h2>
                    </div>
                    {memberTasks.length === 0 ? (
                      <p className="text-xs text-nest-muted">No scheduled tasks.</p>
                    ) : (
                      memberTasks.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => toggleTask(t)}
                          className={`w-full text-left p-2.5 rounded-xl border border-dashed border-nest-accent/50 bg-nest-paper text-xs flex items-center gap-2 ${
                            t.status === "DONE" ? "line-through opacity-60" : ""
                          }`}
                        >
                          <Check className="w-3.5 h-3.5 flex-none" />
                          <span className="truncate">{t.title}</span>
                        </button>
                      ))
                    )}
                  </div>
                );
              })}
            </section>
          ) : view === "agenda" ? (
            <section className="bg-nest-surface border border-nest-line rounded-[18px] p-5 space-y-3">
              {events.length === 0 && scheduledTasks.length === 0 ? (
                <p className="text-sm text-nest-muted">No events or scheduled tasks yet.</p>
              ) : null}
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="p-3.5 rounded-xl bg-nest-paper border border-nest-line flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold">{ev.title}</div>
                    <div className="text-xs text-nest-muted">
                      {new Date(ev.startAt).toLocaleString("en-GB", {
                        timeZone: household.timezone,
                        dateStyle: "medium",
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
                </div>
              ))}
              {scheduledTasks.map((t) => (
                <div
                  key={t.id}
                  className="p-3.5 rounded-xl bg-nest-paper border border-dashed border-nest-accent/50 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => toggleTask(t)}
                      className={`w-8 h-8 rounded-lg border grid place-items-center ${
                        t.status === "DONE"
                          ? "bg-nest-accent border-nest-accent text-white"
                          : "border-nest-line bg-nest-surface"
                      }`}
                    >
                      {t.status === "DONE" ? <Check className="w-4 h-4" /> : null}
                    </button>
                    <div>
                      <div
                        className={`font-medium text-sm ${
                          t.status === "DONE" ? "line-through text-nest-muted" : ""
                        }`}
                      >
                        {t.title}
                      </div>
                      <div className="text-xs text-nest-muted">
                        Task ·{" "}
                        {t.schedule
                          ? new Date(t.schedule.scheduledAt).toLocaleString("en-GB", {
                              timeZone: household.timezone,
                              dateStyle: "short",
                              timeStyle: "short",
                            })
                          : ""}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </section>
          ) : (
            <section
              className={`grid gap-2 ${
                view === "day"
                  ? "grid-cols-1"
                  : "grid-cols-1 sm:grid-cols-7"
              }`}
            >
              {daysToRender.map((day) => {
                const key = sameDayKey(day);
                const isToday = key === todayKey;
                const { dayEvents, dayTasks } = itemsForDay(day);
                return (
                  <div
                    key={key}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverDay(key);
                    }}
                    onDragLeave={() => setDragOverDay(null)}
                    onDrop={() => handleDropOnDay(day)}
                    className={`rounded-2xl border p-3 min-h-[140px] flex flex-col gap-2 transition-all duration-200 ${
                      dragOverDay === key
                        ? "bg-nest-green/60 border-nest-accent scale-[1.02] shadow-md"
                        : isToday
                          ? "bg-nest-green/40 border-nest-accent"
                          : "bg-nest-surface border-nest-line"
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-nest-muted">
                        {day.toLocaleDateString("en-GB", { weekday: "short" })}
                      </span>
                      <span
                        className={`w-7 h-7 rounded-full grid place-items-center ${
                          isToday ? "bg-nest-accent text-white" : ""
                        }`}
                      >
                        {day.getDate()}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      {dayEvents.map((ev) => (
                        <div
                          key={ev.id}
                          draggable
                          onDragStart={() => setDragItem({ kind: "event", id: ev.id })}
                          onDragEnd={() => {
                            setDragItem(null);
                            setDragOverDay(null);
                          }}
                          className={`p-2 rounded-lg bg-nest-blue text-xs font-medium flex items-center justify-between gap-1 cursor-grab active:cursor-grabbing transition-all duration-150 ${
                            dragItem?.kind === "event" && dragItem.id === ev.id
                              ? "opacity-65 scale-[1.03] shadow-md"
                              : "hover:brightness-95"
                          }`}
                        >
                          <span className="truncate flex-1">{ev.title}</span>
                          <button
                            type="button"
                            onClick={() => shiftItemByDays("event", ev.id, -1)}
                            className="px-1.5 py-0.5 rounded bg-black/10 hover:bg-black/20 text-[10px]"
                            title="Move 1 day earlier"
                          >
                            ‹
                          </button>
                          <button
                            type="button"
                            onClick={() => shiftItemByDays("event", ev.id, 1)}
                            className="px-1.5 py-0.5 rounded bg-black/10 hover:bg-black/20 text-[10px]"
                            title="Move 1 day later"
                          >
                            ›
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteEvent(ev.id)}
                            className="opacity-70 hover:opacity-100"
                            aria-label={`Delete ${ev.title}`}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                      {dayTasks.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          draggable
                          onDragStart={() => setDragItem({ kind: "task", id: t.id })}
                          onDragEnd={() => {
                            setDragItem(null);
                            setDragOverDay(null);
                          }}
                          onClick={() => toggleTask(t)}
                          className={`w-full text-left p-2 rounded-lg border border-dashed border-nest-accent/50 bg-nest-paper text-xs flex items-center gap-1.5 cursor-grab active:cursor-grabbing transition-all duration-150 ${
                            t.status === "DONE" ? "line-through opacity-60" : ""
                          } ${
                            dragItem?.kind === "task" && dragItem.id === t.id
                              ? "opacity-65 scale-[1.03] shadow-md"
                              : "hover:bg-nest-green/30"
                          }`}
                        >
                          <Check className="w-3 h-3 flex-none" />
                          <span className="truncate">{t.title}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </section>
          )}

          <section className="bg-nest-surface border border-nest-line rounded-[18px] p-5 h-fit">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Plus className="w-4 h-4" />
              <span>{editingId ? "Edit Event" : "New Event"}</span>
            </h2>
            <form onSubmit={saveEvent} className="space-y-3">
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
                <label className="block text-xs text-nest-muted mb-1">Repeat</label>
                <select
                  value={rrule}
                  onChange={(e) => setRrule(e.target.value as "" | "DAILY" | "WEEKLY" | "MONTHLY")}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
                >
                  <option value="">Does not repeat</option>
                  <option value="DAILY">Daily</option>
                  <option value="WEEKLY">Weekly</option>
                  <option value="MONTHLY">Monthly</option>
                </select>
              </div>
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
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 min-h-[44px] rounded-xl bg-nest-accent text-white font-semibold"
                >
                  {editingId ? "Save changes" : "Add event"}
                </button>
                {editingId ? (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setTitle("");
                      setLocation("");
                      setRrule("");
                    }}
                    className="min-h-[44px] px-3 rounded-xl border border-nest-line text-xs"
                  >
                    Cancel
                  </button>
                ) : null}
              </div>
            </form>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
