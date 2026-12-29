"use client";

import { useCallback, useEffect, useState } from "react";
import { CloudSun, Plug, RefreshCw, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AuthGate } from "@/components/AuthGate";
import { useHouseholdStream } from "@/lib/useHouseholdStream";

interface Connection {
  id: string;
  provider: string;
  label: string;
  status: "CONNECTED" | "MOCK" | "DISCONNECTED" | "ERROR";
  mode: "LIVE" | "MOCK";
  lastSyncAt: string | null;
  lastError: string | null;
}

interface SmartEntity {
  id: string;
  name: string;
  state: string;
  room: string;
  isSimulated: boolean;
}

export default function IntegrationsPage() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [household, setHousehold] = useState({ name: "NestHub", timezone: "Europe/Stockholm" });
  const [connections, setConnections] = useState<Connection[]>([]);
  const [weatherPreview, setWeatherPreview] = useState<{
    city: string;
    temperatureC: number;
    condition: string;
    isSimulated: boolean;
  } | null>(null);
  const [smartHomePreview, setSmartHomePreview] = useState<SmartEntity[]>([]);

  const [provider, setProvider] = useState("ICS_CALENDAR");
  const [label, setLabel] = useState("");
  const [mode, setMode] = useState<"MOCK" | "LIVE">("MOCK");
  const [icsUrl, setIcsUrl] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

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
    setHousehold({ name: me.auth.householdName, timezone: me.auth.householdTimezone });

    const res = await fetch("/api/v1/integrations");
    if (res.ok) {
      const data = await res.json();
      setConnections(data.connections ?? []);
      setWeatherPreview(data.weatherPreview ?? null);
      setSmartHomePreview(data.smartHomePreview ?? []);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const sseConnected = useHouseholdStream(Boolean(authenticated), loadData);

  async function addIntegration(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);
    const res = await fetch("/api/v1/integrations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        provider,
        label: label || provider,
        mode,
        config: icsUrl ? { url: icsUrl } : {},
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setStatusMsg(data.error ?? "Failed to add integration");
      return;
    }
    setLabel("");
    setIcsUrl("");
    loadData();
  }

  async function syncIntegration(id: string) {
    setStatusMsg(null);
    const res = await fetch(`/api/v1/integrations/${id}/sync`, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setStatusMsg(data.error ?? "Sync failed");
    } else {
      setStatusMsg(`Synced (${data.status}), imported ${data.importedCount ?? 0} event(s).`);
    }
    loadData();
  }

  if (authenticated === null) {
    return <div className="min-h-screen bg-nest-bg grid place-items-center text-nest-muted">Loading...</div>;
  }
  if (!authenticated) {
    return <AuthGate needsSetup={needsSetup} onAuthenticated={loadData} />;
  }

  return (
    <AppShell householdName={household.name} timezone={household.timezone} sseConnected={sseConnected}>
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <section className="space-y-4">
          <h1 className="text-2xl font-serif font-medium">Integrations & Adapters</h1>
          {statusMsg ? (
            <div className="p-3 rounded-xl bg-nest-surface border border-nest-line text-xs font-medium">
              {statusMsg}
            </div>
          ) : null}

          <div className="space-y-3">
            {connections.length === 0 ? (
              <div className="p-6 rounded-[18px] bg-nest-surface border border-nest-line text-sm text-nest-muted">
                No integrations configured. All core NestHub features work locally without external services.
              </div>
            ) : (
              connections.map((c) => (
                <div
                  key={c.id}
                  className="p-4 rounded-[18px] bg-nest-surface border border-nest-line flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">{c.label}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          c.status === "CONNECTED"
                            ? "bg-nest-green text-nest-accent"
                            : c.status === "MOCK"
                              ? "bg-nest-amber text-amber-950"
                              : "bg-nest-rose text-rose-950"
                        }`}
                      >
                        {c.status === "MOCK" ? "SIMULATED / MOCK" : c.status}
                      </span>
                    </div>
                    <div className="text-xs text-nest-muted mt-0.5">
                      {c.provider} · Mode: {c.mode}
                      {c.lastSyncAt ? ` · Last sync ${new Date(c.lastSyncAt).toLocaleTimeString()}` : ""}
                    </div>
                    {c.lastError ? <div className="text-xs text-rose-400 mt-1">{c.lastError}</div> : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => syncIntegration(c.id)}
                      className="min-h-[38px] px-3 rounded-xl border border-nest-line bg-nest-paper hover:bg-nest-green text-xs font-semibold flex items-center gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Sync</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => fetch(`/api/v1/integrations?id=${c.id}`, { method: "DELETE" }).then(loadData)}
                      className="min-h-[38px] min-w-[38px] rounded-xl border border-nest-line hover:bg-nest-rose grid place-items-center"
                      aria-label={`Remove ${c.label}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {weatherPreview ? (
            <div className="p-4 rounded-[18px] bg-nest-surface border border-nest-line flex items-center justify-between">
              <div className="flex items-center gap-3">
                <CloudSun className="w-6 h-6 text-nest-accent" />
                <div>
                  <div className="font-semibold text-sm">
                    {weatherPreview.city}: {weatherPreview.temperatureC}°C ({weatherPreview.condition})
                  </div>
                  <div className="text-xs text-nest-muted">Simulated Weather Fixture (not live forecast)</div>
                </div>
              </div>
            </div>
          ) : null}

          {smartHomePreview.length > 0 ? (
            <div className="p-4 rounded-[18px] bg-nest-surface border border-nest-line space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-nest-muted">
                Home Assistant (Simulated Mock Entities)
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                {smartHomePreview.map((ent) => (
                  <div key={ent.id} className="p-3 rounded-xl bg-nest-paper border border-nest-line text-xs">
                    <div className="font-semibold">{ent.name}</div>
                    <div className="text-nest-muted">{ent.room} · {ent.state}</div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </section>

        <section className="bg-nest-surface border border-nest-line rounded-[18px] p-5 h-fit space-y-3">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Plug className="w-4 h-4" />
            <span>Connect Provider</span>
          </h2>
          <form onSubmit={addIntegration} className="space-y-3">
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
            >
              <option value="ICS_CALENDAR">ICS Calendar Feed</option>
              <option value="GOOGLE_CALENDAR">Google Calendar</option>
              <option value="CALDAV">Apple / CalDAV</option>
              <option value="OUTLOOK">Outlook Calendar</option>
              <option value="WEATHER">Weather</option>
              <option value="TRANSIT">Public Transit</option>
              <option value="IMMICH">Immich Photos</option>
              <option value="HOME_ASSISTANT">Home Assistant</option>
            </select>
            <input
              type="text"
              placeholder="Label (e.g. Family ICS)"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
            />
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as "MOCK" | "LIVE")}
              className="w-full min-h-[42px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
            >
              <option value="MOCK">Mock / Simulated Fixture</option>
              <option value="LIVE">Live (requires env credentials or ICS URL)</option>
            </select>
            {provider === "ICS_CALENDAR" && mode === "LIVE" ? (
              <input
                type="url"
                placeholder="https://.../calendar.ics"
                value={icsUrl}
                onChange={(e) => setIcsUrl(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
              />
            ) : null}
            <button type="submit" className="w-full min-h-[44px] rounded-xl bg-nest-accent text-white font-semibold">
              Add integration
            </button>
          </form>
        </section>
      </div>
    </AppShell>
  );
}
