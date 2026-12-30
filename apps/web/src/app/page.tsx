"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Award,
  Calendar as CalendarIcon,
  Check,
  CheckSquare,
  Clock,
  CloudSun,
  Home as HomeIcon,
  Image as ImageIcon,
  ListChecks,
  LogOut,
  Menu,
  MoonStar,
  Pause,
  PenTool,
  Play,
  Settings,
  SkipForward,
  UtensilsCrossed,
  X,
} from "lucide-react";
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

const NAV_LINKS = [
  { href: "/", label: "Wall Display", icon: HomeIcon },
  { href: "/calendar", label: "Calendar", icon: CalendarIcon },
  { href: "/plan", label: "Tasks & Plan", icon: CheckSquare },
  { href: "/chores", label: "Rewards", icon: Award },
  { href: "/meals", label: "Meals", icon: UtensilsCrossed },
  { href: "/photos", label: "Photos", icon: ImageIcon },
  { href: "/household", label: "Lists & Notes", icon: ListChecks },
  { href: "/admin", label: "Settings", icon: Settings },
];

export default function HomePage() {
  const [auth, setAuth] = useState<AuthState>({
    checked: false,
    authenticated: false,
    needsSetup: false,
  });
  const [home, setHome] = useState<HomeData | null>(null);
  const [shopping, setShopping] = useState<ShoppingItem[]>([]);
  const [newShopItem, setNewShopItem] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [drawer, setDrawer] = useState<"none" | "lists" | "whiteboard">("none");
  const [sleepMode, setSleepMode] = useState(false);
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
    }, 20000);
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
      <div className="min-h-screen bg-slate-950 grid place-items-center text-white/70">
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
    <div
      className="relative min-h-screen w-full overflow-hidden text-white bg-cover bg-center flex flex-col justify-between p-5 sm:p-8 lg:p-10 select-none"
      style={
        activePhoto
          ? {
              backgroundImage: `linear-gradient(180deg, rgba(15, 23, 42, 0.45) 0%, rgba(15, 23, 42, 0.15) 45%, rgba(15, 23, 42, 0.72) 100%), url(/api/v1/photos/${activePhoto.id}/file)`,
            }
          : {
              background:
                "radial-gradient(circle at 20% 20%, #1e3a3a 0%, #0f172a 60%, #020617 100%)",
            }
      }
    >
      {/* Top Row: DAKboard-style Clock/Date (Left) + Weather & Controls (Right) */}
      <header className="flex flex-wrap items-start justify-between gap-4 z-10">
        <div>
          <div className="text-6xl sm:text-8xl font-light tracking-tight tabular-nums leading-none drop-shadow-md">
            {liveTime || "--:--"}
          </div>
          <div className="text-lg sm:text-2xl text-white/90 font-normal mt-2 drop-shadow">
            {liveDate}
          </div>
          <div className="mt-2 inline-flex items-center gap-2 text-xs text-white/75">
            <span
              className={`w-2 h-2 rounded-full ${
                sseConnected ? "bg-emerald-400" : "bg-amber-400"
              }`}
            />
            <span>{home?.household.name ?? "NestHub"}</span>
          </div>
        </div>

        <div className="flex flex-col items-end gap-3">
          {home?.weather ? (
            <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-black/30 backdrop-blur-md border border-white/15">
              <CloudSun className="w-8 h-8 text-amber-300" />
              <div className="text-right">
                <div className="text-2xl sm:text-3xl font-light tabular-nums leading-none">
                  {home.weather.temperatureC}°
                </div>
                <div className="text-xs text-white/80 mt-0.5">
                  {home.weather.city} · {home.weather.condition}
                </div>
              </div>
            </div>
          ) : null}

          {/* Discreet Floating Action Pill */}
          <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-black/35 backdrop-blur-md border border-white/15">
            <button
              type="button"
              onClick={() => setMenuOpen((m) => !m)}
              className="min-h-[38px] px-3 rounded-xl hover:bg-white/15 text-xs font-medium flex items-center gap-1.5"
              title="Open NestHub Menu"
            >
              <Menu className="w-4 h-4" />
              <span>Menu</span>
            </button>
            <button
              type="button"
              onClick={() => setDrawer((d) => (d === "lists" ? "none" : "lists"))}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 ${
                drawer === "lists" ? "bg-white/25" : "hover:bg-white/15"
              }`}
              title="Quick Lists"
            >
              <ListChecks className="w-4 h-4" />
              <span className="hidden sm:inline">Lists</span>
            </button>
            <button
              type="button"
              onClick={() => setDrawer((d) => (d === "whiteboard" ? "none" : "whiteboard"))}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 ${
                drawer === "whiteboard" ? "bg-white/25" : "hover:bg-white/15"
              }`}
              title="Whiteboard"
            >
              <PenTool className="w-4 h-4" />
              <span className="hidden sm:inline">Board</span>
            </button>
            {photos.length > 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => setSlideshowPaused((p) => !p)}
                  className="min-h-[38px] w-[38px] rounded-xl hover:bg-white/15 grid place-items-center"
                  aria-label={slideshowPaused ? "Resume slideshow" : "Pause slideshow"}
                >
                  {slideshowPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoIdx((i) => (i + 1) % photos.length)}
                  className="min-h-[38px] w-[38px] rounded-xl hover:bg-white/15 grid place-items-center"
                  aria-label="Next photo"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              </>
            ) : null}
            <button
              type="button"
              onClick={() => setSleepMode(true)}
              className="min-h-[38px] w-[38px] rounded-xl hover:bg-white/15 grid place-items-center"
              title="Sleep Mode"
            >
              <MoonStar className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Bottom Row: Translucent DAKboard-style Agenda & Tasks Widgets */}
      <section className="grid gap-4 lg:grid-cols-2 z-10 mt-auto pt-6">
        {/* Upcoming Events Glass Card */}
        <div className="rounded-2xl bg-black/35 backdrop-blur-md border border-white/15 p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="text-xs font-semibold uppercase tracking-widest text-white/70 flex items-center gap-2">
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>Today&apos;s Agenda</span>
            </div>
            {home?.tonightDinner ? (
              <span className="text-xs text-white/80">
                Dinner: <strong>{home.tonightDinner.title}</strong>
              </span>
            ) : null}
          </div>

          {home?.todayEvents && home.todayEvents.length > 0 ? (
            <ul className="space-y-2">
              {home.todayEvents.slice(0, 4).map((ev) => {
                const isPast = new Date(ev.endAt).getTime() < nowMs;
                return (
                  <li
                    key={ev.id}
                    className={`flex items-center justify-between gap-3 py-1.5 border-b border-white/10 last:border-0 ${
                      isPast ? "opacity-50" : ""
                    }`}
                  >
                    <span className="font-medium text-sm truncate">{ev.title}</span>
                    <span className="text-xs text-white/75 flex items-center gap-1 flex-none">
                      <Clock className="w-3 h-3" />
                      {ev.allDay
                        ? "All day"
                        : `${formatTime(ev.startAt)} – ${formatTime(ev.endAt)}`}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-white/70">No events scheduled for today.</p>
          )}
        </div>

        {/* Today's Tasks Glass Card */}
        <div className="rounded-2xl bg-black/35 backdrop-blur-md border border-white/15 p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="text-xs font-semibold uppercase tracking-widest text-white/70 flex items-center gap-2">
              <CheckSquare className="w-3.5 h-3.5" />
              <span>Today&apos;s Tasks</span>
            </div>
            <span className="text-xs text-white/70">
              {home?.todayTasks.filter((t) => t.status !== "DONE").length ?? 0} remaining
            </span>
          </div>

          {home?.todayTasks && home.todayTasks.length > 0 ? (
            <ul className="space-y-2">
              {home.todayTasks.slice(0, 5).map((task) => {
                const done = task.status === "DONE";
                return (
                  <li key={task.id} className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => toggleTask(task)}
                      aria-label={`Mark ${task.title} as ${done ? "todo" : "done"}`}
                      className={`w-7 h-7 rounded-lg border flex-none grid place-items-center transition-colors ${
                        done
                          ? "bg-emerald-500 border-emerald-400 text-white"
                          : "border-white/35 bg-white/10 hover:bg-white/20"
                      }`}
                    >
                      {done ? <Check className="w-4 h-4" /> : null}
                    </button>
                    <span
                      className={`text-sm truncate flex-1 ${
                        done ? "line-through text-white/50" : "text-white"
                      }`}
                    >
                      {task.title}
                    </span>
                    {task.schedule ? (
                      <span className="text-xs text-white/65 flex-none">
                        {formatTime(task.schedule.scheduledAt)}
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-white/70">Nothing scheduled for today.</p>
          )}
        </div>
      </section>

      {/* Slide-out Navigation Menu */}
      {menuOpen ? (
        <div
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm flex justify-end"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-72 max-w-full bg-slate-900/95 border-l border-white/15 p-5 flex flex-col gap-2 text-white"
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <span className="font-bold text-lg">NestHub</span>
              <button type="button" onClick={() => setMenuOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 py-2 overflow-y-auto">
              {NAV_LINKS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl hover:bg-white/10 text-sm font-medium"
                  >
                    <Icon className="w-4 h-4 text-emerald-400" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-sm font-medium"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign out</span>
            </button>
          </aside>
        </div>
      ) : null}

      {/* Quick Lists / Whiteboard Drawer */}
      {drawer !== "none" ? (
        <div
          onClick={() => setDrawer("none")}
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-slate-900/95 border border-white/15 rounded-2xl p-5 text-white space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">
                {drawer === "lists" ? "Quick Shopping List" : "Family Whiteboard"}
              </h2>
              <button type="button" onClick={() => setDrawer("none")}>
                <X className="w-5 h-5" />
              </button>
            </div>

            {drawer === "lists" ? (
              <div className="space-y-3">
                <form onSubmit={addShopItem} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Add item..."
                    value={newShopItem}
                    onChange={(e) => setNewShopItem(e.target.value)}
                    className="flex-1 min-h-[42px] px-3 rounded-xl bg-white/10 border border-white/20 text-white text-sm"
                  />
                  <button
                    type="submit"
                    className="min-h-[42px] px-4 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                  >
                    Add
                  </button>
                </form>
                <ul className="divide-y divide-white/10 max-h-80 overflow-y-auto">
                  {shopping.slice(0, 15).map((item) => (
                    <li key={item.id} className="py-2.5 flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => toggleShop(item)}
                        className={`w-7 h-7 rounded-lg border grid place-items-center ${
                          item.checked
                            ? "bg-emerald-500 border-emerald-400 text-white"
                            : "border-white/30 bg-white/10"
                        }`}
                      >
                        {item.checked ? <Check className="w-4 h-4" /> : null}
                      </button>
                      <span className={item.checked ? "line-through text-white/50 text-sm" : "text-sm"}>
                        {item.name}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <Whiteboard />
            )}
          </div>
        </div>
      ) : null}

      {/* Sleep Overlay */}
      {sleepMode ? (
        <div
          onClick={() => setSleepMode(false)}
          className="fixed inset-0 z-50 bg-black/95 text-white/80 flex flex-col items-center justify-center cursor-pointer"
        >
          <div className="text-7xl sm:text-8xl font-light tabular-nums tracking-tight">
            {liveTime || "--:--"}
          </div>
          <div className="text-lg text-white/50 mt-2">{liveDate} · Tap anywhere to wake</div>
        </div>
      ) : null}
    </div>
  );
}
