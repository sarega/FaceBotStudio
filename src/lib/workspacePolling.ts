// Poll only while the relevant workspace is visible. Schedule after completion,
// not at fixed intervals, so slow requests cannot create a backlog.
export type WorkspacePollTask = "messages" | "registrations" | "registrationChats" | "checkinSessions";
export function workspacePollTasks(tab: string): WorkspacePollTask[] {
  switch (tab) {
    case "logs": return ["messages"];
    case "registrations": return ["registrations", "registrationChats"];
    case "checkin": return ["registrations", "checkinSessions"];
    case "event": return ["registrations"];
    default: return [];
  }
}

export interface PollEnvironment {
  visible: () => boolean;
  schedule: (fn: () => void, delay: number) => ReturnType<typeof setTimeout>;
  cancel: (id: ReturnType<typeof setTimeout>) => void;
  subscribe: (fn: () => void) => () => void;
}
export function startWorkspacePolling(
  run: () => Promise<unknown>, interval: number,
  options: { immediate?: boolean; background?: boolean; environment?: PollEnvironment } = {},
) {
  const env = options.environment ?? {
    visible: () => document.visibilityState === "visible",
    schedule: (fn, delay) => setTimeout(fn, delay),
    cancel: id => clearTimeout(id),
    subscribe: fn => {
      document.addEventListener("visibilitychange", fn);
      return () => document.removeEventListener("visibilitychange", fn);
    },
  };
  let stopped = false;
  let running = false;
  let pending = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const canRun = () => !stopped && (options.background || env.visible());
  const clear = () => {
    if (timer !== undefined) {
      env.cancel(timer);
      timer = undefined;
    }
  };
  const schedule = () => {
    clear();
    if (canRun() && !running) {
      timer = env.schedule(() => {
        timer = undefined;
        void tick();
      }, interval);
    }
  };
  async function tick() {
    clear();
    if (!canRun()) return;
    if (running) {
      pending = true;
      return;
    }
    running = true;
    try {
      await run();
    } catch (error) {
      console.error("Workspace refresh failed", error);
    } finally {
      running = false;
      const catchUp = pending && canRun();
      pending = false;
      if (catchUp) void tick();
      else schedule();
    }
  }
  const unsubscribe = env.subscribe(() => {
    if (!canRun()) {
      clear();
      pending = false;
    } else if (!options.background) {
      void tick();
    }
  });
  if (options.immediate !== false) void tick();
  else schedule();
  return Object.assign(() => {
    stopped = true;
    clear();
    unsubscribe();
  }, { refresh: () => void tick() });
}

// Deduplicate ongoing fetches within an authenticated workspace. Never cache
// response bodies or mutations; cached timestamps are for refresh scheduling.
export function createRefreshGate(now = Date.now) {
  const pending = new Map<string, Promise<unknown>>();
  const last = new Map<string, number>();
  return {
    run(key: string, task: () => Promise<unknown>, minAge = 0): Promise<unknown> {
      const existing = pending.get(key);
      if (existing) return existing;
      const timestamp = last.get(key);
      if (timestamp !== undefined && now() - timestamp < minAge) return Promise.resolve();
      const promise = Promise.resolve().then(task).then(result => {
        if (result !== null) last.set(key, now());
        return result;
      }).finally(() => { if (pending.get(key) === promise) pending.delete(key); });
      pending.set(key, promise);
      return promise;
    },
  };
}
