import { describe, expect, it } from "vitest";
import { canViewPrivateRecords, hashPassword, verifyPassword } from "@/lib/auth";
import { getProviderCapability, parseIcsEvents } from "@/lib/integrations";
import { expandRecurringOccurrences } from "@/lib/recurrence";
import { publishHouseholdEvent, subscribeHousehold } from "@/lib/sse";
import {
  AssistantPromptSchema,
  AutomationRuleSchema,
  CreateCalendarEventSchema,
  CreateChoreSchema,
  CreateExpenseSchema,
  CreateMemberSchema,
  CreatePairCodeSchema,
  CreateProjectSchema,
  CreateRecipeSchema,
  CreateTaskSchema,
  FitnessSummarySchema,
  HealthConsentSchema,
  RedeemPairCodeSchema,
  SetupSchema,
} from "@/lib/validation";

describe("NestHub Phase 1 Foundation", () => {
  it("hashes and verifies passwords using scrypt", () => {
    const hash = hashPassword("super-secret-pass");
    expect(hash).toContain(":");
    expect(verifyPassword("super-secret-pass", hash)).toBe(true);
    expect(verifyPassword("wrong-pass", hash)).toBe(false);
  });

  it("enforces private record visibility by role", () => {
    const base = {
      householdId: "h1",
      householdName: "Home",
      householdTimezone: "Europe/Stockholm",
      userId: "u1",
      displayName: "Member",
    };

    expect(canViewPrivateRecords({ ...base, role: "ADMIN" })).toBe(true);
    expect(canViewPrivateRecords({ ...base, role: "ADULT" })).toBe(true);
    expect(canViewPrivateRecords({ ...base, role: "CHILD" })).toBe(false);
    expect(canViewPrivateRecords({ ...base, role: "SHARED_DISPLAY" })).toBe(false);
  });

  it("validates setup, task, and calendar schemas", () => {
    expect(
      SetupSchema.safeParse({
        householdName: "Andersson Home",
        displayName: "Anup",
        email: "anup@example.com",
        password: "strong-password-123",
      }).success
    ).toBe(true);

    expect(
      CreateTaskSchema.safeParse({
        title: "Buy groceries",
        priority: "HIGH",
        durationMin: 45,
      }).success
    ).toBe(true);

    expect(
      CreateCalendarEventSchema.safeParse({
        title: "Invalid range",
        startAt: "2026-12-29T15:00:00.000Z",
        endAt: "2026-12-29T14:00:00.000Z",
      }).success
    ).toBe(false);

    expect(
      CreateProjectSchema.safeParse({ name: "Kitchen Renovation", color: "#345e49" }).success
    ).toBe(true);

    expect(
      CreateMemberSchema.safeParse({
        displayName: "Leo",
        email: "leo@example.com",
        password: "child-pass-123",
        role: "CHILD",
      }).success
    ).toBe(true);
  });

  it("isolates SSE broadcasts by householdId", () => {
    const receivedA: string[] = [];
    const receivedB: string[] = [];

    const unsubA = subscribeHousehold("household-a", (ev) => receivedA.push(ev.type));
    const unsubB = subscribeHousehold("household-b", (ev) => receivedB.push(ev.type));

    publishHouseholdEvent("household-a", "task.created", "t1");

    expect(receivedA).toEqual(["task.created"]);
    expect(receivedB).toEqual([]);

    unsubA();
    unsubB();
  });

  it("expands weekly recurring events across Europe/Stockholm DST transition preserving wall-clock time", () => {
    // 2026-03-22 is CET (+01:00) -> 09:00 local = 08:00Z
    // 2026-03-29 is CEST (+02:00) -> 09:00 local = 07:00Z
    const occs = expandRecurringOccurrences({
      startAt: new Date("2026-03-22T08:00:00.000Z"),
      endAt: new Date("2026-03-22T09:00:00.000Z"),
      rrule: "WEEKLY",
      timezone: "Europe/Stockholm",
      rangeStart: new Date("2026-03-20T00:00:00.000Z"),
      rangeEnd: new Date("2026-04-05T23:59:59.000Z"),
    });

    expect(occs).toHaveLength(3);
    expect(occs[0].startAt.toISOString()).toBe("2026-03-22T08:00:00.000Z");
    expect(occs[1].startAt.toISOString()).toBe("2026-03-29T07:00:00.000Z");
    expect(occs[2].startAt.toISOString()).toBe("2026-04-05T07:00:00.000Z");
  });

  it("validates Phase 3 chore, recipe, and budget schemas", () => {
    expect(
      CreateChoreSchema.safeParse({ title: "Empty dishwasher", points: 15, frequency: "DAILY" })
        .success
    ).toBe(true);

    expect(
      CreateRecipeSchema.safeParse({
        title: "Pasta Pesto",
        ingredients: ["Pasta", "Pesto", "Parmesan"],
        servings: 4,
      }).success
    ).toBe(true);

    expect(
      CreateExpenseSchema.safeParse({
        category: "Groceries",
        description: "ICA Weekly",
        amountSek: 850,
        expenseDate: "2026-12-29",
      }).success
    ).toBe(true);
  });

  it("parses ICS VEVENTs and reports explicit disconnected status when live secrets are absent", () => {
    const ics = [
      "BEGIN:VCALENDAR",
      "BEGIN:VEVENT",
      "UID:ics-1",
      "SUMMARY:School Concert",
      "DTSTART:20261230T170000Z",
      "DTEND:20261230T183000Z",
      "LOCATION:Main Hall",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const parsed = parseIcsEvents(ics);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].externalId).toBe("ics-1");
    expect(parsed[0].title).toBe("School Concert");
    expect(parsed[0].location).toBe("Main Hall");

    expect(getProviderCapability("HOME_ASSISTANT", "MOCK").status).toBe("MOCK");
    expect(getProviderCapability("HOME_ASSISTANT", "LIVE").status).toBe("DISCONNECTED");
    expect(getProviderCapability("IMMICH", "LIVE").status).toBe("DISCONNECTED");
  });

  it("validates device pairing schemas", () => {
    expect(CreatePairCodeSchema.safeParse({ scope: "SHARED_DISPLAY" }).success).toBe(true);
    expect(
      RedeemPairCodeSchema.safeParse({
        code: "AB12CD",
        deviceName: "Kitchen Portal 2",
        kind: "DISPLAY",
      }).success
    ).toBe(true);
  });

  it("validates Phase 6 fitness consent, automation, and assistant schemas", () => {
    expect(
      HealthConsentSchema.safeParse({ provider: "HEALTH_CONNECT", shareSummary: true }).success
    ).toBe(true);
    expect(
      FitnessSummarySchema.safeParse({
        summaryDate: "2026-12-29",
        steps: 8200,
        activeMin: 45,
        source: "MANUAL",
      }).success
    ).toBe(true);
    expect(
      AutomationRuleSchema.safeParse({
        name: "Night dim",
        trigger: "QUIET_HOURS",
        action: "DIM_AMBIENT",
        quietStart: "22:00",
        quietEnd: "07:00",
      }).success
    ).toBe(true);
    expect(
      AssistantPromptSchema.safeParse({ prompt: "Add milk to shopping list" }).success
    ).toBe(true);
  });
});
