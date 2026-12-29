"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarPlus, Check, FolderPlus, Plus, RotateCcw, ArrowRight } from "lucide-react";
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

type ColumnKey = "BACKLOG" | "SCHEDULED" | "IN_PROGRESS" | "DONE";

export default function PlanPage() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [household, setHousehold] = useState<{ name: string; timezone: string }>({
    name: "NestHub",
    timezone: "Europe/Stockholm",
  });
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("ALL");

  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<"LOW" | "MEDIUM" | "HIGH">("MEDIUM");
  const [durationMin, setDurationMin] = useState(30);
  const [projectId, setProjectId] = useState("");
  const [newProjectName, setNewProjectName] = useState("");

  const [schedulingId, setSchedulingId] = useState<string | null>(null);
  const [scheduleAt, setScheduleAt] = useState("");
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<ColumnKey | null>(null);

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
        projectId: projectId || (selectedProjectId !== "ALL" ? selectedProjectId : null),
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

  async function handleDropOnColumn(col: ColumnKey) {
    const taskId = draggedTaskId;
    setDraggedTaskId(null);
    setDragOverCol(null);
    if (!taskId) return;

    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;

    if (col === "BACKLOG") {
      if (task.schedule) await fetch(`/api/v1/tasks/${task.id}/schedule`, { method: "DELETE" });
      if (task.status !== "TODO") await setStatus(task.id, "TODO");
      else loadPlan();
    } else if (col === "SCHEDULED") {
      if (task.status !== "TODO") await setStatus(task.id, "TODO");
      if (!task.schedule) {
        setSchedulingId(task.id);
      }
    } else if (col === "IN_PROGRESS") {
      await setStatus(task.id, "IN_PROGRESS");
    } else if (col === "DONE") {
      await setStatus(task.id, "DONE");
    }
  }

  const filteredTasks = useMemo(() => {
    if (selectedProjectId === "ALL") return tasks;
    return tasks.filter((t) => t.project?.id === selectedProjectId);
  }, [tasks, selectedProjectId]);

  const columns: Array<{
    key: ColumnKey;
    title: string;
    subtitle: string;
    items: TaskItem[];
  }> = useMemo(
    () => [
      {
        key: "BACKLOG",
        title: "Backlog",
        subtitle: "Unscheduled",
        items: filteredTasks.filter((t) => t.status === "TODO" && !t.schedule),
      },
      {
        key: "SCHEDULED",
        title: "Scheduled",
        subtitle: "To Do on Calendar",
        items: filteredTasks.filter((t) => t.status === "TODO" && Boolean(t.schedule)),
      },
      {
        key: "IN_PROGRESS",
        title: "In Progress",
        subtitle: "Active now",
        items: filteredTasks.filter((t) => t.status === "IN_PROGRESS"),
      },
      {
        key: "DONE",
        title: "Done",
        subtitle: "Completed",
        items: filteredTasks.filter((t) => t.status === "DONE"),
      },
    ],
    [filteredTasks]
  );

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

  return (
    <AppShell
      householdName={household.name}
      timezone={household.timezone}
      sseConnected={sseConnected}
    >
      <div className="space-y-5">
        {/* Project Filter Pills + Create Project */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedProjectId("ALL")}
              className={`min-h-[38px] px-3.5 rounded-full border text-xs font-semibold transition-colors ${
                selectedProjectId === "ALL"
                  ? "bg-nest-green border-nest-accent text-nest-accent"
                  : "bg-nest-surface border-nest-line text-nest-muted hover:bg-nest-paper"
              }`}
            >
              All projects ({tasks.length})
            </button>
            {projects.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedProjectId(p.id)}
                className={`min-h-[38px] px-3.5 rounded-full border text-xs font-semibold transition-colors ${
                  selectedProjectId === p.id
                    ? "bg-nest-green border-nest-accent text-nest-accent"
                    : "bg-nest-surface border-nest-line text-nest-muted hover:bg-nest-paper"
                }`}
              >
                {p.name}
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

        {/* Add Task Bar */}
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

        {/* Unified 4-Column Kanban Board */}
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {columns.map((col) => (
            <section
              key={col.key}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverCol(col.key);
              }}
              onDragLeave={() => setDragOverCol(null)}
              onDrop={() => handleDropOnColumn(col.key)}
              className={`rounded-[18px] p-4 space-y-3 min-h-[360px] border transition-all duration-200 ${
                dragOverCol === col.key
                  ? "bg-nest-green/35 border-nest-accent scale-[1.01] shadow-md"
                  : "bg-nest-line/55 border-nest-line"
              }`}
            >
              <div className="flex items-center justify-between pb-1 border-b border-nest-line">
                <div>
                  <h2 className="text-sm font-bold uppercase tracking-wider text-nest-text">
                    {col.title}
                  </h2>
                  <p className="text-[11px] text-nest-muted">{col.subtitle}</p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-nest-surface border border-nest-line text-xs font-semibold">
                  {col.items.length}
                </span>
              </div>

              {col.items.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-nest-line text-center text-xs text-nest-muted">
                  Drag a card here or use quick actions
                </div>
              ) : null}

              {col.items.map((task) => (
                <article
                  key={task.id}
                  draggable
                  onDragStart={() => setDraggedTaskId(task.id)}
                  onDragEnd={() => {
                    setDraggedTaskId(null);
                    setDragOverCol(null);
                  }}
                  className={`p-3.5 rounded-xl bg-nest-surface border border-nest-line space-y-2.5 cursor-grab active:cursor-grabbing transition-all duration-200 ${
                    draggedTaskId === task.id
                      ? "scale-[1.02] opacity-75 shadow-lg ring-2 ring-nest-accent"
                      : "shadow-sm hover:shadow-md"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={`font-medium text-sm leading-snug ${
                        task.status === "DONE" ? "line-through text-nest-muted" : ""
                      }`}
                    >
                      {task.title}
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-nest-paper border border-nest-line text-[10px] font-bold">
                      {task.priority}
                    </span>
                  </div>

                  <div className="text-xs text-nest-muted flex flex-wrap gap-1.5">
                    <span>{task.durationMin}m</span>
                    {task.project ? <span>· {task.project.name}</span> : null}
                    {task.schedule ? (
                      <span className="text-nest-accent font-medium">
                        ·{" "}
                        {new Date(task.schedule.scheduledAt).toLocaleString("en-GB", {
                          timeZone: household.timezone,
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </span>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {task.schedule ? (
                      <button
                        type="button"
                        onClick={() => unscheduleTask(task.id)}
                        className="min-h-[32px] px-2.5 rounded-lg bg-nest-paper border border-nest-line hover:bg-nest-amber text-xs flex items-center gap-1"
                        title="Return to Backlog"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Unschedule</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setSchedulingId(task.id)}
                        className="min-h-[32px] px-2.5 rounded-lg bg-nest-paper border border-nest-line hover:bg-nest-green text-xs flex items-center gap-1"
                      >
                        <CalendarPlus className="w-3 h-3" />
                        <span>Schedule</span>
                      </button>
                    )}

                    {task.status === "TODO" ? (
                      <button
                        type="button"
                        onClick={() => setStatus(task.id, "IN_PROGRESS")}
                        className="min-h-[32px] px-2.5 rounded-lg bg-nest-paper border border-nest-line hover:bg-nest-blue text-xs flex items-center gap-1"
                      >
                        <ArrowRight className="w-3 h-3" />
                        <span>Start</span>
                      </button>
                    ) : null}

                    {task.status !== "DONE" ? (
                      <button
                        type="button"
                        onClick={() => setStatus(task.id, "DONE")}
                        className="min-h-[32px] px-2.5 rounded-lg bg-nest-green text-nest-accent text-xs font-semibold flex items-center gap-1"
                      >
                        <Check className="w-3 h-3" />
                        <span>Done</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setStatus(task.id, "TODO")}
                        className="min-h-[32px] px-2.5 rounded-lg bg-nest-paper border border-nest-line text-xs"
                      >
                        Reopen
                      </button>
                    )}
                  </div>

                  {schedulingId === task.id ? (
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-nest-line">
                      <input
                        type="datetime-local"
                        value={scheduleAt}
                        onChange={(e) => setScheduleAt(e.target.value)}
                        className="flex-1 min-h-[38px] px-2.5 rounded-lg bg-nest-paper border border-nest-line text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => confirmSchedule(task.id)}
                        className="min-h-[38px] px-3 rounded-lg bg-nest-accent text-white text-xs font-semibold"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setSchedulingId(null)}
                        className="min-h-[38px] px-2.5 rounded-lg border border-nest-line text-xs"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : null}
                </article>
              ))}
            </section>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
