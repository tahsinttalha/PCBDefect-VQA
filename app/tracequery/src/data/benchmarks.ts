import type { SourceDomain } from "./taxonomy";

export type BenchmarkGroup = "baseline" | "zeroshot" | "lora";

export interface MainBenchmarkRow {
  model: string;
  displayName: string;
  group: BenchmarkGroup;
  visaT1Acc: number;
  visaT1BalAcc: string;
  t2Macro21: string;
  t2Macro21Ci95: string;
  t2Def20: number;
  t2Rare7: number;
  t2Comm14: number;
  t3DefJaccard: string;
  t3DiffCentreCi95: string;
  t3DiffTrainOptCi95: string;
  parseT4: number;
  t4Macro96: string;
  contraT1T2: number;
}

export const MAIN_BENCHMARK_ROWS: MainBenchmarkRow[] = [
  {
    model: "Dummy_AlwaysNo_Centre",
    displayName: "Always-No / 'centre'",
    group: "baseline",
    visaT1Acc: 0.6809,
    visaT1BalAcc: "0.5000",
    t2Macro21: "0.0210",
    t2Macro21Ci95: "[0.0132, 0.0343]",
    t2Def20: 0.0,
    t2Rare7: 0.0,
    t2Comm14: 0.0316,
    t3DefJaccard: "0.2893",
    t3DiffCentreCi95: "+0.0000 [+0.0000, +0.0000]",
    t3DiffTrainOptCi95: "-0.0586 [-0.1211, -0.0094]",
    parseT4: 1.0,
    t4Macro96: "0.0210",
    contraT1T2: 0,
  },
  {
    model: "Dummy_DefOnlyConst_TrainOpt",
    displayName: "Def-Only Const. (Train-Opt)",
    group: "baseline",
    visaT1Acc: 0.6809,
    visaT1BalAcc: "0.5000",
    t2Macro21: "0.2409",
    t2Macro21Ci95: "[0.0637, 0.3010]",
    t2Def20: 0.2155,
    t2Rare7: 0.0,
    t2Comm14: 0.3613,
    t3DefJaccard: "0.3479",
    t3DiffCentreCi95: "+0.0586 [+0.0094, +0.1211]",
    t3DiffTrainOptCi95: "+0.0000 [+0.0000, +0.0000]",
    parseT4: 1.0,
    t4Macro96: "0.2409",
    contraT1T2: 0,
  },
  {
    model: "Dummy_SourceConst_TrainMaj",
    displayName: "Source Const. (TrainMaj)",
    group: "baseline",
    visaT1Acc: 0.6809,
    visaT1BalAcc: "0.5000",
    t2Macro21: "0.2409",
    t2Macro21Ci95: "[0.0637, 0.3010]",
    t2Def20: 0.2155,
    t2Rare7: 0.0,
    t2Comm14: 0.3613,
    t3DefJaccard: "0.2096",
    t3DiffCentreCi95: "-0.0797 [-0.2576, -0.0357]",
    t3DiffTrainOptCi95: "-0.1383 [-0.3344, -0.0724]",
    parseT4: 1.0,
    t4Macro96: "0.2409",
    contraT1T2: 0,
  },
  {
    model: "zeroshot_gemma4_e2b",
    displayName: "ZS · Gemma4-E2B",
    group: "zeroshot",
    visaT1Acc: 0.6809,
    visaT1BalAcc: "0.5000",
    t2Macro21: "0.0250",
    t2Macro21Ci95: "[0.0126, 0.0398]",
    t2Def20: 0.0095,
    t2Rare7: 0.0,
    t2Comm14: 0.0375,
    t3DefJaccard: "0.0936",
    t3DiffCentreCi95: "-0.1957 [-0.3540, -0.1259]",
    t3DiffTrainOptCi95: "-0.2543 [-0.4067, -0.2052]",
    parseT4: 1.0,
    t4Macro96: "0.0029",
    contraT1T2: 154,
  },
  {
    model: "zeroshot_internvl3_5_1b",
    displayName: "ZS · InternVL3.5-1B",
    group: "zeroshot",
    visaT1Acc: 0.5691,
    visaT1BalAcc: "0.5552",
    t2Macro21: "0.0333",
    t2Macro21Ci95: "[0.0207, 0.0434]",
    t2Def20: 0.035,
    t2Rare7: 0.0302,
    t2Comm14: 0.0349,
    t3DefJaccard: "n/a* (0.0821)",
    t3DiffCentreCi95: "-0.2072 [-0.4922, -0.1121]",
    t3DiffTrainOptCi95: "-0.2658 [-0.5320, -0.1783]",
    parseT4: 0.3831,
    t4Macro96: "n/a* (0.0132)",
    contraT1T2: 292,
  },
  {
    model: "zeroshot_internvl3_5_2b",
    displayName: "ZS · InternVL3.5-2B",
    group: "zeroshot",
    visaT1Acc: 0.3191,
    visaT1BalAcc: "0.5000",
    t2Macro21: "0.0402",
    t2Macro21Ci95: "[0.0254, 0.0568]",
    t2Def20: 0.0412,
    t2Rare7: 0.0476,
    t2Comm14: 0.0365,
    t3DefJaccard: "0.1067",
    t3DiffCentreCi95: "-0.1826 [-0.5158, -0.0662]",
    t3DiffTrainOptCi95: "-0.2412 [-0.5680, -0.1274]",
    parseT4: 0.8269,
    t4Macro96: "n/a* (0.0280)",
    contraT1T2: 82,
  },
  {
    model: "zeroshot_lfm2_vl_1_6b",
    displayName: "ZS · LFM2-VL-1.6B",
    group: "zeroshot",
    visaT1Acc: 0.6968,
    visaT1BalAcc: "0.5250",
    t2Macro21: "0.0882",
    t2Macro21Ci95: "[0.0483, 0.1049]",
    t2Def20: 0.072,
    t2Rare7: 0.019,
    t2Comm14: 0.1228,
    t3DefJaccard: "0.1697",
    t3DiffCentreCi95: "-0.1196 [-0.4489, -0.0180]",
    t3DiffTrainOptCi95: "-0.1782 [-0.4903, -0.0837]",
    parseT4: 0.9871,
    t4Macro96: "0.0208",
    contraT1T2: 41,
  },
  {
    model: "zeroshot_qwen3_5_2b",
    displayName: "ZS · Qwen3.5-2B",
    group: "zeroshot",
    visaT1Acc: 0.6968,
    visaT1BalAcc: "0.5250",
    t2Macro21: "0.1297",
    t2Macro21Ci95: "[0.0899, 0.1761]",
    t2Def20: 0.1119,
    t2Rare7: 0.0414,
    t2Comm14: 0.1738,
    t3DefJaccard: "0.2248",
    t3DiffCentreCi95: "-0.0645 [-0.1675, -0.0184]",
    t3DiffTrainOptCi95: "-0.1231 [-0.2347, -0.0912]",
    parseT4: 0.2376,
    t4Macro96: "n/a* (0.0398)",
    contraT1T2: 43,
  },
  {
    model: "zeroshot_qwen3_vl_2b",
    displayName: "ZS · Qwen3-VL-2B",
    group: "zeroshot",
    visaT1Acc: 0.7447,
    visaT1BalAcc: "0.6753",
    t2Macro21: "0.0821",
    t2Macro21Ci95: "[0.0474, 0.1127]",
    t2Def20: 0.0844,
    t2Rare7: 0.0683,
    t2Comm14: 0.089,
    t3DefJaccard: "0.1563",
    t3DiffCentreCi95: "-0.1330 [-0.4551, -0.0256]",
    t3DiffTrainOptCi95: "-0.1916 [-0.5005, -0.0889]",
    parseT4: 0.9024,
    t4Macro96: "0.0343",
    contraT1T2: 193,
  },
  {
    model: "zeroshot_smolvlm2_2_2b",
    displayName: "ZS · SmolVLM2-2.2B",
    group: "zeroshot",
    visaT1Acc: 0.7074,
    visaT1BalAcc: "0.5417",
    t2Macro21: "0.1052",
    t2Macro21Ci95: "[0.0839, 0.1741]",
    t2Def20: 0.0754,
    t2Rare7: 0.0,
    t2Comm14: 0.1579,
    t3DefJaccard: "n/a* (0.0929)",
    t3DiffCentreCi95: "-0.1964 [-0.3459, -0.1373]",
    t3DiffTrainOptCi95: "-0.2550 [-0.4230, -0.1989]",
    parseT4: 1.0,
    t4Macro96: "0.0210",
    contraT1T2: 318,
  },
  {
    model: "zeroshot_smolvlm2_500m",
    displayName: "ZS · SmolVLM2-500M",
    group: "zeroshot",
    visaT1Acc: 0.6915,
    visaT1BalAcc: "0.5167",
    t2Macro21: "0.1135",
    t2Macro21Ci95: "[0.0666, 0.1579]",
    t2Def20: 0.1064,
    t2Rare7: 0.0308,
    t2Comm14: 0.1549,
    t3DefJaccard: "0.1921",
    t3DiffCentreCi95: "-0.0972 [-0.4005, +0.0036]",
    t3DiffTrainOptCi95: "-0.1558 [-0.4419, -0.0656]",
    parseT4: 0.0037,
    t4Macro96: "n/a* (0.0000)",
    contraT1T2: 122,
  },
  {
    model: "lora_qwen35_2b_seed123",
    displayName: "LoRA · Qwen3.5-2B (Seed 123)",
    group: "lora",
    visaT1Acc: 0.9043,
    visaT1BalAcc: "0.8721",
    t2Macro21: "0.5719",
    t2Macro21Ci95: "[0.3962, 0.6292]",
    t2Def20: 0.558,
    t2Rare7: 0.4262,
    t2Comm14: 0.6447,
    t3DefJaccard: "0.4838",
    t3DiffCentreCi95: "+0.1945 [+0.0379, +0.3502]",
    t3DiffTrainOptCi95: "+0.1359 [+0.0114, +0.2644]",
    parseT4: 0.9871,
    t4Macro96: "0.5451",
    contraT1T2: 2,
  },
  {
    model: "lora_qwen3_vl_2b",
    displayName: "LoRA · Qwen3-VL-2B (Seed 42)",
    group: "lora",
    visaT1Acc: 0.8989,
    visaT1BalAcc: "0.8771",
    t2Macro21: "0.5675",
    t2Macro21Ci95: "[0.4015, 0.6263]",
    t2Def20: 0.5517,
    t2Rare7: 0.5034,
    t2Comm14: 0.5995,
    t3DefJaccard: "0.3795",
    t3DiffCentreCi95: "+0.0902 [+0.0285, +0.1741]",
    t3DiffTrainOptCi95: "+0.0316 [-0.0130, +0.1001]",
    parseT4: 1.0,
    t4Macro96: "0.5463",
    contraT1T2: 12,
  },
  {
    model: "lora_qwen35_2b",
    displayName: "LoRA · Qwen3.5-2B (Seed 42)",
    group: "lora",
    visaT1Acc: 0.8511,
    visaT1BalAcc: "0.8242",
    t2Macro21: "0.4947",
    t2Macro21Ci95: "[0.3457, 0.5432]",
    t2Def20: 0.477,
    t2Rare7: 0.3827,
    t2Comm14: 0.5507,
    t3DefJaccard: "0.3464",
    t3DiffCentreCi95: "+0.0572 [-0.0100, +0.1090]",
    t3DiffTrainOptCi95: "-0.0014 [-0.0699, +0.0370]",
    parseT4: 0.9227,
    t4Macro96: "0.3695",
    contraT1T2: 18,
  },
  {
    model: "lora_internvl3_5_2b",
    displayName: "LoRA · InternVL3.5-2B* (448px)",
    group: "lora",
    visaT1Acc: 0.8404,
    visaT1BalAcc: "0.8031",
    t2Macro21: "0.3847",
    t2Macro21Ci95: "[0.2103, 0.4755]",
    t2Def20: 0.3615,
    t2Rare7: 0.3279,
    t2Comm14: 0.4131,
    t3DefJaccard: "0.2954",
    t3DiffCentreCi95: "+0.0061 [-0.1684, +0.1118]",
    t3DiffTrainOptCi95: "-0.0525 [-0.2112, +0.0273]",
    parseT4: 1.0,
    t4Macro96: "0.3202",
    contraT1T2: 24,
  },
  {
    model: "lora_smolvlm2_2_2b",
    displayName: "LoRA · SmolVLM2-2.2B* (384px)",
    group: "lora",
    visaT1Acc: 0.6862,
    visaT1BalAcc: "0.7430",
    t2Macro21: "0.3285",
    t2Macro21Ci95: "[0.1703, 0.4189]",
    t2Def20: 0.3117,
    t2Rare7: 0.2448,
    t2Comm14: 0.3703,
    t3DefJaccard: "0.2836",
    t3DiffCentreCi95: "-0.0057 [-0.1190, +0.0698]",
    t3DiffTrainOptCi95: "-0.0643 [-0.1611, -0.0184]",
    parseT4: 0.954,
    t4Macro96: "0.1837",
    contraT1T2: 22,
  },
];

export interface TwoSeedRow {
  metric: string;
  label: string;
  mean: number;
  min: number;
  max: number;
  meanWithSpread: string;
}

export const QWEN35_TWO_SEED_SUMMARY: TwoSeedRow[] = [
  { metric: "visa_t1_acc", label: "VisA T1 Accuracy", mean: 0.8777, min: 0.8511, max: 0.9043, meanWithSpread: "0.8777 [0.8511, 0.9043]" },
  { metric: "visa_t1_bal_acc", label: "VisA T1 Balanced Acc.", mean: 0.8481, min: 0.8242, max: 0.8721, meanWithSpread: "0.8481 [0.8242, 0.8721]" },
  { metric: "t2_macro21", label: "T2 Macro-F1 (21-class)", mean: 0.5333, min: 0.4947, max: 0.5719, meanWithSpread: "0.5333 [0.4947, 0.5719]" },
  { metric: "t2_macro20_def", label: "T2 Macro-F1 (Def-20)", mean: 0.5175, min: 0.477, max: 0.558, meanWithSpread: "0.5175 [0.4770, 0.5580]" },
  { metric: "t2_rare7_macro", label: "T2 Rare-7 Macro-F1", mean: 0.4044, min: 0.3827, max: 0.4262, meanWithSpread: "0.4044 [0.3827, 0.4262]" },
  { metric: "t2_comm14_macro", label: "T2 Common-14 Macro-F1", mean: 0.5977, min: 0.5507, max: 0.6447, meanWithSpread: "0.5977 [0.5507, 0.6447]" },
  { metric: "t3_def_jaccard", label: "T3 Def-Only Jaccard", mean: 0.4151, min: 0.3464, max: 0.4838, meanWithSpread: "0.4151 [0.3464, 0.4838]" },
  { metric: "t4_macro21", label: "T4 Macro-F1 (96 tok)", mean: 0.4573, min: 0.3695, max: 0.5451, meanWithSpread: "0.4573 [0.3695, 0.5451]" },
  { metric: "t4_macro21_224", label: "T4 Macro-F1 (224 tok)", mean: 0.5352, min: 0.489, max: 0.5813, meanWithSpread: "0.5352 [0.4890, 0.5813]" },
  { metric: "contra_t1_t2", label: "T1–T2 Contradictions", mean: 10.0, min: 2, max: 18, meanWithSpread: "10.0 [2, 18]" },
];

export interface PerSourceRow {
  subset: string;
  nBoards: number;
  nGroups: number;
  model: string;
  t2ActiveMacro21: string;
  t2Ci95: string;
  t2Micro21: number;
  t3DefJaccard: string;
  parseT4: number;
  t4ActiveMacro21: string;
  contraT1T2: number;
}

export const PER_SOURCE_ROWS: PerSourceRow[] = [
  { subset: "Without_VisA_355", nBoards: 355, nGroups: 11, model: "Dummy_DefOnlyConst_TrainOpt", t2ActiveMacro21: "0.3591", t2Ci95: "[0.0599, 0.4644]", t2Micro21: 0.4532, t3DefJaccard: "0.3171", parseT4: 1.0, t4ActiveMacro21: "0.3591", contraT1T2: 0 },
  { subset: "Amazon-VisA_188", nBoards: 188, nGroups: 188, model: "Dummy_DefOnlyConst_TrainOpt", t2ActiveMacro21: "0.0810", t2Ci95: "[0.0759, 0.0857]", t2Micro21: 0.6547, t3DefJaccard: "0.5167", parseT4: 1.0, t4ActiveMacro21: "0.0810", contraT1T2: 0 },
  { subset: "SolDef_AI_80", nBoards: 80, nGroups: 6, model: "Dummy_DefOnlyConst_TrainOpt", t2ActiveMacro21: "0.0701", t2Ci95: "n/a (6 groups)", t2Micro21: 0.1878, t3DefJaccard: "0.7191", parseT4: 1.0, t4ActiveMacro21: "0.0701", contraT1T2: 0 },
  { subset: "PKU-Market-PCB_233", nBoards: 233, nGroups: 2, model: "Dummy_DefOnlyConst_TrainOpt", t2ActiveMacro21: "0.0478", t2Ci95: "n/a (2 groups)", t2Micro21: 0.1674, t3DefJaccard: "0.1858", parseT4: 1.0, t4ActiveMacro21: "0.0478", contraT1T2: 0 },
  { subset: "DeepPCB_42", nBoards: 42, nGroups: 3, model: "Dummy_DefOnlyConst_TrainOpt", t2ActiveMacro21: "0.8577", t2Ci95: "n/a (3 groups)", t2Micro21: 0.8623, t3DefJaccard: "0.5286", parseT4: 1.0, t4ActiveMacro21: "0.8577", contraT1T2: 0 },

  { subset: "Without_VisA_355", nBoards: 355, nGroups: 11, model: "lora_qwen35_2b_seed123", t2ActiveMacro21: "0.5679", t2Ci95: "[0.3196, 0.6468]", t2Micro21: 0.5717, t3DefJaccard: "0.4626", parseT4: 0.9803, t4ActiveMacro21: "0.5234", contraT1T2: 0 },
  { subset: "Amazon-VisA_188", nBoards: 188, nGroups: 188, model: "lora_qwen35_2b_seed123", t2ActiveMacro21: "0.5406", t2Ci95: "[0.4178, 0.6153]", t2Micro21: 0.8371, t3DefJaccard: "0.6000", parseT4: 1.0, t4ActiveMacro21: "0.5473", contraT1T2: 2 },
  { subset: "SolDef_AI_80", nBoards: 80, nGroups: 6, model: "lora_qwen35_2b_seed123", t2ActiveMacro21: "0.5031", t2Ci95: "n/a (6 groups)", t2Micro21: 0.5473, t3DefJaccard: "0.7500", parseT4: 1.0, t4ActiveMacro21: "0.5302", contraT1T2: 0 },
  { subset: "PKU-Market-PCB_233", nBoards: 233, nGroups: 2, model: "lora_qwen35_2b_seed123", t2ActiveMacro21: "0.2046", t2Ci95: "n/a (2 groups)", t2Micro21: 0.3176, t3DefJaccard: "0.3698", parseT4: 1.0, t4ActiveMacro21: "0.2178", contraT1T2: 0 },
  { subset: "DeepPCB_42", nBoards: 42, nGroups: 3, model: "lora_qwen35_2b_seed123", t2ActiveMacro21: "0.8475", t2Ci95: "n/a (3 groups)", t2Micro21: 0.8552, t3DefJaccard: "0.6077", parseT4: 0.8333, t4ActiveMacro21: "n/a* (0.6644)", contraT1T2: 0 },

  { subset: "Without_VisA_355", nBoards: 355, nGroups: 11, model: "lora_qwen3_vl_2b", t2ActiveMacro21: "0.5934", t2Ci95: "[0.3311, 0.6819]", t2Micro21: 0.5489, t3DefJaccard: "0.3423", parseT4: 1.0, t4ActiveMacro21: "0.5826", contraT1T2: 9 },
  { subset: "Amazon-VisA_188", nBoards: 188, nGroups: 188, model: "lora_qwen3_vl_2b", t2ActiveMacro21: "0.5469", t2Ci95: "[0.4550, 0.6002]", t2Micro21: 0.8088, t3DefJaccard: "0.5833", parseT4: 1.0, t4ActiveMacro21: "0.5301", contraT1T2: 3 },
  { subset: "SolDef_AI_80", nBoards: 80, nGroups: 6, model: "lora_qwen3_vl_2b", t2ActiveMacro21: "0.6221", t2Ci95: "n/a (6 groups)", t2Micro21: 0.6381, t3DefJaccard: "0.8148", parseT4: 1.0, t4ActiveMacro21: "0.6282", contraT1T2: 9 },
  { subset: "PKU-Market-PCB_233", nBoards: 233, nGroups: 2, model: "lora_qwen3_vl_2b", t2ActiveMacro21: "0.1432", t2Ci95: "n/a (2 groups)", t2Micro21: 0.2318, t3DefJaccard: "0.2062", parseT4: 1.0, t4ActiveMacro21: "0.1564", contraT1T2: 0 },
  { subset: "DeepPCB_42", nBoards: 42, nGroups: 3, model: "lora_qwen3_vl_2b", t2ActiveMacro21: "0.8414", t2Ci95: "n/a (3 groups)", t2Micro21: 0.8505, t3DefJaccard: "0.4904", parseT4: 1.0, t4ActiveMacro21: "0.7776", contraT1T2: 0 },

  { subset: "Without_VisA_355", nBoards: 355, nGroups: 11, model: "lora_qwen35_2b", t2ActiveMacro21: "0.5182", t2Ci95: "[0.2958, 0.5920]", t2Micro21: 0.5451, t3DefJaccard: "0.3124", parseT4: 0.8817, t4ActiveMacro21: "n/a* (0.3113)", contraT1T2: 7 },
  { subset: "Amazon-VisA_188", nBoards: 188, nGroups: 188, model: "lora_qwen35_2b", t2ActiveMacro21: "0.4841", t2Ci95: "[0.3887, 0.5552]", t2Micro21: 0.7822, t3DefJaccard: "0.5333", parseT4: 1.0, t4ActiveMacro21: "0.4743", contraT1T2: 11 },
  { subset: "SolDef_AI_80", nBoards: 80, nGroups: 6, model: "lora_qwen35_2b", t2ActiveMacro21: "0.5194", t2Ci95: "n/a (6 groups)", t2Micro21: 0.5654, t3DefJaccard: "0.6852", parseT4: 1.0, t4ActiveMacro21: "0.5289", contraT1T2: 7 },
  { subset: "PKU-Market-PCB_233", nBoards: 233, nGroups: 2, model: "lora_qwen35_2b", t2ActiveMacro21: "0.1894", t2Ci95: "n/a (2 groups)", t2Micro21: 0.3004, t3DefJaccard: "0.2074", parseT4: 1.0, t4ActiveMacro21: "0.1880", contraT1T2: 0 },
  { subset: "DeepPCB_42", nBoards: 42, nGroups: 3, model: "lora_qwen35_2b", t2ActiveMacro21: "0.7327", t2Ci95: "n/a (3 groups)", t2Micro21: 0.8232, t3DefJaccard: "0.4151", parseT4: 0.0, t4ActiveMacro21: "n/a* (0.0000)", contraT1T2: 0 },

  { subset: "Without_VisA_355", nBoards: 355, nGroups: 11, model: "lora_internvl3_5_2b", t2ActiveMacro21: "0.3949", t2Ci95: "[0.1419, 0.5404]", t2Micro21: 0.4862, t3DefJaccard: "0.2733", parseT4: 1.0, t4ActiveMacro21: "0.3261", contraT1T2: 24 },
  { subset: "Amazon-VisA_188", nBoards: 188, nGroups: 188, model: "lora_internvl3_5_2b", t2ActiveMacro21: "0.4074", t2Ci95: "[0.2835, 0.4878]", t2Micro21: 0.7236, t3DefJaccard: "0.4167", parseT4: 1.0, t4ActiveMacro21: "0.3490", contraT1T2: 0 },
  { subset: "SolDef_AI_80", nBoards: 80, nGroups: 6, model: "lora_internvl3_5_2b", t2ActiveMacro21: "0.2492", t2Ci95: "n/a (6 groups)", t2Micro21: 0.3315, t3DefJaccard: "0.3673", parseT4: 1.0, t4ActiveMacro21: "0.1841", contraT1T2: 24 },
  { subset: "PKU-Market-PCB_233", nBoards: 233, nGroups: 2, model: "lora_internvl3_5_2b", t2ActiveMacro21: "0.0529", t2Ci95: "n/a (2 groups)", t2Micro21: 0.1888, t3DefJaccard: "0.2083", parseT4: 1.0, t4ActiveMacro21: "0.0529", contraT1T2: 0 },
  { subset: "DeepPCB_42", nBoards: 42, nGroups: 3, model: "lora_internvl3_5_2b", t2ActiveMacro21: "0.8577", t2Ci95: "n/a (3 groups)", t2Micro21: 0.8623, t3DefJaccard: "0.5131", parseT4: 1.0, t4ActiveMacro21: "0.7215", contraT1T2: 0 },

  { subset: "Without_VisA_355", nBoards: 355, nGroups: 11, model: "lora_smolvlm2_2_2b", t2ActiveMacro21: "0.4024", t2Ci95: "[0.1413, 0.5439]", t2Micro21: 0.4852, t3DefJaccard: "0.2533", parseT4: 0.9296, t4ActiveMacro21: "0.2135", contraT1T2: 9 },
  { subset: "Amazon-VisA_188", nBoards: 188, nGroups: 188, model: "lora_smolvlm2_2_2b", t2ActiveMacro21: "0.2465", t2Ci95: "[0.1838, 0.2936]", t2Micro21: 0.4962, t3DefJaccard: "0.4500", parseT4: 1.0, t4ActiveMacro21: "0.2020", contraT1T2: 13 },
  { subset: "SolDef_AI_80", nBoards: 80, nGroups: 6, model: "lora_smolvlm2_2_2b", t2ActiveMacro21: "0.2700", t2Ci95: "n/a (6 groups)", t2Micro21: 0.3425, t3DefJaccard: "0.4846", parseT4: 1.0, t4ActiveMacro21: "0.2658", contraT1T2: 9 },
  { subset: "PKU-Market-PCB_233", nBoards: 233, nGroups: 2, model: "lora_smolvlm2_2_2b", t2ActiveMacro21: "0.0529", t2Ci95: "n/a (2 groups)", t2Micro21: 0.1888, t3DefJaccard: "0.1648", parseT4: 1.0, t4ActiveMacro21: "0.0529", contraT1T2: 0 },
  { subset: "DeepPCB_42", nBoards: 42, nGroups: 3, model: "lora_smolvlm2_2_2b", t2ActiveMacro21: "0.8549", t2Ci95: "n/a (3 groups)", t2Micro21: 0.8604, t3DefJaccard: "0.4466", parseT4: 0.4048, t4ActiveMacro21: "n/a* (0.3215)", contraT1T2: 0 },
];

export interface T4AuditRow {
  model: string;
  label: string;
  parse96: number;
  parse224: number;
  t4Macro96: number;
  t4Macro224: number;
  deepParse96: number;
  deepParse224: number;
  deepAct96: string;
  deepAct224: string;
  deepContra96: number;
  deepContra224: number;
  deepUniqueT2: number;
  deepTopFrac: string;
  strictlyConstant: boolean;
}

export const T4_96_VS_224_ROWS: T4AuditRow[] = [
  { model: "lora_qwen35_2b_seed123", label: "Qwen3.5-2B (s123)", parse96: 0.9871, parse224: 1.0, t4Macro96: 0.5451, t4Macro224: 0.5813, deepParse96: 0.8333, deepParse224: 1.0, deepAct96: "n/a* (0.6644)", deepAct224: "0.8617", deepContra96: 35, deepContra224: 5, deepUniqueT2: 2, deepTopFrac: "81.0% (34/42)", strictlyConstant: false },
  { model: "lora_qwen3_vl_2b", label: "Qwen3-VL-2B (s42)", parse96: 1.0, parse224: 1.0, t4Macro96: 0.5463, t4Macro224: 0.5624, deepParse96: 1.0, deepParse224: 1.0, deepAct96: "0.7776", deepAct224: "0.8582", deepContra96: 33, deepContra224: 9, deepUniqueT2: 3, deepTopFrac: "64.3% (27/42)", strictlyConstant: false },
  { model: "lora_qwen35_2b", label: "Qwen3.5-2B (s42)", parse96: 0.9227, parse224: 1.0, t4Macro96: 0.3695, t4Macro224: 0.489, deepParse96: 0.0, deepParse224: 1.0, deepAct96: "n/a* (0.0000)", deepAct224: "0.7273", deepContra96: 0, deepContra224: 5, deepUniqueT2: 2, deepTopFrac: "88.1% (37/42)", strictlyConstant: false },
  { model: "lora_internvl3_5_2b", label: "InternVL3.5-2B* (448px)", parse96: 1.0, parse224: 1.0, t4Macro96: 0.3202, t4Macro224: 0.344, deepParse96: 1.0, deepParse224: 1.0, deepAct96: "0.7215", deepAct224: "0.8577", deepContra96: 42, deepContra224: 0, deepUniqueT2: 1, deepTopFrac: "100.0% (42/42)", strictlyConstant: true },
  { model: "lora_smolvlm2_2_2b", label: "SmolVLM2-2.2B* (384px)", parse96: 0.954, parse224: 1.0, t4Macro96: 0.1837, t4Macro224: 0.2675, deepParse96: 0.4048, deepParse224: 1.0, deepAct96: "n/a* (0.3215)", deepAct224: "0.7651", deepContra96: 17, deepContra224: 19, deepUniqueT2: 3, deepTopFrac: "85.7% (36/42)", strictlyConstant: false },
];

export interface HumanAuditRow {
  tier: string;
  nRaters: number;
  passK: number;
  n: number;
  strictMajorityRate: number;
  strictMajorityCi: string;
  perRaterMeanRate: number;
  ac1: number;
  analyticCi95: string;
  bootstrapCi95: string;
}

export const HUMAN_AUDIT_ROWS: HumanAuditRow[] = [
  { tier: "T1", nRaters: 4, passK: 159, n: 160, strictMajorityRate: 0.9938, strictMajorityCi: "[0.9655, 0.9989]", perRaterMeanRate: 0.9906, ac1: 0.983, analyticCi95: "[0.9679, 0.9981]", bootstrapCi95: "[0.9654, 0.9969]" },
  { tier: "T2", nRaters: 4, passK: 158, n: 160, strictMajorityRate: 0.9875, strictMajorityCi: "[0.9556, 0.9966]", perRaterMeanRate: 0.9812, ac1: 0.9654, analyticCi95: "[0.9436, 0.9872]", bootstrapCi95: "[0.9423, 0.9842]" },
  { tier: "T3", nRaters: 4, passK: 153, n: 160, strictMajorityRate: 0.9563, strictMajorityCi: "[0.9125, 0.9786]", perRaterMeanRate: 0.9453, ac1: 0.8943, analyticCi95: "[0.8542, 0.9344]", bootstrapCi95: "[0.8530, 0.9317]" },
  { tier: "T4", nRaters: 4, passK: 158, n: 160, strictMajorityRate: 0.9875, strictMajorityCi: "[0.9556, 0.9966]", perRaterMeanRate: 0.9828, ac1: 0.9687, analyticCi95: "[0.9479, 0.9895]", bootstrapCi95: "[0.9458, 0.9873]" },
];

export const DIAGNOSTIC_CARDS = {
  pkuLoto: {
    title: "8-Fold PKU Leave-One-Template-Out (Oracle Boxes)",
    subtitle: "2,405 boxes across 1,149 boards; test templates PKU_board_05 & PKU_board_07 untouched.",
    probe5Trace: "0.6598 ± 0.0496 (pooled 0.6698)",
    cnn5Trace: "0.9575 ± 0.0267 (pooled 0.9657)",
    cnn6Class: "0.9639 ± 0.0234 (pooled 0.9710)",
    boardVote5Trace: "0.9775",
    note: "Consistent with, not proof of, a full-board visual-token bottleneck (oracle boxes & synthetic PKU edit cues disclosed).",
  },
  visaPhash: {
    title: "Amazon-VisA 64-Bit DCT pHash Audit",
    subtitle: "188 test boards vs. 1,841 train_full boards (not template-disjoint).",
    meanDist: "2.66 bits (median 2.0, std 2.27)",
    within6Bits: "181 / 188 (96.3%)",
    within10Bits: "187 / 188 (99.5%)",
    rgbCosine: "Median 0.9945 (mean 0.9919)",
    note: "Zero pHash ≤ 6 cross-split collision holds strictly for {PKU-Market-PCB, SolDef_AI, DeepPCB}.",
  },
  inventedClasses: [
    "lora_internvl3_5_2b",
    "lora_qwen35_2b",
    "lora_qwen35_2b_seed123",
    "lora_qwen3_vl_2b",
    "lora_smolvlm2_2_2b",
  ],
  resnet50AugControl: {
    title: "ResNet-50 Augmentation Control (543 Active Boards)",
    subtitle: "train_real 2,410 vs. train_full 3,813 (+1,403 optical augs) · Canonical Rare-7 / Common-14 · 2,000-resample clustered CIs.",
    protocolBVisa: "Real Acc 0.8830 / BalAcc 0.8521 / AUC 0.9346 · Full Acc 0.8564 / BalAcc 0.8458 / AUC 0.9280",
    significantRows: [
      "Protocol A · All Test 543 · Rare-7 Macro (95% CI excludes 0)",
      "Protocol B · Without VisA 355 · Common-14 & Micro-21 (95% CI excludes 0)",
    ],
    nullCount: 15,
    totalCount: 18,
  },
} as const;

export const DATASET_PROVENANCE = {
  totalFrozen: 5348,
  excludedCadRefs: 482,
  activeCorpus: 4866,
  trainFull: 3813,
  trainReal: 2410,
  trainAug: 1403,
  val: 510,
  test: 543,
  githubCommit: "8f2594e7f7789337c59013940ce6355242c7b112",
  hfRevision: "d5f6a6e9613c1fa1a17a14825fb36c2fe593b6da",
  domainCounts: {
    "PKU-Market-PCB": 233,
    "Amazon-VisA": 188,
    "SolDef_AI": 80,
    "DeepPCB": 42,
  } as Record<SourceDomain, number>,
};
