"use client";

import { Sliders, X } from "lucide-react";

export type DakPresetLayout = "photo-split" | "full-calendar" | "command-grid";
export type DakTheme = "dark" | "daylight" | "auto";
export type DakOrientation = "landscape" | "portrait";

export interface DakDisplayPrefs {
  layout: DakPresetLayout;
  theme: DakTheme;
  orientation: DakOrientation;
  scrimOpacity: number;
  idleMinutes: number;
  sleepStart: string;
  sleepEnd: string;
  blocks: {
    weather: boolean;
    calendar: boolean;
    chores: boolean;
    shopping: boolean;
    dinner: boolean;
    notices: boolean;
  };
}

export const DEFAULT_DAK_PREFS: DakDisplayPrefs = {
  layout: "photo-split",
  theme: "auto",
  orientation: "landscape",
  scrimOpacity: 0.52,
  idleMinutes: 2,
  sleepStart: "22:00",
  sleepEnd: "07:00",
  blocks: {
    weather: true,
    calendar: true,
    chores: true,
    shopping: true,
    dinner: true,
    notices: true,
  },
};

interface DakboardSettingsModalProps {
  open: boolean;
  prefs: DakDisplayPrefs;
  onChange: (next: DakDisplayPrefs) => void;
  onClose: () => void;
}

export function DakboardSettingsModal({
  open,
  prefs,
  onChange,
  onClose,
}: DakboardSettingsModalProps) {
  if (!open) return null;

  const toggleBlock = (key: keyof DakDisplayPrefs["blocks"]) => {
    onChange({
      ...prefs,
      blocks: {
        ...prefs.blocks,
        [key]: !prefs.blocks[key],
      },
    });
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-end p-4"
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-3xl bg-slate-900/95 text-white border border-white/15 p-6 shadow-2xl space-y-6"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-emerald-400" />
            <h2 className="text-lg font-semibold">Display &amp; Layout Settings</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[48px] min-h-[48px] rounded-2xl hover:bg-white/10 grid place-items-center"
            aria-label="Close settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3 Preset Screen Layouts */}
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-white/60">
            Preset Screen Layout
          </div>
          <div className="grid gap-2">
            {(
              [
                [
                  "photo-split",
                  "Ambient Photo + Agenda",
                  "Full-bleed backdrop with calendar & daily side blocks",
                ],
                [
                  "command-grid",
                  "Family Command Grid",
                  "Balanced multi-block wall dashboard for touchscreens",
                ],
                [
                  "full-calendar",
                  "Full-Screen Calendar",
                  "Edge-to-edge calendar over ambient backdrop",
                ],
              ] as const
            ).map(([key, title, desc]) => (
              <button
                key={key}
                type="button"
                onClick={() => onChange({ ...prefs, layout: key })}
                className={`min-h-[56px] text-left p-3.5 rounded-2xl border transition-colors ${
                  prefs.layout === key
                    ? "bg-emerald-500/20 border-emerald-400 text-white"
                    : "bg-white/5 border-white/10 text-white/80 hover:bg-white/10"
                }`}
              >
                <div className="font-semibold text-sm">{title}</div>
                <div className="text-xs text-white/60 mt-0.5">{desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Theme Engine */}
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-white/60">
            Theme Engine
          </div>
          <div className="grid grid-cols-3 gap-1.5 bg-white/5 p-1 rounded-2xl border border-white/10">
            {(
              [
                ["daylight", "Daylight"],
                ["dark", "Dark"],
                ["auto", "Auto Sun"],
              ] as const
            ).map(([t, label]) => (
              <button
                key={t}
                type="button"
                onClick={() => onChange({ ...prefs, theme: t })}
                className={`min-h-[48px] rounded-xl text-xs font-semibold transition-colors ${
                  prefs.theme === t ? "bg-emerald-500 text-white" : "text-white/70 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Wall Mode Orientation */}
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-white/60">
            Wall Display Orientation
          </div>
          <div className="grid grid-cols-2 gap-1.5 bg-white/5 p-1 rounded-2xl border border-white/10">
            {(["landscape", "portrait"] as const).map((o) => (
              <button
                key={o}
                type="button"
                onClick={() => onChange({ ...prefs, orientation: o })}
                className={`min-h-[48px] rounded-xl text-xs font-semibold capitalize ${
                  prefs.orientation === o ? "bg-emerald-500 text-white" : "text-white/70"
                }`}
              >
                {o}
              </button>
            ))}
          </div>
        </div>

        {/* Background Dimness */}
        <div className="space-y-2">
          <div className="flex justify-between text-xs font-semibold uppercase tracking-wider text-white/60">
            <span>Photo Scrim Dimness</span>
            <span>{Math.round(prefs.scrimOpacity * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.15}
            max={0.85}
            step={0.05}
            value={prefs.scrimOpacity}
            onChange={(e) => onChange({ ...prefs, scrimOpacity: Number(e.target.value) })}
            className="w-full h-10 accent-emerald-400"
          />
        </div>

        {/* Idle Photo Screensaver Timer */}
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-white/60">
            Idle Photo Screensaver
          </div>
          <div className="grid grid-cols-5 gap-1.5 bg-white/5 p-1 rounded-2xl border border-white/10">
            {[
              [0, "Off"],
              [1, "1m"],
              [2, "2m"],
              [5, "5m"],
              [10, "10m"],
            ].map(([mins, label]) => (
              <button
                key={mins}
                type="button"
                onClick={() => onChange({ ...prefs, idleMinutes: Number(mins) })}
                className={`min-h-[48px] rounded-xl text-xs font-semibold ${
                  prefs.idleMinutes === mins ? "bg-emerald-500 text-white" : "text-white/70"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Block Toggles */}
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-white/60">
            Visible Dashboard Blocks
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["weather", "Weather & 5-Day"],
                ["calendar", "Calendar"],
                ["chores", "Chores & Rewards"],
                ["dinner", "Meals & Dinner"],
                ["shopping", "Shopping List"],
                ["notices", "Family Bulletin"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => toggleBlock(key)}
                className={`min-h-[48px] px-3 rounded-2xl border text-xs font-semibold text-left ${
                  prefs.blocks[key]
                    ? "bg-emerald-500/20 border-emerald-400 text-white"
                    : "bg-white/5 border-white/10 text-white/50"
                }`}
              >
                {prefs.blocks[key] ? "✓ " : ""}
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Night / Sleep Dim Schedule */}
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-white/60">
            Night / Sleep Dim Schedule
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-white/70 space-y-1">
              <span>Dim at</span>
              <input
                type="time"
                value={prefs.sleepStart}
                onChange={(e) => onChange({ ...prefs, sleepStart: e.target.value })}
                className="w-full min-h-[48px] px-3 rounded-2xl bg-white/10 border border-white/15 text-white text-sm"
              />
            </label>
            <label className="text-xs text-white/70 space-y-1">
              <span>Wake at</span>
              <input
                type="time"
                value={prefs.sleepEnd}
                onChange={(e) => onChange({ ...prefs, sleepEnd: e.target.value })}
                className="w-full min-h-[48px] px-3 rounded-2xl bg-white/10 border border-white/15 text-white text-sm"
              />
            </label>
          </div>
        </div>
      </aside>
    </div>
  );
}
