import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Activity, Grid3x3, X } from "lucide-react";
import { EMPHASISED_DECEL, SPRING_SNAPPY } from "../../design/motion";
import { useTraceQueryStore } from "../../store/useTraceQueryStore";
import { LiveAgentPanel } from "../agents/LiveAgentPanel";
import { PcbGridCanvas } from "../inspection/PcbGridCanvas";

export function RightPanel() {
  const {
    rightPanelOpen,
    setRightPanelOpen,
    rightPanelTab,
    setRightPanelTab,
    records,
    selectedInspectRecordId,
  } = useTraceQueryStore();

  const [showGrid, setShowGrid] = useState(true);
  const [sheetSnap, setSheetSnap] = useState<"half" | "full">("half");

  const activeRecord =
    records.find((r) => r.id === selectedInspectRecordId) ?? records[0] ?? null;

  const panelInner = (
    <div className="flex h-full flex-col" style={{ backgroundColor: "var(--surface)" }}>
      {/* Tabs header */}
      <div
        className="flex items-center justify-between gap-2 px-4 py-3 shrink-0"
        style={{ borderBottom: "1px solid var(--outline-variant)" }}
      >
        <div
          className="inline-flex rounded-full p-0.5 text-[12px] font-medium"
          style={{ backgroundColor: "var(--surface-container)" }}
        >
          {(
            [
              { id: "agents", label: "Live Agents", icon: Activity },
              { id: "viewer", label: "3×3 Viewer", icon: Grid3x3 },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = rightPanelTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setRightPanelTab(t.id)}
                className="relative flex items-center gap-1.5 rounded-full px-3 py-1.5 cursor-pointer"
                style={{ color: active ? "var(--on-surface)" : "var(--on-surface-variant)" }}
              >
                {active && (
                  <motion.span
                    layoutId="right-panel-tab"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-full"
                    style={{ backgroundColor: "var(--surface-container-high)" }}
                  />
                )}
                <Icon size={13.5} className="relative z-10" />
                <span className="relative z-10">{t.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          aria-label="Close side panel"
          onClick={() => setRightPanelOpen(false)}
          className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-[var(--surface-container)] cursor-pointer"
          style={{ color: "var(--on-surface-variant)" }}
        >
          <X size={16} />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto tq-scroll p-4">
        {rightPanelTab === "agents" ? (
          <LiveAgentPanel />
        ) : activeRecord ? (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-[15px] font-bold tabular-nums">
                  {activeRecord.boardId}
                </h3>
                <p className="text-[12px]" style={{ color: "var(--on-surface-variant)" }}>
                  {activeRecord.source}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGrid((g) => !g)}
                className="rounded-full px-3 py-1.5 text-[12px] font-medium cursor-pointer"
                style={{
                  backgroundColor: showGrid ? "var(--accent)" : "var(--surface-container)",
                  color: showGrid ? "var(--accent-on)" : "var(--on-surface)",
                }}
              >
                {showGrid ? "Grid On" : "Grid Off"}
              </button>
            </div>
            <PcbGridCanvas
              imageUrl={activeRecord.imageUrl}
              alt={`${activeRecord.source} board ${activeRecord.boardId}`}
              activeCells={Array.isArray(activeRecord.tiers.t3) ? activeRecord.tiers.t3 : []}
              showGrid={showGrid}
              showLabels
              interactiveZoom
            />
            <div
              className="rounded-2xl p-3 text-[12px]"
              style={{ backgroundColor: "var(--surface-container-low)" }}
            >
              <div className="font-medium mb-1">Active Regions (Row-Major)</div>
              <p className="font-mono text-[11.5px]" style={{ color: "var(--on-surface-variant)" }}>
                {Array.isArray(activeRecord.tiers.t3) && activeRecord.tiers.t3.length > 0
                  ? activeRecord.tiers.t3.join(", ")
                  : "none"}
              </p>
            </div>
          </div>
        ) : (
          <div
            className="flex h-48 items-center justify-center rounded-2xl p-4 text-center text-[13px]"
            style={{
              backgroundColor: "var(--surface-container-low)",
              color: "var(--on-surface-variant)",
            }}
          >
            Select any inspected board to explore its 3×3 spatial grid.
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Wide desktop docked panel */}
      <AnimatePresence initial={false}>
        {rightPanelOpen && (
          <motion.aside
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 368, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.26, ease: EMPHASISED_DECEL }}
            className="hidden xl:block shrink-0 h-full overflow-hidden"
            style={{ borderLeft: "1px solid var(--outline-variant)" }}
            aria-label="Live agent activity panel"
          >
            <div className="h-full w-[368px]">{panelInner}</div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Tablet overlay drawer (md to xl) */}
      <AnimatePresence>
        {rightPanelOpen && (
          <div className="fixed inset-0 z-40 hidden md:flex xl:hidden justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0"
              style={{ backgroundColor: "var(--scrim)" }}
              onClick={() => setRightPanelOpen(false)}
            />
            <motion.aside
              initial={{ x: 380 }}
              animate={{ x: 0 }}
              exit={{ x: 380 }}
              transition={{ duration: 0.26, ease: EMPHASISED_DECEL }}
              className="relative z-10 h-full w-[368px] max-w-[90vw]"
              style={{ boxShadow: "var(--shadow-popover)" }}
            >
              {panelInner}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Mobile gesture-draggable Material 3 bottom sheet (< md) */}
      <AnimatePresence>
        {rightPanelOpen && (
          <div className="fixed inset-0 z-40 flex md:hidden items-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0"
              style={{ backgroundColor: "var(--scrim)" }}
              onClick={() => setRightPanelOpen(false)}
            />
            <motion.aside
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0.08, bottom: 0.45 }}
              onDragEnd={(_, info) => {
                if (info.offset.y > 120 || info.velocity.y > 420) {
                  setRightPanelOpen(false);
                } else if (info.offset.y < -80) {
                  setSheetSnap("full");
                } else if (info.offset.y > 50) {
                  setSheetSnap("half");
                }
              }}
              initial={{ y: "100%" }}
              animate={{ y: 0, height: sheetSnap === "full" ? "92vh" : "62vh" }}
              exit={{ y: "100%" }}
              transition={SPRING_SNAPPY}
              className="relative z-10 flex w-full flex-col overflow-hidden rounded-t-[28px]"
              style={{
                backgroundColor: "var(--surface)",
                boxShadow: "var(--shadow-popover)",
              }}
            >
              {/* Drag handle */}
              <div className="flex justify-center py-2.5 shrink-0 cursor-grab active:cursor-grabbing">
                <span
                  className="h-1 w-9 rounded-full"
                  style={{ backgroundColor: "var(--surface-container-highest)" }}
                />
              </div>
              <div className="flex-1 min-h-0">{panelInner}</div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
