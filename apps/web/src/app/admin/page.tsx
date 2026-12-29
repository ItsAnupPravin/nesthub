"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, Bot, Download, Shield, Trash2, Zap } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AuthGate } from "@/components/AuthGate";
import { useHouseholdStream } from "@/lib/useHouseholdStream";

interface AutomationRule {
  id: string;
  name: string;
  trigger: string;
  action: string;
  enabled: boolean;
  quietStart: string | null;
  quietEnd: string | null;
}

interface FitnessSummary {
  id: string;
  summaryDate: string;
  steps: number;
  activeMin: number;
  source: string;
  user: { displayName: string };
}

export default function AdminEcosystemPage() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [household, setHousehold] = useState({ name: "NestHub", timezone: "Europe/Stockholm" });

  const [rules, setRules] = useState<AutomationRule[]>([]);
  const [summaries, setSummaries] = useState<FitnessSummary[]>([]);
  const [shareHealth, setShareHealth] = useState(false);
  const [steps, setSteps] = useState(6500);
  const [activeMin, setActiveMin] = useState(35);

  const [ruleName, setRuleName] = useState("");
  const [prompt, setPrompt] = useState("");
  const [aiResponse, setAiResponse] = useState<string | null>(null);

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
    setIsAdmin(me.auth.role === "ADMIN");
    setHousehold({ name: me.auth.householdName, timezone: me.auth.householdTimezone });

    const [aRes, fRes] = await Promise.all([
      fetch("/api/v1/automations"),
      fetch("/api/v1/fitness"),
    ]);
    if (aRes.ok) setRules((await aRes.json()).rules ?? []);
    if (fRes.ok) {
      const fData = await fRes.json();
      setSummaries(fData.summaries ?? []);
      const mine = (fData.consents ?? []).find(
        (c: { userId: string; shareSummary: boolean }) => c.userId === me.auth.userId
      );
      if (mine) setShareHealth(Boolean(mine.shareSummary));
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const sseConnected = useHouseholdStream(Boolean(authenticated), loadData);

  async function toggleConsent() {
    const next = !shareHealth;
    await fetch("/api/v1/fitness", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "consent", provider: "MANUAL", shareSummary: next }),
    });
    setShareHealth(next);
    loadData();
  }

  async function logFitness(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/v1/fitness", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        summaryDate: new Date().toISOString().slice(0, 10),
        steps,
        activeMin,
        source: "MANUAL",
      }),
    });
    loadData();
  }

  async function addRule(e: React.FormEvent) {
    e.preventDefault();
    if (!ruleName.trim()) return;
    await fetch("/api/v1/automations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: ruleName,
        trigger: "QUIET_HOURS",
        action: "DIM_AMBIENT",
        quietStart: "22:00",
        quietEnd: "07:00",
      }),
    });
    setRuleName("");
    loadData();
  }

  async function askAssistant(e: React.FormEvent) {
    e.preventDefault();
    if (!prompt.trim()) return;
    const res = await fetch("/api/v1/assistant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt }),
    });
    const data = await res.json().catch(() => ({}));
    setAiResponse(
      data.enabled
        ? `Preview (confirmation required): ${data.proposedAction?.title ?? ""}`
        : data.message ?? "Assistant disabled."
    );
  }

  if (authenticated === null) {
    return <div className="min-h-screen bg-nest-bg grid place-items-center text-nest-muted">Loading...</div>;
  }
  if (!authenticated) {
    return <AuthGate needsSetup={needsSetup} onAuthenticated={loadData} />;
  }

  return (
    <AppShell householdName={household.name} timezone={household.timezone} sseConnected={sseConnected}>
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Fitness Consent */}
        <section className="bg-nest-surface border border-nest-line rounded-[18px] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h1 className="text-lg font-semibold flex items-center gap-2">
              <Activity className="w-4 h-4 text-nest-accent" />
              <span>Fitness & Consent (Private by default)</span>
            </h1>
            <button
              type="button"
              onClick={toggleConsent}
              className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold border ${
                shareHealth
                  ? "bg-nest-green text-nest-accent border-nest-accent"
                  : "bg-nest-paper border-nest-line"
              }`}
            >
              {shareHealth ? "Sharing ON" : "Private only"}
            </button>
          </div>
          <form onSubmit={logFitness} className="flex flex-wrap gap-2">
            <input
              type="number"
              value={steps}
              onChange={(e) => setSteps(Number(e.target.value))}
              className="w-28 min-h-[40px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
              aria-label="Steps"
            />
            <input
              type="number"
              value={activeMin}
              onChange={(e) => setActiveMin(Number(e.target.value))}
              className="w-24 min-h-[40px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
              aria-label="Active minutes"
            />
            <button type="submit" className="min-h-[40px] px-3.5 rounded-xl bg-nest-accent text-white text-xs font-semibold">
              Log today
            </button>
          </form>
          <ul className="space-y-2">
            {summaries.map((s) => (
              <li key={s.id} className="p-3 rounded-xl bg-nest-paper border border-nest-line flex justify-between text-sm">
                <span>{s.user.displayName} · {s.summaryDate}</span>
                <span className="font-semibold">{s.steps} steps · {s.activeMin}m</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Optional Local Ollama Assistant */}
        <section className="bg-nest-surface border border-nest-line rounded-[18px] p-5 space-y-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Bot className="w-4 h-4 text-nest-accent" />
            <span>Optional Local Assistant (Ollama)</span>
          </h2>
          <form onSubmit={askAssistant} className="flex gap-2">
            <input
              type="text"
              placeholder="Draft a task or event..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="flex-1 min-h-[40px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
            />
            <button type="submit" className="min-h-[40px] px-3.5 rounded-xl bg-nest-accent text-white text-xs font-semibold">
              Preview
            </button>
          </form>
          {aiResponse ? (
            <div className="p-3 rounded-xl bg-nest-paper border border-nest-line text-xs">
              {aiResponse}
            </div>
          ) : (
            <p className="text-xs text-nest-muted">
              Disabled unless OLLAMA_URL is configured. Proposed actions always require explicit confirmation.
            </p>
          )}
        </section>

        {/* Automations */}
        <section className="bg-nest-surface border border-nest-line rounded-[18px] p-5 space-y-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Zap className="w-4 h-4 text-nest-accent" />
            <span>Automations & Quiet Hours</span>
          </h2>
          {isAdmin ? (
            <form onSubmit={addRule} className="flex gap-2">
              <input
                type="text"
                required
                placeholder="Rule name (e.g. Night dim 22:00)"
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
                className="flex-1 min-h-[40px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
              />
              <button type="submit" className="min-h-[40px] px-3.5 rounded-xl bg-nest-accent text-white text-xs font-semibold">
                Add
              </button>
            </form>
          ) : null}
          <ul className="space-y-2">
            {rules.map((r) => (
              <li key={r.id} className="p-3 rounded-xl bg-nest-paper border border-nest-line flex justify-between items-center text-sm">
                <div>
                  <div className="font-medium">{r.name}</div>
                  <div className="text-xs text-nest-muted">
                    {r.trigger} → {r.action}
                    {r.quietStart ? ` (${r.quietStart}–${r.quietEnd})` : ""}
                  </div>
                </div>
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => fetch(`/api/v1/automations?id=${r.id}`, { method: "DELETE" }).then(loadData)}
                    aria-label="Delete rule"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        </section>

        {/* Admin Export & Backup */}
        <section className="bg-nest-surface border border-nest-line rounded-[18px] p-5 space-y-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Shield className="w-4 h-4 text-nest-accent" />
            <span>Admin Data Export</span>
          </h2>
          {isAdmin ? (
            <div className="space-y-3">
              <p className="text-sm text-nest-muted">
                Download a complete JSON snapshot of your household data (events, tasks, chores, meals, shopping, notices, maintenance, budget, automations, and recent audit logs).
              </p>
              <a
                href="/api/v1/admin/export"
                className="inline-flex min-h-[44px] px-4 rounded-xl bg-nest-accent text-white font-semibold text-sm items-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>Download household export</span>
              </a>
            </div>
          ) : (
            <p className="text-sm text-nest-muted">
              Full household export requires an Admin account.
            </p>
          )}
        </section>
      </div>
    </AppShell>
  );
}
