"use client";

import { useCallback, useEffect, useState } from "react";
import { Lock, Pin, Trash2, Wrench } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AuthGate } from "@/components/AuthGate";
import { useHouseholdStream } from "@/lib/useHouseholdStream";

interface NoticeItem {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
}

interface MaintenanceItem {
  id: string;
  title: string;
  intervalDays: number;
  nextDueDate: string;
}

interface ExpenseItem {
  id: string;
  category: string;
  description: string;
  amountSek: number;
  expenseDate: string;
}

export default function HouseholdOpsPage() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [household, setHousehold] = useState({ name: "NestHub", timezone: "Europe/Stockholm" });
  const [canViewBudget, setCanViewBudget] = useState(false);

  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [maintenance, setMaintenance] = useState<MaintenanceItem[]>([]);
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [totalSek, setTotalSek] = useState(0);

  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeBody, setNoticeBody] = useState("");
  const [maintTitle, setMaintTitle] = useState("");
  const [maintDate, setMaintDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [expDesc, setExpDesc] = useState("");
  const [expCat, setExpCat] = useState("Groceries");
  const [expAmount, setExpAmount] = useState(250);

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
    const allowBudget = me.auth.role === "ADMIN" || me.auth.role === "ADULT";
    setCanViewBudget(allowBudget);

    const [nRes, mRes] = await Promise.all([
      fetch("/api/v1/notices"),
      fetch("/api/v1/maintenance"),
    ]);
    if (nRes.ok) setNotices((await nRes.json()).notices ?? []);
    if (mRes.ok) setMaintenance((await mRes.json()).items ?? []);

    if (allowBudget) {
      const bRes = await fetch("/api/v1/budget");
      if (bRes.ok) {
        const bData = await bRes.json();
        setExpenses(bData.expenses ?? []);
        setTotalSek(bData.totalSek ?? 0);
      }
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const sseConnected = useHouseholdStream(Boolean(authenticated), loadData);

  async function addNotice(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/v1/notices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: noticeTitle, body: noticeBody, pinned: true }),
    });
    setNoticeTitle("");
    setNoticeBody("");
    loadData();
  }

  async function addMaint(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/v1/maintenance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: maintTitle, nextDueDate: maintDate }),
    });
    setMaintTitle("");
    loadData();
  }

  async function addExpense(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/v1/budget", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category: expCat,
        description: expDesc,
        amountSek: expAmount,
        expenseDate: new Date().toISOString().slice(0, 10),
      }),
    });
    setExpDesc("");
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
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Noticeboard */}
        <section className="bg-nest-surface border border-nest-line rounded-[18px] p-5 space-y-4">
          <h1 className="text-lg font-semibold flex items-center gap-2">
            <Pin className="w-4 h-4" />
            <span>Noticeboard</span>
          </h1>
          <form onSubmit={addNotice} className="space-y-2">
            <input
              type="text"
              required
              placeholder="Notice title..."
              value={noticeTitle}
              onChange={(e) => setNoticeTitle(e.target.value)}
              className="w-full min-h-[40px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
            />
            <textarea
              required
              placeholder="Details..."
              value={noticeBody}
              onChange={(e) => setNoticeBody(e.target.value)}
              className="w-full min-h-[70px] p-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
            />
            <button type="submit" className="w-full min-h-[40px] rounded-xl bg-nest-accent text-white text-sm font-semibold">
              Post notice
            </button>
          </form>
          <ul className="space-y-2">
            {notices.map((n) => (
              <li key={n.id} className="p-3 rounded-xl bg-nest-amber/30 border border-nest-line flex justify-between gap-2">
                <div>
                  <div className="font-semibold text-sm">{n.title}</div>
                  <div className="text-xs text-nest-muted">{n.body}</div>
                </div>
                <button
                  type="button"
                  onClick={() => fetch(`/api/v1/notices?id=${n.id}`, { method: "DELETE" }).then(loadData)}
                  aria-label="Delete notice"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* Maintenance */}
        <section className="bg-nest-surface border border-nest-line rounded-[18px] p-5 space-y-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Wrench className="w-4 h-4" />
            <span>Maintenance</span>
          </h2>
          <form onSubmit={addMaint} className="space-y-2">
            <input
              type="text"
              required
              placeholder="Task (e.g. Clean heat pump filter)"
              value={maintTitle}
              onChange={(e) => setMaintTitle(e.target.value)}
              className="w-full min-h-[40px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
            />
            <input
              type="date"
              value={maintDate}
              onChange={(e) => setMaintDate(e.target.value)}
              className="w-full min-h-[40px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
            />
            <button type="submit" className="w-full min-h-[40px] rounded-xl bg-nest-accent text-white text-sm font-semibold">
              Add maintenance
            </button>
          </form>
          <ul className="space-y-2">
            {maintenance.map((m) => (
              <li key={m.id} className="p-3 rounded-xl bg-nest-paper border border-nest-line flex justify-between items-center text-sm">
                <div>
                  <div className="font-medium">{m.title}</div>
                  <div className="text-xs text-nest-muted">Due {m.nextDueDate}</div>
                </div>
                <button
                  type="button"
                  onClick={() => fetch(`/api/v1/maintenance?id=${m.id}`, { method: "DELETE" }).then(loadData)}
                  aria-label="Delete maintenance"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* Private Budget */}
        <section className="bg-nest-surface border border-nest-line rounded-[18px] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Lock className="w-4 h-4" />
              <span>Budget (Private)</span>
            </h2>
            {canViewBudget ? <span className="text-sm font-bold">{totalSek} SEK</span> : null}
          </div>

          {!canViewBudget ? (
            <p className="text-sm text-nest-muted">
              Private budget is restricted to Adult and Admin household profiles.
            </p>
          ) : (
            <>
              <form onSubmit={addExpense} className="space-y-2">
                <input
                  type="text"
                  required
                  placeholder="Expense description..."
                  value={expDesc}
                  onChange={(e) => setExpDesc(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={expCat}
                    onChange={(e) => setExpCat(e.target.value)}
                    className="flex-1 min-h-[40px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
                  />
                  <input
                    type="number"
                    min={1}
                    value={expAmount}
                    onChange={(e) => setExpAmount(Number(e.target.value))}
                    className="w-24 min-h-[40px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
                  />
                </div>
                <button type="submit" className="w-full min-h-[40px] rounded-xl bg-nest-accent text-white text-sm font-semibold">
                  Log expense (SEK)
                </button>
              </form>
              <ul className="space-y-2">
                {expenses.map((ex) => (
                  <li key={ex.id} className="p-3 rounded-xl bg-nest-paper border border-nest-line flex justify-between items-center text-sm">
                    <div>
                      <div className="font-medium">{ex.description}</div>
                      <div className="text-xs text-nest-muted">{ex.category} · {ex.expenseDate}</div>
                    </div>
                    <span className="font-semibold">{ex.amountSek} SEK</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </AppShell>
  );
}
