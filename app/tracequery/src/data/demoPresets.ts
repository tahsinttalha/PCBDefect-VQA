import { generatePcbSvgDataUri } from "./pcbThumbnails";
import type { CanonicalClass, GridCell, SourceDomain } from "./taxonomy";

export interface DemoPreset {
  id: string;
  chipTitle: string;
  chipSubtitle: string;
  boardId: string;
  source: SourceDomain;
  filename: string;
  imageUrl: string;
  isBatch?: boolean;
  batchSize?: number;
  // Deterministic simulation ground scenario
  simScenario: {
    t1: "Yes" | "No" | "unparsed";
    t2: CanonicalClass[];
    t3: GridCell[] | "none";
    t4MissingOn96?: boolean;
    t4FailOnRetry?: boolean;
    collapseHit?: boolean;
    collapseLabel?: string;
    t3LowReliabilityDomain?: boolean;
    contradiction?: boolean;
  };
}

export const STARTER_PRESETS: DemoPreset[] = [
  {
    id: "visa_clean",
    chipTitle: "VisA — Clean early-stop",
    chipSubtitle: "Saves T3 & T4 calls",
    boardId: "VISA-0142",
    source: "Amazon-VisA",
    filename: "visa_pcb1_clean_0142.png",
    imageUrl: generatePcbSvgDataUri("Amazon-VisA", 142, [], "clean"),
    simScenario: {
      t1: "No",
      t2: ["clean"],
      t3: "none",
    },
  },
  {
    id: "visa_macro",
    chipTitle: "VisA — Macro defect",
    chipSubtitle: "Auto-accepted",
    boardId: "VISA-0087",
    source: "Amazon-VisA",
    filename: "visa_pcb4_bent_pin_0087.png",
    imageUrl: generatePcbSvgDataUri("Amazon-VisA", 87, ["top-right", "centre-right"], "bent pin"),
    simScenario: {
      t1: "Yes",
      t2: ["bent pin", "misaligned component"],
      t3: ["top-right", "centre-right"],
    },
  },
  {
    id: "deeppcb_retry",
    chipTitle: "DeepPCB — T4 retry",
    chipSubtitle: "96 → 224 tok recovery",
    boardId: "DPCB-0019",
    source: "DeepPCB",
    filename: "deeppcb_grp04_0019.jpg",
    imageUrl: generatePcbSvgDataUri(
      "DeepPCB",
      19,
      ["top-left", "centre", "centre-right", "bottom-middle"],
      "open"
    ),
    simScenario: {
      t1: "Yes",
      t2: ["mousebite", "open", "pin-hole", "short", "spur"],
      t3: ["top-left", "centre", "centre-right", "bottom-middle"],
      t4MissingOn96: true,
    },
  },
  {
    id: "pku_collapse",
    chipTitle: "PKU — Collapse guard",
    chipSubtitle: "Escalates to review",
    boardId: "PKU-0512",
    source: "PKU-Market-PCB",
    filename: "pku_tpl05_0512.jpg",
    imageUrl: generatePcbSvgDataUri("PKU-Market-PCB", 512, ["centre-left", "bottom-middle"], "open"),
    simScenario: {
      t1: "Yes",
      t2: ["open"],
      t3: ["centre-left"],
      collapseHit: true,
      collapseLabel: "PKU single-label 'open' collapse (validation dominance > 80%)",
    },
  },
  {
    id: "soldef_contra",
    chipTitle: "SolDef — Contradiction",
    chipSubtitle: "T1–T2 mismatch escalation",
    boardId: "SLDF-0209",
    source: "SolDef_AI",
    filename: "soldef_c02_0209.jpg",
    imageUrl: generatePcbSvgDataUri("SolDef_AI", 209, ["centre"], "defective solder joint"),
    simScenario: {
      t1: "No",
      t2: ["defective solder joint"],
      t3: ["centre"],
      contradiction: true,
    },
  },
  {
    id: "batch_12",
    chipTitle: "Batch — Queue 12 boards",
    chipSubtitle: "Mixed 4-domain workload",
    boardId: "BATCH-12",
    source: "Amazon-VisA",
    filename: "mixed_batch_12.zip",
    imageUrl: generatePcbSvgDataUri("Amazon-VisA", 999, ["top-left", "centre", "bottom-right"], "surface scratch"),
    isBatch: true,
    batchSize: 12,
    simScenario: {
      t1: "No",
      t2: ["clean"],
      t3: "none",
    },
  },
];

export const BATCH_POOL: DemoPreset[] = [
  STARTER_PRESETS[0],
  STARTER_PRESETS[1],
  STARTER_PRESETS[2],
  STARTER_PRESETS[3],
  STARTER_PRESETS[4],
  {
    id: "visa_clean_2",
    chipTitle: "VisA — Clean unit",
    chipSubtitle: "Early stop",
    boardId: "VISA-0318",
    source: "Amazon-VisA",
    filename: "visa_pcb2_clean_0318.png",
    imageUrl: generatePcbSvgDataUri("Amazon-VisA", 318, [], "clean"),
    simScenario: { t1: "No", t2: ["clean"], t3: "none" },
  },
  {
    id: "soldef_clean",
    chipTitle: "SolDef — Clean joint",
    chipSubtitle: "Early stop",
    boardId: "SLDF-0044",
    source: "SolDef_AI",
    filename: "soldef_c02_clean_0044.jpg",
    imageUrl: generatePcbSvgDataUri("SolDef_AI", 44, [], "clean"),
    simScenario: { t1: "No", t2: ["clean"], t3: "none" },
  },
  {
    id: "soldef_excessive",
    chipTitle: "SolDef — Solder spike",
    chipSubtitle: "Auto-accepted",
    boardId: "SLDF-0175",
    source: "SolDef_AI",
    filename: "soldef_c14_0175.jpg",
    imageUrl: generatePcbSvgDataUri("SolDef_AI", 175, ["centre", "centre-right"], "solder spike"),
    simScenario: {
      t1: "Yes",
      t2: ["excessive solder", "solder spike"],
      t3: ["centre", "centre-right"],
    },
  },
  {
    id: "pku_missing_hole",
    chipTitle: "PKU — Missing hole",
    chipSubtitle: "Auto-accepted",
    boardId: "PKU-0703",
    source: "PKU-Market-PCB",
    filename: "pku_tpl07_0703.jpg",
    imageUrl: generatePcbSvgDataUri("PKU-Market-PCB", 703, ["top-middle"], "missing hole"),
    simScenario: {
      t1: "Yes",
      t2: ["missing hole"],
      t3: ["top-middle"],
    },
  },
  {
    id: "pku_spur_collapse",
    chipTitle: "PKU — Spur collapse",
    chipSubtitle: "Collapse guard",
    boardId: "PKU-0541",
    source: "PKU-Market-PCB",
    filename: "pku_tpl05_0541.jpg",
    imageUrl: generatePcbSvgDataUri("PKU-Market-PCB", 541, ["bottom-right", "centre-right"], "spur"),
    simScenario: {
      t1: "Yes",
      t2: ["spur"],
      t3: ["centre-right"],
      collapseHit: true,
      collapseLabel: "PKU single-label 'spur' collapse (validation dominance > 85%)",
    },
  },
  {
    id: "deeppcb_retry_fail",
    chipTitle: "DeepPCB — Retry escalation",
    chipSubtitle: "T4 equality failed after 224",
    boardId: "DPCB-0031",
    source: "DeepPCB",
    filename: "deeppcb_grp08_0031.jpg",
    imageUrl: generatePcbSvgDataUri("DeepPCB", 31, ["top-middle", "bottom-left"], "spurious copper"),
    simScenario: {
      t1: "Yes",
      t2: ["mousebite", "open", "pin-hole", "short", "spur", "spurious copper"],
      t3: ["top-middle", "centre-left", "bottom-left"],
      t4MissingOn96: true,
      t4FailOnRetry: true,
    },
  },
  {
    id: "visa_contamination",
    chipTitle: "VisA — Surface contamination",
    chipSubtitle: "Rare-7 defect",
    boardId: "VISA-0271",
    source: "Amazon-VisA",
    filename: "visa_pcb3_contam_0271.png",
    imageUrl: generatePcbSvgDataUri("Amazon-VisA", 271, ["bottom-left"], "surface contamination"),
    simScenario: {
      t1: "Yes",
      t2: ["surface contamination"],
      t3: ["bottom-left"],
    },
  },
];

export function pickDemoScenarioById(id?: string): DemoPreset | undefined {
  return [...STARTER_PRESETS, ...BATCH_POOL].find((p) => p.id === id);
}
