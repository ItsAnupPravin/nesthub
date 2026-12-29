"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarPlus, Check, FolderPlus, Plus, RotateCcw } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AuthGate } from "@/components/AuthGate";
import { useHouseholdStream } from "@/lib/useHouseholdStream";

interface ProjectItem {
  id: string;
  name: string;
  color: string;
}

interface TaskItem {
  id: string;
  title: string;
  priority: "LOW" | "MEDIUM" | "HIGH";
  status: "TODO" | "IN_PROGRESS" | "DONE";
  durationMin: number;
  project: ProjectItem | null;
  schedule: { scheduledAt: string; durationMin: number } | null;
}

type PlanTab = "backlog" | "kanban" | "scheduled";

export default function PlanPage() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [household, setHousehold] = useState<{ name: string; timezone: string }>({
    name: "NestHub",
    timezone: "Europe/Stockholm",
  });
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [tab, setTab] = useState<PlanTab>("backlog");

  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<"LOW" | "MEDIUM" | "HIGH">("MEDIUM");
  const [durationMin, setDurationMin] = useState(30);
  const [projectId, setProjectId] = useState("");
  const [newProjectName, setNewProjectName] = useState("");

  const [schedulingId, setSchedulingId] = useState<string | null>(null);
  const [scheduleAt, setScheduleAt] = useState("");

  const loadPlan = useCallback(async () => {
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

    const [tasksRes, projectsRes] = await Promise.all([
      fetch("/api/v1/tasks"),
      fetch("/api/v1/projects"),
    ]);
    if (tasksRes.ok) {
      const data = await tasksRes.json();
      setTasks(data.tasks ?? []);
    }
    if (projectsRes.ok) {
      const data = await projectsRes.json();
      setProjects(data.projects ?? []);
    }
  }, []);

  useEffect(() => {
    loadPlan();
  }, [loadPlan]);

  const sseConnected = useHouseholdStream(Boolean(authenticated), loadPlan);

  async function addBacklogTask(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await fetch("/api/v1/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        priority,
        durationMin,
        projectId: projectId || null,
      }),
    });
    setTitle("");
    loadPlan();
  }

  async function addProject(e: React.FormEvent) {
    e.preventDefault();
    if (!newProjectName.trim()) return;
    await fetch("/api/v1/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newProjectName.trim() }),
    });
    setNewProjectName("");
    loadPlan();
  }

  async function setStatus(taskId: string, status: TaskItem["status"]) {
    await fetch(`/api/v1/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    loadPlan();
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
    loadPlan();
  }

  async function unscheduleTask(taskId: string) {
    await fetch(`/api/v1/tasks/${taskId}/schedule`, { method: "DELETE" });
    loadPlan();
  }

  if (authenticated === null) {
    return (
      <div className="min-h-screen bg-nest-bg grid place-items-center text-nest-muted">
        Loading Plan...
      </div>
    );
  }

  if (!authenticated) {
    return <AuthGate needsSetup={needsSetup} onAuthenticated={loadPlan} />;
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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex bg-nest-line p-1 rounded-xl gap-1">
            {(
              [
                ["backlog", `Backlog (${backlog.length})`],
                ["kanban", `Projects & Kanban (${tasks.length})`],
                ["scheduled", `Scheduled (${scheduled.length})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`min-h-[38px] px-4 rounded-lg text-xs font-semibold ${
                  tab === key
                    ? "bg-nest-surface text-nest-text shadow-sm"
                    : "text-nest-muted"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <form onSubmit={addProject} className="flex items-center gap-2">
            <input
              type="text"
              placeholder="New project..."
              value={newProjectName}
              onChange={(e) => setNewProjectName(e.target.value)}
              className="min-h-[40px] px-3 rounded-xl bg-nest-surface border border-nest-line text-sm"
            />
            <button
              type="submit"
              className="min-h-[40px] px-3.5 rounded-xl border border-nest-line bg-nest-surface hover:bg-nest-green text-xs font-semibold flex items-center gap-1.5"
            >
              <FolderPlus className="w-4 h-4" />
              <span>Create project</span>
            </button>
          </form>
        </div>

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
            className="flex-1 min-w-[200px] min-h-[44px] px-3.5 rounded-xl bg-nest-paper border border-nest-line"
          />
          <select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="min-h-[44px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
          >
            <option value="">No project</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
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

        {tab === "kanban" ? (
          <div className="grid gap-4 md:grid-cols-3">
            {(
              [
                ["TODO", "Backlog / To Do"],
                ["IN_PROGRESS", "In Progress"],
                ["DONE", "Done"],
              ] as const
            ).map(([colStatus, heading]) => {
              const colTasks = tasks.filter((t) => t.status === colStatus);
              return (
                <section
                  key={colStatus}
                  className="bg-nest-line/60 rounded-[18px] p-4 space-y-3 min-h-[300px]"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold uppercase tracking-wider text-nest-muted">
                      {heading}
                    </h2>
                    <span className="text-xs font-semibold text-nest-muted">
                      {colTasks.length}
                    </span>
                  </div>
                  {colTasks.map((task) => (
                    <div
                      key={task.id}
                      className="p-3.5 rounded-xl bg-nest-surface border border-nest-line space-y-2"
                    >
                      <div className="font-medium text-sm">{task.title}</div>
                      <div className="text-xs text-nest-muted flex flex-wrap gap-2">
                        <span>{task.priority}</span>
                        <span>· {task.durationMin}m</span>
                        {task.project ? <span>· {task.project.name}</span> : null}
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {colStatus !== "TODO" ? (
                          <button
                            type="button"
                            onClick={() => setStatus(task.id, "TODO")}
                            className="px-2.5 py-1 rounded-lg bg-nest-paper border border-nest-line text-xs"
                          >
                            To Do
                          </button>
                        ) : null}
                        {colStatus !== "IN_PROGRESS" ? (
                          <button
                            type="button"
                            onClick={() => setStatus(task.id, "IN_PROGRESS")}
                            className="px-2.5 py-1 rounded-lg bg-nest-paper border border-nest-line text-xs"
                          >
                            In Progress
                          </button>
                        ) : null}
                        {colStatus !== "DONE" ? (
                          <button
                            type="button"
                            onClick={() => setStatus(task.id, "DONE")}
                            className="px-2.5 py-1 rounded-lg bg-nest-green text-nest-accent text-xs font-semibold"
                          >
                            Done
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </section>
              );
            })}
          </div>
        ) : (
          <section className="bg-nest-surface border border-nest-line rounded-[18px] p-5">
            <ul className="space-y-3">
              {(tab === "backlog" ? backlog : scheduled).map((task) => (
                <li
                  key={task.id}
                  className="p-3.5 rounded-xl bg-nest-paper border border-nest-line space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          setStatus(task.id, task.status === "DONE" ? "TODO" : "DONE")
                        }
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
                          {task.project ? ` · ${task.project.name}` : ""}
                          {task.schedule
                            ? ` · ${new Date(task.schedule.scheduledAt).toLocaleString("en-GB", {
                                timeZone: household.timezone,
                                dateStyle: "short",
                                timeStyle: "short",
                              })}`
                            : ""}
                        </div>
                      </div>
                    </div>

                    {task.schedule ? (
                      <button
                        type="button"
                        onClick={() => unscheduleTask(task.id)}
                        className="min-h-[40px] px-3 rounded-xl border border-nest-line bg-nest-surface hover:bg-nest-amber text-xs font-semibold flex items-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Unschedule</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setSchedulingId(task.id)}
                        className="min-h-[40px] px-3 rounded-xl border border-nest-line bg-nest-surface hover:bg-nest-green text-xs font-semibold flex items-center gap-1.5"
                      >
                        <CalendarPlus className="w-4 h-4" />
                        <span>Schedule</span>
                      </button>
                    )}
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
        )}
      </div>
    </AppShell>
  );
}
