import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { CheckCircle2, Search } from "lucide-react";
import { SPRING_SNAPPY } from "../../design/motion";
import {
  DATASET_PROVENANCE,
  DIAGNOSTIC_CARDS,
  HUMAN_AUDIT_ROWS,
  MAIN_BENCHMARK_ROWS,
  PER_SOURCE_ROWS,
  QWEN35_TWO_SEED_SUMMARY,
  T4_96_VS_224_ROWS,
  type BenchmarkGroup,
} from "../../data/benchmarks";
import { SOURCE_DOMAINS } from "../../data/taxonomy";

type BenchTab = "main" | "persource" | "t4audit" | "diagnostics";

const TABS: Array<{ id: BenchTab; label: string }> = [
  { id: "main", label: "Main Benchmark (N=543)" },
  { id: "persource", label: "Per-Source Breakdown" },
  { id: "t4audit", label: "T4 96 → 224 Audit" },
  { id: "diagnostics", label: "Diagnostics & Audit" },
];

export function BenchmarksView() {
  const [tab, setTab] = useState<BenchTab>("main");
  const [queryInput, setQueryInput] = useState("");
  const [query, setQuery] = useState("");
  const [groupFilter, setGroupFilter] = useState<"all" | BenchmarkGroup>("all");

  // Debounce search filter
  useEffect(() => {
    const t = setTimeout(() => setQuery(queryInput.trim().toLowerCase()), 150);
    return () => clearTimeout(t);
  }, [queryInput]);

  const filteredMain = useMemo(() => {
    return MAIN_BENCHMARK_ROWS.filter((r) => {
      if (groupFilter !== "all" && r.group !== groupFilter) return false;
      if (query && !r.displayName.toLowerCase().includes(query) && !r.model.toLowerCase().includes(query))
        return false;
      return true;
    });
  }, [groupFilter, query]);

  const filteredPerSource = useMemo(() => {
    return PER_SOURCE_ROWS.filter(
      (r) =>
        !query ||
        r.model.toLowerCase().includes(query) ||
        r.subset.toLowerCase().includes(query)
    );
  }, [query]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 px-4 sm:px-6 py-6 overflow-y-auto tq-scroll">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[24px] sm:text-[28px] font-bold tracking-[-0.02em]">
            Benchmark Reference Explorer
          </h1>
          <p className="text-[13.5px] mt-1" style={{ color: "var(--on-surface-variant)" }}>
            Final locked Paper 1 results (23 December 2026) · 4,866 active boards (543 test) ·{" "}
            <span className="font-mono text-[12px]">@{DATASET_PROVENANCE.githubCommit.slice(0, 7)}</span>
          </p>
        </div>

        <div
          className="flex h-10 w-full sm:w-[260px] items-center gap-2 rounded-full px-3.5"
          style={{
            backgroundColor: "var(--surface-container)",
            border: "1px solid var(--outline-variant)",
          }}
        >
          <Search size={15} style={{ color: "var(--on-surface-variant)" }} />
          <input
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="Filter model or subset…"
            className="flex-1 bg-transparent text-[13px] outline-none placeholder:text-[var(--on-surface-variant)]"
          />
        </div>
      </div>

      {/* Dataset KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
        {Object.values(SOURCE_DOMAINS).map((d) => (
          <div
            key={d.id}
            className="rounded-[18px] p-3.5"
            style={{
              backgroundColor: "var(--surface-container-low)",
              border: "1px solid var(--outline-variant)",
            }}
          >
            <div className="text-[11px] font-medium uppercase tracking-[0.05em]" style={{ color: "var(--on-surface-variant)" }}>
              {d.shortLabel} Test Set
            </div>
            <div className="mt-1 font-display text-[22px] font-bold tabular-nums">
              {d.activeTestBoards}
              <span className="ml-1.5 text-[12px] font-normal" style={{ color: "var(--on-surface-variant)" }}>
                ({d.groups} grp)
              </span>
            </div>
            <div className="mt-0.5 text-[11px] truncate" style={{ color: "var(--on-surface-variant)" }}>
              {d.splitNote}
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="inline-flex flex-wrap rounded-full p-0.5 text-[12.5px] font-medium"
          style={{ backgroundColor: "var(--surface-container)" }}
        >
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className="relative rounded-full px-3.5 py-2 cursor-pointer"
                style={{ color: active ? "var(--on-surface)" : "var(--on-surface-variant)" }}
              >
                {active && (
                  <motion.span
                    layoutId="bench-tab-pill"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-full"
                    style={{ backgroundColor: "var(--surface-container-high)" }}
                  />
                )}
                <span className="relative z-10">{t.label}</span>
              </button>
            );
          })}
        </div>

        {tab === "main" && (
          <div className="flex items-center gap-1 text-[12px] font-medium">
            {(["all", "lora", "zeroshot", "baseline"] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGroupFilter(g)}
                className="rounded-full px-3 py-1.5 capitalize cursor-pointer"
                style={{
                  backgroundColor: groupFilter === g ? "var(--accent)" : "var(--surface-container)",
                  color: groupFilter === g ? "var(--accent-on)" : "var(--on-surface-variant)",
                }}
              >
                {g === "zeroshot" ? "Zero-Shot" : g}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tab Content */}
      {tab === "main" && (
        <div className="flex flex-col gap-5">
          <div
            className="overflow-x-auto tq-scroll rounded-[20px]"
            style={{
              backgroundColor: "var(--surface-container-low)",
              border: "1px solid var(--outline-variant)",
            }}
          >
            <table className="w-full text-left text-[12.5px] border-collapse min-w-[920px]">
              <thead style={{ backgroundColor: "var(--surface-container)" }}>
                <tr className="text-[11px] uppercase tracking-[0.04em]" style={{ color: "var(--on-surface-variant)" }}>
                  <th className="px-4 py-3 font-medium">Model</th>
                  <th className="px-3 py-3 font-medium">VisA T1 BalAcc</th>
                  <th className="px-3 py-3 font-medium">T2 Macro-21 (95% CI)</th>
                  <th className="px-3 py-3 font-medium">Rare-7 / Comm-14</th>
                  <th className="px-3 py-3 font-medium">T3 Jaccard</th>
                  <th className="px-3 py-3 font-medium">Δ vs. Train-Opt (0.3479)</th>
                  <th className="px-3 py-3 font-medium">T4-96 (Parse)</th>
                  <th className="px-3 py-3 font-medium">T1–T2 Contra</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {filteredMain.map((row) => (
                  <tr
                    key={row.model}
                    style={{ borderTop: "1px solid var(--outline-variant)" }}
                    className="hover:bg-[var(--surface-container)] transition-colors"
                  >
                    <td className="px-4 py-2.5 font-medium whitespace-nowrap">{row.displayName}</td>
                    <td className="px-3 py-2.5 font-mono text-[12px]">{row.visaT1BalAcc}</td>
                    <td className="px-3 py-2.5 font-mono text-[12px]">
                      <span className="font-semibold">{row.t2Macro21}</span>{" "}
                      <span style={{ color: "var(--on-surface-variant)" }}>{row.t2Macro21Ci95}</span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[12px]">
                      {row.t2Rare7.toFixed(4)} / {row.t2Comm14.toFixed(4)}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[12px]">
                      <GatedValue val={row.t3DefJaccard} />
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11.5px]" style={{ color: "var(--on-surface-variant)" }}>
                      {row.t3DiffTrainOptCi95}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[12px]">
                      <GatedValue val={row.t4Macro96} />{" "}
                      <span style={{ color: "var(--on-surface-variant)" }}>
                        ({(row.parseT4 * 100).toFixed(1)}%)
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[12px]">{row.contraT1T2}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Two-seed summary */}
          <div
            className="rounded-[20px] p-5"
            style={{
              backgroundColor: "var(--surface-container-low)",
              border: "1px solid var(--outline-variant)",
            }}
          >
            <h2 className="font-display text-[16px] font-bold">
              Qwen3.5-2B Two-Seed Summary (Seeds 42 & 123)
            </h2>
            <p className="text-[12px] mt-0.5 mb-3" style={{ color: "var(--on-surface-variant)" }}>
              Standard deviation is intentionally omitted for n = 2 seeds; mean and [min, max] range are shown.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
              {QWEN35_TWO_SEED_SUMMARY.map((s) => (
                <div
                  key={s.metric}
                  className="rounded-2xl p-3"
                  style={{ backgroundColor: "var(--surface-container)" }}
                >
                  <div className="text-[11px]" style={{ color: "var(--on-surface-variant)" }}>
                    {s.label}
                  </div>
                  <div className="font-mono text-[12.5px] font-medium tabular-nums mt-0.5">
                    {s.meanWithSpread}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <p className="text-[12px]" style={{ color: "var(--on-surface-variant)" }}>
            *Single-tile capped fine-tunes: InternVL3.5-2B (448×448 px, 256 tok) and SmolVLM2-2.2B (384 px, 81 tok). Cells marked <span className="font-mono">n/a*</span> fall below the 90% strict format-compliance gate.
          </p>
        </div>
      )}

      {tab === "persource" && (
        <div
          className="overflow-x-auto tq-scroll rounded-[20px]"
          style={{
            backgroundColor: "var(--surface-container-low)",
            border: "1px solid var(--outline-variant)",
          }}
        >
          <table className="w-full text-left text-[12.5px] border-collapse min-w-[820px]">
            <thead style={{ backgroundColor: "var(--surface-container)" }}>
              <tr className="text-[11px] uppercase tracking-[0.04em]" style={{ color: "var(--on-surface-variant)" }}>
                <th className="px-4 py-3 font-medium">Subset (N, Groups)</th>
                <th className="px-3 py-3 font-medium">Model</th>
                <th className="px-3 py-3 font-medium">T2 Active Macro-F1 (95% CI)</th>
                <th className="px-3 py-3 font-medium">T2 Micro</th>
                <th className="px-3 py-3 font-medium">T3 Jaccard</th>
                <th className="px-3 py-3 font-medium">T4 Active (Parse)</th>
                <th className="px-3 py-3 font-medium">T1–T2 Contra</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {filteredPerSource.map((r, i) => (
                <tr
                  key={`${r.model}-${r.subset}-${i}`}
                  style={{ borderTop: "1px solid var(--outline-variant)" }}
                  className="hover:bg-[var(--surface-container)] transition-colors"
                >
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <span className="font-medium">{r.subset}</span>{" "}
                    <span className="text-[11.5px]" style={{ color: "var(--on-surface-variant)" }}>
                      ({r.nGroups} grp)
                    </span>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[11.5px]">{r.model}</td>
                  <td className="px-3 py-2.5 font-mono text-[12px]">
                    <span className="font-semibold">{r.t2ActiveMacro21}</span>{" "}
                    <span style={{ color: "var(--on-surface-variant)" }}>{r.t2Ci95}</span>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[12px]">{r.t2Micro21.toFixed(4)}</td>
                  <td className="px-3 py-2.5 font-mono text-[12px]">
                    <GatedValue val={r.t3DefJaccard} />
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[12px]">
                    <GatedValue val={r.t4ActiveMacro21} />{" "}
                    <span style={{ color: "var(--on-surface-variant)" }}>
                      ({(r.parseT4 * 100).toFixed(1)}%)
                    </span>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[12px]">{r.contraT1T2}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "t4audit" && (
        <div
          className="overflow-x-auto tq-scroll rounded-[20px]"
          style={{
            backgroundColor: "var(--surface-container-low)",
            border: "1px solid var(--outline-variant)",
          }}
        >
          <table className="w-full text-left text-[12.5px] border-collapse min-w-[820px]">
            <thead style={{ backgroundColor: "var(--surface-container)" }}>
              <tr className="text-[11px] uppercase tracking-[0.04em]" style={{ color: "var(--on-surface-variant)" }}>
                <th className="px-4 py-3 font-medium">LoRA Model</th>
                <th className="px-3 py-3 font-medium">T4 Macro (96 → 224)</th>
                <th className="px-3 py-3 font-medium">DeepPCB Parse (96 → 224)</th>
                <th className="px-3 py-3 font-medium">DeepPCB T4 Active (96 → 224)</th>
                <th className="px-3 py-3 font-medium">DeepPCB T2–T4 Contra</th>
                <th className="px-3 py-3 font-medium">DeepPCB T2 Uniqueness</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {T4_96_VS_224_ROWS.map((r) => (
                <tr
                  key={r.model}
                  style={{ borderTop: "1px solid var(--outline-variant)" }}
                  className="hover:bg-[var(--surface-container)] transition-colors"
                >
                  <td className="px-4 py-3 font-medium whitespace-nowrap">{r.label}</td>
                  <td className="px-3 py-3 font-mono text-[12px]">
                    {r.t4Macro96.toFixed(4)} → <strong>{r.t4Macro224.toFixed(4)}</strong>
                  </td>
                  <td className="px-3 py-3 font-mono text-[12px]">
                    {(r.deepParse96 * 100).toFixed(1)}% → {(r.deepParse224 * 100).toFixed(1)}%
                  </td>
                  <td className="px-3 py-3 font-mono text-[12px]">
                    <GatedValue val={r.deepAct96} /> → <strong>{r.deepAct224}</strong>
                  </td>
                  <td className="px-3 py-3 font-mono text-[12px]">
                    {r.deepContra96} → {r.deepContra224}
                  </td>
                  <td className="px-3 py-3 text-[12px]">
                    <span className="font-mono">{r.deepUniqueT2} unique</span>{" "}
                    <span style={{ color: "var(--on-surface-variant)" }}>
                      · {r.deepTopFrac} {r.strictlyConstant ? "(strictly constant)" : "(near-constant)"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "diagnostics" && (
        <div className="flex flex-col gap-4">
          {/* Human Audit Table */}
          <div
            className="overflow-x-auto tq-scroll rounded-[20px] p-5"
            style={{
              backgroundColor: "var(--surface-container-low)",
              border: "1px solid var(--outline-variant)",
            }}
          >
            <h2 className="font-display text-[17px] font-bold">
              Human Audit Reliability (160 Real Boards, 4 Independent Raters)
            </h2>
            <p className="text-[12.5px] mt-0.5 mb-3" style={{ color: "var(--on-surface-variant)" }}>
              Strict majority rule (&gt;50%, ≥3/4 pass; 2–2 ties fail). Gwet (2014) exact multi-rater linearised analytic &amp; 2,000-resample bootstrap 95% CIs. <strong>T3 is the weakest tier.</strong>
            </p>
            <table className="w-full text-left text-[12.5px] border-collapse min-w-[680px] tabular-nums">
              <thead style={{ backgroundColor: "var(--surface-container)" }}>
                <tr className="text-[11px] uppercase tracking-[0.04em]" style={{ color: "var(--on-surface-variant)" }}>
                  <th className="px-3 py-2.5 font-medium">Tier</th>
                  <th className="px-3 py-2.5 font-medium">Strict Majority (95% CI)</th>
                  <th className="px-3 py-2.5 font-medium">Per-Rater Mean</th>
                  <th className="px-3 py-2.5 font-medium">Gwet's AC1</th>
                  <th className="px-3 py-2.5 font-medium">Analytic 95% CI</th>
                  <th className="px-3 py-2.5 font-medium">Bootstrap 95% CI</th>
                </tr>
              </thead>
              <tbody>
                {HUMAN_AUDIT_ROWS.map((h) => (
                  <tr key={h.tier} style={{ borderTop: "1px solid var(--outline-variant)" }}>
                    <td className="px-3 py-2.5 font-semibold">{h.tier}</td>
                    <td className="px-3 py-2.5 font-mono">
                      {(h.strictMajorityRate * 100).toFixed(1)}% ({h.passK}/{h.n}){" "}
                      <span style={{ color: "var(--on-surface-variant)" }}>{h.strictMajorityCi}</span>
                    </td>
                    <td className="px-3 py-2.5 font-mono">{(h.perRaterMeanRate * 100).toFixed(1)}%</td>
                    <td className="px-3 py-2.5 font-mono font-semibold">{h.ac1.toFixed(4)}</td>
                    <td className="px-3 py-2.5 font-mono" style={{ color: "var(--on-surface-variant)" }}>{h.analyticCi95}</td>
                    <td className="px-3 py-2.5 font-mono" style={{ color: "var(--on-surface-variant)" }}>{h.bootstrapCi95}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* PKU LOTO */}
            <DiagnosticCard title={DIAGNOSTIC_CARDS.pkuLoto.title} subtitle={DIAGNOSTIC_CARDS.pkuLoto.subtitle}>
              <dl className="grid grid-cols-2 gap-2 text-[12.5px] tabular-nums">
                <StatRow label="Probe 5-Trace" value={DIAGNOSTIC_CARDS.pkuLoto.probe5Trace} />
                <StatRow label="ResNet-18 5-Trace" value={DIAGNOSTIC_CARDS.pkuLoto.cnn5Trace} />
                <StatRow label="ResNet-18 6-Class" value={DIAGNOSTIC_CARDS.pkuLoto.cnn6Class} />
                <StatRow label="Board-Vote 5-Trace" value={DIAGNOSTIC_CARDS.pkuLoto.boardVote5Trace} />
              </dl>
              <p className="mt-3 text-[12px]" style={{ color: "var(--on-surface-variant)" }}>
                {DIAGNOSTIC_CARDS.pkuLoto.note}
              </p>
            </DiagnosticCard>

            {/* VisA pHash */}
            <DiagnosticCard title={DIAGNOSTIC_CARDS.visaPhash.title} subtitle={DIAGNOSTIC_CARDS.visaPhash.subtitle}>
              <dl className="grid grid-cols-2 gap-2 text-[12.5px] tabular-nums">
                <StatRow label="Hamming Distance" value={DIAGNOSTIC_CARDS.visaPhash.meanDist} />
                <StatRow label="Within ≤ 6 Bits" value={DIAGNOSTIC_CARDS.visaPhash.within6Bits} />
                <StatRow label="Within ≤ 10 Bits" value={DIAGNOSTIC_CARDS.visaPhash.within10Bits} />
                <StatRow label="64×64 RGB Cosine" value={DIAGNOSTIC_CARDS.visaPhash.rgbCosine} />
              </dl>
              <p className="mt-3 text-[12px]" style={{ color: "var(--on-surface-variant)" }}>
                {DIAGNOSTIC_CARDS.visaPhash.note}
              </p>
            </DiagnosticCard>

            {/* Invented Classes */}
            <DiagnosticCard
              title="Out-of-Taxonomy Invented-Class Audit"
              subtitle="Checked across T2 and T4 outputs on all 543 active test boards."
            >
              <div className="flex flex-wrap gap-2">
                {DIAGNOSTIC_CARDS.inventedClasses.map((m) => (
                  <span
                    key={m}
                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium"
                    style={{
                      backgroundColor: "var(--status-clean-bg)",
                      color: "var(--status-clean-fg)",
                    }}
                  >
                    <CheckCircle2 size={13} />
                    <span className="font-mono text-[11.5px]">{m}</span>
                    <span>· 0 invented</span>
                  </span>
                ))}
              </div>
            </DiagnosticCard>

            {/* ResNet-50 Aug Control */}
            <DiagnosticCard
              title={DIAGNOSTIC_CARDS.resnet50AugControl.title}
              subtitle={DIAGNOSTIC_CARDS.resnet50AugControl.subtitle}
            >
              <p className="text-[12.5px] tabular-nums">
                <strong>{DIAGNOSTIC_CARDS.resnet50AugControl.nullCount} / {DIAGNOSTIC_CARDS.resnet50AugControl.totalCount}</strong>{" "}
                comparisons are statistically null (95% CI includes 0).
              </p>
              <p className="mt-1.5 font-mono text-[11.5px]" style={{ color: "var(--on-surface-variant)" }}>
                {DIAGNOSTIC_CARDS.resnet50AugControl.protocolBVisa}
              </p>
            </DiagnosticCard>
          </div>
        </div>
      )}
    </div>
  );
}

function GatedValue({ val }: { val: string }) {
  const gated = val.startsWith("n/a*");
  return (
    <span style={{ color: gated ? "var(--status-escalate-fg)" : "inherit" }}>
      {val}
    </span>
  );
}

function DiagnosticCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="rounded-[20px] p-5"
      style={{
        backgroundColor: "var(--surface-container-low)",
        border: "1px solid var(--outline-variant)",
      }}
    >
      <h3 className="font-display text-[15.5px] font-bold">{title}</h3>
      <p className="text-[12px] mt-0.5 mb-3" style={{ color: "var(--on-surface-variant)" }}>
        {subtitle}
      </p>
      {children}
    </div>
  );
}

function StatRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl p-2.5" style={{ backgroundColor: "var(--surface-container)" }}>
      <dt className="text-[11px]" style={{ color: "var(--on-surface-variant)" }}>
        {label}
      </dt>
      <dd className="font-mono text-[11.5px] font-medium mt-0.5">{value}</dd>
    </div>
  );
}
