"use client";

import { useState } from "react";

interface AuthGateProps {
  needsSetup: boolean;
  onAuthenticated: () => void;
}

export function AuthGate({ needsSetup, onAuthenticated }: AuthGateProps) {
  const [householdName, setHouseholdName] = useState("Our Household");
  const [timezone, setTimezone] = useState(
    Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Stockholm"
  );
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const endpoint = needsSetup ? "/api/v1/auth/setup" : "/api/v1/auth/login";
      const payload = needsSetup
        ? { householdName, timezone, displayName, email, password }
        : { email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Authentication failed");
        return;
      }
      onAuthenticated();
    } catch {
      setError("Network error while connecting to NestHub");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-nest-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-nest-surface border border-nest-line rounded-[23px] p-6 sm:p-8 shadow-xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-xl bg-nest-green text-nest-accent font-serif font-bold text-2xl grid place-items-center">
            N
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              {needsSetup ? "Set up NestHub" : "Sign in to NestHub"}
            </h1>
            <p className="text-sm text-nest-muted">
              {needsSetup
                ? "Create your private self-hosted household and admin account."
                : "Enter your household credentials."}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {needsSetup ? (
            <>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-nest-muted mb-1.5">
                  Household name
                </label>
                <input
                  type="text"
                  required
                  value={householdName}
                  onChange={(e) => setHouseholdName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-nest-paper border border-nest-line text-nest-text"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-nest-muted mb-1.5">
                  Your name
                </label>
                <input
                  type="text"
                  required
                  placeholder="Alex"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-nest-paper border border-nest-line text-nest-text"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-nest-muted mb-1.5">
                  Timezone
                </label>
                <input
                  type="text"
                  required
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-nest-paper border border-nest-line text-nest-text"
                />
              </div>
            </>
          ) : null}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-nest-muted mb-1.5">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-nest-paper border border-nest-line text-nest-text"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-nest-muted mb-1.5">
              Password
            </label>
            <input
              type="password"
              required
              minLength={needsSetup ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-nest-paper border border-nest-line text-nest-text"
            />
          </div>

          {error ? (
            <div className="p-3 rounded-xl bg-nest-rose text-sm font-medium">{error}</div>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] rounded-xl bg-nest-accent text-white font-semibold hover:opacity-95 disabled:opacity-50"
          >
            {submitting
              ? "Please wait..."
              : needsSetup
                ? "Create household"
                : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}
