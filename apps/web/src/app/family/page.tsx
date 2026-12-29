"use client";

import { useCallback, useEffect, useState } from "react";
import { UserPlus } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AuthGate } from "@/components/AuthGate";
import { useHouseholdStream } from "@/lib/useHouseholdStream";

interface Member {
  id: string;
  displayName: string;
  avatarColor: string;
  role: "ADMIN" | "ADULT" | "CHILD";
  email?: string;
}

export default function FamilyPage() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [household, setHousehold] = useState<{ name: string; timezone: string }>({
    name: "NestHub",
    timezone: "Europe/Stockholm",
  });
  const [members, setMembers] = useState<Member[]>([]);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"ADULT" | "CHILD" | "ADMIN">("ADULT");
  const [avatarColor, setAvatarColor] = useState("#345e49");
  const [error, setError] = useState<string | null>(null);

  const loadFamily = useCallback(async () => {
    const meRes = await fetch("/api/v1/auth/me");
    if (!meRes.ok) {
      const err = await meRes.json().catch(() => ({ needsSetup: false }));
      setAuthenticated(false);
      setNeedsSetup(Boolean(err.needsSetup));
      return;
    }
    const meData = await meRes.json();
    setAuthenticated(true);
    setIsAdmin(meData.auth.role === "ADMIN");
    setHousehold({
      name: meData.auth.householdName,
      timezone: meData.auth.householdTimezone,
    });

    const res = await fetch("/api/v1/members");
    if (res.ok) {
      const data = await res.json();
      setMembers(data.members ?? []);
    }
  }, []);

  useEffect(() => {
    loadFamily();
  }, [loadFamily]);

  const sseConnected = useHouseholdStream(Boolean(authenticated), loadFamily);

  async function addMember(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/v1/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName, email, password, role, avatarColor }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Failed to add member");
      return;
    }
    setDisplayName("");
    setEmail("");
    setPassword("");
    loadFamily();
  }

  if (authenticated === null) {
    return (
      <div className="min-h-screen bg-nest-bg grid place-items-center text-nest-muted">
        Loading Family...
      </div>
    );
  }

  if (!authenticated) {
    return <AuthGate needsSetup={needsSetup} onAuthenticated={loadFamily} />;
  }

  return (
    <AppShell
      householdName={household.name}
      timezone={household.timezone}
      sseConnected={sseConnected}
    >
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="bg-nest-surface border border-nest-line rounded-[18px] p-5">
          <h1 className="text-2xl font-serif font-medium tracking-tight mb-4">
            Household Members ({members.length})
          </h1>
          <ul className="space-y-3">
            {members.map((m) => (
              <li
                key={m.id}
                className="p-4 rounded-xl bg-nest-paper border border-nest-line flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-11 h-11 rounded-full text-white font-bold grid place-items-center"
                    style={{ backgroundColor: m.avatarColor }}
                  >
                    {m.displayName.slice(0, 1).toUpperCase()}
                  </div>
                  <div>
                    <div className="font-semibold">{m.displayName}</div>
                    <div className="text-xs text-nest-muted">
                      {m.role}
                      {m.email ? ` · ${m.email}` : ""}
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {isAdmin ? (
          <section className="bg-nest-surface border border-nest-line rounded-[18px] p-5 h-fit">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <UserPlus className="w-4 h-4" />
              <span>Add Household Member</span>
            </h2>
            <form onSubmit={addMember} className="space-y-3">
              <input
                type="text"
                required
                placeholder="Display name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-nest-paper border border-nest-line"
              />
              <input
                type="email"
                required
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-nest-paper border border-nest-line"
              />
              <input
                type="password"
                required
                minLength={8}
                placeholder="Password (min 8 chars)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-nest-paper border border-nest-line"
              />
              <div className="flex gap-3">
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as "ADULT" | "CHILD" | "ADMIN")}
                  className="flex-1 min-h-[44px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
                >
                  <option value="ADULT">Adult</option>
                  <option value="CHILD">Child (no private records)</option>
                  <option value="ADMIN">Admin</option>
                </select>
                <input
                  type="color"
                  value={avatarColor}
                  onChange={(e) => setAvatarColor(e.target.value)}
                  className="w-14 min-h-[44px] p-1 rounded-xl bg-nest-paper border border-nest-line"
                  aria-label="Avatar color"
                />
              </div>
              {error ? (
                <div className="p-2.5 rounded-xl bg-nest-rose text-xs font-medium">{error}</div>
              ) : null}
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-xl bg-nest-accent text-white font-semibold"
              >
                Add member
              </button>
            </form>
          </section>
        ) : null}
      </div>
    </AppShell>
  );
}
