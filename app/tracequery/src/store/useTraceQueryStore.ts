import { create } from "zustand";
import { persist } from "zustand/middleware";
import { BATCH_POOL, STARTER_PRESETS, type DemoPreset } from "../data/demoPresets";
import { MODELS, type CanonicalClass, type GridCell, type SourceDomain } from "../data/taxonomy";
import type {
  AgentRoleId,
  InspectionRecord,
  InspectRequest,
  LiveEventEntry,
  ReviewCorrection,
} from "../services/inspectionApi";
import { FastApiInspectionAdapter } from "../services/fastApiAdapter";
import { MockInspectionAdapter } from "../services/mockAdapter";

export type AppView = "inspect" | "agents" | "review" | "benchmarks";
export type ThemeMode = "light" | "dark";
export type ApiMode = "demo" | "fastapi";
export type RightPanelTab = "agents" | "viewer";

export interface ToastItem {
  id: string;
  message: string;
  tone: "info" | "success" | "warning" | "error";
}

interface TraceQueryState {
  // Persisted preferences
  theme: ThemeMode;
  railCollapsed: boolean;
  selectedModelId: string;
  apiMode: ApiMode;
  apiBaseUrl: string;
  reviewResolutions: Record<string, ReviewCorrection>;

  // Session UI state
  activeView: AppView;
  mobileRailOpen: boolean;
  rightPanelOpen: boolean;
  rightPanelTab: RightPanelTab;
  commandPaletteOpen: boolean;
  viewerModalRecordId: string | null;
  selectedInspectRecordId: string | null;
  selectedAgentFilter: AgentRoleId | null;
  simulationPaused: boolean;
  showAllEvents: boolean;
  backendStatus: "unknown" | "connected" | "error";
  backendStatusDetail: string;

  // Live inspection & telemetry state
  records: InspectionRecord[];
  events: LiveEventEntry[];
  toasts: ToastItem[];
  batchSeq: number;

  // Actions
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setRailCollapsed: (v: boolean) => void;
  setMobileRailOpen: (v: boolean) => void;
  setActiveView: (v: AppView) => void;
  setSelectedModelId: (id: string) => void;
  setApiMode: (mode: ApiMode) => void;
  setApiBaseUrl: (url: string) => void;
  testApiConnection: () => Promise<void>;
  setRightPanelOpen: (v: boolean) => void;
  setRightPanelTab: (tab: RightPanelTab) => void;
  setCommandPaletteOpen: (v: boolean) => void;
  openViewerModal: (recordId: string | null) => void;
  selectRecordForPanel: (recordId: string | null) => void;
  setSelectedAgentFilter: (role: AgentRoleId | null) => void;
  setSimulationPaused: (paused: boolean) => void;
  setShowAllEvents: (show: boolean) => void;
  pushToast: (message: string, tone?: ToastItem["tone"]) => void;
  dismissToast: (id: string) => void;

  // Pipeline actions
  startNewSession: () => void;
  runPreset: (preset: DemoPreset, operatorNote?: string) => Promise<void>;
  runCustomUploads: (
    files: Array<{ file: File; dataUrl: string; source: SourceDomain }>,
    operatorNote?: string
  ) => Promise<void>;
  injectBatch: (count?: number) => Promise<void>;
  resetSimulation: () => void;

  // Review actions
  approveReview: (recordId: string, notes?: string) => Promise<void>;
  resolveReviewWithEdits: (
    recordId: string,
    classes: CanonicalClass[],
    regions: GridCell[],
    notes: string
  ) => Promise<void>;
  flagForAudit: (recordId: string, notes?: string) => Promise<void>;
}

const mockAdapter = new MockInspectionAdapter(() => useTraceQueryStore.getState().simulationPaused);
const fastApiAdapter = new FastApiInspectionAdapter();

function getAdapter(mode: ApiMode) {
  return mode === "fastapi" ? fastApiAdapter : mockAdapter;
}

const MAX_RETAINED_EVENTS = 200;

export const useTraceQueryStore = create<TraceQueryState>()(
  persist(
    (set, get) => ({
      theme: "light",
      railCollapsed: false,
      selectedModelId: MODELS[0].id,
      apiMode: "demo",
      apiBaseUrl: (import.meta.env.VITE_API_BASE_URL ?? "http://127.0.0.1:8000").replace(/\/+$/, ""),
      reviewResolutions: {},

      activeView: "inspect",
      mobileRailOpen: false,
      rightPanelOpen: true,
      rightPanelTab: "agents",
      commandPaletteOpen: false,
      viewerModalRecordId: null,
      selectedInspectRecordId: null,
      selectedAgentFilter: null,
      simulationPaused: false,
      showAllEvents: false,
      backendStatus: "unknown",
      backendStatusDetail: "",

      records: [],
      events: [],
      toasts: [],
      batchSeq: 1,

      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set((s) => ({ theme: s.theme === "light" ? "dark" : "light" })),
      setRailCollapsed: (v) => set({ railCollapsed: v }),
      setMobileRailOpen: (v) => set({ mobileRailOpen: v }),
      setActiveView: (v) => set({ activeView: v, mobileRailOpen: false }),
      setSelectedModelId: (id) => {
        const found = MODELS.find((m) => m.id === id);
        set({ selectedModelId: id });
        if (found) get().pushToast(`Active model switched to ${found.label}`, "info");
      },
      setApiMode: (mode) => {
        set({ apiMode: mode });
        get().pushToast(
          mode === "demo"
            ? "Demo Mode (Simulated Telemetry) active."
            : `Live FastAPI adapter active (${get().apiBaseUrl}).`,
          "info"
        );
      },
      setApiBaseUrl: (url) => {
        const clean = url.trim().replace(/\/+$/, "") || "http://127.0.0.1:8000";
        fastApiAdapter.setBaseUrl(clean);
        set({ apiBaseUrl: clean, backendStatus: "unknown", backendStatusDetail: "" });
      },
      testApiConnection: async () => {
        const url = get().apiBaseUrl.trim().replace(/\/+$/, "") || "http://127.0.0.1:8000";
        fastApiAdapter.setBaseUrl(url);
        try {
          const data = await fastApiAdapter.checkHealth();
          const modeLabel = data.inference_mode ?? "unknown";
          const avail = data.available_models
            ? Object.values(data.available_models).filter(Boolean).length
            : null;
          const detail =
            avail !== null
              ? `Connected (${modeLabel} · ${avail}/5 adapters)`
              : `Connected (${modeLabel})`;
          set({ apiBaseUrl: url, backendStatus: "connected", backendStatusDetail: detail });
          get().pushToast(`Backend connected: ${detail}`, "success");
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Could not reach backend.";
          set({ backendStatus: "error", backendStatusDetail: msg });
          get().pushToast(`Connection failed: ${msg}`, "error");
        }
      },
      setRightPanelOpen: (v) => set({ rightPanelOpen: v }),
      setRightPanelTab: (tab) => set({ rightPanelTab: tab, rightPanelOpen: true }),
      setCommandPaletteOpen: (v) => set({ commandPaletteOpen: v }),
      openViewerModal: (recordId) => set({ viewerModalRecordId: recordId }),
      selectRecordForPanel: (recordId) =>
        set({ selectedInspectRecordId: recordId, rightPanelTab: "viewer", rightPanelOpen: true }),
      setSelectedAgentFilter: (role) =>
        set((s) => ({ selectedAgentFilter: s.selectedAgentFilter === role ? null : role })),
      setSimulationPaused: (paused) => {
        set({ simulationPaused: paused });
        get().pushToast(paused ? "Live simulation paused." : "Live simulation resumed.", "info");
      },
      setShowAllEvents: (show) => set({ showAllEvents: show }),

      pushToast: (message, tone = "info") => {
        const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        set((s) => ({ toasts: [...s.toasts.slice(-3), { id, message, tone }] }));
        const timeoutMs = tone === "error" ? 7000 : 3600;
        setTimeout(() => {
          get().dismissToast(id);
        }, timeoutMs);
      },
      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

      startNewSession: () => {
        set({ activeView: "inspect", selectedInspectRecordId: null, mobileRailOpen: false });
      },

      runPreset: async (preset, operatorNote) => {
        if (preset.isBatch) {
          await get().injectBatch(preset.batchSize ?? 12);
          return;
        }
        const { selectedModelId, apiMode } = get();
        const adapter = getAdapter(apiMode);
        set({ activeView: "inspect", mobileRailOpen: false });

        const req: InspectRequest = {
          boardId: preset.boardId,
          source: preset.source,
          filename: preset.filename,
          imageUrl: preset.imageUrl,
          modelId: selectedModelId,
          t4TokenCap: 96,
          operatorNote: operatorNote?.trim() || undefined,
          presetId: preset.id,
        };

        try {
          await adapter.inspectBoard(req, (partial, event) => {
            set((s) => {
              const exists = s.records.some(
                (r) =>
                  r.id === partial.id ||
                  (r.boardId === partial.boardId && r.outcome === "running")
              );
              const savedRes = s.reviewResolutions[partial.boardId];
              const hydrated: InspectionRecord =
                savedRes && partial.outcome === "escalated"
                  ? {
                      ...partial,
                      review: savedRes,
                      outcome:
                        savedRes.action === "approved"
                          ? "resolved_approved"
                          : savedRes.action === "edited"
                            ? "resolved_edited"
                            : "flagged_audit",
                    }
                  : partial;
              const nextRecords = exists
                ? s.records.map((r) =>
                    r.id === partial.id ||
                    (r.boardId === partial.boardId && r.outcome === "running")
                      ? hydrated
                      : r
                  )
                : [hydrated, ...s.records];
              const nextEvents = event ? [event, ...s.events].slice(0, MAX_RETAINED_EVENTS) : s.events;
              return {
                records: nextRecords,
                events: nextEvents,
                selectedInspectRecordId: s.selectedInspectRecordId ?? hydrated.id,
              };
            });
          });
        } catch (err) {
          set((s) => ({
            records: s.records.filter(
              (r) => !(r.boardId === req.boardId && r.outcome === "running")
            ),
          }));
          get().pushToast(err instanceof Error ? err.message : "Inspection failed.", "error");
        }
      },

      runCustomUploads: async (files, operatorNote) => {
        const { selectedModelId, apiMode, batchSeq } = get();
        const adapter = getAdapter(apiMode);
        set({ activeView: "inspect", mobileRailOpen: false, batchSeq: batchSeq + files.length });

        const reqs: InspectRequest[] = files.map((f, i) => ({
          boardId: `UPL-${String(batchSeq + i).padStart(4, "0")}`,
          source: f.source,
          filename: f.file.name,
          imageUrl: f.dataUrl,
          modelId: selectedModelId,
          t4TokenCap: 96,
          operatorNote: operatorNote?.trim() || undefined,
        }));
        const failedIds = new Set(reqs.map((r) => r.boardId));

        try {
          const results = await adapter.submitBatch(reqs, (partial, event) => {
            set((s) => {
              const exists = s.records.some(
                (r) =>
                  r.id === partial.id ||
                  (r.boardId === partial.boardId && r.outcome === "running")
              );
              const nextRecords = exists
                ? s.records.map((r) =>
                    r.id === partial.id ||
                    (r.boardId === partial.boardId && r.outcome === "running")
                      ? partial
                      : r
                  )
                : [partial, ...s.records];
              const nextEvents = event ? [event, ...s.events].slice(0, MAX_RETAINED_EVENTS) : s.events;
              return {
                records: nextRecords,
                events: nextEvents,
                selectedInspectRecordId: s.selectedInspectRecordId ?? partial.id,
              };
            });
          });
          const rejectedCount = results.filter((r) => r.outcome === "rejected_non_pcb").length;
          const inspectedCount = results.length - rejectedCount;
          if (rejectedCount === results.length && rejectedCount > 0) {
            get().pushToast(
              `Rejected ${rejectedCount === 1 ? "non-PCB image" : `${rejectedCount} non-PCB images`} — TraceQuery only inspects circuit boards.`,
              "warning"
            );
          } else if (rejectedCount > 0) {
            get().pushToast(
              `Inspected ${inspectedCount} board${inspectedCount === 1 ? "" : "s"}; rejected ${rejectedCount} non-PCB image${rejectedCount === 1 ? "" : "s"}.`,
              "warning"
            );
          } else {
            get().pushToast(`Completed ${files.length} uploaded board${files.length === 1 ? "" : "s"}.`, "success");
          }
        } catch (err) {
          set((s) => ({
            records: s.records.filter(
              (r) => !(failedIds.has(r.boardId) && r.outcome === "running")
            ),
          }));
          get().pushToast(err instanceof Error ? err.message : "Upload batch failed.", "error");
        }
      },

      injectBatch: async (count = 8) => {
        const { selectedModelId, apiMode, batchSeq } = get();
        const adapter = getAdapter(apiMode);
        const picks: InspectRequest[] = Array.from({ length: count }, (_, i) => {
          const tpl = BATCH_POOL[(batchSeq + i) % BATCH_POOL.length];
          return {
            boardId: `${tpl.source === "PKU-Market-PCB" ? "PKU" : tpl.source === "Amazon-VisA" ? "VISA" : tpl.source === "SolDef_AI" ? "SLDF" : "DPCB"}-${String(batchSeq + 100 + i).padStart(4, "0")}`,
            source: tpl.source,
            filename: tpl.filename,
            imageUrl: tpl.imageUrl,
            modelId: selectedModelId,
            t4TokenCap: 96,
            presetId: tpl.id,
          };
        });
        const failedIds = new Set(picks.map((r) => r.boardId));
        set((s) => ({ batchSeq: s.batchSeq + count, simulationPaused: false }));
        get().pushToast(`Queued batch of ${count} mixed boards.`, "info");

        try {
          await adapter.submitBatch(picks, (partial, event) => {
            set((s) => {
              const exists = s.records.some(
                (r) =>
                  r.id === partial.id ||
                  (r.boardId === partial.boardId && r.outcome === "running")
              );
              const nextRecords = exists
                ? s.records.map((r) =>
                    r.id === partial.id ||
                    (r.boardId === partial.boardId && r.outcome === "running")
                      ? partial
                      : r
                  )
                : [partial, ...s.records];
              const nextEvents = event ? [event, ...s.events].slice(0, MAX_RETAINED_EVENTS) : s.events;
              return {
                records: nextRecords,
                events: nextEvents,
                selectedInspectRecordId: s.selectedInspectRecordId ?? partial.id,
              };
            });
          });
        } catch (err) {
          set((s) => ({
            records: s.records.filter(
              (r) => !(failedIds.has(r.boardId) && r.outcome === "running")
            ),
          }));
          get().pushToast(err instanceof Error ? err.message : "Batch failed.", "error");
        }
      },

      resetSimulation: () => {
        set({
          records: [],
          events: [],
          selectedInspectRecordId: null,
          selectedAgentFilter: null,
          simulationPaused: false,
        });
        get().pushToast("Cleared active queue and live telemetry.", "info");
      },

      approveReview: async (recordId, notes = "Approved as routed by qualified reviewer (Demo Mode).") => {
        const rec = get().records.find((r) => r.id === recordId);
        if (!rec) return;
        const correction: ReviewCorrection = {
          correctedClasses: rec.tiers.t2 ?? ["clean"],
          correctedRegions: Array.isArray(rec.tiers.t3) ? rec.tiers.t3 : [],
          reviewerNotes: notes,
          action: "approved",
          resolvedAtIso: new Date().toISOString(),
        };
        await getAdapter(get().apiMode).submitReview(rec.boardId, correction);
        set((s) => ({
          reviewResolutions: { ...s.reviewResolutions, [rec.boardId]: correction },
          records: s.records.map((r) =>
            r.id === recordId ? { ...r, outcome: "resolved_approved", review: correction } : r
          ),
        }));
        get().pushToast(`Approved ${rec.boardId}.`, "success");
      },

      resolveReviewWithEdits: async (recordId, classes, regions, notes) => {
        const rec = get().records.find((r) => r.id === recordId);
        if (!rec) return;
        const correction: ReviewCorrection = {
          correctedClasses: classes.length ? classes : ["clean"],
          correctedRegions: regions,
          reviewerNotes: notes.trim() || "Labels corrected in Human Review Queue.",
          action: "edited",
          resolvedAtIso: new Date().toISOString(),
        };
        await getAdapter(get().apiMode).submitReview(rec.boardId, correction);
        set((s) => ({
          reviewResolutions: { ...s.reviewResolutions, [rec.boardId]: correction },
          records: s.records.map((r) =>
            r.id === recordId
              ? {
                  ...r,
                  outcome: "resolved_edited",
                  review: correction,
                  tiers: {
                    ...r.tiers,
                    t2: correction.correctedClasses,
                    t3: correction.correctedRegions.length ? correction.correctedRegions : "none",
                  },
                }
              : r
          ),
        }));
        get().pushToast(`Saved corrected labels for ${rec.boardId}.`, "success");
      },

      flagForAudit: async (recordId, notes = "Flagged for secondary engineering audit.") => {
        const rec = get().records.find((r) => r.id === recordId);
        if (!rec) return;
        const correction: ReviewCorrection = {
          correctedClasses: rec.tiers.t2 ?? ["clean"],
          correctedRegions: Array.isArray(rec.tiers.t3) ? rec.tiers.t3 : [],
          reviewerNotes: notes,
          action: "flagged_audit",
          resolvedAtIso: new Date().toISOString(),
        };
        await getAdapter(get().apiMode).submitReview(rec.boardId, correction);
        set((s) => ({
          reviewResolutions: { ...s.reviewResolutions, [rec.boardId]: correction },
          records: s.records.map((r) =>
            r.id === recordId ? { ...r, outcome: "flagged_audit", review: correction } : r
          ),
        }));
        get().pushToast(`Flagged ${rec.boardId} for audit.`, "warning");
      },
    }),
    {
      name: "tracequery-prefs-v1",
      partialize: (s) => ({
        theme: s.theme,
        railCollapsed: s.railCollapsed,
        selectedModelId: s.selectedModelId,
        apiMode: s.apiMode,
        apiBaseUrl: s.apiBaseUrl,
        reviewResolutions: s.reviewResolutions,
      }),
      onRehydrateStorage: () => (state) => {
        if (state?.apiBaseUrl) {
          fastApiAdapter.setBaseUrl(state.apiBaseUrl);
        }
      },
    }
  )
);

export const DEFAULT_PRESETS_LIST = STARTER_PRESETS;
