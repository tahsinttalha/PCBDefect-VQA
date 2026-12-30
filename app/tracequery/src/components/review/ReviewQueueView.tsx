import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { Check, Edit3, Flag, ShieldAlert } from "lucide-react";
import { SPRING_SNAPPY } from "../../design/motion";
import { CANONICAL_21, type CanonicalClass, type GridCell } from "../../data/taxonomy";
import { useTraceQueryStore } from "../../store/useTraceQueryStore";
import { StatusBadge, TriggerChip } from "../shared/StatusBadge";
import { PcbGridCanvas } from "../inspection/PcbGridCanvas";

type ReviewFilter = "all_escalated" | "collapse" | "contradiction" | "retry_parse" | "resolved";

const FILTERS: Array<{ id: ReviewFilter; label: string }> = [
  { id: "all_escalated", label: "All Escalated" },
  { id: "collapse", label: "Collapse Guard" },
  { id: "contradiction", label: "Contradiction" },
  { id: "retry_parse", label: "Parser / Retry" },
  { id: "resolved", label: "Resolved" },
];

export function ReviewQueueView() {
  const {
    records,
    approveReview,
    resolveReviewWithEdits,
    flagForAudit,
    apiMode,
    injectBatch,
  } = useTraceQueryStore();

  const [filter, setFilter] = useState<ReviewFilter>("all_escalated");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [draftClasses, setDraftClasses] = useState<CanonicalClass[]>([]);
  const [draftRegions, setDraftRegions] = useState<GridCell[]>([]);
  const [draftNotes, setDraftNotes] = useState("");

  const filtered = useMemo(() => {
    return records.filter((r) => {
      const isResolved =
        r.outcome === "resolved_approved" ||
        r.outcome === "resolved_edited" ||
        r.outcome === "flagged_audit";
      if (filter === "resolved") return isResolved;
      if (r.outcome !== "escalated") return false;
      if (filter === "all_escalated") return true;
      if (filter === "collapse") return r.escalationTrigger === "collapse_guard_hit";
      if (filter === "contradiction")
        return (
          r.escalationTrigger === "t1_t2_contradiction" ||
          r.escalationTrigger === "t3_none_with_defect"
        );
      return (
        r.escalationTrigger === "t1_unparseable" ||
        r.escalationTrigger === "t2_unparseable" ||
        r.escalationTrigger === "t2_invalid_class" ||
        r.escalationTrigger === "t3_unparseable" ||
        r.escalationTrigger === "t4_parse_or_equality_failed"
      );
    });
  }, [records, filter]);

  const activeRecord = useMemo(
    () => filtered.find((r) => r.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId]
  );

  // Sync edit drafts when selection changes
  useEffect(() => {
    if (!activeRecord) return;
    setSelectedId(activeRecord.id);
    setDraftClasses(activeRecord.tiers.t2 ? [...activeRecord.tiers.t2] : ["clean"]);
    setDraftRegions(Array.isArray(activeRecord.tiers.t3) ? [...activeRecord.tiers.t3] : []);
    setDraftNotes(activeRecord.review?.reviewerNotes ?? "");
    setEditMode(false);
  }, [activeRecord?.id]);

  // Keyboard shortcuts J / K / A / E
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (filtered.length === 0 || !activeRecord) return;

      const idx = filtered.findIndex((r) => r.id === activeRecord.id);
      if (e.key === "j" || e.key === "J") {
        e.preventDefault();
        const next = filtered[Math.min(filtered.length - 1, idx + 1)];
        setSelectedId(next.id);
      } else if (e.key === "k" || e.key === "K") {
        e.preventDefault();
        const prev = filtered[Math.max(0, idx - 1)];
        setSelectedId(prev.id);
      } else if ((e.key === "a" || e.key === "A") && activeRecord.outcome === "escalated") {
        e.preventDefault();
        void approveReview(activeRecord.id);
      } else if ((e.key === "e" || e.key === "E") && activeRecord.outcome === "escalated") {
        e.preventDefault();
        setEditMode(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [filtered, activeRecord, approveReview]);

  const toggleClass = (cls: CanonicalClass) => {
    setDraftClasses((prev) => {
      if (cls === "clean") return ["clean"];
      const withoutClean = prev.filter((c) => c !== "clean");
      return withoutClean.includes(cls)
        ? withoutClean.filter((c) => c !== cls)
        : [...withoutClean, cls];
    });
  };

  const toggleRegion = (cell: GridCell) => {
    setDraftRegions((prev) =>
      prev.includes(cell) ? prev.filter((c) => c !== cell) : [...prev, cell]
    );
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 sm:px-6 py-6 overflow-y-auto tq-scroll">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[24px] sm:text-[28px] font-bold tracking-[-0.02em]">
            Human Review Queue
          </h1>
          <p className="text-[13.5px] mt-1" style={{ color: "var(--on-surface-variant)" }}>
            Escalated and flagged boards awaiting qualified reviewer sign-off ·{" "}
            <span className="font-mono text-[12px]">J/K navigate · A approve · E edit</span>
          </p>
        </div>
        <button
          type="button"
          onClick={() => void injectBatch(8)}
          className="inline-flex h-10 items-center gap-2 rounded-full px-4 text-[13px] font-medium hover:bg-[var(--surface-container-high)] cursor-pointer"
          style={{ backgroundColor: "var(--surface-container)", color: "var(--on-surface)" }}
        >
          Queue +8 mixed boards
        </button>
      </div>

      {/* Filter pills with layoutId */}
      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className="relative rounded-full px-3.5 py-2 text-[12.5px] font-medium transition-colors cursor-pointer"
              style={{ color: active ? "var(--on-surface)" : "var(--on-surface-variant)" }}
            >
              {active && (
                <motion.span
                  layoutId="review-filter-pill"
                  transition={SPRING_SNAPPY}
                  className="absolute inset-0 rounded-full"
                  style={{ backgroundColor: "var(--surface-container-high)" }}
                />
              )}
              <span className="relative z-10">{f.label}</span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div
          className="flex flex-col items-center justify-center gap-2 rounded-[24px] p-12 text-center"
          style={{
            backgroundColor: "var(--surface-container-low)",
            border: "1px solid var(--outline-variant)",
          }}
        >
          <ShieldAlert size={28} style={{ color: "var(--on-surface-variant)" }} />
          <p className="font-display text-[17px] font-bold">No items in this view</p>
          <p className="max-w-[400px] text-[13px]" style={{ color: "var(--on-surface-variant)" }}>
            Run a PKU collapse-guard or SolDef contradiction preset — or inject a mixed batch — to review escalated boards here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-4">
          {/* Queue List */}
          <div className="flex flex-col gap-2 max-h-[640px] overflow-y-auto tq-scroll pr-1">
            {filtered.map((rec) => {
              const selected = activeRecord?.id === rec.id;
              return (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => setSelectedId(rec.id)}
                  className="flex items-center gap-3 rounded-[18px] p-3 text-left transition-colors cursor-pointer"
                  style={{
                    backgroundColor: selected
                      ? "var(--surface-container-high)"
                      : "var(--surface-container-low)",
                    border: selected
                      ? "1px solid var(--accent-subtle)"
                      : "1px solid var(--outline-variant)",
                  }}
                >
                  <img
                    src={rec.imageUrl}
                    alt={rec.boardId}
                    className="h-12 w-12 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[12.5px] font-medium tabular-nums">
                        {rec.boardId}
                      </span>
                      <StatusBadge outcome={rec.outcome} compact />
                    </div>
                    <p
                      className="text-[11.5px] truncate mt-0.5"
                      style={{ color: "var(--on-surface-variant)" }}
                    >
                      {rec.source} · {rec.escalationReason ?? "Resolved"}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Detail & Label Correction Form */}
          {activeRecord && (
            <div
              className="flex flex-col gap-5 rounded-[24px] p-5 sm:p-6"
              style={{
                backgroundColor: "var(--surface-container-low)",
                border: "1px solid var(--outline-variant)",
              }}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-[20px] font-bold tabular-nums">
                      {activeRecord.boardId}
                    </h2>
                    <StatusBadge outcome={activeRecord.outcome} compact />
                    {activeRecord.escalationTrigger !== "none" && (
                      <TriggerChip label={activeRecord.escalationTrigger} />
                    )}
                  </div>
                  <p className="text-[13px] mt-1" style={{ color: "var(--on-surface-variant)" }}>
                    {activeRecord.escalationReason ?? "Previously resolved item."}
                  </p>
                </div>

                {activeRecord.outcome === "escalated" && !editMode && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void approveReview(activeRecord.id, draftNotes || undefined)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[13px] font-medium cursor-pointer"
                      style={{ backgroundColor: "var(--accent)", color: "var(--accent-on)" }}
                    >
                      <Check size={15} />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditMode(true)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[13px] font-medium cursor-pointer"
                      style={{
                        backgroundColor: "var(--surface)",
                        color: "var(--on-surface)",
                        border: "1px solid var(--outline-variant)",
                      }}
                    >
                      <Edit3 size={14} />
                      <span>Edit Labels</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void flagForAudit(activeRecord.id, draftNotes || undefined)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium hover:bg-[var(--surface-container-high)] cursor-pointer"
                      style={{ color: "var(--on-surface-variant)" }}
                    >
                      <Flag size={14} />
                      <span>Flag</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-[240px_1fr] gap-5">
                <div>
                  <PcbGridCanvas
                    imageUrl={activeRecord.imageUrl}
                    alt={`${activeRecord.source} ${activeRecord.boardId}`}
                    activeCells={editMode ? draftRegions : Array.isArray(activeRecord.tiers.t3) ? activeRecord.tiers.t3 : []}
                    showGrid
                    showLabels
                    onToggleCell={editMode ? toggleRegion : undefined}
                  />
                  {editMode && (
                    <p className="mt-2 text-[11.5px] text-center" style={{ color: "var(--on-surface-variant)" }}>
                      Click 3×3 grid cells to toggle affected regions.
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-4">
                  <div>
                    <div
                      className="text-[11px] font-medium uppercase tracking-[0.05em] mb-2"
                      style={{ color: "var(--on-surface-variant)" }}
                    >
                      {editMode ? "Canonical 21-Class Selector" : "Predicted Defect Classes (T2)"}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {editMode
                        ? CANONICAL_21.map((cls) => {
                            const selected = draftClasses.includes(cls);
                            return (
                              <button
                                key={cls}
                                type="button"
                                onClick={() => toggleClass(cls)}
                                aria-pressed={selected}
                                className="rounded-full px-2.5 py-1 text-[12px] font-medium transition-colors cursor-pointer"
                                style={{
                                  backgroundColor: selected
                                    ? "var(--accent)"
                                    : "var(--surface-container)",
                                  color: selected
                                    ? "var(--accent-on)"
                                    : "var(--on-surface-variant)",
                                }}
                              >
                                {cls}
                              </button>
                            );
                          })
                        : (activeRecord.tiers.t2 ?? []).map((cls) => (
                            <span
                              key={cls}
                              className="rounded-full px-3 py-1 text-[12.5px] font-medium"
                              style={{
                                backgroundColor: "var(--surface-container-high)",
                                color: "var(--on-surface)",
                              }}
                            >
                              {cls}
                            </span>
                          ))}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="tq-reviewer-notes"
                      className="block text-[11px] font-medium uppercase tracking-[0.05em] mb-1.5"
                      style={{ color: "var(--on-surface-variant)" }}
                    >
                      Reviewer Notes
                    </label>
                    <textarea
                      id="tq-reviewer-notes"
                      rows={3}
                      value={draftNotes}
                      onChange={(e) => setDraftNotes(e.target.value)}
                      placeholder="Add reasoning, lighting observation, or template reference…"
                      className="w-full rounded-2xl px-3.5 py-2.5 text-[13.5px] outline-none resize-none"
                      style={{
                        backgroundColor: "var(--surface)",
                        color: "var(--on-surface)",
                        border: "1px solid var(--outline-variant)",
                      }}
                    />
                  </div>

                  {editMode && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          void resolveReviewWithEdits(
                            activeRecord.id,
                            draftClasses,
                            draftRegions,
                            draftNotes
                          );
                          setEditMode(false);
                        }}
                        className="inline-flex h-10 items-center gap-1.5 rounded-full px-5 text-[13px] font-medium cursor-pointer"
                        style={{ backgroundColor: "var(--accent)", color: "var(--accent-on)" }}
                      >
                        <Check size={15} />
                        <span>Save Corrections & Resolve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditMode(false)}
                        className="inline-flex h-10 items-center rounded-full px-4 text-[13px] font-medium hover:bg-[var(--surface-container-high)] cursor-pointer"
                        style={{ color: "var(--on-surface-variant)" }}
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Restrained Safety / Oversight Footer */}
      <p className="text-[12px] pt-2" style={{ color: "var(--on-surface-variant)" }}>
        AI-assisted decision support — escalated and safety-critical boards require qualified human sign-off.{" "}
        {apiMode === "demo"
          ? "Simulated reviewer mode active in Demo Mode (corrections persisted locally in localStorage)."
          : "Corrections POST directly to /api/review/{board_id}."}
      </p>
    </div>
  );
}
