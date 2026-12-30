"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  Repeat,
  Settings,
  ShoppingCart,
  SkipForward,
  Sliders,
  Star,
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

interface MemberItem {
  id: string;
  displayName: string;
  avatarColor: string;
  role: string;
}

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
  rrule?: string | null;
  color?: string;
}

interface ChoreItem {
  id: string;
  title: string;
  points: number;
  frequency: string;
  assignee: { id: string; displayName: string; avatarColor: string } | null;
  completions: Array<{ id: string }>;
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

interface MealPlanItem {
  id: string;
  mealDate: string;
  slot: string;
  title: string;
  recipe?: { id: string; title: string; ingredientsJson: string } | null;
}

interface HomeData {
  household: { id: string; name: string; timezone: string };
  nextEvent: HomeEvent | null;
  todayEvents: HomeEvent[];
  todayTasks: HomeTask[];
  photos: HomePhoto[];
  tonightDinner?: { id: string; title: string; recipeId?: string | null } | null;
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

type CalendarBlockMode = "split-day" | "week" | "month" | "agenda";

const PREFS_STORAGE_KEY = "nesthub_dak_prefs_v2";
const REWARD_GOAL_PTS = 100;

const NAV_LINKS = [
  { href: "/", label: "Wall Display", icon: HomeIcon },
  { href: "/calendar", label: "Calendar", icon: CalendarIcon },
  { href: "/plan", label: "Plan & Backlog", icon: CheckSquare },
  { href: "/chores", label: "Chores & Rewards", icon: Award },
  { href: "/meals", label: "Meals & Recipes", icon: UtensilsCrossed },
  { href: "/photos", label: "Photos", icon: ImageIcon },
  { href: "/household", label: "Lists & Bulletin", icon: ListChecks },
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

function isWithinSleepWindow(now: Date, start: string, end: string): boolean {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return false;
  const cur = now.getHours() * 60 + now.getMinutes();
  const s = sh * 60 + sm;
  const e = eh * 60 + em;
  return s <= e ? cur >= s && cur < e : cur >= s || cur < e;
}

export default function HomePage() {
  const [auth, setAuth] = useState<AuthState>({
    checked: false,
    authenticated: false,
    needsSetup: false,
  });
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [selectedMemberId, setSelectedMemberId] = useState<string>("ALL");

  const [home, setHome] = useState<HomeData | null>(null);
  const [calendarEvents, setCalendarEvents] = useState<HomeEvent[]>([]);
  const [scheduledTasks, setScheduledTasks] = useState<HomeTask[]>([]);
  const [chores, setChores] = useState<ChoreItem[]>([]);
  const [pointsByUser, setPointsByUser] = useState<Record<string, number>>({});
  const [meals, setMeals] = useState<MealPlanItem[]>([]);
  const [shopping, setShopping] = useState<ShoppingItem[]>([]);
  const [notices, setNotices] = useState<NoticeItem[]>([]);

  const [newShopItem, setNewShopItem] = useState("");
  const [mealFeedback, setMealFeedback] = useState<string | null>(null);

  const [prefs, setPrefs] = useState<DakDisplayPrefs>(DEFAULT_DAK_PREFS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [manualSleep, setManualSleep] = useState(false);
  const [sleepDismissed, setSleepDismissed] = useState(false);
  const [screensaverActive, setScreensaverActive] = useState(false);
  const [calMode, setCalMode] = useState<CalendarBlockMode>("agenda");
  const [photoIdx, setPhotoIdx] = useState(0);
  const [slideshowPaused, setSlideshowPaused] = useState(false);
  const [liveTime, setLiveTime] = useState("");
  const [liveDate, setLiveDate] = useState("");
  const [nowDate, setNowDate] = useState(() => new Date());

  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
      // Ignore malformed prefs
    }
  }, []);

  const updatePrefs = (next: DakDisplayPrefs) => {
    setPrefs(next);
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  // Idle Photo Screensaver reset on any touch/pointer/key activity
  const resetIdleTimer = useCallback(() => {
    setScreensaverActive(false);
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    if (prefs.idleMinutes <= 0) return;
    idleTimerRef.current = setTimeout(() => {
      setScreensaverActive(true);
    }, prefs.idleMinutes * 60_000);
  }, [prefs.idleMinutes]);

  useEffect(() => {
    resetIdleTimer();
    const events = ["pointerdown", "pointermove", "keydown", "touchstart"] as const;
    events.forEach((ev) => window.addEventListener(ev, resetIdleTimer, { passive: true }));
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      events.forEach((ev) => window.removeEventListener(ev, resetIdleTimer));
    };
  }, [resetIdleTimer]);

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
    setMembers(meData.members ?? []);

    const [homeRes, calRes, choreRes, mealRes, shopRes, noticeRes] = await Promise.all([
      fetch("/api/v1/home"),
      fetch("/api/v1/calendar"),
      fetch("/api/v1/chores"),
      fetch("/api/v1/meals"),
      fetch("/api/v1/shopping"),
      fetch("/api/v1/notices"),
    ]);

    if (homeRes.ok) setHome(await homeRes.json());
    if (calRes.ok) {
      const cData = await calRes.json();
      setCalendarEvents(cData.events ?? []);
      setScheduledTasks(cData.scheduledTasks ?? []);
    }
    if (choreRes.ok) {
      const chData = await choreRes.json();
      setChores(chData.chores ?? []);
      setPointsByUser(chData.pointsByUser ?? {});
    }
    if (mealRes.ok) {
      const mData = await mealRes.json();
      setMeals(mData.meals ?? []);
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
      setNowDate(now);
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

  const inScheduledSleep = isWithinSleepWindow(nowDate, prefs.sleepStart, prefs.sleepEnd);

  useEffect(() => {
    if (!inScheduledSleep) {
      setSleepDismissed(false);
    }
  }, [inScheduledSleep]);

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

  async function completeChore(id: string) {
    await fetch(`/api/v1/chores/${id}/complete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    loadData();
  }

  async function addDinnerIngredientsToShopping() {
    const todayIso = sameDayKey(nowDate);
    const todayMeal = meals.find((m) => m.mealDate === todayIso && m.slot === "DINNER");
    const recipeId = todayMeal?.recipe?.id ?? home?.tonightDinner?.recipeId;
    if (!recipeId) {
      setMealFeedback("Link a recipe in Meals to auto-import ingredients.");
      setTimeout(() => setMealFeedback(null), 4000);
      return;
    }
    const res = await fetch("/api/v1/meals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "generate-shopping", recipeId }),
    });
    if (res.ok) {
      const data = (await res.json()) as { addedCount?: number };
      setMealFeedback(`Added ${data.addedCount ?? 0} item(s) to Shopping List.`);
      setTimeout(() => setMealFeedback(null), 4000);
      loadData();
    }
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
      const d = new Date(nowDate);
      d.setDate(d.getDate() + i);
      return {
        day: d.toLocaleDateString("en-GB", { weekday: "short" }),
        temp: baseTemp + ((i % 3) - 1),
        cond: i === 0 ? cond : i % 2 === 0 ? "Partly cloudy" : "Clear",
      };
    });
  }, [home?.weather, nowDate]);

  const weekDays = useMemo(() => {
    const start = startOfMondayWeek(nowDate);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [nowDate]);

  const monthDays = useMemo(() => {
    const first = new Date(nowDate.getFullYear(), nowDate.getMonth(), 1);
    const start = startOfMondayWeek(first);
    return Array.from({ length: 35 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [nowDate]);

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

  // Theme Engine: Warm Daylight / Ambient Dark / Auto Sunrise-Sunset
  const localHour = nowDate.getHours();
  const effectiveTheme =
    prefs.theme === "auto" ? (localHour >= 7 && localHour < 19 ? "daylight" : "dark") : prefs.theme;
  const isDaylight = effectiveTheme === "daylight";
  const isSleepWindow = manualSleep || (inScheduledSleep && !sleepDismissed);

  const wakeFromSleep = () => {
    setManualSleep(false);
    setSleepDismissed(true);
    resetIdleTimer();
  };

  const cardClass = isDaylight
    ? "rounded-3xl bg-white/85 backdrop-blur-md border border-slate-200/80 text-slate-900 shadow-sm"
    : "rounded-3xl bg-slate-950/50 backdrop-blur-md border border-white/15 text-white shadow-lg";
  const mutedText = isDaylight ? "text-slate-600" : "text-white/70";
  const todayKey = sameDayKey(nowDate);
  const nowMs = nowDate.getTime();

  // Family Filter applied to Today's Tasks & Chores (unscheduled backlog stays in /plan)
  const visibleTasks =
    selectedMemberId === "ALL"
      ? home?.todayTasks ?? []
      : (home?.todayTasks ?? []).filter((t) => t.assignee?.id === selectedMemberId);

  const visibleChores =
    selectedMemberId === "ALL"
      ? chores
      : chores.filter((c) => c.assignee?.id === selectedMemberId);

  const totalPoints =
    selectedMemberId === "ALL"
      ? Object.values(pointsByUser).reduce((a, b) => a + b, 0)
      : pointsByUser[selectedMemberId] ?? 0;

  return (
    <div
      className={`relative min-h-screen w-full overflow-x-hidden bg-cover bg-center flex flex-col justify-between p-4 sm:p-6 lg:p-8 transition-all duration-700 ${
        isDaylight ? "text-slate-900" : "text-white"
      } ${prefs.orientation === "portrait" ? "max-w-[760px] mx-auto" : ""}`}
      style={
        activePhoto
          ? {
              backgroundImage: `linear-gradient(180deg, rgba(15, 23, 42, ${
                prefs.scrimOpacity * 0.72
              }) 0%, rgba(15, 23, 42, ${prefs.scrimOpacity}) 100%), url(/api/v1/photos/${
                activePhoto.id
              }/file)`,
            }
          : {
              background: isDaylight
                ? "linear-gradient(135deg, #f8f5f0 0%, #e7ece9 100%)"
                : "radial-gradient(circle at 20% 20%, #1e3a3a 0%, #0f172a 60%, #020617 100%)",
            }
      }
    >
      {/* Top Bar: Large Real-Time Clock/Date + Weather Strip + TouchHub Dock */}
      <header
        className={`flex flex-wrap items-start justify-between gap-4 z-10 transition-opacity duration-700 ${
          screensaverActive ? "opacity-0 pointer-events-none" : "opacity-100"
        }`}
      >
        <div className="space-y-2">
          <div>
            <div className="text-6xl sm:text-7xl lg:text-8xl font-light tracking-tight tabular-nums leading-none drop-shadow">
              {liveTime || "--:--"}
            </div>
            <div className="text-lg sm:text-2xl opacity-90 font-normal mt-1.5 drop-shadow-sm flex items-center gap-3">
              <span>{liveDate}</span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-current/10">
                <span
                  className={`w-2 h-2 rounded-full ${
                    sseConnected ? "bg-emerald-400" : "bg-amber-400"
                  }`}
                />
                {home?.household.name ?? "NestHub"}
              </span>
            </div>
          </div>

          {/* One-Tap Family Member Filter Chips (>=48px touch targets) */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setSelectedMemberId("ALL")}
              className={`min-h-[48px] px-4 rounded-full border text-xs font-semibold transition-colors ${
                selectedMemberId === "ALL"
                  ? "bg-emerald-600 border-emerald-400 text-white shadow-sm"
                  : isDaylight
                    ? "bg-white/75 border-slate-300 text-slate-800"
                    : "bg-slate-950/45 border-white/20 text-white"
              }`}
            >
              Everyone
            </button>
            {members.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMemberId(m.id)}
                className={`min-h-[48px] pl-2 pr-4 rounded-full border text-xs font-semibold flex items-center gap-2 transition-colors ${
                  selectedMemberId === m.id
                    ? "bg-emerald-600 border-emerald-400 text-white shadow-sm"
                    : isDaylight
                      ? "bg-white/75 border-slate-300 text-slate-800"
                      : "bg-slate-950/45 border-white/20 text-white"
                }`}
              >
                <span
                  className="w-7 h-7 rounded-full text-white font-bold text-xs grid place-items-center"
                  style={{ backgroundColor: m.avatarColor }}
                >
                  {m.displayName.slice(0, 1).toUpperCase()}
                </span>
                <span>{m.displayName}</span>
              </button>
            ))}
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

          {/* TouchHub Dock (>=48px targets) */}
          <div className={`${cardClass} p-1.5 flex items-center gap-1`}>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="min-h-[48px] px-3.5 rounded-2xl hover:bg-current/10 text-xs font-semibold flex items-center gap-2"
            >
              <Menu className="w-5 h-5" />
              <span>Menu</span>
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="min-h-[48px] px-3.5 rounded-2xl hover:bg-current/10 text-xs font-semibold flex items-center gap-2"
              title="Display & Layout Settings"
            >
              <Sliders className="w-5 h-5" />
              <span className="hidden sm:inline">Customize</span>
            </button>
            {photos.length > 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => setSlideshowPaused((p) => !p)}
                  className="min-h-[48px] min-w-[48px] rounded-2xl hover:bg-current/10 grid place-items-center"
                  aria-label={slideshowPaused ? "Resume slideshow" : "Pause slideshow"}
                >
                  {slideshowPaused ? <Play className="w-5 h-5" /> : <Pause className="w-5 h-5" />}
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoIdx((i) => (i + 1) % photos.length)}
                  className="min-h-[48px] min-w-[48px] rounded-2xl hover:bg-current/10 grid place-items-center"
                  aria-label="Next photo"
                >
                  <SkipForward className="w-5 h-5" />
                </button>
              </>
            ) : null}
            <button
              type="button"
              onClick={() => {
                setSleepDismissed(false);
                setManualSleep(true);
              }}
              className="min-h-[48px] min-w-[48px] rounded-2xl hover:bg-current/10 grid place-items-center"
              title="Sleep Mode"
            >
              <MoonStar className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Modular Wall-Display Grid */}
      <main
        className={`z-10 mt-6 grid gap-4 transition-opacity duration-700 ${
          screensaverActive ? "opacity-0 pointer-events-none" : "opacity-100"
        } ${
          prefs.layout === "full-calendar"
            ? "grid-cols-1"
            : prefs.orientation === "portrait"
              ? "grid-cols-1"
              : "grid-cols-1 lg:grid-cols-[1.5fr_1fr]"
        }`}
      >
        {/* Multi-View Calendar Block */}
        {prefs.blocks.calendar ? (
          <section className={`${cardClass} p-5 flex flex-col gap-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className={`text-xs font-bold uppercase tracking-widest ${mutedText} flex items-center gap-2`}>
                <CalendarIcon className="w-4 h-4" />
                <span>Calendar</span>
              </div>
              <div className="inline-flex bg-current/10 p-1 rounded-2xl gap-1">
                {(
                  [
                    ["split-day", "Split Day"],
                    ["week", "Week"],
                    ["month", "Month"],
                    ["agenda", "Agenda"],
                  ] as const
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setCalMode(m)}
                    className={`min-h-[48px] px-3.5 rounded-xl text-xs font-semibold transition-colors ${
                      calMode === m ? "bg-emerald-600 text-white" : mutedText
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {calMode === "split-day" ? (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <div className="p-3.5 rounded-2xl bg-current/5 border border-current/10 space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider opacity-75">
                    Shared Events
                  </div>
                  {(home?.todayEvents ?? []).length === 0 ? (
                    <p className={`text-xs ${mutedText}`}>No shared events today.</p>
                  ) : (
                    (home?.todayEvents ?? []).map((ev) => (
                      <div
                        key={ev.id}
                        className="p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-xs flex items-center justify-between gap-2"
                      >
                        <span className="font-semibold truncate">{ev.title}</span>
                        <span className="flex items-center gap-1 flex-none opacity-80">
                          {ev.rrule ? <Repeat className="w-3 h-3" /> : null}
                          {ev.allDay ? "All day" : formatTime(ev.startAt)}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                {members
                  .filter((m) => selectedMemberId === "ALL" || m.id === selectedMemberId)
                  .map((m) => {
                    const personTasks = scheduledTasks.filter(
                      (t) =>
                        t.assignee?.id === m.id &&
                        t.schedule &&
                        sameDayKey(new Date(t.schedule.scheduledAt)) === todayKey
                    );
                    return (
                      <div
                        key={m.id}
                        className="p-3.5 rounded-2xl bg-current/5 border border-current/10 space-y-2"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-3.5 h-3.5 rounded-full"
                            style={{ backgroundColor: m.avatarColor }}
                          />
                          <span className="text-xs font-bold uppercase tracking-wider">
                            {m.displayName}
                          </span>
                        </div>
                        {personTasks.length === 0 ? (
                          <p className={`text-xs ${mutedText}`}>Open day.</p>
                        ) : (
                          personTasks.map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => toggleTask(t)}
                              className={`w-full min-h-[48px] text-left px-3 py-2 rounded-xl border border-current/15 bg-current/5 text-xs flex items-center gap-2 ${
                                t.status === "DONE" ? "line-through opacity-50" : ""
                              }`}
                            >
                              <Check className="w-4 h-4 flex-none" />
                              <span className="truncate">{t.title}</span>
                            </button>
                          ))
                        )}
                      </div>
                    );
                  })}
              </div>
            ) : calMode === "agenda" ? (
              home?.todayEvents && home.todayEvents.length > 0 ? (
                <ul className="space-y-2">
                  {home.todayEvents.map((ev) => {
                    const isPast = new Date(ev.endAt).getTime() < nowMs;
                    return (
                      <li
                        key={ev.id}
                        className={`min-h-[48px] flex items-center justify-between gap-3 py-2 px-3 rounded-2xl bg-current/5 border border-current/10 ${
                          isPast ? "opacity-45" : ""
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full flex-none"
                            style={{ backgroundColor: ev.color ?? "#10b981" }}
                          />
                          <span className="font-medium text-sm truncate">{ev.title}</span>
                          {ev.rrule ? <Repeat className="w-3.5 h-3.5 opacity-60 flex-none" /> : null}
                        </div>
                        <span className={`text-xs flex items-center gap-1 flex-none ${mutedText}`}>
                          <Clock className="w-3.5 h-3.5" />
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
                      className={`p-2 rounded-2xl border min-h-[76px] text-[11px] ${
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
                      <div className="mt-1 space-y-1">
                        {dayEvents.slice(0, 2).map((ev) => (
                          <div
                            key={ev.id}
                            className="truncate px-1.5 py-0.5 rounded bg-emerald-500/25 font-medium flex items-center gap-1"
                          >
                            {ev.rrule ? <Repeat className="w-2.5 h-2.5 flex-none" /> : null}
                            <span className="truncate">{ev.title}</span>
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

        {/* Side Column: Chores & Rewards + Dinner + Shopping + Bulletin */}
        {prefs.layout !== "full-calendar" ? (
          <div className="grid gap-4">
            {/* Chores, Tasks & Rewards Progress */}
            {prefs.blocks.chores ? (
              <section className={`${cardClass} p-5 space-y-3`}>
                <div className="flex items-center justify-between">
                  <div className={`text-xs font-bold uppercase tracking-widest ${mutedText} flex items-center gap-1.5`}>
                    <Star className="w-4 h-4 text-amber-400" />
                    <span>Chores &amp; Today</span>
                  </div>
                  <span className="text-xs font-semibold text-amber-400">
                    {totalPoints} pts
                  </span>
                </div>

                {/* Lightweight Rewards Progress Bar */}
                <div className="space-y-1">
                  <div className="h-2.5 rounded-full bg-current/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.round((totalPoints % REWARD_GOAL_PTS) / REWARD_GOAL_PTS * 100))}%`,
                      }}
                    />
                  </div>
                  <div className={`text-[11px] flex justify-between ${mutedText}`}>
                    <span>Reward progress</span>
                    <span>{REWARD_GOAL_PTS - (totalPoints % REWARD_GOAL_PTS)} pts to next goal</span>
                  </div>
                </div>

                <ul className="space-y-2 max-h-56 overflow-y-auto">
                  {visibleChores.map((c) => {
                    const done = c.completions.length > 0;
                    return (
                      <li key={c.id} className="flex items-center gap-3">
                        <button
                          type="button"
                          disabled={done}
                          onClick={() => completeChore(c.id)}
                          className={`min-w-[48px] min-h-[48px] rounded-2xl border grid place-items-center flex-none ${
                            done
                              ? "bg-emerald-500 border-emerald-400 text-white"
                              : "border-current/30 bg-current/5 hover:bg-emerald-500/20"
                          }`}
                        >
                          {done ? <Check className="w-5 h-5" /> : <Star className="w-4 h-4 opacity-60" />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className={`text-sm font-medium truncate ${done ? "line-through opacity-50" : ""}`}>
                            {c.title}
                          </div>
                          <div className={`text-[11px] ${mutedText}`}>
                            +{c.points} pts{c.assignee ? ` · ${c.assignee.displayName}` : ""}
                          </div>
                        </div>
                      </li>
                    );
                  })}

                  {visibleTasks.map((task) => {
                    const done = task.status === "DONE";
                    return (
                      <li key={task.id} className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => toggleTask(task)}
                          className={`min-w-[48px] min-h-[48px] rounded-2xl border grid place-items-center flex-none ${
                            done
                              ? "bg-emerald-500 border-emerald-400 text-white"
                              : "border-current/30 bg-current/5 hover:bg-emerald-500/20"
                          }`}
                        >
                          {done ? <Check className="w-5 h-5" /> : null}
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className={`text-sm font-medium truncate ${done ? "line-through opacity-50" : ""}`}>
                            {task.title}
                          </div>
                          <div className={`text-[11px] ${mutedText}`}>
                            Task{task.assignee ? ` · ${task.assignee.displayName}` : ""}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null}

            {/* Dinner Highlight + One-Tap Add Ingredients */}
            {prefs.blocks.dinner && home?.tonightDinner ? (
              <section className={`${cardClass} p-4 flex flex-wrap items-center justify-between gap-3`}>
                <div>
                  <div className={`text-[11px] font-bold uppercase tracking-widest ${mutedText}`}>
                    What&apos;s for Dinner
                  </div>
                  <div className="text-base font-semibold mt-0.5">{home.tonightDinner.title}</div>
                  {mealFeedback ? (
                    <div className="text-[11px] text-emerald-400 mt-1">{mealFeedback}</div>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={addDinnerIngredientsToShopping}
                  className="min-h-[48px] px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-2"
                >
                  <ShoppingCart className="w-4 h-4" />
                  <span>Add Ingredients</span>
                </button>
              </section>
            ) : null}

            {/* Family Bulletin */}
            {prefs.blocks.notices && notices.length > 0 ? (
              <section className={`${cardClass} p-4`}>
                <div className={`text-[11px] font-bold uppercase tracking-widest ${mutedText} flex items-center gap-1.5`}>
                  <Pin className="w-3.5 h-3.5" />
                  <span>Family Bulletin</span>
                </div>
                <div className="text-sm font-semibold mt-1 truncate">{notices[0].title}</div>
                <div className={`text-xs truncate ${mutedText}`}>{notices[0].body}</div>
              </section>
            ) : null}

            {/* Shared Grocery List */}
            {prefs.blocks.shopping ? (
              <section className={`${cardClass} p-5 space-y-3`}>
                <div className={`text-xs font-bold uppercase tracking-widest ${mutedText}`}>
                  Shopping List
                </div>
                <form onSubmit={addShopItem} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Quick add..."
                    value={newShopItem}
                    onChange={(e) => setNewShopItem(e.target.value)}
                    className="flex-1 min-h-[48px] px-3.5 rounded-2xl bg-current/10 border border-current/15 text-sm"
                  />
                  <button
                    type="submit"
                    className="min-h-[48px] px-4 rounded-2xl bg-emerald-600 text-white text-xs font-semibold"
                  >
                    Add
                  </button>
                </form>
                <ul className="space-y-2 max-h-40 overflow-y-auto">
                  {shopping.slice(0, 8).map((item) => (
                    <li key={item.id} className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => toggleShop(item)}
                        className={`min-w-[48px] min-h-[48px] rounded-2xl border grid place-items-center flex-none ${
                          item.checked
                            ? "bg-emerald-500 border-emerald-400 text-white"
                            : "border-current/30 bg-current/5"
                        }`}
                      >
                        {item.checked ? <Check className="w-5 h-5" /> : null}
                      </button>
                      <span className={`text-sm ${item.checked ? "line-through opacity-50" : ""}`}>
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

      {/* Idle Photo Screensaver Minimal Corner Clock */}
      {screensaverActive ? (
        <div
          onClick={resetIdleTimer}
          onTouchStart={resetIdleTimer}
          className="fixed inset-0 z-30 flex items-end justify-start p-8 sm:p-12 cursor-pointer"
        >
          <div className="text-white drop-shadow-lg">
            <div className="text-7xl sm:text-8xl font-light tabular-nums leading-none">
              {liveTime || "--:--"}
            </div>
            <div className="text-xl text-white/85 mt-2">{liveDate}</div>
          </div>
        </div>
      ) : null}

      {/* Slide-out Navigation Menu (>=48px touch targets) */}
      {menuOpen ? (
        <div
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm flex justify-end"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-80 max-w-full bg-slate-900/95 border-l border-white/15 p-5 flex flex-col gap-2 text-white"
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <span className="font-bold text-lg">NestHub</span>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="min-w-[48px] min-h-[48px] rounded-2xl hover:bg-white/10 grid place-items-center"
              >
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
                    className="min-h-[48px] flex items-center gap-3 px-4 rounded-2xl hover:bg-white/10 text-sm font-medium"
                  >
                    <Icon className="w-5 h-5 text-emerald-400" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[48px] flex items-center gap-2 px-4 rounded-2xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-sm font-medium"
            >
              <LogOut className="w-5 h-5" />
              <span>Sign out</span>
            </button>
          </aside>
        </div>
      ) : null}

      {/* Display & Layout Settings Drawer */}
      <DakboardSettingsModal
        open={settingsOpen}
        prefs={prefs}
        onChange={updatePrefs}
        onClose={() => setSettingsOpen(false)}
      />

      {/* Sleep / Night Dim Overlay */}
      {isSleepWindow ? (
        <div
          role="button"
          tabIndex={0}
          onClick={wakeFromSleep}
          onTouchStart={wakeFromSleep}
          onKeyDown={wakeFromSleep}
          className="fixed inset-0 z-50 bg-black/95 text-white/80 flex flex-col items-center justify-center cursor-pointer touch-manipulation select-none"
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
