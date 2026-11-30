import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from "react";
import { Grip, Minus, MonitorCog } from "lucide-react";

export type AdminAgentWindowMode = "docked" | "floating" | "minimized";

type Bounds = { x: number; y: number; width: number; height: number };
type Gesture = { id: number; x: number; y: number; bounds: Bounds };
type Position = Pick<Bounds, "x" | "y">;
type LauncherDrag = { id: number; pointer: Position; bounds: DOMRect; position: Position | null };
const STORAGE_KEY = "meetrix-admin-agent-window";
const LAUNCHER_STORAGE_KEY = "jad108-admin-agent-launcher";
const MARGIN = 8;
const DRAG_THRESHOLD = 6;

function arrowOffset(event: KeyboardEvent<HTMLButtonElement>) {
  const step = event.shiftKey ? 40 : 12;
  const offsets: Record<string, [number, number]> = {
    ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step],
  };
  return Object.hasOwn(offsets, event.key) ? offsets[event.key] : null;
}

function constrainLauncher(position: Position, { width, height }: Pick<DOMRect, "width" | "height">): Position {
  return {
    x: Math.max(MARGIN, Math.min(position.x, window.innerWidth - width - MARGIN)),
    y: Math.max(MARGIN, Math.min(position.y, window.innerHeight - height - MARGIN)),
  };
}

function readLauncherPosition(): Position | null {
  try {
    const saved = JSON.parse(localStorage.getItem(LAUNCHER_STORAGE_KEY) || "null");
    return Number.isFinite(saved?.x) && Number.isFinite(saved?.y) ? saved : null;
  } catch {
    return null;
  }
}

function AdminAgentLauncher({ buttonRef, busy, hidden, thai, onOpen }: {
  buttonRef: RefObject<HTMLButtonElement | null>;
  busy: boolean;
  hidden: boolean;
  thai: boolean;
  onOpen: () => void;
}) {
  const [position, setPosition] = useState(readLauncherPosition);
  const drag = useRef<LauncherDrag | null>(null);
  const didDrag = useRef(false);

  useLayoutEffect(() => {
    if (hidden) return;
    const clamp = () => {
      const button = buttonRef.current;
      if (!button) return;
      const bounds = button.getBoundingClientRect();
      setPosition(current => {
        if (!current) return null;
        const next = constrainLauncher(current, bounds);
        return current.x === next.x && current.y === next.y ? current : next;
      });
    };
    clamp();
    window.addEventListener("resize", clamp);
    return () => window.removeEventListener("resize", clamp);
  }, [buttonRef, busy, hidden]);

  const rememberPosition = (next: Position) => {
    setPosition(next);
    try {
      localStorage.setItem(LAUNCHER_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Keep the new position for this session when storage is unavailable.
    }
  };

  const getDragPosition = (event: PointerEvent<HTMLButtonElement>) => {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return null;
    const dx = event.clientX - start.pointer.x;
    const dy = event.clientY - start.pointer.y;
    if (!didDrag.current && Math.hypot(dx, dy) < DRAG_THRESHOLD) return null;
    didDrag.current = true;
    return constrainLauncher({ x: start.bounds.x + dx, y: start.bounds.y + dy }, start.bounds);
  };

  return (
    <button ref={buttonRef} type="button" hidden={hidden}
      aria-label={thai ? "เปิดหน้าต่าง Admin Agent" : "Open Admin Agent"}
      aria-expanded={false}
      aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
      title={thai ? "คลิกเพื่อเปิด ลากหรือใช้ปุ่มลูกศรเพื่อย้าย" : "Click to open, drag or use arrow keys to move"}
      style={{ display: hidden ? "none" : undefined, left: position?.x, top: position?.y }}
      onPointerDown={event => {
        if (!event.isPrimary || event.button !== 0) return;
        didDrag.current = false;
        drag.current = {
          id: event.pointerId,
          pointer: { x: event.clientX, y: event.clientY },
          bounds: event.currentTarget.getBoundingClientRect(),
          position,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        const next = getDragPosition(event);
        if (next) setPosition(next);
      }}
      onPointerUp={event => {
        if (drag.current?.id !== event.pointerId) return;
        const next = getDragPosition(event);
        drag.current = null;
        if (next) rememberPosition(next);
      }}
      onLostPointerCapture={event => {
        const start = drag.current;
        if (start?.id !== event.pointerId) return;
        drag.current = null;
        setPosition(start.position ? constrainLauncher(start.position, start.bounds) : null);
      }}
      onKeyDown={event => {
        const direction = arrowOffset(event);
        if (!direction) return;
        event.preventDefault();
        const bounds = event.currentTarget.getBoundingClientRect();
        rememberPosition(constrainLauncher({ x: bounds.x + direction[0], y: bounds.y + direction[1] }, bounds));
      }}
      onClick={event => {
        if (event.detail === 0 || !didDrag.current) onOpen();
      }}
      className={`fixed z-40 inline-flex w-max cursor-grab touch-none select-none items-center gap-2 rounded-full bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white shadow-lg hover:bg-violet-800 active:cursor-grabbing ${position ? "" : "bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-3 sm:right-6"}`}>
      <MonitorCog aria-hidden="true" className="h-4 w-4" />
      Admin Agent
      {busy && <span role="status" aria-label={thai ? "กำลังทำงาน" : "Working"} className="h-2 w-2 animate-pulse rounded-full bg-white" />}
    </button>
  );
}

function constrain(bounds: Bounds): Bounds {
  const maxWidth = Math.max(1, window.innerWidth - MARGIN * 2);
  const maxHeight = Math.max(1, window.innerHeight - MARGIN * 2);
  const width = Math.max(Math.min(380, maxWidth), Math.min(bounds.width, maxWidth));
  const height = Math.max(Math.min(360, maxHeight), Math.min(bounds.height, maxHeight));
  return {
    x: Math.max(MARGIN, Math.min(bounds.x, window.innerWidth - width - MARGIN)),
    y: Math.max(MARGIN, Math.min(bounds.y, window.innerHeight - height - MARGIN)),
    width,
    height,
  };
}

function initialBounds(): Bounds {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") as Bounds | null;
    if (saved && [saved.x, saved.y, saved.width, saved.height].every(Number.isFinite)) return constrain(saved);
  } catch {
    // Window placement also works without browser storage.
  }
  return constrain({ x: window.innerWidth - 590, y: window.innerHeight - 685, width: 566, height: 610 });
}

function remember(bounds: Bounds) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bounds));
  } catch {
    // Window placement also works without browser storage.
  }
}

export function FloatingAdminAgent({
  mode, busy, language, onModeChange, children,
}: {
  mode: AdminAgentWindowMode;
  busy: boolean;
  language: "th" | "en";
  onModeChange: (mode: AdminAgentWindowMode) => void;
  children: ReactNode;
}) {
  const [bounds, setBounds] = useState(initialBounds);
  const gesture = useRef<Gesture | null>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const moveHandle = useRef<HTMLButtonElement>(null);
  const floating = mode === "floating";
  const thai = language === "th";
  const moveLabel = thai ? "ย้ายหน้าต่าง Admin Agent" : "Move Admin Agent window";
  const resizeLabel = thai ? "ปรับขนาดหน้าต่าง Admin Agent" : "Resize Admin Agent window";
  const minimizeLabel = thai ? "ย่อหน้าต่าง Admin Agent" : "Minimize Admin Agent";

  useEffect(() => {
    const onResize = () => setBounds(current => constrain(current));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (mode === "minimized") launcher.current?.focus({ preventScroll: true });
    if (mode === "floating") moveHandle.current?.focus({ preventScroll: true });
  }, [mode]);

  const resolve = (start: Bounds, dx: number, dy: number, resize: boolean) => constrain(resize ? {
    ...start,
    width: Math.min(start.width + dx, window.innerWidth - start.x - MARGIN),
    height: Math.min(start.height + dy, window.innerHeight - start.y - MARGIN),
  } : { ...start, x: start.x + dx, y: start.y + dy });

  const pointerHandlers = (resize: boolean) => ({
    onPointerDown(event: PointerEvent<HTMLButtonElement>) {
      if (!event.isPrimary || event.button !== 0) return;
      event.currentTarget.focus({ preventScroll: true });
      event.currentTarget.setPointerCapture(event.pointerId);
      gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, bounds };
    },
    onPointerMove(event: PointerEvent<HTMLButtonElement>) {
      const start = gesture.current;
      if (!start || start.id !== event.pointerId) return;
      setBounds(resolve(start.bounds, event.clientX - start.x, event.clientY - start.y, resize));
    },
    onPointerUp(event: PointerEvent<HTMLButtonElement>) {
      const start = gesture.current;
      if (!start || start.id !== event.pointerId) return;
      const next = resolve(start.bounds, event.clientX - start.x, event.clientY - start.y, resize);
      setBounds(next);
      remember(next);
      gesture.current = null;
    },
    onLostPointerCapture() {
      gesture.current = null;
    },
    onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
      const offset = arrowOffset(event);
      if (!offset) return;
      event.preventDefault();
      const next = resolve(bounds, ...offset, resize);
      setBounds(next);
      remember(next);
    },
  });

  return <>
    <AdminAgentLauncher buttonRef={launcher} busy={busy} hidden={floating} thai={thai} onOpen={() => onModeChange("floating")} />
    {mode !== "docked" && <section aria-label="Admin Agent" hidden={!floating}
      style={{ width: bounds.width, height: bounds.height, left: bounds.x, top: bounds.y, display: floating ? "flex" : "none" }}
      className="app-overlay-surface fixed z-40 min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-300 shadow-2xl">
      <header className="agent-console-header flex shrink-0 items-center border-b border-slate-200 px-1.5 py-1">
        <button type="button" ref={moveHandle} aria-label={moveLabel} title={moveLabel} {...pointerHandlers(false)}
          className="flex h-9 min-w-0 flex-1 cursor-move touch-none select-none items-center gap-2 rounded-lg px-2 text-start text-sm font-semibold">
          <Grip className="h-4 w-4 shrink-0 text-violet-500" />
          <span className="truncate">Admin Agent</span>
        </button>
        <button type="button" aria-label={minimizeLabel} title={minimizeLabel} onClick={() => onModeChange("minimized")}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg hover:bg-violet-500/10">
          <Minus className="h-4 w-4" />
        </button>
      </header>
      <div className="min-h-0 min-w-0 flex-1">{children}</div>
      <button type="button" aria-label={resizeLabel} title={resizeLabel} {...pointerHandlers(true)}
        className="absolute bottom-0 right-0 flex h-6 w-6 cursor-nwse-resize touch-none items-end justify-end rounded-br-2xl p-1 hover:text-violet-500">
        <Grip className="h-3.5 w-3.5" />
      </button>
    </section>}
  </>;
}
