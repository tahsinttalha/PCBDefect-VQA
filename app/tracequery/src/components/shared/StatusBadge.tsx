import { AlertTriangle, Ban, CheckCircle2, Clock3, ShieldAlert, ShieldCheck, Flag } from "lucide-react";
import type { OutcomeStatus } from "../../services/inspectionApi";

interface StatusBadgeProps {
  outcome: OutcomeStatus;
  compact?: boolean;
}

const META: Record<
  OutcomeStatus,
  { label: string; short: string; fg: string; bg: string; icon: typeof CheckCircle2 }
> = {
  running: {
    label: "Running Pipeline",
    short: "Running",
    fg: "var(--status-run-fg)",
    bg: "var(--status-run-bg)",
    icon: Clock3,
  },
  rejected_non_pcb: {
    label: "Rejected — Not a PCB",
    short: "Rejected",
    fg: "var(--status-escalate-fg)",
    bg: "var(--status-escalate-bg)",
    icon: Ban,
  },
  accepted_clean: {
    label: "Accepted — Clean",
    short: "Clean",
    fg: "var(--status-clean-fg)",
    bg: "var(--status-clean-bg)",
    icon: ShieldCheck,
  },
  accepted_defective: {
    label: "Accepted — Defective",
    short: "Defective",
    fg: "var(--status-defect-fg)",
    bg: "var(--status-defect-bg)",
    icon: CheckCircle2,
  },
  escalated: {
    label: "Escalated — Review Needed",
    short: "Escalated",
    fg: "var(--status-escalate-fg)",
    bg: "var(--status-escalate-bg)",
    icon: ShieldAlert,
  },
  resolved_approved: {
    label: "Resolved — Approved",
    short: "Approved",
    fg: "var(--status-clean-fg)",
    bg: "var(--status-clean-bg)",
    icon: ShieldCheck,
  },
  resolved_edited: {
    label: "Resolved — Labels Corrected",
    short: "Corrected",
    fg: "var(--status-defect-fg)",
    bg: "var(--status-defect-bg)",
    icon: CheckCircle2,
  },
  flagged_audit: {
    label: "Flagged for Audit",
    short: "Audit Flag",
    fg: "var(--status-run-fg)",
    bg: "var(--status-run-bg)",
    icon: Flag,
  },
};

export function StatusBadge({ outcome, compact = false }: StatusBadgeProps) {
  const m = META[outcome];
  const Icon = m.icon;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full font-medium whitespace-nowrap select-none"
      style={{
        color: m.fg,
        backgroundColor: m.bg,
        padding: compact ? "3px 9px" : "4px 11px",
        fontSize: compact ? "11.5px" : "12px",
      }}
    >
      <Icon size={compact ? 12 : 13.5} strokeWidth={2} aria-hidden="true" />
      <span>{compact ? m.short : m.label}</span>
    </span>
  );
}

export function TriggerChip({ label }: { label: string }) {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium whitespace-nowrap"
      style={{
        color: "var(--status-escalate-fg)",
        backgroundColor: "var(--surface-container-high)",
      }}
    >
      <AlertTriangle size={11.5} strokeWidth={2} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
