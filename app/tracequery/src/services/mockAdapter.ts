import { CANONICAL_IMPACTS, GRID_9, type CanonicalClass, type GridCell, type SourceDomain } from "../data/taxonomy";
import { pickDemoScenarioById, type DemoPreset } from "../data/demoPresets";
import type {
  AgentRoleId,
  AgentStepTrace,
  EscalationTrigger,
  InspectionApiAdapter,
  InspectionRecord,
  InspectRequest,
  LiveEventEntry,
  ReviewCorrection,
} from "./inspectionApi";

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString("en-GB", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatImpactLines(classes: CanonicalClass[]): string {
  if (classes.length === 1 && classes[0] === "clean") return "clean";
  return classes
    .filter((c): c is Exclude<CanonicalClass, "clean"> => c !== "clean")
    .map((c) => `${c}: ${CANONICAL_IMPACTS[c]}`)
    .join("\n");
}

function inferScenarioFromRequest(req: InspectRequest): DemoPreset["simScenario"] {
  const preset = pickDemoScenarioById(req.presetId);
  if (preset) return preset.simScenario;

  const low = req.filename.toLowerCase();
  if (low.includes("clean") || low.includes("good") || low.includes("ok")) {
    return { t1: "No", t2: ["clean"], t3: "none" };
  }
  if (req.source === "DeepPCB") {
    return {
      t1: "Yes",
      t2: ["mousebite", "open", "pin-hole", "short", "spur"],
      t3: ["top-left", "centre", "bottom-middle"],
      t4MissingOn96: true,
    };
  }
  if (req.source === "PKU-Market-PCB") {
    return {
      t1: "Yes",
      t2: ["open"],
      t3: ["centre-left"],
      collapseHit: true,
      collapseLabel: "PKU single-label 'open' collapse (validation dominance > 80%)",
    };
  }
  if (req.source === "SolDef_AI") {
    return {
      t1: "Yes",
      t2: ["defective solder joint"],
      t3: ["centre"],
    };
  }
  return {
    t1: "Yes",
    t2: ["surface scratch"],
    t3: ["centre"],
  };
}

function makeEvent(
  boardId: string,
  source: SourceDomain,
  roleId: AgentRoleId,
  transition: string,
  outcome: LiveEventEntry["outcome"]
): LiveEventEntry {
  return {
    id: `${boardId}-${roleId}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: nowTimeLabel(),
    boardId,
    source,
    roleId,
    transition,
    outcome,
  };
}

function initialSteps(): AgentStepTrace[] {
  return [
    { stepNumber: 1, roleId: "t1_screener", title: "Step 1 · Screen Agent (T1)", status: "pending", latencyMs: 0, tokensUsed: 0, detail: "Awaiting intake." },
    { stepNumber: 2, roleId: "t2_clean_gate", title: "Step 2 · Clean Check / Early-Stop Gate", status: "pending", latencyMs: 0, tokensUsed: 0, detail: "Triggered if T1 answers No." },
    { stepNumber: 3, roleId: "t2_collapse_guard", title: "Step 3 · Classifier & Collapse Guard (T2)", status: "pending", latencyMs: 0, tokensUsed: 0, detail: "Triggered if T1 answers Yes." },
    { stepNumber: 4, roleId: "t3_localiser", title: "Step 4 · Localisation Agent (T3 · 3×3)", status: "pending", latencyMs: 0, tokensUsed: 0, detail: "Row-major grid prediction." },
    { stepNumber: 5, roleId: "t4_impact_retry", title: "Step 5 · Impact & Retry Agent (T4)", status: "pending", latencyMs: 0, tokensUsed: 0, detail: "Bidirectional T4 == T2 check + 1 bounded 224-tok retry." },
    { stepNumber: 6, roleId: "human_review", title: "Step 6 · Human Review & Escalation Gate", status: "pending", latencyMs: 0, tokensUsed: 0, detail: "Final routing ledger." },
  ];
}

function sortRowMajor(cells: GridCell[]): GridCell[] {
  return GRID_9.filter((g) => cells.includes(g));
}

export class MockInspectionAdapter implements InspectionApiAdapter {
  mode = "demo" as const;
  private isPaused: () => boolean;
  private reviewStore = new Map<string, InspectionRecord>();

  constructor(isPaused: () => boolean = () => false) {
    this.isPaused = isPaused;
  }

  private async waitRespectingPause(ms: number): Promise<void> {
    const chunk = 80;
    let remaining = ms;
    while (remaining > 0) {
      while (this.isPaused()) {
        await delay(120);
      }
      const step = Math.min(chunk, remaining);
      await delay(step);
      remaining -= step;
    }
  }

  async inspectBoard(
    req: InspectRequest,
    onProgress: (partial: InspectionRecord, event?: LiveEventEntry) => void
  ): Promise<InspectionRecord> {
    const scenario = inferScenarioFromRequest(req);
    const id = `${req.boardId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const steps = initialSteps();

    const record: InspectionRecord = {
      id,
      boardId: req.boardId,
      source: req.source,
      modelId: req.modelId,
      filename: req.filename,
      imageUrl: req.imageUrl,
      operatorNote: req.operatorNote,
      isDemoPreset: Boolean(req.presetId),
      startedAtIso: new Date().toISOString(),
      outcome: "running",
      escalationTrigger: "none",
      savedCalls: 0,
      savedTokens: 0,
      totalLatencyMs: 0,
      totalTokens: 0,
      tiers: {
        t1: null,
        t2: null,
        t3: null,
        t4: null,
        t4TokenCapUsed: null,
        t4Retried: false,
        t4ExactSetMatch: null,
      },
      steps,
    };

    const emit = (ev?: LiveEventEntry) => {
      const totalLatencyMs = record.steps.reduce((acc, s) => acc + s.latencyMs, 0);
      const totalTokens = record.steps.reduce((acc, s) => acc + s.tokensUsed, 0);
      onProgress(
        {
          ...record,
          totalLatencyMs,
          totalTokens,
          tiers: { ...record.tiers },
          steps: record.steps.map((s) => ({ ...s })),
        },
        ev
      );
    };

    // STEP 1 — Screen Agent (T1)
    record.steps[0] = {
      ...record.steps[0],
      status: "running",
      detail: "Evaluating binary defect presence (Yes/No)…",
    };
    emit(makeEvent(req.boardId, req.source, "t1_screener", "Intake → T1 Screener", "running"));
    await this.waitRespectingPause(320 + Math.floor(Math.random() * 140));

    const l1 = 165 + Math.floor(Math.random() * 90);
    record.tiers.t1 = scenario.t1;
    record.steps[0] = {
      ...record.steps[0],
      status: scenario.t1 === "unparsed" ? "escalated" : "completed",
      latencyMs: l1,
      tokensUsed: 4,
      rawOutput: scenario.t1 === "unparsed" ? "Maybe defective?" : scenario.t1,
      parserCheck: scenario.t1 === "unparsed" ? "fail" : "pass",
      detail: scenario.t1 === "unparsed" ? "Unparseable T1 output; escalated immediately." : `Parsed "${scenario.t1}" cleanly.`,
    };
    if (scenario.t1 === "unparsed") {
      return this.escalate(record, "t1_unparseable", "T1 Screener returned unparseable text.", emit);
    }
    emit(makeEvent(req.boardId, req.source, "t1_screener", `T1 answered ${scenario.t1}`, "ok"));

    // STEP 2 — Clean Check / Early-Stop Gate (T2 on "No")
    if (scenario.t1 === "No") {
      record.steps[1] = {
        ...record.steps[1],
        status: "running",
        detail: "Reusing deterministic T2 check for contradiction verification…",
      };
      emit(makeEvent(req.boardId, req.source, "t2_clean_gate", "T1=No → T2 Clean Gate", "running"));
      await this.waitRespectingPause(340 + Math.floor(Math.random() * 130));

      const l2 = 210 + Math.floor(Math.random() * 100);
      record.tiers.t2 = scenario.t2;

      if (scenario.contradiction || scenario.t2.some((c) => c !== "clean")) {
        record.steps[1] = {
          ...record.steps[1],
          status: "escalated",
          latencyMs: l2,
          tokensUsed: 14,
          rawOutput: scenario.t2.join(", "),
          parserCheck: "pass",
          contradictionCheck: "fail",
          detail: `T1–T2 contradiction: T1 predicted "No" while T2 listed "${scenario.t2.join(", ")}".`,
        };
        record.steps[2] = { ...record.steps[2], status: "skipped", detail: "Handled by Clean Gate branch." };
        record.steps[3] = { ...record.steps[3], status: "skipped", detail: "Halted due to T1–T2 contradiction." };
        record.steps[4] = { ...record.steps[4], status: "skipped", detail: "Halted due to T1–T2 contradiction." };
        return this.escalate(
          record,
          "t1_t2_contradiction",
          `T1 answered "No" but T2 detected: ${scenario.t2.join(", ")}.`,
          emit
        );
      }

      // Clean early stop! Skip T3 & T4 and credit saved calls/tokens.
      record.savedCalls = 2;
      record.savedTokens = 144;
      record.tiers.t3 = "none";
      record.tiers.t4 = "clean";
      record.tiers.t4TokenCapUsed = 96;
      record.tiers.t4ExactSetMatch = true;
      record.steps[1] = {
        ...record.steps[1],
        status: "completed",
        latencyMs: l2,
        tokensUsed: 6,
        rawOutput: "clean",
        parserCheck: "pass",
        contradictionCheck: "pass",
        detail: "Verified clean. Stopped early — skipped T3 & T4 (saved 2 calls / ~144 tokens).",
      };
      record.steps[2] = { ...record.steps[2], status: "skipped", detail: "Skipped (T1 answered No)." };
      record.steps[3] = { ...record.steps[3], status: "skipped", detail: "Skipped via Step 2 early-stop." };
      record.steps[4] = { ...record.steps[4], status: "skipped", detail: "Skipped via Step 2 early-stop." };
      record.steps[5] = {
        ...record.steps[5],
        status: "completed",
        latencyMs: 12,
        tokensUsed: 0,
        detail: "Accepted — Clean (auto-routed to completed ledger).",
      };
      record.outcome = "accepted_clean";
      record.completedAtIso = new Date().toISOString();
      record.totalLatencyMs = record.steps.reduce((a, s) => a + s.latencyMs, 0);
      record.totalTokens = record.steps.reduce((a, s) => a + s.tokensUsed, 0);
      emit(makeEvent(req.boardId, req.source, "t2_clean_gate", "Early-Stop → Accepted Clean (2 calls saved)", "early_stop"));
      return record;
    }

    // STEP 3 — Classifier & Collapse Guard (T2 on "Yes")
    record.steps[1] = { ...record.steps[1], status: "skipped", detail: "Skipped (T1 answered Yes)." };
    record.steps[2] = {
      ...record.steps[2],
      status: "running",
      detail: "Validating 21-class taxonomy and checking validation-derived collapse rules…",
    };
    emit(makeEvent(req.boardId, req.source, "t2_collapse_guard", "T1=Yes → T2 Collapse Guard", "running"));
    await this.waitRespectingPause(360 + Math.floor(Math.random() * 140));

    const l3 = 230 + Math.floor(Math.random() * 120);
    record.tiers.t2 = scenario.t2;

    if (scenario.collapseHit) {
      record.steps[2] = {
        ...record.steps[2],
        status: "escalated",
        latencyMs: l3,
        tokensUsed: 12,
        rawOutput: scenario.t2.join(", "),
        parserCheck: "pass",
        contradictionCheck: "pass",
        collapseCheck: "flagged",
        detail: scenario.collapseLabel ?? "Matched validation-derived collapse pattern.",
      };
      record.steps[3] = { ...record.steps[3], status: "skipped", detail: "Escalated before localisation." };
      record.steps[4] = { ...record.steps[4], status: "skipped", detail: "Escalated before impact generation." };
      return this.escalate(
        record,
        "collapse_guard_hit",
        scenario.collapseLabel ?? `Collapse pattern flagged on ${req.source}.`,
        emit
      );
    }

    record.steps[2] = {
      ...record.steps[2],
      status: "completed",
      latencyMs: l3,
      tokensUsed: 18,
      rawOutput: scenario.t2.join(", "),
      parserCheck: "pass",
      contradictionCheck: "pass",
      collapseCheck: "pass",
      detail: `Verified ${scenario.t2.length} canonical class(es); no collapse rule triggered.`,
    };
    emit(makeEvent(req.boardId, req.source, "t2_collapse_guard", `T2 passed (${scenario.t2.length} class${scenario.t2.length === 1 ? "" : "es"})`, "ok"));

    // STEP 4 — Localisation Agent (T3)
    record.steps[3] = {
      ...record.steps[3],
      status: "running",
      detail: "Predicting 3×3 spatial grid cells (row-major order)…",
    };
    emit(makeEvent(req.boardId, req.source, "t3_localiser", "T2 → T3 Localiser (3×3)", "running"));
    await this.waitRespectingPause(320 + Math.floor(Math.random() * 140));

    const l4 = 240 + Math.floor(Math.random() * 130);
    const orderedCells = Array.isArray(scenario.t3) ? sortRowMajor(scenario.t3) : "none";
    record.tiers.t3 = orderedCells;

    if (orderedCells === "none" && scenario.t2.some((c) => c !== "clean")) {
      record.steps[3] = {
        ...record.steps[3],
        status: "escalated",
        latencyMs: l4,
        tokensUsed: 8,
        rawOutput: "none",
        parserCheck: "pass",
        contradictionCheck: "fail",
        detail: "T3 emitted 'none' while T2 reported a defect.",
      };
      record.steps[4] = { ...record.steps[4], status: "skipped", detail: "Halted due to T2–T3 mismatch." };
      return this.escalate(record, "t3_none_with_defect", "T3 returned 'none' while T2 detected defects.", emit);
    }

    if (scenario.t3LowReliabilityDomain) {
      record.steps[3] = {
        ...record.steps[3],
        status: "escalated",
        latencyMs: l4,
        tokensUsed: 12,
        rawOutput: Array.isArray(orderedCells) ? orderedCells.join(", ") : "none",
        parserCheck: "pass",
        detail: "Validation-gated low-reliability localisation domain.",
      };
      return this.escalate(record, "t3_low_reliability_domain", "Domain flagged below reliability gate for T3.", emit);
    }

    record.steps[3] = {
      ...record.steps[3],
      status: "completed",
      latencyMs: l4,
      tokensUsed: 14,
      rawOutput: Array.isArray(orderedCells) ? orderedCells.join(", ") : "none",
      parserCheck: "pass",
      contradictionCheck: "pass",
      detail: `Row-major cells: ${Array.isArray(orderedCells) ? orderedCells.join(", ") : "none"}.`,
    };
    emit(makeEvent(req.boardId, req.source, "t3_localiser", `T3 localised (${Array.isArray(orderedCells) ? orderedCells.length : 0} cells)`, "ok"));

    // STEP 5 — Impact & Retry Agent (T4)
    const fullImpact = formatImpactLines(scenario.t2);
    const initialCap: 96 | 224 = req.t4TokenCap ?? 96;
    record.steps[4] = {
      ...record.steps[4],
      status: "running",
      detail: `Generating impact lines (${initialCap}-tok cap) and checking bidirectional T4 == T2…`,
    };
    emit(makeEvent(req.boardId, req.source, "t4_impact_retry", `T3 → T4 Impact (${initialCap} tok)`, "running"));
    await this.waitRespectingPause(380 + Math.floor(Math.random() * 140));

    const l5a = 410 + Math.floor(Math.random() * 160);
    if (scenario.t4MissingOn96 && initialCap === 96) {
      // Trigger bounded 1x retry at 224 tokens
      record.tiers.t4Retried = true;
      record.tiers.t4TokenCapUsed = 224;
      record.steps[4] = {
        ...record.steps[4],
        status: "retrying",
        latencyMs: l5a,
        tokensUsed: 96,
        retriedAt224: true,
        parserCheck: "fail",
        contradictionCheck: "fail",
        detail: "Truncated/missing trailing defect line at 96 tokens — running 1 bounded retry at 224 tokens…",
      };
      emit(makeEvent(req.boardId, req.source, "t4_impact_retry", "T4 truncated at 96 → Retry 224 tok", "retry"));
      await this.waitRespectingPause(560 + Math.floor(Math.random() * 180));

      const l5b = 620 + Math.floor(Math.random() * 180);
      if (scenario.t4FailOnRetry) {
        const partialLines = formatImpactLines(scenario.t2.slice(0, Math.max(1, scenario.t2.length - 1)));
        record.tiers.t4 = partialLines;
        record.tiers.t4ExactSetMatch = false;
        record.steps[4] = {
          ...record.steps[4],
          status: "escalated",
          latencyMs: l5a + l5b,
          tokensUsed: 96 + 188,
          rawOutput: partialLines,
          parserCheck: "pass",
          contradictionCheck: "fail",
          retriedAt224: true,
          detail: "224-token retry still failed exact bidirectional T4 == T2 equality (1 class omitted). Escalating.",
        };
        return this.escalate(
          record,
          "t4_parse_or_equality_failed",
          "T4 failed exact bidirectional set equality (T4 == T2) even after 224-token retry.",
          emit
        );
      }

      record.tiers.t4 = fullImpact;
      record.tiers.t4ExactSetMatch = true;
      record.steps[4] = {
        ...record.steps[4],
        status: "completed",
        latencyMs: l5a + l5b,
        tokensUsed: 96 + 168,
        rawOutput: fullImpact,
        parserCheck: "pass",
        contradictionCheck: "pass",
        retriedAt224: true,
        detail: `Recovered at 224 tokens — exact bidirectional T4 == T2 match (${scenario.t2.length}/${scenario.t2.length} classes).`,
      };
      emit(makeEvent(req.boardId, req.source, "t4_impact_retry", "T4 224-tok retry recovered (exact match)", "ok"));
    } else {
      record.tiers.t4 = fullImpact;
      record.tiers.t4TokenCapUsed = initialCap;
      record.tiers.t4ExactSetMatch = true;
      record.steps[4] = {
        ...record.steps[4],
        status: "completed",
        latencyMs: l5a,
        tokensUsed: Math.min(initialCap, 42 + scenario.t2.length * 22),
        rawOutput: fullImpact,
        parserCheck: "pass",
        contradictionCheck: "pass",
        detail: `Exact bidirectional T4 == T2 match (${scenario.t2.length}/${scenario.t2.length} classes) at ${initialCap} tokens.`,
      };
      emit(makeEvent(req.boardId, req.source, "t4_impact_retry", "T4 exact equality passed", "ok"));
    }

    // STEP 6 — Accepted Defective
    record.steps[5] = {
      ...record.steps[5],
      status: "completed",
      latencyMs: 14,
      tokensUsed: 0,
      detail: "Accepted — Defective (all guardrails and equality checks passed).",
    };
    record.outcome = "accepted_defective";
    record.completedAtIso = new Date().toISOString();
    record.totalLatencyMs = record.steps.reduce((a, s) => a + s.latencyMs, 0);
    record.totalTokens = record.steps.reduce((a, s) => a + s.tokensUsed, 0);
    emit(makeEvent(req.boardId, req.source, "human_review", "Accepted — Defective", "ok"));
    return record;
  }

  private escalate(
    record: InspectionRecord,
    trigger: EscalationTrigger,
    reason: string,
    emit: (ev?: LiveEventEntry) => void
  ): InspectionRecord {
    record.escalationTrigger = trigger;
    record.escalationReason = reason;
    record.outcome = "escalated";
    record.completedAtIso = new Date().toISOString();
    record.steps[5] = {
      ...record.steps[5],
      status: "escalated",
      latencyMs: 10,
      tokensUsed: 0,
      detail: `Routed to Human Review Queue (${trigger}).`,
    };
    record.totalLatencyMs = record.steps.reduce((a, s) => a + s.latencyMs, 0);
    record.totalTokens = record.steps.reduce((a, s) => a + s.tokensUsed, 0);
    this.reviewStore.set(record.boardId, record);
    emit(makeEvent(record.boardId, record.source, "human_review", `Escalated → ${trigger}`, "escalated"));
    return record;
  }

  async submitBatch(
    reqs: InspectRequest[],
    onProgress: (partial: InspectionRecord, event?: LiveEventEntry) => void
  ): Promise<InspectionRecord[]> {
    // Run with bounded concurrency of 3 so live agent swimlanes visibly distribute work
    const results: InspectionRecord[] = [];
    let cursor = 0;
    const worker = async () => {
      while (cursor < reqs.length) {
        const idx = cursor++;
        const req = reqs[idx];
        const res = await this.inspectBoard(req, onProgress);
        results[idx] = res;
        await this.waitRespectingPause(160);
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    return results;
  }

  async fetchReviewQueue(): Promise<InspectionRecord[]> {
    return Array.from(this.reviewStore.values());
  }

  async submitReview(boardId: string, correction: ReviewCorrection): Promise<{ ok: boolean }> {
    const existing = this.reviewStore.get(boardId);
    if (existing) {
      this.reviewStore.set(boardId, {
        ...existing,
        review: correction,
        outcome:
          correction.action === "approved"
            ? "resolved_approved"
            : correction.action === "edited"
              ? "resolved_edited"
              : "flagged_audit",
      });
    }
    return { ok: true };
  }
}
