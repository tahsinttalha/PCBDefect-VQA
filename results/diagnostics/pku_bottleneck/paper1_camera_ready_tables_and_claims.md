# Paper 1 Camera-Ready Tables & Locked Claims Checklist

## Table 1: Main Benchmark Results (All Eval Test N=543; Headline Tier 1 on Amazon-VisA N=188 Only)

| model | visa_t1_acc | visa_t1_bal_acc | t2_macro21 | t2_macro21_ci95 | t2_macro20_def | t2_rare7_macro | t2_comm14_macro | t3_def_micro | t3_def_jaccard | t3_diff_vs_centre_ci95 | parse_t4_96tok | contra_t1_t2 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Dummy_AlwaysNo_Centre | 0.6809 | 0.5 | 0.021 | [0.0132, 0.0343] | 0.0 | 0.0 | 0.0316 | 0.327 | 0.2893 | +0.0000 [+0.0000, +0.0000] | 1.0 | 0 |
| Dummy_SourceConst_TrainMaj | 0.6809 | 0.5 | 0.2409 | [0.0637, 0.3010] | 0.2155 | 0.0 | 0.3613 | 0.2863 | 0.2096 | -0.0797 [-0.2576, -0.0357] | 1.0 | 0 |
| Dummy_SourceConst_TestMaj | 0.6809 | 0.5 | 0.206 | [0.0498, 0.2816] | 0.1798 | 0.0 | 0.309 | 0.2006 | 0.1098 | -0.1795 [-0.5329, -0.0713] | 1.0 | 0 |
| zeroshot_gemma4_e2b | 0.6809 | 0.5 | 0.025 | [0.0126, 0.0398] | 0.0095 | 0.0 | 0.0375 | 0.1977 | 0.0936 | -0.1957 [-0.3540, -0.1259] | 1.0 | 154 |
| zeroshot_internvl3_5_1b | 0.5691 | 0.5552 | 0.0333 | [0.0207, 0.0434] | 0.035 | 0.0302 | 0.0349 | 0.2225 | 0.0821 | -0.2072 [-0.4922, -0.1121] | 0.3831 | 292 |
| zeroshot_internvl3_5_2b | 0.3191 | 0.5 | 0.0402 | [0.0254, 0.0568] | 0.0412 | 0.0476 | 0.0365 | 0.1808 | 0.1067 | -0.1826 [-0.5158, -0.0662] | 0.8269 | 82 |
| zeroshot_lfm2_vl_1_6b | 0.6968 | 0.525 | 0.0882 | [0.0483, 0.1049] | 0.072 | 0.019 | 0.1228 | 0.3615 | 0.1697 | -0.1196 [-0.4489, -0.0180] | 0.9871 | 41 |
| zeroshot_qwen3_5_2b | 0.6968 | 0.525 | 0.1297 | [0.0899, 0.1761] | 0.1119 | 0.0414 | 0.1738 | 0.3395 | 0.2248 | -0.0645 [-0.1675, -0.0184] | 0.2376 | 43 |
| zeroshot_qwen3_vl_2b | 0.7447 | 0.6753 | 0.0821 | [0.0474, 0.1127] | 0.0844 | 0.0683 | 0.089 | 0.3011 | 0.1563 | -0.1330 [-0.4551, -0.0256] | 0.9024 | 193 |
| zeroshot_smolvlm2_2_2b | 0.7074 | 0.5417 | 0.1052 | [0.0839, 0.1741] | 0.0754 | 0.0 | 0.1579 | 0.1747 | 0.0929 | -0.1964 [-0.3459, -0.1373] | 1.0 | 318 |
| zeroshot_smolvlm2_500m | 0.6915 | 0.5167 | 0.1135 | [0.0666, 0.1579] | 0.1064 | 0.0308 | 0.1549 | 0.3409 | 0.1921 | -0.0972 [-0.4005, +0.0036] | 0.0037 | 122 |
| LoRA_FP16_Qwen3.5-2B_Run1_Ep2 | 0.8777 | 0.8393 | 0.5641 | [0.4047, 0.6222] | 0.5491 | 0.5637 | 0.5643 | 0.4106 | 0.3284 | +0.0391 [-0.0169, +0.0860] | 0.9227 | 7 |

*Footnote:* Tier 2 uses the exact `Rare-7 / Common-14` split (20 defect classes + `clean`, where 7 classes have `<40` `train_real` samples). Tier 4 parse rates reflect the locked `96`-token generation cap across all models; under this cap, Run 1 LoRA reaches `1.0000` on VisA/SolDef/PKU and `0.0000` (0/42) on DeepPCB due to output truncation (raising `max_new_tokens` to `224` lifts DeepPCB Tier 4 parsing to `42/42 = 100.0%`).


## Table 2: Per-Source & Without-VisA Breakdown vs. Source-Conditioned Constant Baselines

| subset | n_boards | n_groups | model | t2_active_macro21 | t2_active_macro20_def | t2_micro21 | t2_macro21_ci95 | t3_def_jaccard | parse_t4_96tok |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Without_VisA_355 | 355 | 11 | Dummy_SourceConst_TrainMaj | 0.3591 | 0.3918 | 0.4532 | [0.0343, 0.2654] | 0.2478 | 1.0 |
| Amazon-VisA_188 | 188 | 188 | Dummy_SourceConst_TrainMaj | 0.081 | 0.0 | 0.6547 | [0.0361, 0.0408] | 0.0 | 1.0 |
| SolDef_AI_80 | 80 | 6 | Dummy_SourceConst_TrainMaj | 0.0701 | 0.0876 | 0.1878 | n/a (6 groups) | 0.7191 | 1.0 |
| PKU-Market-PCB_233 | 233 | 2 | Dummy_SourceConst_TrainMaj | 0.0478 | 0.0478 | 0.1674 | n/a (2 groups) | 0.1414 | 1.0 |
| DeepPCB_42 | 42 | 3 | Dummy_SourceConst_TrainMaj | 0.8577 | 0.8577 | 0.8623 | n/a (3 groups) | 0.2322 | 1.0 |
| Without_VisA_355 | 355 | 11 | Dummy_SourceConst_TestMaj | 0.3406 | 0.3269 | 0.4807 | [0.0443, 0.2739] | 0.1298 | 1.0 |
| Amazon-VisA_188 | 188 | 188 | Dummy_SourceConst_TestMaj | 0.081 | 0.0 | 0.6547 | [0.0361, 0.0408] | 0.0 | 1.0 |
| SolDef_AI_80 | 80 | 6 | Dummy_SourceConst_TestMaj | 0.0981 | 0.0 | 0.2873 | n/a (6 groups) | 0.0 | 1.0 |
| PKU-Market-PCB_233 | 233 | 2 | Dummy_SourceConst_TestMaj | 0.054 | 0.054 | 0.1931 | n/a (2 groups) | 0.1414 | 1.0 |
| DeepPCB_42 | 42 | 3 | Dummy_SourceConst_TestMaj | 0.8577 | 0.8577 | 0.8623 | n/a (3 groups) | 0.2322 | 1.0 |
| Without_VisA_355 | 355 | 11 | zeroshot_qwen3_5_2b | 0.1859 | 0.1924 | 0.1411 | [0.0692, 0.1461] | 0.2373 | 0.1803 |
| Amazon-VisA_188 | 188 | 188 | zeroshot_qwen3_5_2b | 0.1685 | 0.0963 | 0.6392 | [0.0389, 0.1016] | 0.1565 | 0.3457 |
| SolDef_AI_80 | 80 | 6 | zeroshot_qwen3_5_2b | 0.3985 | 0.3527 | 0.152 | n/a (6 groups) | 0.716 | 0.5375 |
| PKU-Market-PCB_233 | 233 | 2 | zeroshot_qwen3_5_2b | 0.0121 | 0.0121 | 0.0083 | n/a (2 groups) | 0.1087 | 0.0901 |
| DeepPCB_42 | 42 | 3 | zeroshot_qwen3_5_2b | 0.2491 | 0.2491 | 0.3561 | n/a (3 groups) | 0.335 | 0.0 |
| Without_VisA_355 | 355 | 11 | LoRA_FP16_Qwen3.5-2B_Run1_Ep2 | 0.5323 | 0.5293 | 0.5456 | [0.1826, 0.3411] | 0.3001 | 0.8817 |
| Amazon-VisA_188 | 188 | 188 | LoRA_FP16_Qwen3.5-2B_Run1_Ep2 | 0.6093 | 0.5752 | 0.8229 | [0.2211, 0.3299] | 0.4833 | 1.0 |
| SolDef_AI_80 | 80 | 6 | LoRA_FP16_Qwen3.5-2B_Run1_Ep2 | 0.5449 | 0.5399 | 0.57 | n/a (6 groups) | 0.7068 | 1.0 |
| PKU-Market-PCB_233 | 233 | 2 | LoRA_FP16_Qwen3.5-2B_Run1_Ep2 | 0.2016 | 0.2016 | 0.3004 | n/a (2 groups) | 0.1851 | 1.0 |
| DeepPCB_42 | 42 | 3 | LoRA_FP16_Qwen3.5-2B_Run1_Ep2 | 0.7273 | 0.7273 | 0.818 | n/a (3 groups) | 0.4156 | 0.0 |

*Footnote:* Cluster-bootstrap 95% confidence intervals are intentionally omitted for PKU-Market-PCB (`2` test groups) and DeepPCB (`3` test groups) because group-clustered resampling is unreliable below 10 groups. DeepPCB Tier 4 parse rate is `0.0000` at the locked `96`-token cap and `1.0000` (42/42) at `224` tokens.


## Table 3: PKU-Market-PCB Failure Diagnostics

- **Verified Qwen3.5-2B Visual Token Stride:** `patch_size=16`, `spatial_merge_size=2` -> **`32x32 px`** (`1024 px²` per visual token).

| class | n_boxes | med_w_px | med_h_px | med_area_px2 | iqr_area_px2 | med_pct_board | med_visual_tokens |
| --- | --- | --- | --- | --- | --- | --- | --- |
| missing hole | 524 | 27.0 | 27.0 | 728.8 | 529-1062 | 0.202 | 0.71 |
| mousebite | 531 | 27.0 | 27.0 | 667.4 | 522-947 | 0.185 | 0.65 |
| open | 490 | 21.0 | 22.0 | 455.4 | 323-623 | 0.126 | 0.44 |
| short | 307 | 35.0 | 35.0 | 1224.7 | 845-1681 | 0.34 | 1.2 |
| spur | 515 | 31.1 | 32.0 | 982.9 | 727-1364 | 0.273 | 0.96 |
| spurious copper | 456 | 33.0 | 29.0 | 967.8 | 718-1295 | 0.269 | 0.95 |

- **Full-Board VLM Seen-Template vs. Unseen-Val Check (Run 1):** Seen Train (`N=180`): Greedy 6-class Macro-F1 = `0.2044`, 5-Trace AUROC = `0.6702` (`missing hole` AUROC `0.9896`). Unseen Val (`N=218`): Greedy 6-class Macro-F1 = `0.1869`, 5-Trace AUROC = `0.5758` (`missing hole` AUROC `0.9359`).

- **Cropped PKU Defect-Box Classifier (`train_real` -> Unseen `val` Templates, Test Untouched):**
  - Frozen ResNet-18 Linear Probe: Box 6-Class Macro-F1 = `0.7011`, **5-Trace Macro-F1 = `0.6428`**, Board-Vote 5-Trace Macro-F1 = `0.6751`.
  - Fine-Tuned ResNet-18 CNN (12 ep): Box 6-Class Macro-F1 = `0.9874`, **5-Trace Macro-F1 = `0.9849`**, Board-Vote 5-Trace Macro-F1 = `0.9859`.
  - **Diagnostic Verdict:** VISUAL SIGNAL EXISTS IN PIXELS (Cropped 5-trace Macro-F1 = 0.9849 on unseen val templates): a simple cropped-box classifier separates the five copper trace classes cleanly across unseen layouts, indicating the bottleneck is the full-board VLM representation rather than ambiguous labels.


## Locked Reviewer-Proof Claims Checklist (Paper 1)
- **Split terminology:** Describe splits as **group-disjoint** (zero path, hash, or group overlap), noting explicitly that Amazon-VisA is unit-level rather than template-disjoint and reporting both `All Test (N=543)` and `Without VisA (N=355)`.
- **Zero-shot localisation claim:** State precisely that **no zero-shot model beats the blind Always-'centre' baseline on overall defective-only Tier 3 Jaccard (`0.2893`)** (while three models—LFM2-VL-1.6B, SmolVLM2-500M, Qwen3.5-2B—exceed its Tier 3 Micro-F1 of `0.3270`).
- **Taxonomy wording:** Report **`Rare-7 / Common-14`** (`20` defect classes + `clean`), showing both 21-class and 20-defect-only metrics.
- **PKU failure phrasing:** Avoid 'ceiling' or 'floor'; state that the PKU trace-class collapse on `Qwen3.5-2B` is **not explained by template shift or bounding-box area alone** (combining the `32x32` box audit, seen-train AUROC, and cropped-box classifier result).
