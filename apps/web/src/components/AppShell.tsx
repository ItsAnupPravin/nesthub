"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Award,
  Calendar,
  CheckSquare,
  Clock,
  Home,
  Image as ImageIcon,
  ListChecks,
  LogOut,
  MessageSquare,
  Moon,
  MoonStar,
  MoreHorizontal,
  Plus,
  Settings,
  Sparkles,
  Sun,
  UtensilsCrossed,
  X,
} from "lucide-react";

interface AppShellProps {
  householdName?: string;
  timezone?: string;
  userName?: string;
  sseConnected?: boolean;
  onLogout?: () => void;
  children: React.ReactNode;
}

const RAIL_NAV = [
  { href: "/", label: "Home", icon: Home },
  { href: "/calendar", label: "Calendar", icon: Calendar },
  { href: "/plan", label: "Tasks", icon: CheckSquare },
  { href: "/chores", label: "Rewards", icon: Award },
  { href: "/meals", label: "Meals", icon: UtensilsCrossed },
  { href: "/photos", label: "Photos", icon: ImageIcon },
  { href: "/household", label: "Lists", icon: ListChecks },
  { href: "/admin", label: "Settings", icon: Settings },
];

const MORE_LINKS = [
  { href: "/family", label: "Family Profiles" },
  { href: "/integrations", label: "Integrations & Magic Import" },
  { href: "/devices", label: "Paired Devices" },
];

export function AppShell({
  householdName = "NestHub",
  timezone = "Europe/Stockholm",
  userName,
  sseConnected = false,
  onLogout,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [darkMode, setDarkMode] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [sleepMode, setSleepMode] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [timerOpen, setTimerOpen] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);

  const [quickType, setQuickType] = useState<"task" | "shopping">("task");
  const [quickTitle, setQuickTitle] = useState("");
  const [clock, setClock] = useState("");
  const [dateLabel, setDateLabel] = useState("");

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add("darkmode");
    else root.classList.remove("darkmode");
  }, [darkMode]);

  useEffect(() => {
    const root = document.documentElement;
    if (reducedMotion) root.classList.add("reduced");
    else root.classList.remove("reduced");
  }, [reducedMotion]);

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!timerRunning || timerSeconds <= 0) return;
    const id = setInterval(() => setTimerSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [timerRunning, timerSeconds]);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      try {
        setClock(
          new Intl.DateTimeFormat("en-GB", {
            timeZone: timezone,
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          }).format(now)
        );
        setDateLabel(
          new Intl.DateTimeFormat("en-GB", {
            timeZone: timezone,
            weekday: "short",
            day: "numeric",
            month: "short",
          }).format(now)
        );
      } catch {
        setClock(now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }));
        setDateLabel(now.toDateString());
      }
    };
    updateClock();
    const timer = setInterval(updateClock, 15000);
    return () => clearInterval(timer);
  }, [timezone]);

  async function submitQuickAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    if (quickType === "task") {
      await fetch("/api/v1/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: quickTitle.trim(), priority: "MEDIUM", durationMin: 30 }),
      });
    } else {
      await fetch("/api/v1/shopping", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: quickTitle.trim() }),
      });
    }
    setQuickTitle("");
    setQuickAddOpen(false);
  }

  return (
    <div className="min-h-screen bg-nest-bg flex flex-col md:flex-row">
      {/* Left Vertical Navigation Rail (Desktop/Tablet Landscape) */}
      <aside className="hidden md:flex flex-col items-center w-20 lg:w-24 bg-nest-surface border-r border-nest-line py-4 px-2 gap-1.5 flex-none z-20">
        <div className="w-11 h-11 rounded-2xl bg-nest-accent text-white font-serif font-bold text-xl grid place-items-center mb-2 shadow-sm">
          N
        </div>

        <nav className="flex-1 flex flex-col items-center gap-1 w-full overflow-y-auto">
          {RAIL_NAV.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`w-full py-2.5 px-1 rounded-2xl flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
                  active
                    ? "bg-nest-green text-nest-accent"
                    : "text-nest-muted hover:bg-nest-paper hover:text-nest-text"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="truncate max-w-full">{item.label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => setSleepMode(true)}
            className="w-full py-2.5 px-1 rounded-2xl flex flex-col items-center justify-center gap-1 text-[11px] font-semibold text-nest-muted hover:bg-nest-paper hover:text-nest-text"
          >
            <MoonStar className="w-5 h-5" />
            <span>Sleep</span>
          </button>

          <div className="relative w-full">
            <button
              type="button"
              onClick={() => setMoreOpen((o) => !o)}
              className="w-full py-2.5 px-1 rounded-2xl flex flex-col items-center justify-center gap-1 text-[11px] font-semibold text-nest-muted hover:bg-nest-paper hover:text-nest-text"
            >
              <MoreHorizontal className="w-5 h-5" />
              <span>More</span>
            </button>
            {moreOpen ? (
              <div className="fixed left-24 bottom-6 z-40 w-56 bg-nest-surface border border-nest-line rounded-2xl shadow-xl p-2 grid gap-1">
                {MORE_LINKS.map((l) => (
                  <Link
                    key={l.href}
                    href={l.href}
                    className="px-3 py-2.5 rounded-xl text-sm font-medium hover:bg-nest-paper"
                  >
                    {l.label}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        </nav>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col pb-20 md:pb-0">
        {/* Top Info Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 bg-nest-surface border-b border-nest-line">
          <div className="flex items-center gap-3">
            <div>
              <div className="font-bold text-base sm:text-lg tracking-tight leading-tight">
                {householdName}
              </div>
              <div className="text-xs text-nest-muted flex items-center gap-2">
                <span>{dateLabel}</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      sseConnected ? "bg-emerald-500" : "bg-amber-500"
                    }`}
                  />
                  {sseConnected ? "Synced" : "Connecting"}
                </span>
                {userName ? <span>· {userName}</span> : null}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xl font-semibold tabular-nums tracking-tight px-2">
              {clock || "--:--"}
            </span>

            <button
              type="button"
              onClick={() => setQuickAddOpen(true)}
              className="min-h-[40px] px-3.5 rounded-xl bg-nest-accent text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Add</span>
            </button>

            <button
              type="button"
              onClick={() => setTimerOpen((t) => !t)}
              className="min-h-[40px] px-3 rounded-xl border border-nest-line bg-nest-paper hover:bg-nest-green text-xs font-semibold flex items-center gap-1.5"
              title="Kitchen / Family Timer"
            >
              <Clock className="w-4 h-4" />
              <span className="hidden sm:inline">
                {timerRunning
                  ? `${Math.floor(timerSeconds / 60)}:${String(timerSeconds % 60).padStart(2, "0")}`
                  : "Timer"}
              </span>
            </button>

            <Link
              href="/household"
              className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl border border-nest-line bg-nest-paper hover:bg-nest-green grid place-items-center"
              title="Noticeboard & Notes"
            >
              <MessageSquare className="w-4 h-4" />
            </Link>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="min-h-[40px] min-w-[40px] rounded-xl border border-nest-line bg-nest-paper hover:bg-nest-green grid place-items-center"
              aria-label="Toggle dark mode"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setReducedMotion((r) => !r)}
              className={`min-h-[40px] px-2.5 rounded-xl border border-nest-line flex items-center gap-1 text-xs font-semibold ${
                reducedMotion ? "bg-nest-green text-nest-accent" : "bg-nest-paper"
              }`}
              title="Calm / Reduced Motion"
            >
              <Sparkles className="w-3.5 h-3.5" />
            </button>

            {onLogout ? (
              <button
                type="button"
                onClick={onLogout}
                className="min-h-[40px] min-w-[40px] rounded-xl border border-nest-line bg-nest-paper hover:bg-nest-rose grid place-items-center"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            ) : null}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>

      {/* Mobile / Portrait Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-nest-surface border-t border-nest-line flex items-center justify-around py-1.5 px-2 z-30">
        {RAIL_NAV.slice(0, 5).map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`py-1.5 px-3 rounded-xl flex flex-col items-center gap-0.5 text-[10px] font-semibold ${
                active ? "text-nest-accent bg-nest-green/60" : "text-nest-muted"
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Quick + Add Modal */}
      {quickAddOpen ? (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm grid place-items-center p-4">
          <form
            onSubmit={submitQuickAdd}
            className="w-full max-w-md bg-nest-surface border border-nest-line rounded-2xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Quick Add</h2>
              <button type="button" onClick={() => setQuickAddOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setQuickType("task")}
                className={`flex-1 py-2 rounded-xl text-xs font-semibold border ${
                  quickType === "task" ? "bg-nest-green text-nest-accent border-nest-accent" : "border-nest-line"
                }`}
              >
                Task (Backlog)
              </button>
              <button
                type="button"
                onClick={() => setQuickType("shopping")}
                className={`flex-1 py-2 rounded-xl text-xs font-semibold border ${
                  quickType === "shopping" ? "bg-nest-green text-nest-accent border-nest-accent" : "border-nest-line"
                }`}
              >
                Shopping Item
              </button>
            </div>
            <input
              type="text"
              required
              autoFocus
              placeholder={quickType === "task" ? "Task title..." : "Grocery item..."}
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-nest-paper border border-nest-line"
            />
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-nest-accent text-white font-semibold"
            >
              Save
            </button>
          </form>
        </div>
      ) : null}

      {/* Timer Popover */}
      {timerOpen ? (
        <div className="fixed right-6 top-16 z-40 w-64 bg-nest-surface border border-nest-line rounded-2xl p-4 shadow-xl space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-nest-muted">Timer</span>
            <button type="button" onClick={() => setTimerOpen(false)}>
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="text-3xl font-bold tabular-nums text-center">
            {Math.floor(timerSeconds / 60)}:{String(timerSeconds % 60).padStart(2, "0")}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              className="flex-1 py-2 rounded-xl bg-nest-accent text-white text-xs font-semibold"
            >
              {timerRunning ? "Pause" : "Start"}
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setTimerSeconds(300);
              }}
              className="px-3 py-2 rounded-xl border border-nest-line text-xs"
            >
              5m
            </button>
          </div>
        </div>
      ) : null}

      {/* Sleep / Night Mode Overlay */}
      {sleepMode ? (
        <div
          onClick={() => setSleepMode(false)}
          className="fixed inset-0 z-50 bg-black/95 text-white/80 flex flex-col items-center justify-center cursor-pointer select-none"
        >
          <div className="text-7xl sm:text-8xl font-semibold tabular-nums tracking-tight">
            {clock || "--:--"}
          </div>
          <div className="text-lg text-white/50 mt-2">{dateLabel} · Tap anywhere to wake</div>
        </div>
      ) : null}
    </div>
  );
}
