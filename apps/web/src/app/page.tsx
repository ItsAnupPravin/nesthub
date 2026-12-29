"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Calendar as CalendarIcon,
  Check,
  Clock,
  CloudSun,
  Image as ImageIcon,
  Maximize2,
  Pause,
  Play,
  SkipForward,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AuthGate } from "@/components/AuthGate";
import { Whiteboard } from "@/components/Whiteboard";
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

interface ShoppingItem {
  id: string;
  name: string;
  checked: boolean;
}

interface HomeData {
  household: { id: string; name: string; timezone: string };
  nextEvent: HomeEvent | null;
  todayEvents: HomeEvent[];
  todayTasks: HomeTask[];
  photos: HomePhoto[];
  tonightDinner?: { id: string; title: string } | null;
  weather?: {
    city: string;
    temperatureC: number;
    condition: string;
    isSimulated: boolean;
  } | null;
  serverTime: string;
}

interface AuthState {
  checked: boolean;
  authenticated: boolean;
  needsSetup: boolean;
  displayName?: string;
}

type SidePane = "tasks" | "lists" | "whiteboard";

export default function HomePage() {
  const [auth, setAuth] = useState<AuthState>({
    checked: false,
    authenticated: false,
    needsSetup: false,
  });
  const [home, setHome] = useState<HomeData | null>(null);
  const [shopping, setShopping] = useState<ShoppingItem[]>([]);
  const [newShopItem, setNewShopItem] = useState("");
  const [sidePane, setSidePane] = useState<SidePane>("tasks");
  const [ambientOnly, setAmbientOnly] = useState(false);
  const [showControls, setShowControls] = useState(false);
  const [photoIdx, setPhotoIdx] = useState(0);
  const [slideshowPaused, setSlideshowPaused] = useState(false);
  const [liveTime, setLiveTime] = useState("");
  const [liveDate, setLiveDate] = useState("");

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

    const [homeRes, shopRes] = await Promise.all([
      fetch("/api/v1/home"),
      fetch("/api/v1/shopping"),
    ]);
    if (homeRes.ok) setHome(await homeRes.json());
    if (shopRes.ok) {
      const sData = await shopRes.json();
      setShopping(sData.items ?? []);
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

  useEffect(() => {
    if (!showControls) return;
    const id = setTimeout(() => setShowControls(false), 5000);
    return () => clearTimeout(id);
  }, [showControls, slideshowPaused, photoIdx, ambientOnly]);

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

  async function toggleShop(item: ShoppingItem) {
    await fetch("/api/v1/shopping", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, checked: !item.checked }),
    });
    loadData();
  }

  async function addShopItem(e: React.FormEvent) {
    e.preventDefault();
    if (!newShopItem.trim()) return;
    await fetch("/api/v1/shopping", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newShopItem.trim() }),
    });
    setNewShopItem("");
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

  const nowMs = Date.now();

  return (
    <AppShell
      householdName={home?.household.name}
      timezone={tz}
      userName={auth.displayName}
      sseConnected={sseConnected}
      onLogout={handleLogout}
    >
      <div
        className={`grid gap-5 ${
          ambientOnly ? "grid-cols-1" : "grid-cols-1 lg:grid-cols-[1.55fr_1fr]"
        }`}
      >
        {/* Left: Ambient Photo Frame + Today's Schedule */}
        <div className="flex flex-col gap-5">
          <section
            onClick={() => setShowControls((s) => !s)}
            className="relative min-h-[340px] sm:min-h-[420px] rounded-[20px] overflow-hidden p-7 sm:p-8 flex flex-col justify-between text-white shadow-sm bg-cover bg-center cursor-pointer"
            style={
              activePhoto
                ? {
                    backgroundImage: `linear-gradient(transparent 42%, rgba(15, 23, 42, 0.78)), url(/api/v1/photos/${activePhoto.id}/file)`,
                  }
                : {
                    background:
                      "linear-gradient(135deg, #0f766e 0%, #115e59 50%, #0f172a 100%)",
                  }
            }
          >
            <div className="flex justify-end items-start min-h-[42px]">
              {showControls ? (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center gap-2"
                >
                  {photos.length > 1 ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setSlideshowPaused((p) => !p)}
                        className="min-h-[40px] min-w-[40px] px-3 rounded-xl bg-black/40 hover:bg-black/60 backdrop-blur-sm text-xs font-semibold flex items-center justify-center"
                        aria-label={slideshowPaused ? "Resume slideshow" : "Pause slideshow"}
                      >
                        {slideshowPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPhotoIdx((i) => (i + 1) % photos.length)}
                        className="min-h-[40px] min-w-[40px] px-3 rounded-xl bg-black/40 hover:bg-black/60 backdrop-blur-sm text-xs font-semibold flex items-center justify-center"
                        aria-label="Next photo"
                      >
                        <SkipForward className="w-4 h-4" />
                      </button>
                    </>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setAmbientOnly((v) => !v)}
                    className="min-h-[40px] px-3.5 rounded-xl bg-black/40 hover:bg-black/60 backdrop-blur-sm text-xs font-semibold flex items-center gap-2"
                  >
                    <Maximize2 className="w-4 h-4" />
                    <span>{ambientOnly ? "Show panes" : "Fullscreen"}</span>
                  </button>
                </div>
              ) : null}
            </div>

            <div className="flex items-end justify-between gap-4">
              <div>
                <div className="text-5xl sm:text-7xl font-semibold tracking-tight tabular-nums leading-none drop-shadow-sm">
                  {liveTime || "--:--"}
                </div>
                <div className="text-base sm:text-xl text-white/90 mt-2 font-medium drop-shadow-sm">
                  {liveDate}
                </div>
              </div>

              {home?.weather ? (
                <div className="text-right drop-shadow-sm">
                  <div className="flex items-center justify-end gap-2 text-2xl sm:text-3xl font-semibold tabular-nums">
                    <CloudSun className="w-7 h-7 text-white/90" />
                    <span>{home.weather.temperatureC}°</span>
                  </div>
                  <div className="text-xs sm:text-sm text-white/85 font-medium mt-0.5">
                    {home.weather.city} · {home.weather.condition}
                    {home.weather.isSimulated ? " (Mock)" : ""}
                  </div>
                </div>
              ) : null}
            </div>
          </section>

          {/* Today's Schedule Strip (dims past events) */}
          {!ambientOnly ? (
            <section className="bg-nest-surface border border-nest-line rounded-[18px] p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="text-xs font-bold uppercase tracking-wider text-nest-muted flex items-center gap-2">
                  <CalendarIcon className="w-3.5 h-3.5" />
                  <span>Today&apos;s Schedule</span>
                </div>
                {home?.tonightDinner ? (
                  <span className="text-xs text-nest-muted">
                    Dinner: <strong className="text-nest-text">{home.tonightDinner.title}</strong>
                  </span>
                ) : null}
              </div>

              {home?.todayEvents && home.todayEvents.length > 0 ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  {home.todayEvents.map((ev) => {
                    const isPast = new Date(ev.endAt).getTime() < nowMs;
                    return (
                      <div
                        key={ev.id}
                        className={`p-3 rounded-xl bg-nest-blue/40 border border-nest-line flex items-center justify-between gap-2 ${
                          isPast ? "opacity-50" : ""
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-sm truncate">{ev.title}</div>
                          <div className="text-xs text-nest-muted flex items-center gap-1.5">
                            <Clock className="w-3 h-3" />
                            <span>
                              {ev.allDay
                                ? "All day"
                                : `${formatTime(ev.startAt)} – ${formatTime(ev.endAt)}`}
                            </span>
                            {ev.location ? <span>· {ev.location}</span> : null}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-nest-muted">No events scheduled for today.</p>
              )}
            </section>
          ) : null}
        </div>

        {/* Right: Multi-Pane Switcher (Tasks / Lists / Whiteboard) */}
        {!ambientOnly ? (
          <aside className="flex flex-col gap-4">
            <div className="inline-flex bg-nest-surface border border-nest-line p-1 rounded-xl gap-1">
              {(
                [
                  ["tasks", "Tasks"],
                  ["lists", "Lists"],
                  ["whiteboard", "Whiteboard"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSidePane(key)}
                  className={`flex-1 min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                    sidePane === key
                      ? "bg-nest-accent text-white shadow-sm"
                      : "text-nest-muted hover:text-nest-text"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {sidePane === "tasks" ? (
              <div className="bg-nest-surface border border-nest-line rounded-[18px] p-5 flex-1">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-nest-muted">
                    Today&apos;s Tasks
                  </div>
                  <span className="text-xs text-nest-muted">
                    {home?.todayTasks.filter((t) => t.status !== "DONE").length ?? 0} remaining
                  </span>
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
                            </div>
                            {task.schedule ? (
                              <div className="text-xs text-nest-muted">
                                {formatTime(task.schedule.scheduledAt)} ·{" "}
                                {task.schedule.durationMin}m
                                {task.assignee ? ` · ${task.assignee.displayName}` : ""}
                              </div>
                            ) : null}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="text-sm text-nest-muted flex items-center gap-2">
                    <ImageIcon className="w-4 h-4" />
                    <span>Nothing scheduled for today.</span>
                  </div>
                )}
              </div>
            ) : sidePane === "lists" ? (
              <div className="bg-nest-surface border border-nest-line rounded-[18px] p-5 flex-1 space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-nest-muted">
                  Quick Shopping List
                </div>
                <form onSubmit={addShopItem} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Add item..."
                    value={newShopItem}
                    onChange={(e) => setNewShopItem(e.target.value)}
                    className="flex-1 min-h-[40px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
                  />
                  <button
                    type="submit"
                    className="min-h-[40px] px-3.5 rounded-xl bg-nest-accent text-white text-xs font-semibold"
                  >
                    Add
                  </button>
                </form>
                <ul className="divide-y divide-nest-line">
                  {shopping.slice(0, 12).map((item) => (
                    <li key={item.id} className="py-2.5 flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => toggleShop(item)}
                        className={`w-8 h-8 rounded-lg border grid place-items-center ${
                          item.checked
                            ? "bg-nest-accent border-nest-accent text-white"
                            : "border-nest-line bg-nest-paper"
                        }`}
                      >
                        {item.checked ? <Check className="w-4 h-4" /> : null}
                      </button>
                      <span
                        className={`text-sm ${
                          item.checked ? "line-through text-nest-muted" : ""
                        }`}
                      >
                        {item.name}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <Whiteboard />
            )}
          </aside>
        ) : null}
      </div>
    </AppShell>
  );
}
