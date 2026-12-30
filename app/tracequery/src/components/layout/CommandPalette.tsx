import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  BarChart3,
  Cpu,
  Layers,
  Moon,
  Search,
  ShieldAlert,
  Sparkles,
  Sun,
} from "lucide-react";
import { QUICK_SETTLE } from "../../design/motion";
import { STARTER_PRESETS } from "../../data/demoPresets";
import { MODELS } from "../../data/taxonomy";
import { useTraceQueryStore } from "../../store/useTraceQueryStore";

interface CmdItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: typeof Sparkles;
  run: () => void;
}

export function CommandPalette() {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    setActiveView,
    setSelectedModelId,
    runPreset,
    injectBatch,
    toggleTheme,
    theme,
    rightPanelOpen,
    setRightPanelOpen,
  } = useTraceQueryStore();

  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery("");
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [commandPaletteOpen]);

  const items = useMemo<CmdItem[]>(() => {
    const nav: CmdItem[] = [
      { id: "v-inspect", group: "Navigate", label: "Go to Inspect", icon: Sparkles, run: () => setActiveView("inspect") },
      { id: "v-agents", group: "Navigate", label: "Go to Live Agents", icon: Activity, run: () => setActiveView("agents") },
      { id: "v-review", group: "Navigate", label: "Go to Review Queue", icon: ShieldAlert, run: () => setActiveView("review") },
      { id: "v-bench", group: "Navigate", label: "Go to Benchmarks", icon: BarChart3, run: () => setActiveView("benchmarks") },
    ];
    const demos: CmdItem[] = STARTER_PRESETS.map((p) => ({
      id: `d-${p.id}`,
      group: "Run Demo",
      label: p.chipTitle,
      hint: p.chipSubtitle,
      icon: Layers,
      run: () => void runPreset(p),
    }));
    const models: CmdItem[] = MODELS.map((m) => ({
      id: `m-${m.id}`,
      group: "Switch Model",
      label: m.label,
      hint: m.tileBadge,
      icon: Cpu,
      run: () => setSelectedModelId(m.id),
    }));
    const actions: CmdItem[] = [
      { id: "a-batch8", group: "Actions", label: "Inject batch of 8 mixed boards", icon: Layers, run: () => void injectBatch(8) },
      { id: "a-panel", group: "Actions", label: rightPanelOpen ? "Hide Live Agent panel" : "Show Live Agent panel", icon: Activity, run: () => setRightPanelOpen(!rightPanelOpen) },
      { id: "a-theme", group: "Actions", label: `Switch to ${theme === "light" ? "Dark" : "Light"} theme`, icon: theme === "light" ? Moon : Sun, run: toggleTheme },
    ];
    return [...nav, ...demos, ...actions, ...models];
  }, [setActiveView, runPreset, setSelectedModelId, injectBatch, rightPanelOpen, setRightPanelOpen, theme, toggleTheme]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (it) =>
        it.label.toLowerCase().includes(q) ||
        it.group.toLowerCase().includes(q) ||
        (it.hint ?? "").toLowerCase().includes(q)
    );
  }, [items, query]);

  return (
    <AnimatePresence>
      {commandPaletteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]"
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="absolute inset-0"
            style={{ backgroundColor: "var(--scrim)" }}
            onClick={() => setCommandPaletteOpen(false)}
          />
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={QUICK_SETTLE}
            className="relative z-10 w-full max-w-[560px] overflow-hidden rounded-[24px]"
            style={{
              backgroundColor: "var(--surface-container-low)",
              boxShadow: "var(--shadow-popover)",
              border: "1px solid var(--outline-variant)",
            }}
          >
            <div
              className="flex items-center gap-3 px-4 py-3.5"
              style={{ borderBottom: "1px solid var(--outline-variant)" }}
            >
              <Search size={18} strokeWidth={1.75} style={{ color: "var(--on-surface-variant)" }} />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to a view, run a demo board, or switch model…"
                className="flex-1 bg-transparent text-[14.5px] outline-none placeholder:text-[var(--on-surface-variant)]"
                style={{ color: "var(--on-surface)" }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && filtered.length > 0) {
                    e.preventDefault();
                    filtered[0].run();
                    setCommandPaletteOpen(false);
                  }
                }}
              />
              <kbd
                className="rounded-md px-2 py-0.5 font-mono text-[11px]"
                style={{
                  backgroundColor: "var(--surface-container)",
                  color: "var(--on-surface-variant)",
                }}
              >
                Esc
              </kbd>
            </div>

            <div className="max-h-[380px] overflow-y-auto tq-scroll p-2">
              {filtered.length === 0 ? (
                <div
                  className="px-4 py-8 text-center text-[13.5px]"
                  style={{ color: "var(--on-surface-variant)" }}
                >
                  No matching commands.
                </div>
              ) : (
                filtered.map((it) => {
                  const Icon = it.icon;
                  return (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => {
                        it.run();
                        setCommandPaletteOpen(false);
                      }}
                      className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-[var(--surface-container)] cursor-pointer"
                    >
                      <Icon
                        size={16}
                        strokeWidth={1.75}
                        style={{ color: "var(--on-surface-variant)" }}
                        className="shrink-0"
                      />
                      <span className="flex-1 text-[13.5px] font-medium truncate">{it.label}</span>
                      {it.hint && (
                        <span
                          className="text-[11.5px] truncate max-w-[160px]"
                          style={{ color: "var(--on-surface-variant)" }}
                        >
                          {it.hint}
                        </span>
                      )}
                      <span
                        className="rounded-full px-2 py-0.5 text-[10.5px] font-medium shrink-0"
                        style={{
                          backgroundColor: "var(--surface-container)",
                          color: "var(--on-surface-variant)",
                        }}
                      >
                        {it.group}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
