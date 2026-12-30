import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Grid3x3, X } from "lucide-react";
import { QUICK_SETTLE } from "../../design/motion";
import { useTraceQueryStore } from "../../store/useTraceQueryStore";
import { StatusBadge } from "../shared/StatusBadge";
import { PcbGridCanvas } from "./PcbGridCanvas";

export function PcbViewerModal() {
  const { viewerModalRecordId, openViewerModal, records } = useTraceQueryStore();
  const [showGrid, setShowGrid] = useState(true);
  const [showLabels, setShowLabels] = useState(true);

  const rec = records.find((r) => r.id === viewerModalRecordId);
  const activeCells = rec && Array.isArray(rec.tiers.t3) ? rec.tiers.t3 : [];

  return (
    <AnimatePresence>
      {rec && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Inspect board ${rec.boardId}`}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-0"
            style={{ backgroundColor: "var(--scrim)" }}
            onClick={() => openViewerModal(null)}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={QUICK_SETTLE}
            className="relative z-10 flex w-full max-w-[680px] flex-col gap-4 rounded-[24px] p-5 sm:p-6 max-h-[92vh] overflow-y-auto tq-scroll"
            style={{
              backgroundColor: "var(--surface)",
              boxShadow: "var(--shadow-popover)",
              border: "1px solid var(--outline-variant)",
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-[20px] font-bold tracking-[-0.015em] tabular-nums">
                    {rec.boardId}
                  </h2>
                  <StatusBadge outcome={rec.outcome} compact />
                </div>
                <p className="text-[12.5px] mt-0.5" style={{ color: "var(--on-surface-variant)" }}>
                  {rec.source} · <span className="font-mono">{rec.filename}</span>
                </p>
              </div>
              <button
                type="button"
                aria-label="Close board viewer"
                onClick={() => openViewerModal(null)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full hover:bg-[var(--surface-container)] cursor-pointer"
                style={{ color: "var(--on-surface-variant)" }}
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowGrid((g) => !g)}
                className="inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-medium transition-colors cursor-pointer"
                style={{
                  backgroundColor: showGrid ? "var(--accent)" : "var(--surface-container)",
                  color: showGrid ? "var(--accent-on)" : "var(--on-surface)",
                }}
              >
                <Grid3x3 size={14} />
                <span>3×3 Grid Overlay</span>
              </button>
              <button
                type="button"
                disabled={!showGrid}
                onClick={() => setShowLabels((l) => !l)}
                className="inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-medium transition-colors disabled:opacity-40 cursor-pointer"
                style={{
                  backgroundColor: "var(--surface-container)",
                  color: "var(--on-surface)",
                }}
              >
                <span>{showLabels ? "Hide cell names" : "Show cell names"}</span>
              </button>
            </div>

            <div className="mx-auto w-full max-w-[460px]">
              <PcbGridCanvas
                imageUrl={rec.imageUrl}
                alt={`${rec.source} board ${rec.boardId}`}
                activeCells={activeCells}
                showGrid={showGrid}
                showLabels={showLabels}
                interactiveZoom
              />
            </div>

            <div
              className="rounded-2xl p-3.5 text-[12.5px]"
              style={{ backgroundColor: "var(--surface-container-low)" }}
            >
              <span className="font-medium">Active row-major regions: </span>
              <span style={{ color: "var(--on-surface-variant)" }}>
                {activeCells.length > 0 ? activeCells.join(", ") : "none"}
              </span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
