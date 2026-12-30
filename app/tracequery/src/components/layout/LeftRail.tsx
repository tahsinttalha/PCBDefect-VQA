import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  BarChart3,
  CircuitBoard,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  ShieldAlert,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { EMPHASISED_DECEL, SPRING_SNAPPY } from "../../design/motion";
import { SOURCE_DOMAINS } from "../../data/taxonomy";
import { useTraceQueryStore, type AppView } from "../../store/useTraceQueryStore";

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: typeof Sparkles }> = [
  { id: "inspect", label: "Inspect", icon: Sparkles },
  { id: "agents", label: "Live Agents", icon: Activity },
  { id: "review", label: "Review Queue", icon: ShieldAlert },
  { id: "benchmarks", label: "Benchmarks", icon: BarChart3 },
];

function dotColourForOutcome(outcome: string): string {
  switch (outcome) {
    case "accepted_clean":
    case "resolved_approved":
      return "var(--status-clean-fg)";
    case "accepted_defective":
    case "resolved_edited":
      return "var(--status-defect-fg)";
    case "escalated":
    case "rejected_non_pcb":
      return "var(--status-escalate-fg)";
    default:
      return "var(--status-run-fg)";
  }
}

export function LeftRail() {
  const {
    activeView,
    setActiveView,
    railCollapsed,
    setRailCollapsed,
    mobileRailOpen,
    setMobileRailOpen,
    startNewSession,
    records,
    selectRecordForPanel,
    theme,
    toggleTheme,
    apiMode,
    setApiMode,
    apiBaseUrl,
    setApiBaseUrl,
    backendStatus,
    backendStatusDetail,
    testApiConnection,
    setCommandPaletteOpen,
  } = useTraceQueryStore();

  const escalatedCount = records.filter((r) => r.outcome === "escalated").length;
  const recentRecords = records.slice(0, 7);

  const renderRailContent = (collapsed: boolean, isMobile = false) => (
    <div
      className="flex h-full flex-col justify-between select-none"
      style={{
        backgroundColor: "var(--surface-container-low)",
        color: "var(--on-surface)",
      }}
    >
      {/* Top brand + New Scan */}
      <div className="flex flex-col gap-3 p-3">
        <div className="flex items-center justify-between gap-2 px-1.5 pt-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: "var(--accent)",
                color: "var(--accent-on)",
              }}
            >
              <CircuitBoard size={18} strokeWidth={1.85} aria-hidden="true" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="font-display text-[15px] font-bold tracking-[-0.02em] leading-tight truncate">
                  TraceQuery
                </div>
                <div
                  className="text-[11px] font-medium truncate"
                  style={{ color: "var(--on-surface-variant)" }}
                >
                  PCBDefect-VQA
                </div>
              </div>
            )}
          </div>
          {isMobile ? (
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={() => setMobileRailOpen(false)}
              className="flex h-9 w-9 items-center justify-center rounded-full transition-colors cursor-pointer"
              style={{ color: "var(--on-surface-variant)" }}
            >
              <X size={18} strokeWidth={1.75} />
            </button>
          ) : (
            <button
              type="button"
              aria-label={collapsed ? "Expand navigation rail" : "Collapse navigation rail"}
              onClick={() => setRailCollapsed(!railCollapsed)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-[var(--surface-container-high)] cursor-pointer"
              style={{ color: "var(--on-surface-variant)" }}
            >
              {collapsed ? (
                <PanelLeftOpen size={16} strokeWidth={1.75} />
              ) : (
                <PanelLeftClose size={16} strokeWidth={1.75} />
              )}
            </button>
          )}
        </div>

        {/* New Inspection Pill */}
        <button
          type="button"
          onClick={startNewSession}
          aria-label="New Inspection"
          className="flex h-11 w-full items-center justify-center gap-2 rounded-full font-medium text-[13.5px] transition-colors hover:bg-[var(--surface-container-high)] cursor-pointer"
          style={{
            backgroundColor: "var(--surface-container)",
            color: "var(--on-surface)",
            paddingLeft: collapsed ? 0 : 14,
            paddingRight: collapsed ? 0 : 16,
          }}
        >
          <Plus size={17} strokeWidth={2} aria-hidden="true" />
          {!collapsed && <span className="truncate">New Inspection</span>}
        </button>

        {/* Primary Nav */}
        <nav aria-label="Primary navigation" className="mt-1 flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? "page" : undefined}
                aria-label={item.label}
                onClick={() => setActiveView(item.id)}
                className="relative flex h-11 w-full items-center gap-3 rounded-full px-3 text-[13.5px] font-medium transition-colors cursor-pointer"
                style={{
                  justifyContent: collapsed ? "center" : "flex-start",
                  color: active ? "var(--on-surface)" : "var(--on-surface-variant)",
                }}
              >
                {active && (
                  <motion.span
                    layoutId={isMobile ? "rail-active-mobile" : "rail-active-desktop"}
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-full"
                    style={{ backgroundColor: "var(--surface-container-high)" }}
                  />
                )}
                <Icon size={17} strokeWidth={1.75} className="relative z-10 shrink-0" aria-hidden="true" />
                {!collapsed && (
                  <span className="relative z-10 flex-1 text-left truncate">{item.label}</span>
                )}
                {!collapsed && item.id === "review" && escalatedCount > 0 && (
                  <span
                    className="relative z-10 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums"
                    style={{
                      backgroundColor: "var(--status-escalate-bg)",
                      color: "var(--status-escalate-fg)",
                    }}
                  >
                    {escalatedCount}
                  </span>
                )}
                {collapsed && item.id === "review" && escalatedCount > 0 && (
                  <span
                    className="absolute top-2 right-2 z-10 h-2 w-2 rounded-full"
                    style={{ backgroundColor: "var(--status-escalate-fg)" }}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Recent Scans */}
        {!collapsed && (
          <div className="mt-4 px-1">
            <div
              className="px-2 pb-1.5 text-[11px] font-medium uppercase tracking-[0.06em]"
              style={{ color: "var(--on-surface-variant)" }}
            >
              Recent Scans
            </div>
            {recentRecords.length === 0 ? (
              <p
                className="px-2 py-1 text-[12px]"
                style={{ color: "var(--on-surface-variant)" }}
              >
                No scans yet. Pick a starter board to begin.
              </p>
            ) : (
              <div className="flex flex-col gap-0.5 max-h-[260px] overflow-y-auto tq-scroll pr-0.5">
                {recentRecords.map((rec) => (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => {
                      selectRecordForPanel(rec.id);
                      if (isMobile) setMobileRailOpen(false);
                    }}
                    className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[12.5px] transition-colors hover:bg-[var(--surface-container-high)] cursor-pointer"
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: dotColourForOutcome(rec.outcome) }}
                      aria-hidden="true"
                    />
                    <span className="font-mono text-[11.5px] truncate flex-1 tabular-nums">
                      {rec.boardId}
                    </span>
                    <span
                      className="text-[10.5px] font-medium px-1.5 py-0.5 rounded-md shrink-0"
                      style={{
                        backgroundColor: "var(--surface-container)",
                        color: "var(--on-surface-variant)",
                      }}
                    >
                      {SOURCE_DOMAINS[rec.source].shortLabel}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer controls */}
      <div
        className="flex flex-col gap-2 p-3"
        style={{ borderTop: "1px solid var(--outline-variant)" }}
      >
        {/* Demo / Live API toggle */}
        {!collapsed ? (
          <div
            className="grid grid-cols-2 rounded-full p-0.5 text-[11.5px] font-medium"
            style={{ backgroundColor: "var(--surface-container)" }}
            role="group"
            aria-label="Backend mode"
          >
            {(["demo", "fastapi"] as const).map((m) => {
              const active = apiMode === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setApiMode(m)}
                  className="relative rounded-full py-1.5 transition-colors cursor-pointer"
                  style={{ color: active ? "var(--on-surface)" : "var(--on-surface-variant)" }}
                >
                  {active && (
                    <motion.span
                      layoutId={isMobile ? "api-mode-mobile" : "api-mode-desktop"}
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-full"
                      style={{ backgroundColor: "var(--surface-container-high)" }}
                    />
                  )}
                  <span className="relative z-10">{m === "demo" ? "Demo Mode" : "Live API"}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Compact Backend URL switcher (Live API mode) */}
        {!collapsed && apiMode === "fastapi" && (
          <div className="flex flex-col gap-1.5 px-0.5 pt-0.5">
            <label
              htmlFor={isMobile ? "tq-api-url-mobile" : "tq-api-url-desktop"}
              className="flex items-center justify-between text-[10.5px] font-medium px-1"
              style={{ color: "var(--on-surface-variant)" }}
            >
              <span>Backend URL</span>
              <span
                className="inline-flex items-center gap-1"
                style={{
                  color:
                    backendStatus === "connected"
                      ? "var(--status-clean-fg)"
                      : backendStatus === "error"
                        ? "var(--status-escalate-fg)"
                        : "var(--on-surface-variant)",
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor:
                      backendStatus === "connected"
                        ? "var(--status-clean-fg)"
                        : backendStatus === "error"
                          ? "var(--status-escalate-fg)"
                          : "var(--on-surface-variant)",
                  }}
                />
                <span>
                  {backendStatus === "connected"
                    ? "Connected"
                    : backendStatus === "error"
                      ? "Offline"
                      : "Untested"}
                </span>
              </span>
            </label>
            <div className="flex items-center gap-1">
              <input
                id={isMobile ? "tq-api-url-mobile" : "tq-api-url-desktop"}
                type="url"
                value={apiBaseUrl}
                onChange={(e) => setApiBaseUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void testApiConnection();
                  }
                }}
                placeholder="https://xxxx.trycloudflare.com"
                className="h-8 min-w-0 flex-1 rounded-xl px-2.5 font-mono text-[10.5px] outline-none"
                style={{
                  backgroundColor: "var(--surface-container)",
                  color: "var(--on-surface)",
                  border: "1px solid var(--outline-variant)",
                }}
              />
              <button
                type="button"
                onClick={() => void testApiConnection()}
                className="h-8 shrink-0 rounded-xl px-2.5 text-[11px] font-medium transition-colors hover:bg-[var(--surface-container-high)] cursor-pointer"
                style={{
                  backgroundColor: "var(--surface-container)",
                  color: "var(--on-surface)",
                  border: "1px solid var(--outline-variant)",
                }}
              >
                Connect
              </button>
            </div>
            {backendStatusDetail && (
              <p
                className="px-1 text-[10px] leading-snug truncate"
                title={backendStatusDetail}
                style={{
                  color:
                    backendStatus === "connected"
                      ? "var(--status-clean-fg)"
                      : "var(--status-escalate-fg)",
                }}
              >
                {backendStatusDetail}
              </p>
            )}
          </div>
        )}

        <div className={`flex items-center ${collapsed ? "flex-col gap-1.5" : "justify-between gap-1"}`}>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
            className="flex h-10 items-center justify-center gap-2 rounded-full px-3 text-[12.5px] font-medium transition-colors hover:bg-[var(--surface-container-high)] cursor-pointer"
            style={{ color: "var(--on-surface-variant)" }}
          >
            {theme === "light" ? (
              <Moon size={16} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Sun size={16} strokeWidth={1.75} aria-hidden="true" />
            )}
            {!collapsed && <span>{theme === "light" ? "Dark" : "Light"}</span>}
          </button>

          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            aria-label="Open command palette"
            className="flex h-10 items-center justify-center gap-1.5 rounded-full px-3 text-[12px] font-medium transition-colors hover:bg-[var(--surface-container-high)] cursor-pointer"
            style={{ color: "var(--on-surface-variant)" }}
          >
            <Search size={15} strokeWidth={1.75} aria-hidden="true" />
            {!collapsed && (
              <kbd className="font-mono text-[11px] opacity-80">⌘K</kbd>
            )}
          </button>
        </div>

        {!collapsed && (
          <p
            className="px-2 pt-1 text-[10.5px] leading-snug"
            style={{ color: "var(--on-surface-variant)" }}
          >
            AI-assisted decision support. Escalated boards require qualified human sign-off.
          </p>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop collapsible rail */}
      <motion.aside
        initial={false}
        animate={{ width: railCollapsed ? 68 : 260 }}
        transition={{ duration: 0.24, ease: EMPHASISED_DECEL }}
        className="hidden lg:block shrink-0 h-full overflow-hidden"
        style={{ borderRight: "1px solid var(--outline-variant)" }}
      >
        {renderRailContent(railCollapsed, false)}
      </motion.aside>

      {/* Mobile / tablet slide-over drawer */}
      <AnimatePresence>
        {mobileRailOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0"
              style={{ backgroundColor: "var(--scrim)" }}
              onClick={() => setMobileRailOpen(false)}
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.26, ease: EMPHASISED_DECEL }}
              className="relative z-10 h-full w-[272px] max-w-[85vw]"
            >
              {renderRailContent(false, true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
