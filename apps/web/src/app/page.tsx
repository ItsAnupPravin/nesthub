"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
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
  Pin,
  Play,
  Settings,
  SkipForward,
  Sliders,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { AuthGate } from "@/components/AuthGate";
import {
  DakboardSettingsModal,
  DakDisplayPrefs,
  DEFAULT_DAK_PREFS,
} from "@/components/DakboardSettingsModal";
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

interface NoticeItem {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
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

type CalendarBlockMode = "month" | "week" | "agenda" | "upnext";

const PREFS_STORAGE_KEY = "nesthub_dak_prefs_v1";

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

function sameDayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function startOfMondayWeek(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

export default function HomePage() {
  const [auth, setAuth] = useState<AuthState>({
    checked: false,
    authenticated: false,
    needsSetup: false,
  });
  const [home, setHome] = useState<HomeData | null>(null);
  const [calendarEvents, setCalendarEvents] = useState<HomeEvent[]>([]);
  const [shopping, setShopping] = useState<ShoppingItem[]>([]);
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [newShopItem, setNewShopItem] = useState("");

  const [prefs, setPrefs] = useState<DakDisplayPrefs>(DEFAULT_DAK_PREFS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sleepMode, setSleepMode] = useState(false);
  const [calMode, setCalMode] = useState<CalendarBlockMode>("agenda");
  const [photoIdx, setPhotoIdx] = useState(0);
  const [slideshowPaused, setSlideshowPaused] = useState(false);
  const [liveTime, setLiveTime] = useState("");
  const [liveDate, setLiveDate] = useState("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PREFS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DakDisplayPrefs>;
        setPrefs({
          ...DEFAULT_DAK_PREFS,
          ...parsed,
          blocks: { ...DEFAULT_DAK_PREFS.blocks, ...(parsed.blocks ?? {}) },
        });
      }
    } catch {
      // Ignore invalid localStorage
    }
  }, []);

  const updatePrefs = (next: DakDisplayPrefs) => {
    setPrefs(next);
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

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

    const [homeRes, calRes, shopRes, noticeRes] = await Promise.all([
      fetch("/api/v1/home"),
      fetch("/api/v1/calendar"),
      fetch("/api/v1/shopping"),
      fetch("/api/v1/notices"),
    ]);
    if (homeRes.ok) setHome(await homeRes.json());
    if (calRes.ok) {
      const cData = await calRes.json();
      setCalendarEvents(cData.events ?? []);
    }
    if (shopRes.ok) {
      const sData = await shopRes.json();
      setShopping(sData.items ?? []);
    }
    if (noticeRes.ok) {
      const nData = await noticeRes.json();
      setNotices(nData.notices ?? []);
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

  useEffect(() => {
    if (prefs.layout === "full-calendar") {
      setCalMode("month");
    }
  }, [prefs.layout]);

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

  const forecast5Day = useMemo(() => {
    const baseTemp = home?.weather?.temperatureC ?? 3;
    const cond = home?.weather?.condition ?? "Clear";
    return Array.from({ length: 5 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() + i);
      return {
        day: d.toLocaleDateString("en-GB", { weekday: "short" }),
        temp: baseTemp + ((i % 3) - 1),
        cond: i === 0 ? cond : i % 2 === 0 ? "Partly cloudy" : "Clear",
      };
    });
  }, [home?.weather]);

  const weekDays = useMemo(() => {
    const start = startOfMondayWeek(new Date());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, []);

  const monthDays = useMemo(() => {
    const now = new Date();
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    const start = startOfMondayWeek(first);
    return Array.from({ length: 35 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, []);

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

  const isDaylight = prefs.theme === "daylight";
  const cardClass = isDaylight
    ? "rounded-3xl bg-white/80 backdrop-blur-md border border-slate-200/80 text-slate-900 shadow-sm"
    : "rounded-3xl bg-slate-950/45 backdrop-blur-md border border-white/15 text-white shadow-lg";
  const mutedText = isDaylight ? "text-slate-600" : "text-white/70";
  const todayKey = sameDayKey(new Date());
  const nowMs = Date.now();

  return (
    <div
      className={`relative min-h-screen w-full overflow-x-hidden bg-cover bg-center flex flex-col justify-between p-4 sm:p-6 lg:p-8 transition-all duration-500 ${
        isDaylight ? "text-slate-900" : "text-white"
      } ${prefs.orientation === "portrait" ? "max-w-[760px] mx-auto" : ""}`}
      style={
        activePhoto
          ? {
              backgroundImage: `linear-gradient(180deg, rgba(15, 23, 42, ${
                prefs.scrimOpacity * 0.75
              }) 0%, rgba(15, 23, 42, ${prefs.scrimOpacity}) 100%), url(/api/v1/photos/${
                activePhoto.id
              }/file)`,
            }
          : {
              background: isDaylight
                ? "linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%)"
                : "radial-gradient(circle at 20% 20%, #1e3a3a 0%, #0f172a 60%, #020617 100%)",
            }
      }
    >
      {/* Top Hero Block: Clock/Date + 5-Day Weather + Minimal TouchHub Dock */}
      <header className="flex flex-wrap items-start justify-between gap-4 z-10">
        <div>
          <div className="text-6xl sm:text-8xl font-light tracking-tight tabular-nums leading-none drop-shadow">
            {liveTime || "--:--"}
          </div>
          <div className="text-lg sm:text-2xl opacity-90 font-normal mt-1.5 drop-shadow-sm">
            {liveDate}
          </div>
          <div className="mt-2 inline-flex items-center gap-2 text-xs opacity-80">
            <span
              className={`w-2 h-2 rounded-full ${
                sseConnected ? "bg-emerald-400" : "bg-amber-400"
              }`}
            />
            <span>{home?.household.name ?? "NestHub"}</span>
          </div>
        </div>

        <div className="flex flex-col items-end gap-3">
          {prefs.blocks.weather && home?.weather ? (
            <div className={`${cardClass} px-4 py-3 flex items-center gap-4`}>
              <div className="flex items-center gap-2.5">
                <CloudSun className="w-8 h-8 text-amber-400" />
                <div>
                  <div className="text-2xl font-light tabular-nums leading-none">
                    {home.weather.temperatureC}°
                  </div>
                  <div className={`text-[11px] ${mutedText}`}>
                    {home.weather.city} · {home.weather.condition}
                  </div>
                </div>
              </div>
              <div className="hidden sm:flex items-center gap-3 pl-3 border-l border-current/15">
                {forecast5Day.map((f) => (
                  <div key={f.day} className="text-center text-[11px]">
                    <div className={mutedText}>{f.day}</div>
                    <div className="font-semibold">{f.temp}°</div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {/* Low-Profile TouchHub Dock */}
          <div className={`${cardClass} px-2 py-1.5 flex items-center gap-1`}>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="min-h-[36px] px-3 rounded-2xl hover:bg-current/10 text-xs font-semibold flex items-center gap-1.5"
            >
              <Menu className="w-4 h-4" />
              <span>Menu</span>
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="min-h-[36px] px-3 rounded-2xl hover:bg-current/10 text-xs font-semibold flex items-center gap-1.5"
              title="Layout & Display Settings"
            >
              <Sliders className="w-4 h-4" />
              <span className="hidden sm:inline">Customize</span>
            </button>
            {photos.length > 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => setSlideshowPaused((p) => !p)}
                  className="min-h-[36px] w-[36px] rounded-2xl hover:bg-current/10 grid place-items-center"
                  aria-label={slideshowPaused ? "Resume slideshow" : "Pause slideshow"}
                >
                  {slideshowPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoIdx((i) => (i + 1) % photos.length)}
                  className="min-h-[36px] w-[36px] rounded-2xl hover:bg-current/10 grid place-items-center"
                  aria-label="Next photo"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              </>
            ) : null}
            <button
              type="button"
              onClick={() => setSleepMode(true)}
              className="min-h-[36px] w-[36px] rounded-2xl hover:bg-current/10 grid place-items-center"
              title="Sleep Mode"
            >
              <MoonStar className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Modular Block Grid */}
      <main
        className={`z-10 mt-6 grid gap-4 ${
          prefs.layout === "full-calendar"
            ? "grid-cols-1"
            : prefs.orientation === "portrait"
              ? "grid-cols-1"
              : "grid-cols-1 lg:grid-cols-[1.5fr_1fr]"
        }`}
      >
        {/* Main Calendar Block */}
        {prefs.blocks.calendar ? (
          <section className={`${cardClass} p-5 flex flex-col gap-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className={`text-xs font-bold uppercase tracking-widest ${mutedText} flex items-center gap-2`}>
                <CalendarIcon className="w-3.5 h-3.5" />
                <span>Calendar</span>
              </div>
              <div className="inline-flex bg-current/10 p-1 rounded-xl gap-1">
                {(
                  [
                    ["upnext", "Up Next"],
                    ["agenda", "Agenda"],
                    ["week", "Week"],
                    ["month", "Month"],
                  ] as const
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setCalMode(m)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${
                      calMode === m ? "bg-emerald-500 text-white" : mutedText
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {calMode === "upnext" ? (
              home?.nextEvent ? (
                <div className="p-4 rounded-2xl bg-current/5 border border-current/10">
                  <div className="text-lg font-semibold">{home.nextEvent.title}</div>
                  <div className={`text-xs mt-1 flex items-center gap-1.5 ${mutedText}`}>
                    <Clock className="w-3.5 h-3.5" />
                    <span>
                      {home.nextEvent.allDay
                        ? "All day"
                        : `${formatTime(home.nextEvent.startAt)} – ${formatTime(
                            home.nextEvent.endAt
                          )}`}
                    </span>
                    {home.nextEvent.location ? <span>· {home.nextEvent.location}</span> : null}
                  </div>
                </div>
              ) : (
                <p className={`text-sm ${mutedText}`}>No upcoming events.</p>
              )
            ) : calMode === "agenda" ? (
              home?.todayEvents && home.todayEvents.length > 0 ? (
                <ul className="space-y-2">
                  {home.todayEvents.slice(0, 6).map((ev) => {
                    const isPast = new Date(ev.endAt).getTime() < nowMs;
                    return (
                      <li
                        key={ev.id}
                        className={`flex items-center justify-between gap-3 py-1.5 border-b border-current/10 last:border-0 ${
                          isPast ? "opacity-45" : ""
                        }`}
                      >
                        <span className="font-medium text-sm truncate">{ev.title}</span>
                        <span className={`text-xs flex items-center gap-1 flex-none ${mutedText}`}>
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
                <p className={`text-sm ${mutedText}`}>No events scheduled for today.</p>
              )
            ) : (
              <div className="grid grid-cols-7 gap-1.5">
                {(calMode === "week" ? weekDays : monthDays).map((day) => {
                  const key = sameDayKey(day);
                  const isToday = key === todayKey;
                  const dayEvents = calendarEvents.filter(
                    (ev) => sameDayKey(new Date(ev.startAt)) === key
                  );
                  return (
                    <div
                      key={key}
                      className={`p-2 rounded-xl border min-h-[70px] text-[11px] ${
                        isToday
                          ? "bg-emerald-500/20 border-emerald-400"
                          : "bg-current/5 border-current/10"
                      }`}
                    >
                      <div className="font-semibold flex justify-between">
                        <span className={mutedText}>
                          {day.toLocaleDateString("en-GB", { weekday: "narrow" })}
                        </span>
                        <span>{day.getDate()}</span>
                      </div>
                      <div className="mt-1 space-y-0.5">
                        {dayEvents.slice(0, 2).map((ev) => (
                          <div
                            key={ev.id}
                            className="truncate px-1 py-0.5 rounded bg-emerald-500/25 font-medium"
                          >
                            {ev.title}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        ) : null}

        {/* Side Column Blocks */}
        {prefs.layout !== "full-calendar" ? (
          <div className="grid gap-4">
            {/* Today's Tasks */}
            {prefs.blocks.tasks ? (
              <section className={`${cardClass} p-5`}>
                <div className="flex items-center justify-between mb-2.5">
                  <div className={`text-xs font-bold uppercase tracking-widest ${mutedText}`}>
                    Today&apos;s Tasks
                  </div>
                  <span className={`text-xs ${mutedText}`}>
                    {home?.todayTasks.filter((t) => t.status !== "DONE").length ?? 0} left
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
                            className={`w-7 h-7 rounded-lg border flex-none grid place-items-center ${
                              done
                                ? "bg-emerald-500 border-emerald-400 text-white"
                                : "border-current/30 bg-current/5"
                            }`}
                          >
                            {done ? <Check className="w-4 h-4" /> : null}
                          </button>
                          <span className={`text-sm truncate flex-1 ${done ? "line-through opacity-50" : ""}`}>
                            {task.title}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className={`text-sm ${mutedText}`}>Nothing scheduled today.</p>
                )}
              </section>
            ) : null}

            {/* Dinner + Bulletin Row */}
            {(prefs.blocks.dinner && home?.tonightDinner) ||
            (prefs.blocks.notices && notices.length > 0) ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {prefs.blocks.dinner && home?.tonightDinner ? (
                  <section className={`${cardClass} p-4`}>
                    <div className={`text-[11px] font-bold uppercase tracking-widest ${mutedText}`}>
                      What&apos;s for Dinner
                    </div>
                    <div className="text-base font-semibold mt-1">{home.tonightDinner.title}</div>
                  </section>
                ) : null}

                {prefs.blocks.notices && notices.length > 0 ? (
                  <section className={`${cardClass} p-4`}>
                    <div className={`text-[11px] font-bold uppercase tracking-widest ${mutedText} flex items-center gap-1`}>
                      <Pin className="w-3 h-3" />
                      <span>Bulletin</span>
                    </div>
                    <div className="text-sm font-semibold mt-1 truncate">{notices[0].title}</div>
                    <div className={`text-xs truncate ${mutedText}`}>{notices[0].body}</div>
                  </section>
                ) : null}
              </div>
            ) : null}

            {/* Shared Grocery List */}
            {prefs.blocks.shopping ? (
              <section className={`${cardClass} p-5 space-y-2.5`}>
                <div className={`text-xs font-bold uppercase tracking-widest ${mutedText}`}>
                  Grocery List
                </div>
                <form onSubmit={addShopItem} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Quick add..."
                    value={newShopItem}
                    onChange={(e) => setNewShopItem(e.target.value)}
                    className="flex-1 min-h-[36px] px-3 rounded-xl bg-current/10 border border-current/15 text-xs"
                  />
                  <button
                    type="submit"
                    className="min-h-[36px] px-3 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                  >
                    Add
                  </button>
                </form>
                <ul className="space-y-1.5 max-h-36 overflow-y-auto">
                  {shopping.slice(0, 8).map((item) => (
                    <li key={item.id} className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => toggleShop(item)}
                        className={`w-6 h-6 rounded-md border grid place-items-center ${
                          item.checked
                            ? "bg-emerald-500 border-emerald-400 text-white"
                            : "border-current/30 bg-current/5"
                        }`}
                      >
                        {item.checked ? <Check className="w-3.5 h-3.5" /> : null}
                      </button>
                      <span className={`text-xs ${item.checked ? "line-through opacity-50" : ""}`}>
                        {item.name}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        ) : null}
      </main>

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

      {/* Layout & Display Settings Modal */}
      <DakboardSettingsModal
        open={settingsOpen}
        prefs={prefs}
        onChange={updatePrefs}
        onClose={() => setSettingsOpen(false)}
      />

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
