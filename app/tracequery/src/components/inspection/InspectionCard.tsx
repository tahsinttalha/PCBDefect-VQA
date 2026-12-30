import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  ChevronDown,
  Edit3,
  Expand,
  Flag,
  RefreshCw,
  SkipForward,
  Zap,
} from "lucide-react";
import { EMPHASISED_DECEL } from "../../design/motion";
import { RARE_7, SOURCE_DOMAINS } from "../../data/taxonomy";
import type { InspectionRecord } from "../../services/inspectionApi";
import { useTraceQueryStore } from "../../store/useTraceQueryStore";
import { StatusBadge, TriggerChip } from "../shared/StatusBadge";
import { PcbGridCanvas } from "./PcbGridCanvas";

interface InspectionCardProps {
  record: InspectionRecord;
}

const TRIGGER_LABELS: Record<string, string> = {
  non_pcb_image: "Out-of-domain input",
  t1_unparseable: "T1 unparseable",
  t1_t2_contradiction: "T1–T2 contradiction",
  t2_unparseable: "T2 unparseable",
  t2_invalid_class: "Invalid class",
  collapse_guard_hit: "Collapse guard hit",
  t3_unparseable: "T3 unparseable",
  t3_none_with_defect: "T3 'none' mismatch",
  t3_low_reliability_domain: "Low-reliability T3",
  t4_parse_or_equality_failed: "T4 equality failed",
};

export function InspectionCard({ record }: InspectionCardProps) {
  const {
    openViewerModal,
    selectRecordForPanel,
    approveReview,
    flagForAudit,
    setActiveView,
  } = useTraceQueryStore();

  const [traceOpen, setTraceOpen] = useState(false);

  const activeCells = Array.isArray(record.tiers.t3) ? record.tiers.t3 : [];
  const t2List = record.tiers.t2 ?? [];
  const stepRunning = record.steps.find((s) => s.status === "running" || s.status === "retrying");

  return (
    <motion.article
      layout="position"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: EMPHASISED_DECEL }}
      className="rounded-[24px] p-4 sm:p-6 transition-colors"
      style={{
        backgroundColor: "var(--surface-container-low)",
        border: "1px solid var(--outline-variant)",
      }}
    >
      {/* Top Status Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge outcome={record.outcome} />
          {record.escalationTrigger !== "none" && (
            <TriggerChip label={TRIGGER_LABELS[record.escalationTrigger] ?? record.escalationTrigger} />
          )}
          {record.tiers.t4Retried && (
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium"
              style={{
                backgroundColor: "var(--status-run-bg)",
                color: "var(--status-run-fg)",
              }}
            >
              <RefreshCw size={11.5} strokeWidth={2} aria-hidden="true" />
              <span>96 → 224 tok retry</span>
            </span>
          )}
          {record.savedCalls > 0 && (
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium tabular-nums"
              style={{
                backgroundColor: "var(--status-clean-bg)",
                color: "var(--status-clean-fg)",
              }}
            >
              <Zap size={11.5} strokeWidth={2} aria-hidden="true" />
              <span>Saved {record.savedCalls} calls (~{record.savedTokens} tok)</span>
            </span>
          )}
        </div>

        <div
          className="flex items-center gap-2 font-mono text-[11.5px] tabular-nums"
          style={{ color: "var(--on-surface-variant)" }}
        >
          <span>{record.boardId}</span>
          <span>·</span>
          <span>{SOURCE_DOMAINS[record.source].shortLabel}</span>
          {record.totalLatencyMs > 0 && (
            <>
              <span>·</span>
              <span>{record.totalLatencyMs} ms</span>
            </>
          )}
        </div>
      </div>

      {/* Operator note if supplied */}
      {record.operatorNote && (
        <div
          className="mb-4 rounded-2xl px-3.5 py-2 text-[13px]"
          style={{
            backgroundColor: "var(--surface-container)",
            color: "var(--on-surface-variant)",
          }}
        >
          <span className="font-medium" style={{ color: "var(--on-surface)" }}>Note: </span>
          {record.operatorNote}
        </div>
      )}

      {/* Side-by-side thumbnail & 4-tier stack */}
      <div className="flex flex-col sm:flex-row gap-4 sm:gap-5">
        {/* Thumbnail */}
        <div className="w-full sm:w-[152px] shrink-0">
          <div className="group relative">
            <PcbGridCanvas
              imageUrl={record.imageUrl}
              alt={`${record.source} board ${record.boardId}`}
              activeCells={activeCells}
              showGrid={activeCells.length > 0}
              compact
            />
            <button
              type="button"
              aria-label={`Expand viewer for ${record.boardId}`}
              onClick={() => {
                selectRecordForPanel(record.id);
                openViewerModal(record.id);
              }}
              className="absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-full opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
              style={{
                backgroundColor: "rgba(24, 26, 31, 0.78)",
                color: "#FFFFFF",
              }}
            >
              <Expand size={14} strokeWidth={2} />
            </button>
          </div>
          <p
            className="mt-1.5 font-mono text-[10.5px] truncate text-center"
            style={{ color: "var(--on-surface-variant)" }}
            title={record.filename}
          >
            {record.filename}
          </p>
        </div>

        {/* 4-Tier Streaming Stack */}
        <div className="flex-1 min-w-0 flex flex-col gap-2.5">
          {/* T1 */}
          <TierRow
            label="T1 · Screening"
            pending={record.tiers.t1 === null && record.outcome === "running"}
            skipped={record.outcome === "rejected_non_pcb"}
            skippedLabel="Halted (non-PCB)"
          >
            {record.tiers.t1 && (
              <span className="text-[14px] font-medium">
                {record.tiers.t1 === "unparsed" ? "Unparseable response" : record.tiers.t1}
              </span>
            )}
          </TierRow>

          {/* T2 */}
          <TierRow
            label="T2 · Defect Classes"
            pending={record.tiers.t2 === null && record.outcome === "running"}
            skipped={record.tiers.t2 === null && record.outcome !== "running"}
            skippedLabel={record.outcome === "rejected_non_pcb" ? "Halted (non-PCB)" : "Skipped"}
          >
            {t2List.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {t2List.map((cls) => {
                  const isRare = RARE_7.includes(cls);
                  const isClean = cls === "clean";
                  return (
                    <span
                      key={cls}
                      className="rounded-full px-2.5 py-0.5 text-[12px] font-medium"
                      style={{
                        backgroundColor: isClean
                          ? "var(--status-clean-bg)"
                          : "var(--surface-container-high)",
                        color: isClean ? "var(--status-clean-fg)" : "var(--on-surface)",
                      }}
                    >
                      {cls}
                      {isRare && (
                        <span
                          className="ml-1 text-[10px] opacity-75"
                          title="Rare-7 class (< 40 train_real boards)"
                        >
                          · rare
                        </span>
                      )}
                    </span>
                  );
                })}
              </div>
            )}
          </TierRow>

          {/* T3 */}
          <TierRow
            label="T3 · Spatial Grid"
            pending={record.tiers.t3 === null && record.outcome === "running"}
            skipped={
              record.steps[3].status === "skipped" && record.tiers.t3 === "none"
                ? true
                : record.tiers.t3 === null && record.outcome !== "running"
            }
            skippedLabel={
              record.outcome === "rejected_non_pcb"
                ? "Halted (non-PCB)"
                : record.savedCalls > 0
                  ? "Skipped (early-stop)"
                  : "Halted"
            }
          >
            {record.tiers.t3 !== null && record.steps[3].status !== "skipped" && (
              <div className="flex flex-wrap gap-1.5">
                {record.tiers.t3 === "none" ? (
                  <span className="text-[13px]" style={{ color: "var(--on-surface-variant)" }}>
                    none
                  </span>
                ) : (
                  record.tiers.t3.map((cell) => (
                    <button
                      key={cell}
                      type="button"
                      onClick={() => openViewerModal(record.id)}
                      className="rounded-full px-2.5 py-0.5 font-mono text-[11.5px] font-medium hover:opacity-80 cursor-pointer"
                      style={{
                        backgroundColor: "var(--status-defect-bg)",
                        color: "var(--status-defect-fg)",
                      }}
                    >
                      {cell}
                    </button>
                  ))
                )}
              </div>
            )}
          </TierRow>

          {/* T4 */}
          <TierRow
            label={`T4 · Functional Impact${record.tiers.t4TokenCapUsed ? ` (${record.tiers.t4TokenCapUsed} tok)` : ""}`}
            pending={
              (record.tiers.t4 === null && record.outcome === "running") ||
              record.steps[4].status === "retrying"
            }
            skipped={
              record.steps[4].status === "skipped" && record.outcome !== "running"
            }
            skippedLabel={
              record.outcome === "rejected_non_pcb"
                ? "Halted (non-PCB)"
                : record.savedCalls > 0
                  ? "Skipped (early-stop)"
                  : "Halted"
            }
          >
            {record.tiers.t4 && record.steps[4].status !== "skipped" && (
              <div
                className="text-[13px] leading-[1.55] space-y-1"
                style={{ color: "var(--on-surface)" }}
              >
                {record.tiers.t4.split("\n").map((line, i) => {
                  const sep = line.indexOf(":");
                  if (sep === -1) return <p key={i}>{line}</p>;
                  return (
                    <p key={i}>
                      <span className="font-medium">{line.slice(0, sep)}:</span>
                      <span style={{ color: "var(--on-surface-variant)" }}>
                        {line.slice(sep + 1)}
                      </span>
                    </p>
                  );
                })}
              </div>
            )}
          </TierRow>

          {stepRunning && (
            <p
              className="text-[12px] font-medium pt-0.5"
              style={{ color: "var(--status-run-fg)" }}
            >
              {stepRunning.detail}
            </p>
          )}
        </div>
      </div>

      {/* Non-PCB rejection banner (no defect review actions) */}
      {record.outcome === "rejected_non_pcb" && record.escalationReason && (
        <div
          className="mt-4 rounded-2xl p-3.5"
          style={{
            backgroundColor: "var(--surface-container)",
          }}
        >
          <p className="text-[13px] leading-snug">
            <span className="font-semibold" style={{ color: "var(--status-escalate-fg)" }}>
              Input rejected:{" "}
            </span>
            <span style={{ color: "var(--on-surface)" }}>{record.escalationReason}</span>
          </p>
        </div>
      )}

      {/* Escalation reason & quick inline actions */}
      {record.outcome === "escalated" && record.escalationReason && (
        <div
          className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl p-3.5"
          style={{
            backgroundColor: "var(--surface-container)",
          }}
        >
          <p className="text-[13px] leading-snug">
            <span className="font-semibold" style={{ color: "var(--status-escalate-fg)" }}>
              Escalation reason:{" "}
            </span>
            <span style={{ color: "var(--on-surface)" }}>{record.escalationReason}</span>
          </p>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void approveReview(record.id)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-medium transition-colors hover:opacity-90 cursor-pointer"
              style={{
                backgroundColor: "var(--accent)",
                color: "var(--accent-on)",
              }}
            >
              <Check size={14} strokeWidth={2.2} />
              <span>Approve</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView("review")}
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-medium transition-colors hover:bg-[var(--surface-container-high)] cursor-pointer"
              style={{
                backgroundColor: "var(--surface)",
                color: "var(--on-surface)",
                border: "1px solid var(--outline-variant)",
              }}
            >
              <Edit3 size={13.5} />
              <span>Edit Labels</span>
            </button>
            <button
              type="button"
              onClick={() => void flagForAudit(record.id)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium transition-colors hover:bg-[var(--surface-container-high)] cursor-pointer"
              style={{ color: "var(--on-surface-variant)" }}
            >
              <Flag size={13.5} />
              <span>Flag</span>
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Agent Trace Accordion */}
      <div
        className="mt-4 pt-3"
        style={{ borderTop: "1px solid var(--outline-variant)" }}
      >
        <button
          type="button"
          onClick={() => setTraceOpen((o) => !o)}
          aria-expanded={traceOpen}
          className="flex w-full items-center justify-between text-[12.5px] font-medium cursor-pointer"
          style={{ color: "var(--on-surface-variant)" }}
        >
          <span className="flex items-center gap-2">
            <span>Agent Trace (6 steps)</span>
            <span className="font-mono text-[11px] tabular-nums opacity-80">
              {record.totalTokens} tok · {record.totalLatencyMs} ms
            </span>
          </span>
          <ChevronDown
            size={15}
            className={`transition-transform duration-200 ${traceOpen ? "rotate-180" : ""}`}
          />
        </button>

        <AnimatePresence initial={false}>
          {traceOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.24, ease: EMPHASISED_DECEL }}
              className="overflow-hidden"
            >
              <div className="mt-3 flex flex-col gap-2">
                {record.steps.map((st) => {
                  const chipBg =
                    st.status === "completed"
                      ? "var(--status-clean-bg)"
                      : st.status === "retrying" || st.status === "running"
                        ? "var(--status-run-bg)"
                        : st.status === "escalated"
                          ? "var(--status-escalate-bg)"
                          : "var(--surface-container)";
                  const chipFg =
                    st.status === "completed"
                      ? "var(--status-clean-fg)"
                      : st.status === "retrying" || st.status === "running"
                        ? "var(--status-run-fg)"
                        : st.status === "escalated"
                          ? "var(--status-escalate-fg)"
                          : "var(--on-surface-variant)";

                  return (
                    <div
                      key={st.stepNumber}
                      className="flex flex-col gap-1 rounded-2xl px-3.5 py-2.5 text-[12.5px]"
                      style={{ backgroundColor: "var(--surface-container)" }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-medium" style={{ color: "var(--on-surface)" }}>
                            {st.title}
                          </span>
                          <span
                            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wide"
                            style={{ backgroundColor: chipBg, color: chipFg }}
                          >
                            {st.status === "skipped" && <SkipForward size={10} />}
                            {st.status}
                          </span>
                        </div>
                        <span
                          className="font-mono text-[11px] tabular-nums"
                          style={{ color: "var(--on-surface-variant)" }}
                        >
                          {st.latencyMs} ms · {st.tokensUsed} tok
                        </span>
                      </div>
                      <p style={{ color: "var(--on-surface-variant)" }}>{st.detail}</p>
                      <div className="flex flex-wrap gap-2 pt-0.5 text-[11px] font-mono">
                        {st.parserCheck && st.parserCheck !== "skipped" && (
                          <span style={{ color: st.parserCheck === "pass" ? "var(--status-clean-fg)" : "var(--status-escalate-fg)" }}>
                            parser:{st.parserCheck}
                          </span>
                        )}
                        {st.contradictionCheck && st.contradictionCheck !== "skipped" && (
                          <span style={{ color: st.contradictionCheck === "pass" ? "var(--status-clean-fg)" : "var(--status-escalate-fg)" }}>
                            consistency:{st.contradictionCheck}
                          </span>
                        )}
                        {st.collapseCheck && st.collapseCheck !== "skipped" && (
                          <span style={{ color: st.collapseCheck === "pass" ? "var(--status-clean-fg)" : "var(--status-escalate-fg)" }}>
                            collapse_guard:{st.collapseCheck}
                          </span>
                        )}
                        {st.retriedAt224 && (
                          <span style={{ color: "var(--status-run-fg)" }}>retry:224_tok</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.article>
  );
}

function TierRow({
  label,
  pending,
  skipped = false,
  skippedLabel = "Skipped",
  children,
}: {
  label: string;
  pending: boolean;
  skipped?: boolean;
  skippedLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1 min-h-[28px]">
      <div
        className="text-[11px] font-medium uppercase tracking-[0.05em]"
        style={{ color: "var(--on-surface-variant)" }}
      >
        {label}
      </div>
      {pending ? (
        <div className="h-5 w-3/4 rounded-full shimmer-tonal" aria-label="Processing step" />
      ) : skipped ? (
        <span className="text-[12.5px] italic" style={{ color: "var(--on-surface-variant)" }}>
          {skippedLabel}
        </span>
      ) : (
        children
      )}
    </div>
  );
}
