import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Activity, Check, ChevronDown, Info, Menu } from "lucide-react";
import { QUICK_SETTLE } from "../../design/motion";
import { MODELS } from "../../data/taxonomy";
import { useTraceQueryStore } from "../../store/useTraceQueryStore";

export function TopBar() {
  const {
    activeView,
    setActiveView,
    selectedModelId,
    setSelectedModelId,
    setMobileRailOpen,
    rightPanelOpen,
    setRightPanelOpen,
    records,
    apiMode,
    pushToast,
  } = useTraceQueryStore();

  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentModel = MODELS.find((m) => m.id === selectedModelId) ?? MODELS[0];
  const activeCount = records.filter((r) => r.outcome === "running").length;
  const retryingCount = records.filter((r) =>
    r.steps.some((s) => s.status === "retrying")
  ).length;
  const escalatedCount = records.filter((r) => r.outcome === "escalated").length;

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    if (menuOpen) document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [menuOpen]);

  return (
    <header
      className="sticky top-0 z-30 flex h-[56px] shrink-0 items-center justify-between px-4 md:px-6 backdrop-blur-md"
      style={{ backgroundColor: "var(--backdrop-tint)" }}
    >
      {/* Left: Mobile menu + Model Selector */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          aria-label="Open navigation menu"
          onClick={() => setMobileRailOpen(true)}
          className="flex lg:hidden h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-[var(--surface-container)] cursor-pointer"
          style={{ color: "var(--on-surface)" }}
        >
          <Menu size={19} strokeWidth={1.75} />
        </button>

        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
            className="flex h-10 items-center gap-2 rounded-full px-3.5 text-[13.5px] font-medium transition-colors hover:bg-[var(--surface-container-high)] cursor-pointer"
            style={{
              backgroundColor: "var(--surface-container)",
              color: "var(--on-surface)",
            }}
          >
            <span className="truncate max-w-[170px] sm:max-w-none">{currentModel.label}</span>
            <span
              className="hidden sm:inline-block text-[11px] font-normal px-2 py-0.5 rounded-full"
              style={{
                backgroundColor: "var(--surface-container-high)",
                color: "var(--on-surface-variant)",
              }}
            >
              {currentModel.tileBadge}
            </span>
            <ChevronDown
              size={15}
              strokeWidth={1.75}
              className={`transition-transform duration-150 ${menuOpen ? "rotate-180" : ""}`}
              style={{ color: "var(--on-surface-variant)" }}
            />
          </button>

          <AnimatePresence>
            {menuOpen && (
              <motion.div
                role="listbox"
                aria-label="Select inspection model"
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.98 }}
                transition={QUICK_SETTLE}
                className="absolute left-0 top-12 z-40 w-[300px] sm:w-[340px] rounded-[20px] p-1.5"
                style={{
                  backgroundColor: "var(--surface-container-low)",
                  boxShadow: "var(--shadow-popover)",
                  border: "1px solid var(--outline-variant)",
                }}
              >
                <div
                  className="px-3 py-2 text-[11px] font-medium uppercase tracking-[0.06em]"
                  style={{ color: "var(--on-surface-variant)" }}
                >
                  Exact-Parity LoRA Checkpoints
                </div>
                {MODELS.map((m) => {
                  const selected = m.id === selectedModelId;
                  return (
                    <button
                      key={m.id}
                      role="option"
                      aria-selected={selected}
                      type="button"
                      onClick={() => {
                        setSelectedModelId(m.id);
                        setMenuOpen(false);
                      }}
                      className="flex w-full items-start gap-2.5 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-[var(--surface-container)] cursor-pointer"
                    >
                      <div className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center">
                        {selected && (
                          <Check size={15} strokeWidth={2.2} style={{ color: "var(--on-surface)" }} />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13.5px] font-medium truncate">{m.label}</span>
                          <span
                            className="font-mono text-[11px] tabular-nums shrink-0"
                            style={{ color: "var(--on-surface-variant)" }}
                          >
                            T2 {m.t2Macro21.toFixed(3)}
                          </span>
                        </div>
                        <div
                          className="text-[11.5px] mt-0.5"
                          style={{ color: "var(--on-surface-variant)" }}
                        >
                          {m.tileBadge} · {m.trainableParams} · Ep {m.bestEpoch}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Right: Live Activity Pill + Oversight Info */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            if (activeView === "inspect") setRightPanelOpen(!rightPanelOpen);
            else setActiveView("agents");
          }}
          aria-expanded={activeView === "inspect" ? rightPanelOpen : activeView === "agents"}
          aria-label="Toggle live agent distribution panel"
          className="flex h-10 items-center gap-2 rounded-full px-3.5 text-[12.5px] font-medium transition-colors hover:bg-[var(--surface-container-high)] cursor-pointer tabular-nums"
          style={{
            backgroundColor: rightPanelOpen
              ? "var(--surface-container-high)"
              : "var(--surface-container)",
            color: "var(--on-surface)",
          }}
        >
          <span
            className={`h-2 w-2 rounded-full shrink-0 ${activeCount > 0 ? "tq-breathe" : ""}`}
            style={{
              backgroundColor:
                retryingCount > 0
                  ? "var(--status-run-fg)"
                  : activeCount > 0
                    ? "var(--accent-subtle)"
                    : escalatedCount > 0
                      ? "var(--status-escalate-fg)"
                      : "var(--status-clean-fg)",
            }}
            aria-hidden="true"
          />
          <Activity size={14} strokeWidth={1.75} className="hidden sm:inline" aria-hidden="true" />
          <span className="whitespace-nowrap">
            {activeCount > 0
              ? `${activeCount} active${retryingCount > 0 ? ` · ${retryingCount} retrying` : ""}`
              : escalatedCount > 0
                ? `${escalatedCount} escalated`
                : "Live Agents"}
          </span>
        </button>

        <button
          type="button"
          aria-label="Oversight and telemetry notice"
          onClick={() =>
            pushToast(
              apiMode === "demo"
                ? "Demo Mode active — telemetry & latencies are simulated. Escalated boards require human sign-off."
                : "Live FastAPI mode active. Escalated boards require qualified human sign-off.",
              "info"
            )
          }
          className="hidden sm:flex h-9 w-9 items-center justify-center rounded-full transition-colors hover:bg-[var(--surface-container)] cursor-pointer"
          style={{ color: "var(--on-surface-variant)" }}
        >
          <Info size={16} strokeWidth={1.75} />
        </button>
      </div>
    </header>
  );
}
