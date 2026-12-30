export type SourceDomain =
  | "Amazon-VisA"
  | "PKU-Market-PCB"
  | "SolDef_AI"
  | "DeepPCB";

export type GridCell =
  | "top-left"
  | "top-middle"
  | "top-right"
  | "centre-left"
  | "centre"
  | "centre-right"
  | "bottom-left"
  | "bottom-middle"
  | "bottom-right";

export const GRID_9: readonly GridCell[] = [
  "top-left",
  "top-middle",
  "top-right",
  "centre-left",
  "centre",
  "centre-right",
  "bottom-left",
  "bottom-middle",
  "bottom-right",
] as const;

export const CANONICAL_21 = [
  "clean",
  "bent pin",
  "burnt component",
  "damaged component",
  "defective solder joint",
  "excessive solder",
  "extra component",
  "insufficient solder",
  "melted solder",
  "misaligned component",
  "missing component",
  "missing hole",
  "mousebite",
  "open",
  "pin-hole",
  "short",
  "solder spike",
  "spur",
  "spurious copper",
  "surface contamination",
  "surface scratch",
] as const;

export type CanonicalClass = (typeof CANONICAL_21)[number];

export const DEFECT_20: readonly Exclude<CanonicalClass, "clean">[] = CANONICAL_21.filter(
  (c): c is Exclude<CanonicalClass, "clean"> => c !== "clean"
);

export const RARE_7: readonly CanonicalClass[] = [
  "bent pin",
  "burnt component",
  "damaged component",
  "extra component",
  "insufficient solder",
  "misaligned component",
  "surface contamination",
] as const;

export const COMMON_14: readonly CanonicalClass[] = CANONICAL_21.filter(
  (c) => !RARE_7.includes(c)
);

export const CANONICAL_IMPACTS: Record<Exclude<CanonicalClass, "clean">, string> = {
  "bent pin": "A mechanically deformed component lead that risks open connections or bridging across adjacent pads.",
  "burnt component": "Thermal or electrical overstress damage causing permanent component failure and potential safety hazard.",
  "damaged component": "Physical cracking, chipping, or fracture impairing electrical specification and long-term reliability.",
  "defective solder joint": "An irregular or non-conforming solder joint exhibiting poor wetting or structural deformation.",
  "excessive solder": "Oversupplied solder fillet increasing the likelihood of bridging to neighbouring conductive paths.",
  "extra component": "An unintended foreign or misplaced part present on the board that can introduce unwanted shorts.",
  "insufficient solder": "Starved solder volume yielding a weak mechanical bond prone to intermittent open circuits.",
  "melted solder": "Reflow deformation or solder pooling threatening adjacent traces and joint integrity.",
  "misaligned component": "Offset or tombstoned placement disrupting pad registration and electrical continuity.",
  "missing component": "An unpopulated component site creating an open functional path in the assembled circuit.",
  "missing hole": "An absent plated through-hole preventing vertical signal routing and lead insertion.",
  "mousebite": "An edge notch along a copper trace that narrows conductor width and elevates resistance.",
  "open": "An unintended break or gap in a copper trace that interrupts electrical continuity along the circuit path.",
  "pin-hole": "A small void within a copper pad or trace that reduces current-carrying cross-section and durability.",
  "short": "An unintended conductive bridge connecting two separate traces or nets and causing circuit faults.",
  "solder spike": "A sharp, pointed projection of solder protruding from the joint that can cause short circuits or arcing.",
  "spur": "An unwanted copper protrusion extending outward from a trace edge, risking an electrical short with neighbouring tracks.",
  "spurious copper": "Residual stray copper left on the substrate after etching that may create parasitic coupling or shorts.",
  "surface contamination": "Foreign residue, stain, or flux deposit promoting corrosion, leakage currents, or solder degradation.",
  "surface scratch": "Abrasive scoring on the solder mask or copper surface exposing tracks to oxidation and wear.",
};

export interface SourceDomainMeta {
  id: SourceDomain;
  shortLabel: string;
  stage: string;
  activeTestBoards: number;
  groups: number;
  nativeResolution: string;
  splitNote: string;
  caveat: string;
}

export const SOURCE_DOMAINS: Record<SourceDomain, SourceDomainMeta> = {
  "PKU-Market-PCB": {
    id: "PKU-Market-PCB",
    shortLabel: "PKU",
    stage: "Bare PCB (RGB synthetic)",
    activeTestBoards: 233,
    groups: 2,
    nativeResolution: "600 × 600 px",
    splitNote: "Template-disjoint (6 / 2 / 2)",
    caveat: "Zero clean boards; 0 pHash ≤ 6 cross-split leaks; high copper-trace collapse on full-board VLMs.",
  },
  "Amazon-VisA": {
    id: "Amazon-VisA",
    shortLabel: "VisA",
    stage: "Assembled PCBA (fixed camera)",
    activeTestBoards: 188,
    groups: 188,
    nativeResolution: "1404 × 1070 px",
    splitNote: "Unit-level (not template-disjoint)",
    caveat: "Primary Tier 1 subset (68.1% clean); 181/188 test boards within ≤ 6 DCT pHash bits of train_full.",
  },
  "SolDef_AI": {
    id: "SolDef_AI",
    shortLabel: "SolDef",
    stage: "Macro solder-joint close-up",
    activeTestBoards: 80,
    groups: 6,
    nativeResolution: "2560 × 1440 px",
    splitNote: "Session-disjoint (33 clusters)",
    caveat: "Capture-signature AUC = 0.865; all 26 clean test frames share session SolDef_c02.",
  },
  "DeepPCB": {
    id: "DeepPCB",
    shortLabel: "DeepPCB",
    stage: "Bare PCB (monochrome scan)",
    activeTestBoards: 42,
    groups: 3,
    nativeResolution: "640 × 640 px",
    splitNote: "Batch-disjoint (non-temp active)",
    caveat: "482 _temp CAD templates excluded; 5–6 defect T4 answers clip at 96 tokens.",
  },
};

export interface ModelOption {
  id: string;
  label: string;
  shortLabel: string;
  family: string;
  tileBadge: string;
  maxEdgePx: number;
  adaptedModules: number;
  loggedModulesNote?: string;
  trainableParams: string;
  bestEpoch: number;
  bestValLoss: number;
  t2Macro21: number;
  t3Jaccard: number;
  t4Macro96: number;
  t4Macro224: number;
  visaBalAcc: number;
}

export const MODELS: ModelOption[] = [
  {
    id: "lora_qwen35_2b_seed123",
    label: "Qwen3.5-2B (Seed 123)",
    shortLabel: "Qwen3.5 · s123",
    family: "Qwen3.5",
    tileBadge: "Dynamic · 512px",
    maxEdgePx: 512,
    adaptedModules: 152,
    loggedModulesNote: "Actual LoraConfig regex adapted 152 layers (raw pre-regex helper logged 188).",
    trainableParams: "15.86M (0.71%)",
    bestEpoch: 3,
    bestValLoss: 0.3223,
    t2Macro21: 0.5719,
    t3Jaccard: 0.4838,
    t4Macro96: 0.5451,
    t4Macro224: 0.5813,
    visaBalAcc: 0.8721,
  },
  {
    id: "lora_qwen35_2b",
    label: "Qwen3.5-2B (Seed 42)",
    shortLabel: "Qwen3.5 · s42",
    family: "Qwen3.5",
    tileBadge: "Dynamic · 512px",
    maxEdgePx: 512,
    adaptedModules: 152,
    trainableParams: "15.86M (0.71%)",
    bestEpoch: 2,
    bestValLoss: 0.3199,
    t2Macro21: 0.4947,
    t3Jaccard: 0.3464,
    t4Macro96: 0.3695,
    t4Macro224: 0.4890,
    visaBalAcc: 0.8242,
  },
  {
    id: "lora_qwen3_vl_2b",
    label: "Qwen3-VL-2B",
    shortLabel: "Qwen3-VL · s42",
    family: "Qwen3-VL",
    tileBadge: "Dynamic · 512px",
    maxEdgePx: 512,
    adaptedModules: 204,
    trainableParams: "18.35M (0.86%)",
    bestEpoch: 2,
    bestValLoss: 0.2909,
    t2Macro21: 0.5675,
    t3Jaccard: 0.3795,
    t4Macro96: 0.5463,
    t4Macro224: 0.5624,
    visaBalAcc: 0.8771,
  },
  {
    id: "lora_internvl3_5_2b",
    label: "InternVL3.5-2B · 448px",
    shortLabel: "InternVL3.5 · 448px",
    family: "InternVL3.5",
    tileBadge: "Single tile · 448px (256 tok)",
    maxEdgePx: 448,
    adaptedModules: 198,
    trainableParams: "17.60M (0.74%)",
    bestEpoch: 1,
    bestValLoss: 0.3304,
    t2Macro21: 0.3847,
    t3Jaccard: 0.2954,
    t4Macro96: 0.3202,
    t4Macro224: 0.3440,
    visaBalAcc: 0.8031,
  },
  {
    id: "lora_smolvlm2_2_2b",
    label: "SmolVLM2-2.2B · 384px",
    shortLabel: "SmolVLM2 · 384px",
    family: "SmolVLM2",
    tileBadge: "Single tile · 384px (81 tok)",
    maxEdgePx: 384,
    adaptedModules: 169,
    trainableParams: "18.29M (0.81%)",
    bestEpoch: 1,
    bestValLoss: 0.3539,
    t2Macro21: 0.3285,
    t3Jaccard: 0.2836,
    t4Macro96: 0.1837,
    t4Macro224: 0.2675,
    visaBalAcc: 0.7430,
  },
];

export interface CollapseRule {
  source: SourceDomain;
  predictedSetKey: string;
  label: string;
  dominanceShare: string;
  reason: string;
}

export const COLLAPSE_RULES: CollapseRule[] = [
  {
    source: "PKU-Market-PCB",
    predictedSetKey: "open",
    label: "PKU single-label 'open' collapse",
    dominanceShare: "81–100% of val/test",
    reason: "Validation-derived dominance: full-board models collapse multiple copper-trace defects onto 'open'.",
  },
  {
    source: "PKU-Market-PCB",
    predictedSetKey: "spur",
    label: "PKU single-label 'spur' collapse",
    dominanceShare: "82–94% of val/test",
    reason: "Validation-derived dominance: dynamic-resolution runs frequently collapse trace defects onto 'spur'.",
  },
  {
    source: "DeepPCB",
    predictedSetKey: "mousebite, open, pin-hole, short, spur, spurious copper",
    label: "DeepPCB constant 6-defect prior",
    dominanceShare: "64–100% of val/test",
    reason: "Validation-derived near-constant majority string emitted regardless of individual board layout.",
  },
];
