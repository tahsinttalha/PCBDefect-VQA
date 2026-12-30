import { useMemo } from "react";
import { motion } from "motion/react";
import {
  ArrowRight,
  Cpu,
  Grid3x3,
  Layers,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ScanEye,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { SPRING_SNAPPY } from "../../design/motion";
import type { AgentRoleId } from "../../services/inspectionApi";
import { useTraceQueryStore } from "../../store/useTraceQueryStore";

const AGENT_ROLES: Array<{
  id: AgentRoleId;
  label: string;
  shortLabel: string;
  icon: typeof ScanEye;
}> = [
  { id: "t1_screener", label: "T1 Screener", shortLabel: "T1", icon: ScanEye },
  { id: "t2_clean_gate", label: "T2 Clean Gate", shortLabel: "Clean", icon: ShieldCheck },
  { id: "t2_collapse_guard", label: "T2 Collapse Guard", shortLabel: "T2", icon: Cpu },
  { id: "t3_localiser", label: "T3 Localiser (3×3)", shortLabel: "T3", icon: Grid3x3 },
  { id: "t4_impact_retry", label: "T4 Impact + Retry", shortLabel: "T4", icon: RefreshCw },
  { id: "human_review", label: "Human Review Queue", shortLabel: "Queue", icon: ShieldAlert },
];

export function LiveAgentPanel({ fullWidth = false }: { fullWidth?: boolean }) {
  const {
    records,
    events,
    simulationPaused,
    setSimulationPaused,
    injectBatch,
    resetSimulation,
    selectedAgentFilter,
    setSelectedAgentFilter,
    showAllEvents,
    setShowAllEvents,
    apiMode,
  } = useTraceQueryStore();

  const stats = useMemo(() => {
    const inFlight = records.filter((r) => r.outcome === "running").length;
    const earlyStops = records.filter((r) => r.outcome === "accepted_clean").length;
    const retried = records.filter((r) => r.tiers.t4Retried).length;
    const escalated = records.filter((r) => r.outcome === "escalated").length;
    const savedCalls = records.reduce((a, r) => a + r.savedCalls, 0);
    const savedTokens = records.reduce((a, r) => a + r.savedTokens, 0);
    const completed = records.filter((r) => r.outcome !== "running").length;

    const counts: Record<AgentRoleId, number> = {
      t1_screener: 0,
      t2_clean_gate: 0,
      t2_collapse_guard: 0,
      t3_localiser: 0,
      t4_impact_retry: 0,
      human_review: 0,
    };
    const activeBoards: Record<AgentRoleId, string | null> = {
      t1_screener: null,
      t2_clean_gate: null,
      t2_collapse_guard: null,
      t3_localiser: null,
      t4_impact_retry: null,
      human_review: null,
    };
    const latSum: Record<AgentRoleId, number> = { ...counts };
    const latCnt: Record<AgentRoleId, number> = { ...counts };
    const roleState: Record<AgentRoleId, "Idle" | "Running" | "Retrying" | "Queue"> = {
      t1_screener: "Idle",
      t2_clean_gate: "Idle",
      t2_collapse_guard: "Idle",
      t3_localiser: "Idle",
      t4_impact_retry: "Idle",
      human_review: "Idle",
    };

    for (const r of records) {
      for (const s of r.steps) {
        if (s.status === "completed" || s.status === "running" || s.status === "retrying" || s.status === "escalated") {
          counts[s.roleId]++;
          if (s.latencyMs > 0) {
            latSum[s.roleId] += s.latencyMs;
            latCnt[s.roleId]++;
          }
        }
        if (s.status === "retrying") {
          roleState[s.roleId] = "Retrying";
          activeBoards[s.roleId] = r.boardId;
        } else if (s.status === "running" && roleState[s.roleId] !== "Retrying") {
          roleState[s.roleId] = "Running";
          activeBoards[s.roleId] = r.boardId;
        }
      }
      if (r.outcome === "escalated") {
        roleState.human_review = "Queue";
        activeBoards.human_review = activeBoards.human_review ?? r.boardId;
      }
    }

    const totalVisits = Math.max(1, Object.values(counts).reduce((a, b) => a + b, 0));
    const avgLat: Record<AgentRoleId, number> = {
      t1_screener: latCnt.t1_screener ? Math.round(latSum.t1_screener / latCnt.t1_screener) : 0,
      t2_clean_gate: latCnt.t2_clean_gate ? Math.round(latSum.t2_clean_gate / latCnt.t2_clean_gate) : 0,
      t2_collapse_guard: latCnt.t2_collapse_guard ? Math.round(latSum.t2_collapse_guard / latCnt.t2_collapse_guard) : 0,
      t3_localiser: latCnt.t3_localiser ? Math.round(latSum.t3_localiser / latCnt.t3_localiser) : 0,
      t4_impact_retry: latCnt.t4_impact_retry ? Math.round(latSum.t4_impact_retry / latCnt.t4_impact_retry) : 0,
      human_review: latCnt.human_review ? Math.round(latSum.human_review / latCnt.human_review) : 0,
    };

    const earlyStopPct = completed > 0 ? Math.round((earlyStops / completed) * 100) : 0;
    const escalatedPct = completed > 0 ? Math.round((escalated / completed) * 100) : 0;

    return {
      inFlight,
      earlyStops,
      earlyStopPct,
      retried,
      escalated,
      escalatedPct,
      savedCalls,
      savedTokens,
      counts,
      totalVisits,
      activeBoards,
      avgLat,
      roleState,
      completed,
    };
  }, [records]);

  const filteredEvents = useMemo(() => {
    const base = selectedAgentFilter
      ? events.filter((e) => e.roleId === selectedAgentFilter)
      : events;
    return showAllEvents ? base : base.slice(0, 100);
  }, [events, selectedAgentFilter, showAllEvents]);

  return (
    <div className={`flex flex-col gap-5 ${fullWidth ? "mx-auto w-full max-w-5xl px-4 sm:px-6 py-6" : ""}`}>
      {/* Header + telemetry disclosure */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className={`font-display font-bold tracking-[-0.015em] ${fullWidth ? "text-[22px]" : "text-[16px]"}`}>
            Live Agent Distribution
          </h2>
          <p className="text-[12px] mt-0.5" style={{ color: "var(--on-surface-variant)" }}>
            6-step inspection pipeline ·{" "}
            <span className="font-medium">
              {apiMode === "demo" ? "Simulated Telemetry" : "Live FastAPI Stream"}
            </span>
          </p>
        </div>

        {/* Interactive Controls */}
        <div
          className="inline-flex items-center gap-0.5 rounded-full p-0.5"
          style={{ backgroundColor: "var(--surface-container)" }}
        >
          <button
            type="button"
            onClick={() => setSimulationPaused(!simulationPaused)}
            aria-label={simulationPaused ? "Resume queue" : "Pause queue"}
            className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[11.5px] font-medium hover:bg-[var(--surface-container-high)] cursor-pointer"
          >
            {simulationPaused ? <Play size={12.5} /> : <Pause size={12.5} />}
            <span>{simulationPaused ? "Resume" : "Pause"}</span>
          </button>
          <button
            type="button"
            onClick={() => void injectBatch(8)}
            className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[11.5px] font-medium hover:bg-[var(--surface-container-high)] cursor-pointer"
          >
            <Layers size={12.5} />
            <span>+8 Batch</span>
          </button>
          <button
            type="button"
            onClick={resetSimulation}
            aria-label="Reset telemetry"
            className="inline-flex h-8 items-center justify-center rounded-full px-2 hover:bg-[var(--surface-container-high)] cursor-pointer"
            style={{ color: "var(--on-surface-variant)" }}
          >
            <RotateCcw size={12.5} />
          </button>
        </div>
      </div>

      {/* 4 Tabular-Num KPI Strip */}
      <div className={`grid gap-2.5 ${fullWidth ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2"}`}>
        <KpiTile label="In Flight" value={String(stats.inFlight)} sub={`${records.length} total`} />
        <KpiTile
          label="Early Stops"
          value={`${stats.earlyStopPct}%`}
          sub={`${stats.savedCalls} calls · ~${stats.savedTokens} tok saved`}
          tone="clean"
        />
        <KpiTile
          label="Retried (224)"
          value={String(stats.retried)}
          sub="Bounded 1× T4 retry"
          tone="run"
        />
        <KpiTile
          label="Escalated"
          value={String(stats.escalated)}
          sub={`${stats.escalatedPct}% of completed`}
          tone="escalate"
        />
      </div>

      {/* Compact Live Flow Ribbon */}
      <div
        className={`rounded-[18px] p-3 ${fullWidth ? "overflow-x-auto tq-scroll" : ""}`}
        style={{
          backgroundColor: "var(--surface-container-low)",
          border: "1px solid var(--outline-variant)",
        }}
      >
        <div className={`flex items-center gap-1.5 text-[11.5px] font-medium ${fullWidth ? "min-w-max" : "flex-wrap"}`}>
          {[
            { label: "Intake", val: records.length },
            { label: "T1", val: stats.counts.t1_screener },
            { label: "Clean Stop", val: stats.earlyStops, accent: "var(--status-clean-fg)" },
            { label: "T2 Guard", val: stats.counts.t2_collapse_guard },
            { label: "T3", val: stats.counts.t3_localiser },
            { label: "T4", val: stats.counts.t4_impact_retry },
            { label: "Retry", val: stats.retried, accent: "var(--status-run-fg)" },
            { label: "Escalated", val: stats.escalated, accent: "var(--status-escalate-fg)" },
          ].map((node, i, arr) => (
            <div key={node.label} className="flex items-center gap-1.5">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 tabular-nums"
                style={{
                  backgroundColor: "var(--surface-container)",
                  color: node.accent ?? "var(--on-surface)",
                }}
              >
                {stats.inFlight > 0 && node.label === "T1" && (
                  <span
                    className="h-1.5 w-1.5 rounded-full tq-breathe"
                    style={{ backgroundColor: "var(--accent-subtle)" }}
                  />
                )}
                <span>{node.label}</span>
                <span className="font-mono text-[10.5px] opacity-80">{node.val}</span>
              </span>
              {i < arr.length - 1 && (
                <ArrowRight size={12} style={{ color: "var(--on-surface-variant)" }} aria-hidden="true" />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 6 Agent Swimlanes */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-[0.06em] px-1" style={{ color: "var(--on-surface-variant)" }}>
          <span>Agent Role (click to filter feed)</span>
          <span>Share · Avg Latency</span>
        </div>

        {AGENT_ROLES.map((role) => {
          const Icon = role.icon;
          const cnt = stats.counts[role.id];
          const sharePct = records.length > 0 ? Math.round((cnt / stats.totalVisits) * 100) : 0;
          const state = stats.roleState[role.id];
          const selected = selectedAgentFilter === role.id;
          const activeBoard = stats.activeBoards[role.id];

          const pillBg =
            state === "Running" || state === "Retrying"
              ? "var(--status-run-bg)"
              : state === "Queue"
                ? "var(--status-escalate-bg)"
                : "var(--surface-container)";
          const pillFg =
            state === "Running" || state === "Retrying"
              ? "var(--status-run-fg)"
              : state === "Queue"
                ? "var(--status-escalate-fg)"
                : "var(--on-surface-variant)";

          return (
            <button
              key={role.id}
              type="button"
              onClick={() => setSelectedAgentFilter(role.id)}
              className="flex flex-col gap-2 rounded-[16px] p-3 text-left transition-colors hover:bg-[var(--surface-container-high)] cursor-pointer"
              style={{
                backgroundColor: selected ? "var(--surface-container-high)" : "var(--surface-container-low)",
                border: selected ? "1px solid var(--accent-subtle)" : "1px solid var(--outline-variant)",
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Icon size={15} strokeWidth={1.85} style={{ color: "var(--on-surface-variant)" }} className="shrink-0" />
                  <span className="text-[13px] font-medium truncate">{role.label}</span>
                  <span
                    className="rounded-full px-2 py-0.5 text-[10.5px] font-semibold shrink-0"
                    style={{ backgroundColor: pillBg, color: pillFg }}
                  >
                    {state}
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums shrink-0" style={{ color: "var(--on-surface-variant)" }}>
                  <span>{sharePct}%</span>
                  <span>·</span>
                  <span>{stats.avgLat[role.id]} ms</span>
                </div>
              </div>

              {/* Animated Share Bar */}
              <div
                className="h-1.5 w-full overflow-hidden rounded-full"
                style={{ backgroundColor: "var(--surface-container-highest)" }}
              >
                <motion.div
                  initial={false}
                  animate={{ width: `${Math.max(sharePct, cnt > 0 ? 4 : 0)}%` }}
                  transition={SPRING_SNAPPY}
                  className="h-full rounded-full"
                  style={{
                    backgroundColor:
                      state === "Queue"
                        ? "var(--status-escalate-fg)"
                        : state === "Retrying"
                          ? "var(--status-run-fg)"
                          : role.id === "t2_clean_gate"
                            ? "var(--status-clean-fg)"
                            : "var(--accent-subtle)",
                  }}
                />
              </div>

              {activeBoard && (
                <div className="flex items-center gap-1.5 text-[11px]">
                  <span style={{ color: "var(--on-surface-variant)" }}>Active:</span>
                  <span className="font-mono font-medium tabular-nums">{activeBoard}</span>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Compact Decision Feed */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between px-1">
          <span
            className="text-[11px] font-medium uppercase tracking-[0.06em]"
            style={{ color: "var(--on-surface-variant)" }}
          >
            Decision Feed{selectedAgentFilter ? ` · ${selectedAgentFilter}` : ""}
          </span>
          {selectedAgentFilter && (
            <button
              type="button"
              onClick={() => setSelectedAgentFilter(null)}
              className="text-[11.5px] font-medium cursor-pointer"
              style={{ color: "var(--accent-subtle)" }}
            >
              Clear filter
            </button>
          )}
        </div>

        <div
          className={`flex flex-col gap-1 overflow-y-auto tq-scroll rounded-[18px] p-2 ${
            fullWidth ? "max-h-[360px]" : "max-h-[260px]"
          }`}
          style={{
            backgroundColor: "var(--surface-container-low)",
            border: "1px solid var(--outline-variant)",
          }}
        >
          {filteredEvents.length === 0 ? (
            <p className="px-3 py-6 text-center text-[12.5px]" style={{ color: "var(--on-surface-variant)" }}>
              Queue a board or click +8 Batch to watch live task routing.
            </p>
          ) : (
            filteredEvents.map((ev) => {
              const fg =
                ev.outcome === "early_stop"
                  ? "var(--status-clean-fg)"
                  : ev.outcome === "escalated"
                    ? "var(--status-escalate-fg)"
                    : ev.outcome === "retry" || ev.outcome === "running"
                      ? "var(--status-run-fg)"
                      : "var(--status-defect-fg)";

              return (
                <div
                  key={ev.id}
                  className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 text-[11.5px]"
                  style={{ backgroundColor: "var(--surface-container)" }}
                >
                  <span className="font-mono text-[10.5px] tabular-nums shrink-0" style={{ color: "var(--on-surface-variant)" }}>
                    {ev.timestamp}
                  </span>
                  <span className="font-mono font-medium shrink-0 tabular-nums">{ev.boardId}</span>
                  <span className="truncate flex-1" style={{ color: "var(--on-surface-variant)" }}>
                    {ev.transition}
                  </span>
                  <span className="h-1.5 w-1.5 rounded-full shrink-0" style={{ backgroundColor: fg }} aria-hidden="true" />
                </div>
              );
            })
          )}
        </div>

        {events.length > 100 && (
          <button
            type="button"
            onClick={() => setShowAllEvents(!showAllEvents)}
            className="self-end text-[11.5px] font-medium cursor-pointer"
            style={{ color: "var(--accent-subtle)" }}
          >
            {showAllEvents ? "Show latest 100" : `View all ${events.length} events`}
          </button>
        )}
      </div>
    </div>
  );
}

function KpiTile({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  tone?: "clean" | "run" | "escalate";
}) {
  const valColour =
    tone === "clean"
      ? "var(--status-clean-fg)"
      : tone === "run"
        ? "var(--status-run-fg)"
        : tone === "escalate"
          ? "var(--status-escalate-fg)"
          : "var(--on-surface)";

  return (
    <div
      className="rounded-[18px] p-3.5"
      style={{
        backgroundColor: "var(--surface-container-low)",
        border: "1px solid var(--outline-variant)",
      }}
    >
      <div className="text-[11px] font-medium uppercase tracking-[0.05em]" style={{ color: "var(--on-surface-variant)" }}>
        {label}
      </div>
      <div className="mt-1 font-display text-[24px] font-bold leading-none tabular-nums" style={{ color: valColour }}>
        {value}
      </div>
      <div className="mt-1 text-[11px] truncate" style={{ color: "var(--on-surface-variant)" }}>
        {sub}
      </div>
    </div>
  );
}
