import type { CanonicalClass, GridCell, SourceDomain } from "../data/taxonomy";

export type AgentRoleId =
  | "t1_screener"
  | "t2_clean_gate"
  | "t2_collapse_guard"
  | "t3_localiser"
  | "t4_impact_retry"
  | "human_review";

export type StepStatus =
  | "pending"
  | "running"
  | "retrying"
  | "completed"
  | "skipped"
  | "escalated";

export type OutcomeStatus =
  | "running"
  | "rejected_non_pcb"
  | "accepted_clean"
  | "accepted_defective"
  | "escalated"
  | "resolved_approved"
  | "resolved_edited"
  | "flagged_audit";

export type EscalationTrigger =
  | "none"
  | "non_pcb_image"
  | "t1_unparseable"
  | "t1_t2_contradiction"
  | "t2_unparseable"
  | "t2_invalid_class"
  | "collapse_guard_hit"
  | "t3_unparseable"
  | "t3_none_with_defect"
  | "t3_low_reliability_domain"
  | "t4_parse_or_equality_failed";

export interface AgentStepTrace {
  stepNumber: 1 | 2 | 3 | 4 | 5 | 6;
  roleId: AgentRoleId;
  title: string;
  status: StepStatus;
  latencyMs: number;
  tokensUsed: number;
  detail: string;
  rawOutput?: string;
  parserCheck?: "pass" | "fail" | "skipped";
  contradictionCheck?: "pass" | "fail" | "skipped";
  collapseCheck?: "pass" | "flagged" | "skipped";
  retriedAt224?: boolean;
}

export interface TierOutputs {
  t1: "Yes" | "No" | "unparsed" | null;
  t2: CanonicalClass[] | null;
  t3: GridCell[] | "none" | null;
  t4: string | null;
  t4TokenCapUsed: 96 | 224 | null;
  t4Retried: boolean;
  t4ExactSetMatch: boolean | null;
}

export interface ReviewCorrection {
  correctedClasses: CanonicalClass[];
  correctedRegions: GridCell[];
  reviewerNotes: string;
  action: "approved" | "edited" | "flagged_audit";
  resolvedAtIso: string;
}

export interface InspectionRecord {
  id: string;
  boardId: string;
  source: SourceDomain;
  modelId: string;
  filename: string;
  imageUrl: string;
  operatorNote?: string;
  isDemoPreset: boolean;
  startedAtIso: string;
  completedAtIso?: string;
  outcome: OutcomeStatus;
  escalationTrigger: EscalationTrigger;
  escalationReason?: string;
  savedCalls: number;
  savedTokens: number;
  totalLatencyMs: number;
  totalTokens: number;
  tiers: TierOutputs;
  steps: AgentStepTrace[];
  review?: ReviewCorrection;
}

export interface LiveEventEntry {
  id: string;
  timestamp: string;
  boardId: string;
  source: SourceDomain;
  roleId: AgentRoleId;
  transition: string;
  outcome: "ok" | "retry" | "escalated" | "early_stop" | "running";
}

export interface InspectRequest {
  boardId: string;
  source: SourceDomain;
  filename: string;
  imageUrl: string;
  modelId: string;
  t4TokenCap?: 96 | 224;
  operatorNote?: string;
  presetId?: string;
}

export interface AgentStreamSnapshot {
  inFlight: number;
  earlyStops: number;
  totalCompleted: number;
  retriedCount: number;
  escalatedCount: number;
  savedCalls: number;
  savedTokens: number;
  roleCounts: Record<AgentRoleId, number>;
  roleAvgLatencyMs: Record<AgentRoleId, number>;
}

export interface InspectionApiAdapter {
  mode: "demo" | "fastapi";
  inspectBoard(
    req: InspectRequest,
    onProgress: (partial: InspectionRecord, event?: LiveEventEntry) => void
  ): Promise<InspectionRecord>;
  submitBatch(
    reqs: InspectRequest[],
    onProgress: (partial: InspectionRecord, event?: LiveEventEntry) => void
  ): Promise<InspectionRecord[]>;
  fetchReviewQueue(): Promise<InspectionRecord[]>;
  submitReview(boardId: string, correction: ReviewCorrection): Promise<{ ok: boolean }>;
  subscribeTelemetry?(onSnapshot: (snap: AgentStreamSnapshot) => void): () => void;
}
