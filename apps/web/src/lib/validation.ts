import { z } from "zod";

export const SetupSchema = z.object({
  householdName: z.string().trim().min(1).max(80),
  timezone: z.string().trim().min(1).max(64).default("Europe/Stockholm"),
  displayName: z.string().trim().min(1).max(60),
  email: z.string().trim().email().max(120),
  password: z.string().min(8).max(128),
});

export const LoginSchema = z.object({
  email: z.string().trim().email().max(120),
  password: z.string().min(1).max(128),
});

export const CreateTaskSchema = z.object({
  title: z.string().trim().min(1).max(200),
  notes: z.string().trim().max(2000).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).default("MEDIUM"),
  durationMin: z.number().int().min(5).max(720).default(30),
  assigneeId: z.string().uuid().nullable().optional(),
  projectId: z.string().uuid().nullable().optional(),
  dueAt: z.string().datetime().nullable().optional(),
  isPrivate: z.boolean().default(false),
  scheduledAt: z.string().datetime().nullable().optional(),
  timezone: z.string().trim().min(1).max(64).optional(),
});

export const UpdateTaskSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
  status: z.enum(["TODO", "IN_PROGRESS", "DONE"]).optional(),
  durationMin: z.number().int().min(5).max(720).optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  projectId: z.string().uuid().nullable().optional(),
  dueAt: z.string().datetime().nullable().optional(),
  isPrivate: z.boolean().optional(),
});

export const ScheduleTaskSchema = z.object({
  scheduledAt: z.string().datetime(),
  durationMin: z.number().int().min(5).max(720).default(30),
  timezone: z.string().trim().min(1).max(64).default("Europe/Stockholm"),
  assigneeId: z.string().uuid().nullable().optional(),
});

export const CreateCalendarEventSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(2000).optional(),
    location: z.string().trim().max(200).optional(),
    startAt: z.string().datetime(),
    endAt: z.string().datetime(),
    allDay: z.boolean().default(false),
    timezone: z.string().trim().min(1).max(64).default("Europe/Stockholm"),
    rrule: z.enum(["DAILY", "WEEKLY", "MONTHLY"]).nullable().optional(),
    color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).default("#345e49"),
    isPrivate: z.boolean().default(false),
  })
  .refine((data) => new Date(data.endAt).getTime() >= new Date(data.startAt).getTime(), {
    message: "endAt must be greater than or equal to startAt",
    path: ["endAt"],
  });

export const UpdateCalendarEventSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  location: z.string().trim().max(200).nullable().optional(),
  startAt: z.string().datetime().optional(),
  endAt: z.string().datetime().optional(),
  allDay: z.boolean().optional(),
  timezone: z.string().trim().min(1).max(64).optional(),
  rrule: z.enum(["DAILY", "WEEKLY", "MONTHLY"]).nullable().optional(),
  color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  isPrivate: z.boolean().optional(),
});

export const CreateProjectSchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500).optional(),
  color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).default("#345e49"),
});

export const CreateMemberSchema = z.object({
  displayName: z.string().trim().min(1).max(60),
  email: z.string().trim().email().max(120),
  password: z.string().min(8).max(128),
  role: z.enum(["ADMIN", "ADULT", "CHILD"]).default("ADULT"),
  avatarColor: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).default("#345e49"),
});

export const CreateChoreSchema = z.object({
  title: z.string().trim().min(1).max(120),
  points: z.number().int().min(1).max(500).default(10),
  frequency: z.enum(["DAILY", "WEEKLY"]).default("DAILY"),
  assigneeId: z.string().uuid().nullable().optional(),
});

export const CompleteChoreSchema = z.object({
  occurrenceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const CreateRoutineSchema = z.object({
  title: z.string().trim().min(1).max(120),
  timeOfDay: z.enum(["MORNING", "EVENING", "CUSTOM"]).default("MORNING"),
  steps: z.array(z.string().trim().min(1).max(120)).min(1).max(20),
});

export const CreateRecipeSchema = z.object({
  title: z.string().trim().min(1).max(120),
  ingredients: z.array(z.string().trim().min(1).max(120)).min(1).max(40),
  servings: z.number().int().min(1).max(20).default(4),
});

export const UpsertMealSchema = z.object({
  mealDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  slot: z.enum(["BREAKFAST", "LUNCH", "DINNER"]).default("DINNER"),
  title: z.string().trim().min(1).max(120),
  recipeId: z.string().uuid().nullable().optional(),
});

export const CreateShoppingItemSchema = z.object({
  name: z.string().trim().min(1).max(120),
  category: z.string().trim().min(1).max(60).default("Groceries"),
  quantity: z.string().trim().min(1).max(40).default("1"),
});

export const CreateNoticeSchema = z.object({
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().min(1).max(2000),
  pinned: z.boolean().default(false),
});

export const CreateMaintenanceSchema = z.object({
  title: z.string().trim().min(1).max(120),
  intervalDays: z.number().int().min(1).max(3650).default(90),
  nextDueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notes: z.string().trim().max(500).optional(),
});

export const CreateExpenseSchema = z.object({
  category: z.string().trim().min(1).max(60),
  description: z.string().trim().min(1).max(160),
  amountSek: z.number().int().min(1).max(10_000_000),
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const CreateIntegrationSchema = z.object({
  provider: z.enum([
    "ICS_CALENDAR",
    "GOOGLE_CALENDAR",
    "CALDAV",
    "OUTLOOK",
    "WEATHER",
    "TRANSIT",
    "IMMICH",
    "HOME_ASSISTANT",
  ]),
  label: z.string().trim().min(1).max(80),
  mode: z.enum(["LIVE", "MOCK"]).default("MOCK"),
  config: z.record(z.string(), z.string()).default({}),
});

export const CreatePairCodeSchema = z.object({
  scope: z.enum(["SHARED_DISPLAY", "PERSONAL"]).default("SHARED_DISPLAY"),
});

export const RedeemPairCodeSchema = z.object({
  code: z.string().trim().min(4).max(16),
  deviceName: z.string().trim().min(1).max(80),
  kind: z.enum(["DISPLAY", "TABLET", "PHONE", "DESKTOP"]).default("DISPLAY"),
});

export const HealthConsentSchema = z.object({
  provider: z.enum(["HEALTH_CONNECT", "SAMSUNG_HEALTH", "GARMIN", "SUUNTO", "MANUAL"]),
  shareSummary: z.boolean(),
});

export const FitnessSummarySchema = z.object({
  summaryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  steps: z.number().int().min(0).max(200_000),
  activeMin: z.number().int().min(0).max(1440),
  source: z.enum(["HEALTH_CONNECT", "SAMSUNG_HEALTH", "GARMIN", "SUUNTO", "MANUAL"]).default("MANUAL"),
});

export const AutomationRuleSchema = z.object({
  name: z.string().trim().min(1).max(120),
  trigger: z.enum(["TIME", "TASK_COMPLETED", "QUIET_HOURS"]),
  action: z.enum(["NOTIFY", "DIM_AMBIENT", "ADD_TASK"]),
  enabled: z.boolean().default(true),
  quietStart: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  quietEnd: z.string().regex(/^\d{2}:\d{2}$/).optional(),
});

export const AssistantPromptSchema = z.object({
  prompt: z.string().trim().min(1).max(500),
});
