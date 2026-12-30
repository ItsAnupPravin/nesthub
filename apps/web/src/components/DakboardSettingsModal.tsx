"use client";

import { Sliders, X } from "lucide-react";

export type DakPresetLayout = "photo-split" | "full-calendar" | "command-grid";
export type DakTheme = "dark" | "daylight";
export type DakOrientation = "landscape" | "portrait";

export interface DakDisplayPrefs {
  layout: DakPresetLayout;
  theme: DakTheme;
  orientation: DakOrientation;
  scrimOpacity: number;
  sleepStart: string;
  sleepEnd: string;
  blocks: {
    weather: boolean;
    calendar: boolean;
    tasks: boolean;
    shopping: boolean;
    dinner: boolean;
    notices: boolean;
  };
}

export const DEFAULT_DAK_PREFS: DakDisplayPrefs = {
  layout: "photo-split",
  theme: "dark",
  orientation: "landscape",
  scrimOpacity: 0.55,
  sleepStart: "22:00",
  sleepEnd: "07:00",
  blocks: {
    weather: true,
    calendar: true,
    tasks: true,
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
            <h2 className="text-lg font-semibold">Layout &amp; Display Settings</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl hover:bg-white/10 grid place-items-center"
            aria-label="Close settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3 Preset Screen Layouts */}
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-white/60">
            Screen Layout Preset
          </div>
          <div className="grid gap-2">
            {(
              [
                ["photo-split", "Photo + Split Agenda", "Full-bleed photo with agenda & side blocks"],
                ["full-calendar", "Full-Screen Monthly Calendar", "Edge-to-edge month grid over ambient backdrop"],
                ["command-grid", "Family Command Grid", "Balanced multi-block wall dashboard"],
              ] as const
            ).map(([key, title, desc]) => (
              <button
                key={key}
                type="button"
                onClick={() => onChange({ ...prefs, layout: key })}
                className={`text-left p-3.5 rounded-2xl border transition-colors ${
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

        {/* Theme & Orientation */}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-white/60">
              Theme
            </div>
            <div className="flex gap-1.5 bg-white/5 p-1 rounded-xl border border-white/10">
              {(["dark", "daylight"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onChange({ ...prefs, theme: t })}
                  className={`flex-1 py-2 rounded-lg text-xs font-semibold capitalize ${
                    prefs.theme === t ? "bg-emerald-500 text-white" : "text-white/70"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-white/60">
              Wall Mode
            </div>
            <div className="flex gap-1.5 bg-white/5 p-1 rounded-xl border border-white/10">
              {(["landscape", "portrait"] as const).map((o) => (
                <button
                  key={o}
                  type="button"
                  onClick={() => onChange({ ...prefs, orientation: o })}
                  className={`flex-1 py-2 rounded-lg text-xs font-semibold capitalize ${
                    prefs.orientation === o ? "bg-emerald-500 text-white" : "text-white/70"
                  }`}
                >
                  {o}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Background Dimness */}
        <div className="space-y-2">
          <div className="flex justify-between text-xs font-semibold uppercase tracking-wider text-white/60">
            <span>Background Scrim Dimness</span>
            <span>{Math.round(prefs.scrimOpacity * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.2}
            max={0.85}
            step={0.05}
            value={prefs.scrimOpacity}
            onChange={(e) => onChange({ ...prefs, scrimOpacity: Number(e.target.value) })}
            className="w-full accent-emerald-400"
          />
        </div>

        {/* Block Toggles */}
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-white/60">
            Visible Blocks
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["weather", "Weather & 5-Day"],
                ["calendar", "Calendar"],
                ["tasks", "Today's Tasks"],
                ["shopping", "Grocery List"],
                ["dinner", "Dinner Highlight"],
                ["notices", "Family Bulletin"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => toggleBlock(key)}
                className={`py-2.5 px-3 rounded-xl border text-xs font-semibold text-left ${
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

        {/* Night / Sleep Schedule */}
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
                className="w-full min-h-[38px] px-2.5 rounded-xl bg-white/10 border border-white/15 text-white text-xs"
              />
            </label>
            <label className="text-xs text-white/70 space-y-1">
              <span>Wake at</span>
              <input
                type="time"
                value={prefs.sleepEnd}
                onChange={(e) => onChange({ ...prefs, sleepEnd: e.target.value })}
                className="w-full min-h-[38px] px-2.5 rounded-xl bg-white/10 border border-white/15 text-white text-xs"
              />
            </label>
          </div>
        </div>
      </aside>
    </div>
  );
}
