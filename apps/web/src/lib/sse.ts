export interface HouseholdStreamEvent {
  type:
    | "task.created"
    | "task.updated"
    | "task.deleted"
    | "task.scheduled"
    | "task.unscheduled"
    | "calendar.created"
    | "calendar.updated"
    | "calendar.deleted"
    | "photo.created"
    | "photo.deleted"
    | "project.created"
    | "project.deleted"
    | "member.created"
    | "daily.updated"
    | "integration.updated"
    | "connected";
  householdId: string;
  version: number;
  entityId?: string;
  at: string;
}

type Listener = (event: HouseholdStreamEvent) => void;

const globalForSse = globalThis as unknown as {
  sseListeners?: Map<string, Set<Listener>>;
  sseVersion?: number;
};

const listeners = (globalForSse.sseListeners ??= new Map<string, Set<Listener>>());
if (typeof globalForSse.sseVersion !== "number") {
  globalForSse.sseVersion = 1;
}

export function subscribeHousehold(householdId: string, listener: Listener): () => void {
  let set = listeners.get(householdId);
  if (!set) {
    set = new Set<Listener>();
    listeners.set(householdId, set);
  }
  set.add(listener);

  return () => {
    set?.delete(listener);
    if (set && set.size === 0) {
      listeners.delete(householdId);
    }
  };
}

export function publishHouseholdEvent(
  householdId: string,
  type: HouseholdStreamEvent["type"],
  entityId?: string
): HouseholdStreamEvent {
  globalForSse.sseVersion = (globalForSse.sseVersion ?? 1) + 1;
  const event: HouseholdStreamEvent = {
    type,
    householdId,
    version: globalForSse.sseVersion,
    entityId,
    at: new Date().toISOString(),
  };

  const set = listeners.get(householdId);
  if (set) {
    for (const listener of set) {
      listener(event);
    }
  }
  return event;
}

export function currentStreamVersion(): number {
  return globalForSse.sseVersion ?? 1;
}
