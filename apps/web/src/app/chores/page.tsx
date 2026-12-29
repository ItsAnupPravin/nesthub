"use client";

import { useCallback, useEffect, useState } from "react";
import { Award, Check, Plus, Sparkles } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AuthGate } from "@/components/AuthGate";
import { useHouseholdStream } from "@/lib/useHouseholdStream";

interface ChoreItem {
  id: string;
  title: string;
  points: number;
  frequency: string;
  assignee: { id: string; displayName: string } | null;
  completions: Array<{ id: string }>;
}

interface RoutineItem {
  id: string;
  title: string;
  timeOfDay: string;
  steps: string[];
  completedToday: boolean;
}

export default function ChoresPage() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [household, setHousehold] = useState({ name: "NestHub", timezone: "Europe/Stockholm" });
  const [chores, setChores] = useState<ChoreItem[]>([]);
  const [routines, setRoutines] = useState<RoutineItem[]>([]);
  const [pointsByUser, setPointsByUser] = useState<Record<string, number>>({});
  const [members, setMembers] = useState<Array<{ id: string; displayName: string }>>([]);

  const [choreTitle, setChoreTitle] = useState("");
  const [chorePoints, setChorePoints] = useState(10);
  const [routineTitle, setRoutineTitle] = useState("");
  const [routineSteps, setRoutineSteps] = useState("");

  const loadData = useCallback(async () => {
    const meRes = await fetch("/api/v1/auth/me");
    if (!meRes.ok) {
      const err = await meRes.json().catch(() => ({ needsSetup: false }));
      setAuthenticated(false);
      setNeedsSetup(Boolean(err.needsSetup));
      return;
    }
    const me = await meRes.json();
    setAuthenticated(true);
    setHousehold({ name: me.auth.householdName, timezone: me.auth.householdTimezone });
    setMembers(me.members ?? []);

    const [cRes, rRes] = await Promise.all([fetch("/api/v1/chores"), fetch("/api/v1/routines")]);
    if (cRes.ok) {
      const cData = await cRes.json();
      setChores(cData.chores ?? []);
      setPointsByUser(cData.pointsByUser ?? {});
    }
    if (rRes.ok) {
      const rData = await rRes.json();
      setRoutines(rData.routines ?? []);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const sseConnected = useHouseholdStream(Boolean(authenticated), loadData);

  async function addChore(e: React.FormEvent) {
    e.preventDefault();
    if (!choreTitle.trim()) return;
    await fetch("/api/v1/chores", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: choreTitle, points: chorePoints }),
    });
    setChoreTitle("");
    loadData();
  }

  async function completeChore(id: string) {
    await fetch(`/api/v1/chores/${id}/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    loadData();
  }

  async function addRoutine(e: React.FormEvent) {
    e.preventDefault();
    if (!routineTitle.trim()) return;
    const steps = routineSteps
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    await fetch("/api/v1/routines", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: routineTitle,
        steps: steps.length > 0 ? steps : [routineTitle],
      }),
    });
    setRoutineTitle("");
    setRoutineSteps("");
    loadData();
  }

  async function toggleRoutine(id: string) {
    await fetch("/api/v1/routines", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toggleRoutineId: id }),
    });
    loadData();
  }

  if (authenticated === null) {
    return <div className="min-h-screen bg-nest-bg grid place-items-center text-nest-muted">Loading...</div>;
  }
  if (!authenticated) {
    return <AuthGate needsSetup={needsSetup} onAuthenticated={loadData} />;
  }

  return (
    <AppShell householdName={household.name} timezone={household.timezone} sseConnected={sseConnected}>
      <div className="space-y-6">
        <div className="flex flex-wrap gap-3">
          {members.map((m) => (
            <div
              key={m.id}
              className="px-4 py-2.5 rounded-2xl bg-nest-surface border border-nest-line flex items-center gap-2 text-sm"
            >
              <Award className="w-4 h-4 text-nest-accent" />
              <span className="font-semibold">{m.displayName}:</span>
              <span>{pointsByUser[m.id] ?? 0} pts</span>
            </div>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="bg-nest-surface border border-nest-line rounded-[18px] p-5 space-y-4">
            <h1 className="text-xl font-serif font-medium">Chores & Rewards</h1>
            <form onSubmit={addChore} className="flex gap-2">
              <input
                type="text"
                required
                placeholder="New chore..."
                value={choreTitle}
                onChange={(e) => setChoreTitle(e.target.value)}
                className="flex-1 min-h-[42px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
              />
              <input
                type="number"
                min={1}
                max={500}
                value={chorePoints}
                onChange={(e) => setChorePoints(Number(e.target.value))}
                className="w-20 min-h-[42px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
              />
              <button
                type="submit"
                className="min-h-[42px] px-3.5 rounded-xl bg-nest-accent text-white text-sm font-semibold flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                <span>Add</span>
              </button>
            </form>

            <ul className="space-y-2.5">
              {chores.map((c) => {
                const done = c.completions.length > 0;
                return (
                  <li
                    key={c.id}
                    className="p-3.5 rounded-xl bg-nest-paper border border-nest-line flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className={`font-medium text-sm ${done ? "line-through text-nest-muted" : ""}`}>
                        {c.title}
                      </div>
                      <div className="text-xs text-nest-muted">
                        +{c.points} pts · {c.frequency}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={done}
                      onClick={() => completeChore(c.id)}
                      className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 ${
                        done
                          ? "bg-nest-green text-nest-accent"
                          : "bg-nest-surface border border-nest-line hover:bg-nest-green"
                      }`}
                    >
                      <Check className="w-4 h-4" />
                      <span>{done ? "Done today" : "Complete"}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="bg-nest-surface border border-nest-line rounded-[18px] p-5 space-y-4">
            <h2 className="text-xl font-serif font-medium flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              <span>Daily Routines</span>
            </h2>
            <form onSubmit={addRoutine} className="space-y-2">
              <input
                type="text"
                required
                placeholder="Routine name (e.g. Morning)"
                value={routineTitle}
                onChange={(e) => setRoutineTitle(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Steps separated by commas..."
                  value={routineSteps}
                  onChange={(e) => setRoutineSteps(e.target.value)}
                  className="flex-1 min-h-[42px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
                />
                <button
                  type="submit"
                  className="min-h-[42px] px-3.5 rounded-xl bg-nest-accent text-white text-sm font-semibold"
                >
                  Add
                </button>
              </div>
            </form>

            <ul className="space-y-2.5">
              {routines.map((r) => (
                <li
                  key={r.id}
                  className="p-3.5 rounded-xl bg-nest-paper border border-nest-line flex items-center justify-between gap-3"
                >
                  <div>
                    <div className={`font-medium text-sm ${r.completedToday ? "line-through text-nest-muted" : ""}`}>
                      {r.title}
                    </div>
                    <div className="text-xs text-nest-muted">{r.steps.join(" → ")}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleRoutine(r.id)}
                    className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold ${
                      r.completedToday
                        ? "bg-nest-green text-nest-accent"
                        : "bg-nest-surface border border-nest-line"
                    }`}
                  >
                    {r.completedToday ? "Completed" : "Mark done"}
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
