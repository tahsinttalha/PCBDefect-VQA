import type {
  AgentStreamSnapshot,
  InspectionApiAdapter,
  InspectionRecord,
  InspectRequest,
  LiveEventEntry,
  ReviewCorrection,
} from "./inspectionApi";

export interface HealthResponse {
  status?: string;
  inference_mode?: string;
  records_count?: number;
  available_models?: Record<string, boolean>;
  engine?: {
    state?: string;
    active_model_id?: string | null;
    loading_model_id?: string | null;
    detail?: string;
    last_error?: string | null;
    vram_allocated_mb?: number;
  };
}

function formatClock(): string {
  return new Date().toLocaleTimeString("en-GB", { hour12: false });
}

function buildOptimisticRunningRecord(
  req: InspectRequest,
  tempId: string,
  statusText: string
): InspectionRecord {
  return {
    id: tempId,
    boardId: req.boardId,
    source: req.source,
    modelId: req.modelId,
    filename: req.filename,
    imageUrl: req.imageUrl,
    operatorNote: req.operatorNote,
    isDemoPreset: false,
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
    steps: [
      {
        stepNumber: 1,
        roleId: "t1_screener",
        title: "Step 1 · Screen Agent (T1)",
        status: "running",
        latencyMs: 0,
        tokensUsed: 0,
        detail: statusText,
      },
      {
        stepNumber: 2,
        roleId: "t2_clean_gate",
        title: "Step 2 · Clean Check / Early-Stop Gate",
        status: "pending",
        latencyMs: 0,
        tokensUsed: 0,
        detail: "Triggered if T1 answers No.",
      },
      {
        stepNumber: 3,
        roleId: "t2_collapse_guard",
        title: "Step 3 · Classifier & Collapse Guard (T2)",
        status: "pending",
        latencyMs: 0,
        tokensUsed: 0,
        detail: "Triggered if T1 answers Yes.",
      },
      {
        stepNumber: 4,
        roleId: "t3_localiser",
        title: "Step 4 · Localisation Agent (T3 · 3×3)",
        status: "pending",
        latencyMs: 0,
        tokensUsed: 0,
        detail: "Row-major grid prediction.",
      },
      {
        stepNumber: 5,
        roleId: "t4_impact_retry",
        title: "Step 5 · Impact & Retry Agent (T4)",
        status: "pending",
        latencyMs: 0,
        tokensUsed: 0,
        detail: "Bidirectional T4 == T2 check + 1 bounded 224-tok retry.",
      },
      {
        stepNumber: 6,
        roleId: "human_review",
        title: "Step 6 · Human Review & Escalation Gate",
        status: "pending",
        latencyMs: 0,
        tokensUsed: 0,
        detail: "Final routing ledger.",
      },
    ],
  };
}

async function extractErrorMessage(res: Response, endpoint: string): Promise<string> {
  try {
    const body = (await res.json()) as { detail?: unknown };
    if (typeof body?.detail === "string" && body.detail.trim()) {
      return body.detail;
    }
    if (body?.detail != null) {
      return `${endpoint} (${res.status}): ${JSON.stringify(body.detail)}`;
    }
  } catch {
    // Non-JSON error body
  }
  return `FastAPI ${endpoint} failed (${res.status}): ${res.statusText || "Request failed"}`;
}

export class FastApiInspectionAdapter implements InspectionApiAdapter {
  mode = "fastapi" as const;
  private baseUrl: string;

  constructor(baseUrl?: string) {
    this.baseUrl = (baseUrl ?? import.meta.env.VITE_API_BASE_URL ?? "http://127.0.0.1:8000").replace(/\/+$/, "");
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }

  setBaseUrl(url: string): void {
    const trimmed = url.trim().replace(/\/+$/, "");
    this.baseUrl = trimmed || "http://127.0.0.1:8000";
  }

  async checkHealth(): Promise<HealthResponse> {
    const res = await fetch(`${this.baseUrl}/api/health`, { cache: "no-store" });
    if (!res.ok) {
      throw new Error(await extractErrorMessage(res, "/api/health"));
    }
    return (await res.json()) as HealthResponse;
  }

  private startHealthPolling(
    onStatus: (detail: string) => void
  ): () => void {
    let active = true;
    const poll = async () => {
      try {
        const res = await fetch(`${this.baseUrl}/api/health`, { cache: "no-store" });
        if (!active || !res.ok) return;
        const data = (await res.json()) as HealthResponse;
        const detail = data.engine?.detail;
        if (detail && active) {
          onStatus(detail);
        }
      } catch {
        // Backend may be momentarily busy importing/restarting; keep polling silently
      }
    };
    const timer = window.setInterval(() => {
      void poll();
    }, 2000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }

  async inspectBoard(
    req: InspectRequest,
    onProgress: (partial: InspectionRecord, event?: LiveEventEntry) => void
  ): Promise<InspectionRecord> {
    const tempId = `pending-${req.boardId}-${Date.now()}`;
    const initialMsg = "Submitting to FastAPI — awaiting model load / GPU inference…";
    onProgress(
      buildOptimisticRunningRecord(req, tempId, initialMsg),
      {
        id: `ev-${req.boardId}-${Date.now()}`,
        timestamp: formatClock(),
        boardId: req.boardId,
        source: req.source,
        roleId: "t1_screener",
        transition: "Queued on FastAPI",
        outcome: "running",
      }
    );

    const stopPolling = this.startHealthPolling((detail) => {
      onProgress(buildOptimisticRunningRecord(req, tempId, detail));
    });

    try {
      const res = await fetch(`${this.baseUrl}/api/inspect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          board_id: req.boardId,
          source: req.source,
          filename: req.filename,
          image_url: req.imageUrl,
          model_id: req.modelId,
          t4_token_cap: req.t4TokenCap ?? 96,
          operator_note: req.operatorNote,
        }),
      });
      if (!res.ok) {
        throw new Error(await extractErrorMessage(res, "/api/inspect"));
      }
      const record = (await res.json()) as InspectionRecord;
      onProgress(record, {
        id: `ev-done-${record.boardId}-${Date.now()}`,
        timestamp: formatClock(),
        boardId: record.boardId,
        source: record.source,
        roleId:
          record.outcome === "rejected_non_pcb"
            ? "t1_screener"
            : record.outcome === "escalated"
              ? "human_review"
              : "t4_impact_retry",
        transition:
          record.outcome === "rejected_non_pcb"
            ? `Rejected: non-PCB input (${record.totalLatencyMs} ms)`
            : `Completed: ${record.outcome.replaceAll("_", " ")} (${record.totalLatencyMs} ms)`,
        outcome:
          record.outcome === "accepted_clean"
            ? "early_stop"
            : record.outcome === "escalated" || record.outcome === "rejected_non_pcb"
              ? "escalated"
              : record.tiers.t4Retried
                ? "retry"
                : "ok",
      });
      return record;
    } finally {
      stopPolling();
    }
  }

  async submitBatch(
    reqs: InspectRequest[],
    onProgress: (partial: InspectionRecord, event?: LiveEventEntry) => void
  ): Promise<InspectionRecord[]> {
    const tempIds = new Map<string, string>();
    const now = Date.now();
    reqs.forEach((req, idx) => {
      const tempId = `pending-${req.boardId}-${now}-${idx}`;
      tempIds.set(req.boardId, tempId);
      onProgress(
        buildOptimisticRunningRecord(
          req,
          tempId,
          idx === 0
            ? "Submitting to FastAPI — awaiting model load / GPU inference…"
            : `Queued behind board ${idx} on FastAPI…`
        ),
        {
          id: `ev-${req.boardId}-${now}-${idx}`,
          timestamp: formatClock(),
          boardId: req.boardId,
          source: req.source,
          roleId: "t1_screener",
          transition: idx === 0 ? "Queued on FastAPI" : `Waiting in queue (#${idx + 1})`,
          outcome: "running",
        }
      );
    });

    let activeReq: InspectRequest | null = reqs[0] ?? null;
    const stopPolling = this.startHealthPolling((detail) => {
      if (!activeReq) return;
      const tempId = tempIds.get(activeReq.boardId);
      if (!tempId) return;
      onProgress(buildOptimisticRunningRecord(activeReq, tempId, detail));
    });

    const results: InspectionRecord[] = [];
    try {
      for (const req of reqs) {
        activeReq = req;
        const tempId = tempIds.get(req.boardId)!;
        onProgress(
          buildOptimisticRunningRecord(
            req,
            tempId,
            "Running on FastAPI — awaiting GPU inference…"
          )
        );
        const res = await fetch(`${this.baseUrl}/api/inspect`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            board_id: req.boardId,
            source: req.source,
            filename: req.filename,
            image_url: req.imageUrl,
            model_id: req.modelId,
            t4_token_cap: req.t4TokenCap ?? 96,
            operator_note: req.operatorNote,
          }),
        });
        if (!res.ok) {
          throw new Error(await extractErrorMessage(res, "/api/inspect"));
        }
        const record = (await res.json()) as InspectionRecord;
        results.push(record);
        onProgress(record, {
          id: `ev-done-${record.boardId}-${Date.now()}`,
          timestamp: formatClock(),
          boardId: record.boardId,
          source: record.source,
          roleId:
            record.outcome === "rejected_non_pcb"
              ? "t1_screener"
              : record.outcome === "escalated"
                ? "human_review"
                : "t4_impact_retry",
          transition:
            record.outcome === "rejected_non_pcb"
              ? `Rejected: non-PCB input (${record.totalLatencyMs} ms)`
              : `Completed: ${record.outcome.replaceAll("_", " ")} (${record.totalLatencyMs} ms)`,
          outcome:
            record.outcome === "accepted_clean"
              ? "early_stop"
              : record.outcome === "escalated" || record.outcome === "rejected_non_pcb"
                ? "escalated"
                : record.tiers.t4Retried
                  ? "retry"
                  : "ok",
        });
      }
      return results;
    } finally {
      activeReq = null;
      stopPolling();
    }
  }

  async fetchReviewQueue(): Promise<InspectionRecord[]> {
    const res = await fetch(`${this.baseUrl}/api/review-queue`);
    if (!res.ok) {
      throw new Error(await extractErrorMessage(res, "/api/review-queue"));
    }
    return (await res.json()) as InspectionRecord[];
  }

  async submitReview(boardId: string, correction: ReviewCorrection): Promise<{ ok: boolean }> {
    const res = await fetch(`${this.baseUrl}/api/review/${encodeURIComponent(boardId)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(correction),
    });
    if (!res.ok) {
      throw new Error(await extractErrorMessage(res, "/api/review"));
    }
    return { ok: true };
  }

  subscribeTelemetry(onSnapshot: (snap: AgentStreamSnapshot) => void): () => void {
    const es = new EventSource(`${this.baseUrl}/api/agents/stream`);
    es.onmessage = (msg) => {
      try {
        onSnapshot(JSON.parse(msg.data) as AgentStreamSnapshot);
      } catch {
        // Ignore malformed heartbeat frames
      }
    };
    return () => es.close();
  }
}
