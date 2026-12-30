import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  CheckCircle2,
  Layers,
  RefreshCw,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { ENTER_TRANSITION, SPRING_SNAPPY } from "../../design/motion";
import { STARTER_PRESETS } from "../../data/demoPresets";
import { useTraceQueryStore } from "../../store/useTraceQueryStore";
import { FloatingComposer, validateAndReadFiles } from "../composer/FloatingComposer";
import { InspectionCard } from "./InspectionCard";

const PRESET_ICONS = [
  ShieldCheck,
  CheckCircle2,
  RefreshCw,
  AlertTriangle,
  AlertTriangle,
  Layers,
];

export function InspectionCanvas() {
  const { records, runPreset, runCustomUploads, pushToast, apiMode } = useTraceQueryStore();
  const [canvasDrag, setCanvasDrag] = useState(false);
  const dragDepthRef = useRef(0);

  const hasRecords = records.length > 0;

  return (
    <div
      className="relative flex flex-1 flex-col min-h-0 overflow-hidden"
      onDragEnter={(e) => {
        e.preventDefault();
        if (!e.dataTransfer.types.includes("Files")) return;
        dragDepthRef.current += 1;
        setCanvasDrag(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
        if (dragDepthRef.current === 0) setCanvasDrag(false);
      }}
      onDrop={async (e) => {
        e.preventDefault();
        dragDepthRef.current = 0;
        setCanvasDrag(false);
        const ok = await validateAndReadFiles(e.dataTransfer.files, (m) => pushToast(m, "error"));
        if (ok.length > 0) await runCustomUploads(ok);
      }}
    >
      {/* Full-canvas drag overlay */}
      <AnimatePresence>
        {canvasDrag && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center p-6"
            style={{ backgroundColor: "var(--backdrop-tint)" }}
          >
            <div
              className="flex flex-col items-center gap-3 rounded-[28px] px-10 py-8"
              style={{
                backgroundColor: "var(--surface-container-low)",
                border: "2px dashed var(--accent-subtle)",
                boxShadow: "var(--shadow-popover)",
              }}
            >
              <Upload size={28} style={{ color: "var(--accent-subtle)" }} />
              <p className="font-display text-[20px] font-bold">Drop PCB images to inspect</p>
              <p className="text-[13px]" style={{ color: "var(--on-surface-variant)" }}>
                PNG, JPG, or WebP · max 15 MB per board
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {!hasRecords ? (
        /* Empty / Landing State (Gemini-inspired calm centre layout) */
        <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto tq-scroll px-4 sm:px-8 py-10">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={ENTER_TRANSITION}
            className="w-full max-w-3xl flex flex-col items-center text-center"
          >
            <h1
              className="font-display font-bold tracking-[-0.025em] leading-[1.1] text-[34px] sm:text-[42px]"
              style={{ color: "var(--on-surface)" }}
            >
              Ready to inspect.
            </h1>
            <p
              className="mt-3 max-w-[520px] text-[14.5px] sm:text-[15.5px] leading-[1.55]"
              style={{ color: "var(--on-surface-variant)" }}
            >
              Multi-tier PCB defect screening, classification, 3×3 localisation, and bounded impact verification across the 6-step agent pipeline.
            </p>

            {/* Subtle telemetry mode pill */}
            <div
              className="mt-4 inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11.5px] font-medium"
              style={{
                backgroundColor: "var(--surface-container-low)",
                color: "var(--on-surface-variant)",
                border: "1px solid var(--outline-variant)",
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{
                  backgroundColor:
                    apiMode === "demo" ? "var(--status-run-fg)" : "var(--status-clean-fg)",
                }}
              />
              <span>
                {apiMode === "demo"
                  ? "Demo Mode · Simulated Telemetry"
                  : "Live FastAPI Mode"}
              </span>
            </div>

            {/* Centred Floating Composer */}
            <div className="mt-8 w-full">
              <FloatingComposer
                docked={false}
                onDropComplete={() => {
                  dragDepthRef.current = 0;
                  setCanvasDrag(false);
                }}
              />
            </div>

            {/* 6 Tonal Starter Chips */}
            <div className="mt-6 grid w-full grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-left">
              {STARTER_PRESETS.map((preset, idx) => {
                const Icon = PRESET_ICONS[idx % PRESET_ICONS.length];
                return (
                  <motion.button
                    key={preset.id}
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.985 }}
                    transition={SPRING_SNAPPY}
                    onClick={() => void runPreset(preset)}
                    className="flex flex-col gap-1 rounded-[18px] px-4 py-3.5 text-left transition-colors hover:bg-[var(--surface-container-high)] cursor-pointer"
                    style={{
                      backgroundColor: "var(--surface-container-low)",
                      border: "1px solid var(--outline-variant)",
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <Icon
                        size={15}
                        strokeWidth={1.85}
                        style={{ color: "var(--on-surface-variant)" }}
                        className="shrink-0"
                        aria-hidden="true"
                      />
                      <span className="text-[13px] font-medium truncate" style={{ color: "var(--on-surface)" }}>
                        {preset.chipTitle}
                      </span>
                    </div>
                    <span className="text-[11.5px] pl-[23px]" style={{ color: "var(--on-surface-variant)" }}>
                      {preset.chipSubtitle}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </motion.div>
        </div>
      ) : (
        /* Active Inspection Stream + Docked Bottom Composer */
        <>
          <div className="flex-1 overflow-y-auto tq-scroll px-4 sm:px-6 pt-4 pb-6">
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
              {records.map((rec) => (
                <InspectionCard key={rec.id} record={rec} />
              ))}
            </div>
          </div>

          <div
            className="shrink-0 px-4 sm:px-6 pt-2 pb-4"
            style={{ backgroundColor: "var(--surface)" }}
          >
            <FloatingComposer
              docked
              onDropComplete={() => {
                dragDepthRef.current = 0;
                setCanvasDrag(false);
              }}
            />
          </div>
        </>
      )}
    </div>
  );
}
