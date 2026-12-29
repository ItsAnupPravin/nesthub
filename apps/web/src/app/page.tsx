"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Calendar as CalendarIcon, Clock, Maximize2, MoonStar, Pause, Play, SkipForward, WifiOff } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AuthGate } from "@/components/AuthGate";
import { useHouseholdStream } from "@/lib/useHouseholdStream";

interface HomeTask {
  id: string;
  title: string;
  status: "TODO" | "IN_PROGRESS" | "DONE";
  priority: "LOW" | "MEDIUM" | "HIGH";
  schedule: { scheduledAt: string; durationMin: number } | null;
  assignee: { id: string; displayName: string; avatarColor: string } | null;
}

interface HomeEvent {
  id: string;
  title: string;
  startAt: string;
  endAt: string;
  location: string | null;
  allDay: boolean;
}

interface HomePhoto {
  id: string;
  title: string;
}

interface HomeData {
  household: { id: string; name: string; timezone: string };
  nextEvent: HomeEvent | null;
  todayEvents: HomeEvent[];
  todayTasks: HomeTask[];
  photos: HomePhoto[];
  tonightDinner?: { id: string; title: string } | null;
  serverTime: string;
}

interface AuthState {
  checked: boolean;
  authenticated: boolean;
  needsSetup: boolean;
  displayName?: string;
}

export default function HomePage() {
  const [auth, setAuth] = useState<AuthState>({
    checked: false,
    authenticated: false,
    needsSetup: false,
  });
  const [home, setHome] = useState<HomeData | null>(null);
  const [liveTime, setLiveTime] = useState("");
  const [liveDate, setLiveDate] = useState("");
  const [ambientOnly, setAmbientOnly] = useState(false);
  const [nightMode, setNightMode] = useState(false);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [slideshowPaused, setSlideshowPaused] = useState(false);

  const loadData = useCallback(async () => {
    const meRes = await fetch("/api/v1/auth/me");
    if (!meRes.ok) {
      const err = await meRes.json().catch(() => ({ needsSetup: false }));
      setAuth({
        checked: true,
        authenticated: false,
        needsSetup: Boolean(err.needsSetup),
      });
      return;
    }

    const meData = await meRes.json();
    setAuth({
      checked: true,
      authenticated: true,
      needsSetup: false,
      displayName: meData.auth?.displayName,
    });

    const homeRes = await fetch("/api/v1/home");
    if (homeRes.ok) {
      setHome(await homeRes.json());
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const sseConnected = useHouseholdStream(auth.authenticated, loadData);

  const photos = home?.photos ?? [];
  const activePhoto = photos.length > 0 ? photos[photoIdx % photos.length] : null;

  useEffect(() => {
    if (slideshowPaused || photos.length <= 1) return;
    const id = setInterval(() => {
      setPhotoIdx((i) => (i + 1) % photos.length);
    }, 15000);
    return () => clearInterval(id);
  }, [slideshowPaused, photos.length]);
  const tz = home?.household.timezone ?? "Europe/Stockholm";
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      try {
        setLiveTime(
          new Intl.DateTimeFormat("en-GB", {
            timeZone: tz,
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          }).format(now)
        );
        setLiveDate(
          new Intl.DateTimeFormat("en-GB", {
            timeZone: tz,
            weekday: "long",
            day: "numeric",
            month: "long",
          }).format(now)
        );
      } catch {
        setLiveTime(now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }));
        setLiveDate(now.toDateString());
      }
    };
    tick();
    const id = setInterval(tick, 10000);
    return () => clearInterval(id);
  }, [tz]);

  async function toggleTask(task: HomeTask) {
    const nextStatus = task.status === "DONE" ? "TODO" : "DONE";
    await fetch(`/api/v1/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    loadData();
  }

  async function handleLogout() {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    setHome(null);
    loadData();
  }

  if (!auth.checked) {
    return (
      <div className="min-h-screen bg-nest-bg grid place-items-center text-nest-muted">
        Loading NestHub...
      </div>
    );
  }

  if (!auth.authenticated) {
    return <AuthGate needsSetup={auth.needsSetup} onAuthenticated={loadData} />;
  }

  const formatTime = (iso: string) =>
    new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(iso));

  return (
    <AppShell
      householdName={home?.household.name}
      timezone={tz}
      userName={auth.displayName}
      sseConnected={sseConnected}
      onLogout={handleLogout}
    >
      <div
        className={`grid gap-6 ${
          ambientOnly ? "grid-cols-1" : "grid-cols-1 lg:grid-cols-[1.65fr_1fr]"
        }`}
      >
        {/* Dominant Ambient Photo / Frame Surface */}
        <section
          className={`relative min-h-[420px] sm:min-h-[500px] rounded-[20px] overflow-hidden p-7 sm:p-9 flex flex-col justify-between text-white shadow-md bg-cover bg-center transition-opacity ${
            nightMode ? "brightness-50 contrast-75" : ""
          }`}
          style={
            activePhoto
              ? {
                  backgroundImage: `linear-gradient(transparent 42%, rgba(10, 26, 26, 0.82)), url(/api/v1/photos/${activePhoto.id}/file)`,
                }
              : {
                  background:
                    "radial-gradient(circle at 20% 25%, #3d6b54 0%, #1c352a 55%, #11211a 100%)",
                }
          }
        >
          <div className="flex justify-between items-start gap-2">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1.5 rounded-full bg-black/35 backdrop-blur-sm text-xs font-semibold tracking-wide">
                {activePhoto ? activePhoto.title : "Ambient Frame"}
              </span>
              {!sseConnected ? (
                <span className="px-2.5 py-1 rounded-full bg-amber-500/80 text-black text-xs font-semibold flex items-center gap-1">
                  <WifiOff className="w-3.5 h-3.5" />
                  <span>Reconnecting</span>
                </span>
              ) : null}
              {home?.tonightDinner ? (
                <div className="mt-3 pt-3 border-t border-nest-line text-xs text-nest-muted">
                  Dinner tonight: <span className="font-semibold text-nest-text">{home.tonightDinner.title}</span>
                </div>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setNightMode((n) => !n)}
                className={`min-h-[42px] px-3 rounded-xl backdrop-blur-sm text-xs font-semibold flex items-center gap-1.5 ${
                  nightMode ? "bg-indigo-950/80 text-indigo-200" : "bg-black/35 hover:bg-black/50"
                }`}
                aria-pressed={nightMode}
                title="Dim ambient display for night"
              >
                <MoonStar className="w-4 h-4" />
                <span className="hidden sm:inline">{nightMode ? "Night on" : "Night"}</span>
              </button>
              {photos.length > 1 ? (
                <>
                  <button
                    type="button"
                    onClick={() => setSlideshowPaused((p) => !p)}
                    className="min-h-[42px] min-w-[42px] px-3 rounded-xl bg-black/35 hover:bg-black/50 backdrop-blur-sm text-xs font-semibold flex items-center justify-center"
                    aria-label={slideshowPaused ? "Resume slideshow" : "Pause slideshow"}
                  >
                    {slideshowPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhotoIdx((i) => (i + 1) % photos.length)}
                    className="min-h-[42px] min-w-[42px] px-3 rounded-xl bg-black/35 hover:bg-black/50 backdrop-blur-sm text-xs font-semibold flex items-center justify-center"
                    aria-label="Next photo"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                </>
              ) : null}
              <button
                type="button"
                onClick={() => setAmbientOnly((v) => !v)}
                className="min-h-[42px] px-3.5 rounded-xl bg-black/35 hover:bg-black/50 backdrop-blur-sm text-xs font-semibold flex items-center gap-2"
              >
                <Maximize2 className="w-4 h-4" />
                <span>{ambientOnly ? "Show panel" : "Focus frame"}</span>
              </button>
              {home?.tonightDinner ? (
                <div className="mt-3 pt-3 border-t border-nest-line text-xs text-nest-muted">
                  Dinner tonight: <span className="font-semibold text-nest-text">{home.tonightDinner.title}</span>
                </div>
              ) : null}
            </div>
          </div>

          <div>
            <div className="text-6xl sm:text-7xl font-semibold tracking-tight tabular-nums leading-none">
              {liveTime || "--:--"}
              {home?.tonightDinner ? (
                <div className="mt-3 pt-3 border-t border-nest-line text-xs text-nest-muted">
                  Dinner tonight: <span className="font-semibold text-nest-text">{home.tonightDinner.title}</span>
                </div>
              ) : null}
            </div>
            <div className="text-lg sm:text-xl text-white/85 mt-2 font-medium">
              {liveDate}
              {home?.tonightDinner ? (
                <div className="mt-3 pt-3 border-t border-nest-line text-xs text-nest-muted">
                  Dinner tonight: <span className="font-semibold text-nest-text">{home.tonightDinner.title}</span>
                </div>
              ) : null}
            </div>
          </div>
        </section>

        {/* Restrained Side Panel: Next Event + Current Scheduled Tasks */}
        {!ambientOnly ? (
          <aside className="flex flex-col gap-4">
            <div className="bg-nest-surface border border-nest-line rounded-[18px] p-5">
              <div className="text-xs font-bold uppercase tracking-wider text-nest-muted mb-2 flex items-center gap-2">
                <CalendarIcon className="w-3.5 h-3.5" />
                <span>Next up</span>
                {home?.tonightDinner ? (
                <div className="mt-3 pt-3 border-t border-nest-line text-xs text-nest-muted">
                  Dinner tonight: <span className="font-semibold text-nest-text">{home.tonightDinner.title}</span>
                </div>
              ) : null}
            </div>
              {home?.nextEvent ? (
                <div>
                  <div className="text-lg font-semibold leading-snug">
                    {home.nextEvent.title}
                    {home?.tonightDinner ? (
                <div className="mt-3 pt-3 border-t border-nest-line text-xs text-nest-muted">
                  Dinner tonight: <span className="font-semibold text-nest-text">{home.tonightDinner.title}</span>
                </div>
              ) : null}
            </div>
                  <div className="text-sm text-nest-muted mt-1 flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5" />
                    <span>
                      {home.nextEvent.allDay
                        ? "All day"
                        : `${formatTime(home.nextEvent.startAt)} – ${formatTime(
                            home.nextEvent.endAt
                          )}`}
                    </span>
                    {home.nextEvent.location ? (
                      <span>· {home.nextEvent.location}</span>
                    ) : null}
                    {home?.tonightDinner ? (
                <div className="mt-3 pt-3 border-t border-nest-line text-xs text-nest-muted">
                  Dinner tonight: <span className="font-semibold text-nest-text">{home.tonightDinner.title}</span>
                </div>
              ) : null}
            </div>
                  {home?.tonightDinner ? (
                <div className="mt-3 pt-3 border-t border-nest-line text-xs text-nest-muted">
                  Dinner tonight: <span className="font-semibold text-nest-text">{home.tonightDinner.title}</span>
                </div>
              ) : null}
            </div>
              ) : (
                <p className="text-sm text-nest-muted">No upcoming events today.</p>
              )}
              {home?.tonightDinner ? (
                <div className="mt-3 pt-3 border-t border-nest-line text-xs text-nest-muted">
                  Dinner tonight: <span className="font-semibold text-nest-text">{home.tonightDinner.title}</span>
                </div>
              ) : null}
            </div>

            <div className="bg-nest-surface border border-nest-line rounded-[18px] p-5 flex-1">
              <div className="flex items-center justify-between mb-3">
                <div className="text-xs font-bold uppercase tracking-wider text-nest-muted">
                  Today&apos;s scheduled tasks
                  {home?.tonightDinner ? (
                <div className="mt-3 pt-3 border-t border-nest-line text-xs text-nest-muted">
                  Dinner tonight: <span className="font-semibold text-nest-text">{home.tonightDinner.title}</span>
                </div>
              ) : null}
            </div>
                <span className="text-xs text-nest-muted">
                  {home?.todayTasks.filter((t) => t.status !== "DONE").length ?? 0} remaining
                </span>
                {home?.tonightDinner ? (
                <div className="mt-3 pt-3 border-t border-nest-line text-xs text-nest-muted">
                  Dinner tonight: <span className="font-semibold text-nest-text">{home.tonightDinner.title}</span>
                </div>
              ) : null}
            </div>

              {home?.todayTasks && home.todayTasks.length > 0 ? (
                <ul className="divide-y divide-nest-line">
                  {home.todayTasks.map((task) => {
                    const done = task.status === "DONE";
                    return (
                      <li key={task.id} className="py-3 flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => toggleTask(task)}
                          aria-label={`Mark ${task.title} as ${done ? "todo" : "done"}`}
                          className={`w-10 h-10 rounded-xl border flex-none grid place-items-center transition-colors ${
                            done
                              ? "bg-nest-accent border-nest-accent text-white"
                              : "border-nest-line bg-nest-paper hover:bg-nest-green"
                          }`}
                        >
                          {done ? <Check className="w-5 h-5" /> : null}
                        </button>
                        <div className="min-w-0 flex-1">
                          <div
                            className={`text-sm font-medium truncate ${
                              done ? "line-through text-nest-muted" : ""
                            }`}
                          >
                            {task.title}
                            {home?.tonightDinner ? (
                <div className="mt-3 pt-3 border-t border-nest-line text-xs text-nest-muted">
                  Dinner tonight: <span className="font-semibold text-nest-text">{home.tonightDinner.title}</span>
                </div>
              ) : null}
            </div>
                          {task.schedule ? (
                            <div className="text-xs text-nest-muted">
                              {formatTime(task.schedule.scheduledAt)} ·{" "}
                              {task.schedule.durationMin}m
                              {task.assignee ? ` · ${task.assignee.displayName}` : ""}
                              {home?.tonightDinner ? (
                <div className="mt-3 pt-3 border-t border-nest-line text-xs text-nest-muted">
                  Dinner tonight: <span className="font-semibold text-nest-text">{home.tonightDinner.title}</span>
                </div>
              ) : null}
            </div>
                          ) : null}
                          {home?.tonightDinner ? (
                <div className="mt-3 pt-3 border-t border-nest-line text-xs text-nest-muted">
                  Dinner tonight: <span className="font-semibold text-nest-text">{home.tonightDinner.title}</span>
                </div>
              ) : null}
            </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-sm text-nest-muted">
                  Nothing scheduled for today. Schedule items from Plan when ready.
                </p>
              )}
              {home?.tonightDinner ? (
                <div className="mt-3 pt-3 border-t border-nest-line text-xs text-nest-muted">
                  Dinner tonight: <span className="font-semibold text-nest-text">{home.tonightDinner.title}</span>
                </div>
              ) : null}
            </div>
          </aside>
        ) : null}
      </div>
    </AppShell>
  );
}
