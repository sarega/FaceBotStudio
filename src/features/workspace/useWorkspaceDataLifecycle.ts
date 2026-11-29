import { useEffect, useRef } from "react";
import { createRefreshGate, startWorkspacePolling, workspacePollTasks } from "../../lib/workspacePolling";
import type { AppTab } from "./session";

type Read = () => Promise<unknown>;

export function useWorkspaceDataLifecycle({
  enabled, pollingEnabled, tab, gate, setLoading, permissions, reads,
}: {
  enabled: boolean;
  pollingEnabled: boolean;
  tab: AppTab;
  gate: ReturnType<typeof createRefreshGate>;
  setLoading: (value: boolean) => void;
  permissions: {
    logs: boolean;
    roster: boolean;
    knowledge: boolean;
    test: boolean;
    settings: boolean;
    checkin: boolean;
  };
  reads: {
    channels: Read;
    settings: Read;
    messages: Read;
    roster: (preserveLoaded: boolean) => Promise<unknown>;
    registrationChats: Read;
    checkin: Read;
    documents: Read;
    models: Read;
    emailStatus: Read;
    inbox: Read;
    selectedSender: () => string;
    inboxThread: (sender: string) => Promise<unknown>;
  };
}) {
  const { logs, roster, knowledge, test, settings, checkin } = permissions;
  const latest = useRef({ gate, reads });
  latest.current = { gate, reads };

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setLoading(true);
    const { reads: handlers } = latest.current;
    void Promise.all([
      handlers.channels(),
      handlers.settings(),
      logs && gate.run("messages", handlers.messages),
      roster && gate.run("registrations", () => handlers.roster(false)),
      knowledge && gate.run("documents", handlers.documents),
      test && handlers.models(),
      settings && handlers.emailStatus(),
    ]).catch(error => {
      if (!cancelled) console.error("Workspace initialization failed", error);
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [enabled, gate, setLoading, logs, roster, knowledge, test, settings]);

  useEffect(() => {
    if (!pollingEnabled) return;
    const tasks = workspacePollTasks(tab);
    if (!tasks.length) return;
    return startWorkspacePolling(async () => {
      if (latest.current.gate !== gate) return;
      const { reads: handlers } = latest.current;
      await Promise.all(tasks.map(task => {
        switch (task) {
          case "messages": return logs && gate.run(task, handlers.messages, 8000);
          case "registrations": return roster && gate.run(task, () => handlers.roster(true), 8000);
          case "registrationChats": return roster && gate.run(task, handlers.registrationChats, 8000);
          case "checkinSessions": return checkin && gate.run(task, handlers.checkin, 8000);
        }
      }));
    }, 15_000);
  }, [pollingEnabled, tab, gate, logs, roster, checkin]);

  useEffect(() => {
    if (pollingEnabled && tab === "design" && knowledge) {
      void gate.run("documents", latest.current.reads.documents, 60_000);
    }
  }, [pollingEnabled, tab, gate, knowledge]);

  useEffect(() => {
    if (!pollingEnabled || tab !== "inbox" || !logs) return;
    return startWorkspacePolling(async () => {
      if (latest.current.gate !== gate) return;
      const { reads: handlers } = latest.current;
      const sender = handlers.selectedSender();
      await Promise.all([
        gate.run("inbox", handlers.inbox),
        sender && gate.run(`inbox:${sender}`, () => handlers.inboxThread(sender)),
      ]);
    }, 10_000);
  }, [pollingEnabled, tab, gate, logs]);
}
