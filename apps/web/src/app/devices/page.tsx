"use client";

import { useCallback, useEffect, useState } from "react";
import { KeyRound, ShieldOff, Tablet } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AuthGate } from "@/components/AuthGate";
import { useHouseholdStream } from "@/lib/useHouseholdStream";

interface DeviceItem {
  id: string;
  name: string;
  kind: string;
  scope: string;
  lastSeenAt: string | null;
  revokedAt: string | null;
}

interface PairCodeItem {
  id: string;
  code: string;
  scope: string;
  expiresAt: string;
}

export default function DevicesPage() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [household, setHousehold] = useState({ name: "NestHub", timezone: "Europe/Stockholm" });
  const [devices, setDevices] = useState<DeviceItem[]>([]);
  const [pairCodes, setPairCodes] = useState<PairCodeItem[]>([]);
  const [scope, setScope] = useState<"SHARED_DISPLAY" | "PERSONAL">("SHARED_DISPLAY");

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

    const res = await fetch("/api/v1/devices");
    if (res.ok) {
      const data = await res.json();
      setDevices(data.devices ?? []);
      setPairCodes(data.pairCodes ?? []);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const sseConnected = useHouseholdStream(Boolean(authenticated), loadData);

  async function generateCode(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/v1/devices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope }),
    });
    loadData();
  }

  async function revokeDevice(id: string) {
    await fetch(`/api/v1/devices/${id}`, { method: "DELETE" });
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
        <section className="bg-nest-surface border border-nest-line rounded-[18px] p-5 space-y-4">
          <h1 className="text-2xl font-serif font-medium flex items-center gap-2">
            <Tablet className="w-5 h-5" />
            <span>Paired Devices ({devices.length})</span>
          </h1>
          {devices.length === 0 ? (
            <p className="text-sm text-nest-muted">
              No paired devices yet. Generate a short-lived pairing code to connect a Portal 2, Galaxy Tab, or phone.
            </p>
          ) : (
            <ul className="space-y-3">
              {devices.map((d) => (
                <li
                  key={d.id}
                  className="p-4 rounded-xl bg-nest-paper border border-nest-line flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold text-sm flex items-center gap-2">
                      <span>{d.name}</span>
                      <span className="px-2 py-0.5 rounded-full bg-nest-surface border border-nest-line text-[10px]">
                        {d.kind} · {d.scope}
                      </span>
                      {d.revokedAt ? (
                        <span className="px-2 py-0.5 rounded-full bg-nest-rose text-[10px] font-bold">
                          REVOKED
                        </span>
                      ) : null}
                    </div>
                    <div className="text-xs text-nest-muted mt-0.5">
                      {d.lastSeenAt
                        ? `Last seen ${new Date(d.lastSeenAt).toLocaleString()}`
                        : "Never connected"}
                    </div>
                  </div>
                  {isAdmin && !d.revokedAt ? (
                    <button
                      type="button"
                      onClick={() => revokeDevice(d.id)}
                      className="min-h-[38px] px-3 rounded-xl border border-nest-line hover:bg-nest-rose text-xs font-semibold flex items-center gap-1.5"
                    >
                      <ShieldOff className="w-3.5 h-3.5" />
                      <span>Revoke</span>
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        {isAdmin ? (
          <section className="bg-nest-surface border border-nest-line rounded-[18px] p-5 h-fit space-y-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <KeyRound className="w-4 h-4" />
              <span>Pair New Device</span>
            </h2>
            <form onSubmit={generateCode} className="space-y-3">
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value as "SHARED_DISPLAY" | "PERSONAL")}
                className="w-full min-h-[42px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
              >
                <option value="SHARED_DISPLAY">Shared Display (no private records)</option>
                <option value="PERSONAL">Personal Device</option>
              </select>
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-nest-accent text-white font-semibold"
              >
                Generate 10-min pairing code
              </button>
            </form>

            {pairCodes.length > 0 ? (
              <div className="space-y-2 pt-2 border-t border-nest-line">
                <div className="text-xs font-bold uppercase tracking-wider text-nest-muted">
                  Active Codes
                </div>
                {pairCodes.map((pc) => (
                  <div
                    key={pc.id}
                    className="p-3 rounded-xl bg-nest-paper border border-nest-line flex items-center justify-between"
                  >
                    <code className="text-lg font-bold tracking-widest text-nest-accent">
                      {pc.code}
                    </code>
                    <span className="text-xs text-nest-muted">{pc.scope}</span>
                  </div>
                ))}
              </div>
            ) : null}
          </section>
        ) : null}
      </div>
    </AppShell>
  );
}
