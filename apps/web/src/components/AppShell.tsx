"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Calendar,
  CheckSquare,
  ChevronDown,
  Home,
  Image as ImageIcon,
  Kanban,
  LogOut,
  Moon,
  Plug,
  Shield,
  Sparkles,
  Sun,
  Tablet,
  Users,
  UtensilsCrossed,
  Wrench,
} from "lucide-react";

interface AppShellProps {
  householdName?: string;
  timezone?: string;
  userName?: string;
  sseConnected?: boolean;
  onLogout?: () => void;
  children: React.ReactNode;
}

const PRIMARY_NAV = [
  { href: "/", label: "Home", icon: Home },
  { href: "/calendar", label: "Calendar", icon: Calendar },
  { href: "/plan", label: "Plan", icon: Kanban },
  { href: "/chores", label: "Chores", icon: CheckSquare },
  { href: "/meals", label: "Meals", icon: UtensilsCrossed },
];

const MORE_NAV = [
  { href: "/household", label: "Household", icon: Wrench },
  { href: "/photos", label: "Memories", icon: ImageIcon },
  { href: "/family", label: "Family", icon: Users },
  { href: "/integrations", label: "Integrations", icon: Plug },
  { href: "/devices", label: "Devices", icon: Tablet },
  { href: "/admin", label: "Admin", icon: Shield },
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
  const [darkMode, setDarkMode] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [clock, setClock] = useState("");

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
    const updateClock = () => {
      try {
        setClock(
          new Intl.DateTimeFormat("en-GB", {
            timeZone: timezone,
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          }).format(new Date())
        );
      } catch {
        setClock(
          new Date().toLocaleTimeString("en-GB", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          })
        );
      }
    };
    updateClock();
    const timer = setInterval(updateClock, 15000);
    return () => clearInterval(timer);
  }, [timezone]);

  const isMoreActive = MORE_NAV.some((item) => item.href === pathname);

  return (
    <div className="min-h-screen bg-nest-bg p-2 sm:p-4 lg:p-5 flex justify-center">
      <div className="w-full max-w-[1480px] bg-nest-paper border border-nest-line rounded-[24px] shadow-xl overflow-hidden flex flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-nest-surface border-b border-nest-line">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-nest-green text-nest-accent font-serif font-bold text-xl grid place-items-center">
              N
            </div>
            <div>
              <div className="font-bold text-lg tracking-tight leading-tight">
                {householdName}
              </div>
              <div className="text-xs text-nest-muted flex items-center gap-2">
                <span
                  className={`inline-block w-2 h-2 rounded-full ${
                    sseConnected ? "bg-emerald-500" : "bg-amber-500"
                  }`}
                />
                <span>{sseConnected ? "Live sync" : "Connecting"}</span>
                {userName ? <span>· {userName}</span> : null}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xl font-semibold tabular-nums tracking-tight px-3 border-r border-nest-line">
              {clock || "--:--"}
            </span>
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="min-h-[42px] min-w-[42px] px-3 rounded-xl border border-nest-line bg-nest-paper hover:bg-nest-green grid place-items-center"
              aria-label="Toggle dark mode"
              title="Toggle dark/light theme"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setReducedMotion((r) => !r)}
              className={`min-h-[42px] px-3 rounded-xl border border-nest-line flex items-center gap-1.5 text-xs font-semibold ${
                reducedMotion ? "bg-nest-green text-nest-accent" : "bg-nest-paper"
              }`}
              aria-pressed={reducedMotion}
              title="Toggle reduced motion"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Calm</span>
            </button>
            {onLogout ? (
              <button
                type="button"
                onClick={onLogout}
                className="min-h-[42px] px-3 rounded-xl border border-nest-line bg-nest-paper hover:bg-nest-rose flex items-center gap-1.5 text-xs font-semibold"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            ) : null}
          </div>
        </header>

        <nav className="relative flex items-center gap-1.5 px-5 py-2.5 bg-nest-surface border-b border-nest-line flex-wrap">
          {PRIMARY_NAV.map((item) => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`min-h-[44px] px-4 rounded-xl flex items-center gap-2 text-sm font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? "bg-nest-green text-nest-accent"
                    : "text-nest-muted hover:bg-nest-paper"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <div className="relative">
            <button
              type="button"
              onClick={() => setMoreOpen((o) => !o)}
              className={`min-h-[44px] px-4 rounded-xl flex items-center gap-1.5 text-sm font-semibold whitespace-nowrap transition-colors ${
                isMoreActive
                  ? "bg-nest-green text-nest-accent"
                  : "text-nest-muted hover:bg-nest-paper"
              }`}
              aria-expanded={moreOpen}
            >
              <span>More</span>
              <ChevronDown className="w-4 h-4" />
            </button>

            {moreOpen ? (
              <div className="absolute left-0 top-full mt-2 z-30 min-w-[200px] bg-nest-surface border border-nest-line rounded-2xl shadow-xl p-2 grid gap-1">
                {MORE_NAV.map((item) => {
                  const active = pathname === item.href;
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`min-h-[42px] px-3.5 rounded-xl flex items-center gap-2.5 text-sm font-medium ${
                        active
                          ? "bg-nest-green text-nest-accent font-semibold"
                          : "text-nest-text hover:bg-nest-paper"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>
        </nav>

        <main className="flex-1 p-4 sm:p-6 lg:p-7">{children}</main>
      </div>
    </div>
  );
}
