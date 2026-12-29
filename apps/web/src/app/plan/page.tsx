"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarPlus, Check, RotateCcw, Plus } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AuthGate } from "@/components/AuthGate";
import { useHouseholdStream } from "@/lib/useHouseholdStream";

interface TaskItem {
  id: string;
  title: string;
  priority: "LOW" | "MEDIUM" | "HIGH";
  status: "TODO" | "IN_PROGRESS" | "DONE";
  durationMin: number;
  schedule: { scheduledAt: string; durationMin: number } | null;
}

export default function PlanPage() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [household, setHousehold] = useState<{ name: string; timezone: string }>({
    name: "NestHub",
    timezone: "Europe/Stockholm",
  });
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<"LOW" | "MEDIUM" | "HIGH">("MEDIUM");
  const [durationMin, setDurationMin] = useState(30);
  const [schedulingId, setSchedulingId] = useState<string | null>(null);
  const [scheduleAt, setScheduleAt] = useState("");

  const loadTasks = useCallback(async () => {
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

    const res = await fetch("/api/v1/tasks");
    if (res.ok) {
      const data = await res.json();
      setTasks(data.tasks ?? []);
    }
  }, []);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const sseConnected = useHouseholdStream(Boolean(authenticated), loadTasks);

  async function addBacklogTask(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await fetch("/api/v1/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, priority, durationMin }),
    });
    setTitle("");
    loadTasks();
  }

  async function toggleDone(task: TaskItem) {
    await fetch(`/api/v1/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: task.status === "DONE" ? "TODO" : "DONE" }),
    });
    loadTasks();
  }

  async function confirmSchedule(taskId: string) {
    if (!scheduleAt) return;
    await fetch(`/api/v1/tasks/${taskId}/schedule`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scheduledAt: new Date(scheduleAt).toISOString(),
        durationMin,
        timezone: household.timezone,
      }),
    });
    setSchedulingId(null);
    setScheduleAt("");
    loadTasks();
  }

  async function unscheduleTask(taskId: string) {
    await fetch(`/api/v1/tasks/${taskId}/schedule`, { method: "DELETE" });
    loadTasks();
  }

  if (authenticated === null) {
    return (
      <div className="min-h-screen bg-nest-bg grid place-items-center text-nest-muted">
        Loading Plan...
      </div>
    );
  }

  if (!authenticated) {
    return <AuthGate needsSetup={needsSetup} onAuthenticated={loadTasks} />;
  }

  const backlog = tasks.filter((t) => !t.schedule);
  const scheduled = tasks.filter((t) => Boolean(t.schedule));

  return (
    <AppShell
      householdName={household.name}
      timezone={household.timezone}
      sseConnected={sseConnected}
    >
      <div className="space-y-6">
        <form
          onSubmit={addBacklogTask}
          className="bg-nest-surface border border-nest-line rounded-[18px] p-4 flex flex-wrap gap-3 items-center"
        >
          <input
            type="text"
            required
            placeholder="Add unscheduled task to backlog..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="flex-1 min-w-[220px] min-h-[44px] px-3.5 rounded-xl bg-nest-paper border border-nest-line"
          />
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as "LOW" | "MEDIUM" | "HIGH")}
            className="min-h-[44px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
          >
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
          </select>
          <input
            type="number"
            min={5}
            max={720}
            step={5}
            value={durationMin}
            onChange={(e) => setDurationMin(Number(e.target.value))}
            className="w-24 min-h-[44px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
          />
          <button
            type="submit"
            className="min-h-[44px] px-4 rounded-xl bg-nest-accent text-white font-semibold flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Add to backlog</span>
          </button>
        </form>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="bg-nest-surface border border-nest-line rounded-[18px] p-5">
            <h2 className="text-lg font-semibold mb-3">
              Backlog ({backlog.length})
            </h2>
            <p className="text-xs text-nest-muted mb-4">
              Unscheduled tasks stay here and do not clutter the daily ambient view.
            </p>
            <ul className="space-y-3">
              {backlog.map((task) => (
                <li
                  key={task.id}
                  className="p-3.5 rounded-xl bg-nest-paper border border-nest-line space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleDone(task)}
                        className={`w-9 h-9 rounded-lg border flex-none grid place-items-center ${
                          task.status === "DONE"
                            ? "bg-nest-accent border-nest-accent text-white"
                            : "border-nest-line bg-nest-surface"
                        }`}
                      >
                        {task.status === "DONE" ? <Check className="w-4 h-4" /> : null}
                      </button>
                      <div className="min-w-0">
                        <div
                          className={`font-medium truncate ${
                            task.status === "DONE" ? "line-through text-nest-muted" : ""
                          }`}
                        >
                          {task.title}
                        </div>
                        <div className="text-xs text-nest-muted">
                          {task.priority} · {task.durationMin}m
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSchedulingId(task.id)}
                      className="min-h-[40px] px-3 rounded-xl border border-nest-line bg-nest-surface hover:bg-nest-green text-xs font-semibold flex items-center gap-1.5"
                    >
                      <CalendarPlus className="w-4 h-4" />
                      <span>Schedule</span>
                    </button>
                  </div>

                  {schedulingId === task.id ? (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-nest-line">
                      <input
                        type="datetime-local"
                        value={scheduleAt}
                        onChange={(e) => setScheduleAt(e.target.value)}
                        className="flex-1 min-h-[40px] px-3 rounded-lg bg-nest-surface border border-nest-line text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => confirmSchedule(task.id)}
                        className="min-h-[40px] px-3 rounded-lg bg-nest-accent text-white text-xs font-semibold"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setSchedulingId(null)}
                        className="min-h-[40px] px-3 rounded-lg border border-nest-line text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>

          <section className="bg-nest-surface border border-nest-line rounded-[18px] p-5">
            <h2 className="text-lg font-semibold mb-3">
              Scheduled ({scheduled.length})
            </h2>
            <ul className="space-y-3">
              {scheduled.map((task) => (
                <li
                  key={task.id}
                  className="p-3.5 rounded-xl bg-nest-paper border border-nest-line flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleDone(task)}
                      className={`w-9 h-9 rounded-lg border flex-none grid place-items-center ${
                        task.status === "DONE"
                          ? "bg-nest-accent border-nest-accent text-white"
                          : "border-nest-line bg-nest-surface"
                      }`}
                    >
                      {task.status === "DONE" ? <Check className="w-4 h-4" /> : null}
                    </button>
                    <div className="min-w-0">
                      <div
                        className={`font-medium truncate ${
                          task.status === "DONE" ? "line-through text-nest-muted" : ""
                        }`}
                      >
                        {task.title}
                      </div>
                      <div className="text-xs text-nest-muted">
                        {task.schedule
                          ? new Date(task.schedule.scheduledAt).toLocaleString("en-GB", {
                              timeZone: household.timezone,
                              dateStyle: "short",
                              timeStyle: "short",
                            })
                          : ""}{" "}
                        · {task.durationMin}m
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => unscheduleTask(task.id)}
                    className="min-h-[40px] px-3 rounded-xl border border-nest-line bg-nest-surface hover:bg-nest-amber text-xs font-semibold flex items-center gap-1.5"
                    title="Return to backlog without deleting"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Unschedule</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
