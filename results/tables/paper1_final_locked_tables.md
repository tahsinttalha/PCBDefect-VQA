# Paper 1 Final Locked Tables (All 5 LoRA Runs, Qwen3.5 Two-Seed, Train-Only T3 Baseline & Per-Source 90% Gating)

## Table 1: Main Benchmark (All Eval Test N=543; Headline T1 on VisA N=188; Unified 96-Token Cap)

| model | visa_t1_acc | visa_t1_bal_acc_gated | t2_macro21_gated | t2_macro21_ci95 | t2_macro20_def | t2_rare7_macro | t2_comm14_macro | t3_def_jaccard_gated | t3_diff_vs_centre_ci95 | t3_diff_vs_trainopt_ci95 | parse_t4 | t4_macro21_gated | contra_t1_t2 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Dummy_AlwaysNo_Centre | 0.6809 | 0.5000 | 0.0210 | [0.0132, 0.0343] | 0.0 | 0.0 | 0.0316 | 0.2893 | +0.0000 [+0.0000, +0.0000] | -0.0586 [-0.1211, -0.0094] | 1.0 | 0.0210 | 0 |
| Dummy_DefOnlyConst_TrainOpt | 0.6809 | 0.5000 | 0.2409 | [0.0637, 0.3010] | 0.2155 | 0.0 | 0.3613 | 0.3479 | +0.0586 [+0.0094, +0.1211] | +0.0000 [+0.0000, +0.0000] | 1.0 | 0.2409 | 0 |
| Dummy_SourceConst_TrainMaj | 0.6809 | 0.5000 | 0.2409 | [0.0637, 0.3010] | 0.2155 | 0.0 | 0.3613 | 0.2096 | -0.0797 [-0.2576, -0.0357] | -0.1383 [-0.3344, -0.0724] | 1.0 | 0.2409 | 0 |
| zeroshot_gemma4_e2b | 0.6809 | 0.5000 | 0.0250 | [0.0126, 0.0398] | 0.0095 | 0.0 | 0.0375 | 0.0936 | -0.1957 [-0.3540, -0.1259] | -0.2543 [-0.4067, -0.2052] | 1.0 | 0.0029 | 154 |
| zeroshot_internvl3_5_1b | 0.5691 | 0.5552 | 0.0333 | [0.0207, 0.0434] | 0.035 | 0.0302 | 0.0349 | n/a* (0.0821) | -0.2072 [-0.4922, -0.1121] | -0.2658 [-0.5320, -0.1783] | 0.3831 | n/a* (0.0132) | 292 |
| zeroshot_internvl3_5_2b | 0.3191 | 0.5000 | 0.0402 | [0.0254, 0.0568] | 0.0412 | 0.0476 | 0.0365 | 0.1067 | -0.1826 [-0.5158, -0.0662] | -0.2412 [-0.5680, -0.1274] | 0.8269 | n/a* (0.0280) | 82 |
| zeroshot_lfm2_vl_1_6b | 0.6968 | 0.5250 | 0.0882 | [0.0483, 0.1049] | 0.072 | 0.019 | 0.1228 | 0.1697 | -0.1196 [-0.4489, -0.0180] | -0.1782 [-0.4903, -0.0837] | 0.9871 | 0.0208 | 41 |
| zeroshot_qwen3_5_2b | 0.6968 | 0.5250 | 0.1297 | [0.0899, 0.1761] | 0.1119 | 0.0414 | 0.1738 | 0.2248 | -0.0645 [-0.1675, -0.0184] | -0.1231 [-0.2347, -0.0912] | 0.2376 | n/a* (0.0398) | 43 |
| zeroshot_qwen3_vl_2b | 0.7447 | 0.6753 | 0.0821 | [0.0474, 0.1127] | 0.0844 | 0.0683 | 0.089 | 0.1563 | -0.1330 [-0.4551, -0.0256] | -0.1916 [-0.5005, -0.0889] | 0.9024 | 0.0343 | 193 |
| zeroshot_smolvlm2_2_2b | 0.7074 | 0.5417 | 0.1052 | [0.0839, 0.1741] | 0.0754 | 0.0 | 0.1579 | n/a* (0.0929) | -0.1964 [-0.3459, -0.1373] | -0.2550 [-0.4230, -0.1989] | 1.0 | 0.0210 | 318 |
| zeroshot_smolvlm2_500m | 0.6915 | 0.5167 | 0.1135 | [0.0666, 0.1579] | 0.1064 | 0.0308 | 0.1549 | 0.1921 | -0.0972 [-0.4005, +0.0036] | -0.1558 [-0.4419, -0.0656] | 0.0037 | n/a* (0.0000) | 122 |
| lora_internvl3_5_2b | 0.8404 | 0.8031 | 0.3847 | [0.2103, 0.4755] | 0.3615 | 0.3279 | 0.4131 | 0.2954 | +0.0061 [-0.1684, +0.1118] | -0.0525 [-0.2112, +0.0273] | 1.0 | 0.3202 | 24 |
| lora_qwen35_2b | 0.8511 | 0.8242 | 0.4947 | [0.3457, 0.5432] | 0.477 | 0.3827 | 0.5507 | 0.3464 | +0.0572 [-0.0100, +0.1090] | -0.0014 [-0.0699, +0.0370] | 0.9227 | 0.3695 | 18 |
| lora_qwen35_2b_seed123 | 0.9043 | 0.8721 | 0.5719 | [0.3962, 0.6292] | 0.558 | 0.4262 | 0.6447 | 0.4838 | +0.1945 [+0.0379, +0.3502] | +0.1359 [+0.0114, +0.2644] | 0.9871 | 0.5451 | 2 |
| lora_qwen3_vl_2b | 0.8989 | 0.8771 | 0.5675 | [0.4015, 0.6263] | 0.5517 | 0.5034 | 0.5995 | 0.3795 | +0.0902 [+0.0285, +0.1741] | +0.0316 [-0.0130, +0.1001] | 1.0 | 0.5463 | 12 |
| lora_smolvlm2_2_2b | 0.6862 | 0.7430 | 0.3285 | [0.1703, 0.4189] | 0.3117 | 0.2448 | 0.3703 | 0.2836 | -0.0057 [-0.1190, +0.0698] | -0.0643 [-0.1611, -0.0184] | 0.954 | 0.1837 | 22 |

## Table 1b: Qwen3.5-2B Two-Seed Summary (Seeds 42 & 123: Mean & [Min, Max]; SD Omitted for n < 3)

| metric | n_seeds | mean | sd | min | max | range_str | mean_with_spread |
| --- | --- | --- | --- | --- | --- | --- | --- |
| visa_t1_acc | 2 | 0.8777 | — | 0.8511 | 0.9043 | [0.8511, 0.9043] | 0.8777 [0.8511, 0.9043] |
| visa_t1_bal_acc | 2 | 0.8481 | — | 0.8242 | 0.8721 | [0.8242, 0.8721] | 0.8481 [0.8242, 0.8721] |
| t2_macro21 | 2 | 0.5333 | — | 0.4947 | 0.5719 | [0.4947, 0.5719] | 0.5333 [0.4947, 0.5719] |
| t2_macro20_def | 2 | 0.5175 | — | 0.477 | 0.558 | [0.4770, 0.5580] | 0.5175 [0.4770, 0.5580] |
| t2_micro21 | 2 | 0.6265 | — | 0.6108 | 0.6422 | [0.6108, 0.6422] | 0.6265 [0.6108, 0.6422] |
| t2_rare7_macro | 2 | 0.4044 | — | 0.3827 | 0.4262 | [0.3827, 0.4262] | 0.4044 [0.3827, 0.4262] |
| t2_comm14_macro | 2 | 0.5977 | — | 0.5507 | 0.6447 | [0.5507, 0.6447] | 0.5977 [0.5507, 0.6447] |
| t3_def_jaccard | 2 | 0.4151 | — | 0.3464 | 0.4838 | [0.3464, 0.4838] | 0.4151 [0.3464, 0.4838] |
| t3_def_micro | 2 | 0.5054 | — | 0.4283 | 0.5826 | [0.4283, 0.5826] | 0.5054 [0.4283, 0.5826] |
| t4_macro21 | 2 | 0.4573 | — | 0.3695 | 0.5451 | [0.3695, 0.5451] | 0.4573 [0.3695, 0.5451] |
| contra_t1_t2 | 2 | 10.0 | — | 2.0 | 18.0 | [2.0000, 18.0000] | 10.0000 [2.0000, 18.0000] |
| t4_macro21_224 | 2 | 0.5352 | — | 0.489 | 0.5813 | [0.4890, 0.5813] | 0.5352 [0.4890, 0.5813] |

## Table 2: Per-Source Breakdown (LoRA + Train-Only Constants; Per-Source 90% Gate; No CIs < 10 Groups)

| subset | n_boards | n_groups | model | t2_active_macro21_gated | t2_active_macro21_ci95 | t2_micro21 | t3_def_jaccard_gated | parse_t4 | t4_active_macro21_gated | contra_t1_t2 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Without_VisA_355 | 355 | 11 | Dummy_DefOnlyConst_TrainOpt | 0.3591 | [0.0599, 0.4644] | 0.4532 | 0.3171 | 1.0 | 0.3591 | 0 |
| Amazon-VisA_188 | 188 | 188 | Dummy_DefOnlyConst_TrainOpt | 0.0810 | [0.0759, 0.0857] | 0.6547 | 0.5167 | 1.0 | 0.0810 | 0 |
| SolDef_AI_80 | 80 | 6 | Dummy_DefOnlyConst_TrainOpt | 0.0701 | n/a (6 groups) | 0.1878 | 0.7191 | 1.0 | 0.0701 | 0 |
| PKU-Market-PCB_233 | 233 | 2 | Dummy_DefOnlyConst_TrainOpt | 0.0478 | n/a (2 groups) | 0.1674 | 0.1858 | 1.0 | 0.0478 | 0 |
| DeepPCB_42 | 42 | 3 | Dummy_DefOnlyConst_TrainOpt | 0.8577 | n/a (3 groups) | 0.8623 | 0.5286 | 1.0 | 0.8577 | 0 |
| Without_VisA_355 | 355 | 11 | Dummy_SourceConst_TrainMaj | 0.3591 | [0.0599, 0.4644] | 0.4532 | 0.2478 | 1.0 | 0.3591 | 0 |
| Amazon-VisA_188 | 188 | 188 | Dummy_SourceConst_TrainMaj | 0.0810 | [0.0759, 0.0857] | 0.6547 | 0.0000 | 1.0 | 0.0810 | 0 |
| SolDef_AI_80 | 80 | 6 | Dummy_SourceConst_TrainMaj | 0.0701 | n/a (6 groups) | 0.1878 | 0.7191 | 1.0 | 0.0701 | 0 |
| PKU-Market-PCB_233 | 233 | 2 | Dummy_SourceConst_TrainMaj | 0.0478 | n/a (2 groups) | 0.1674 | 0.1414 | 1.0 | 0.0478 | 0 |
| DeepPCB_42 | 42 | 3 | Dummy_SourceConst_TrainMaj | 0.8577 | n/a (3 groups) | 0.8623 | 0.2322 | 1.0 | 0.8577 | 0 |
| Without_VisA_355 | 355 | 11 | lora_internvl3_5_2b | 0.3949 | [0.1419, 0.5404] | 0.4862 | 0.2733 | 1.0 | 0.3261 | 24 |
| Amazon-VisA_188 | 188 | 188 | lora_internvl3_5_2b | 0.4074 | [0.2835, 0.4878] | 0.7236 | 0.4167 | 1.0 | 0.3490 | 0 |
| SolDef_AI_80 | 80 | 6 | lora_internvl3_5_2b | 0.2492 | n/a (6 groups) | 0.3315 | 0.3673 | 1.0 | 0.1841 | 24 |
| PKU-Market-PCB_233 | 233 | 2 | lora_internvl3_5_2b | 0.0529 | n/a (2 groups) | 0.1888 | 0.2083 | 1.0 | 0.0529 | 0 |
| DeepPCB_42 | 42 | 3 | lora_internvl3_5_2b | 0.8577 | n/a (3 groups) | 0.8623 | 0.5131 | 1.0 | 0.7215 | 0 |
| Without_VisA_355 | 355 | 11 | lora_qwen35_2b | 0.5182 | [0.2958, 0.5920] | 0.5451 | 0.3124 | 0.8817 | n/a* (0.3113) | 7 |
| Amazon-VisA_188 | 188 | 188 | lora_qwen35_2b | 0.4841 | [0.3887, 0.5552] | 0.7822 | 0.5333 | 1.0 | 0.4743 | 11 |
| SolDef_AI_80 | 80 | 6 | lora_qwen35_2b | 0.5194 | n/a (6 groups) | 0.5654 | 0.6852 | 1.0 | 0.5289 | 7 |
| PKU-Market-PCB_233 | 233 | 2 | lora_qwen35_2b | 0.1894 | n/a (2 groups) | 0.3004 | 0.2074 | 1.0 | 0.1880 | 0 |
| DeepPCB_42 | 42 | 3 | lora_qwen35_2b | 0.7327 | n/a (3 groups) | 0.8232 | 0.4151 | 0.0 | n/a* (0.0000) | 0 |
| Without_VisA_355 | 355 | 11 | lora_qwen35_2b_seed123 | 0.5679 | [0.3196, 0.6468] | 0.5717 | 0.4626 | 0.9803 | 0.5234 | 0 |
| Amazon-VisA_188 | 188 | 188 | lora_qwen35_2b_seed123 | 0.5406 | [0.4178, 0.6153] | 0.8371 | 0.6000 | 1.0 | 0.5473 | 2 |
| SolDef_AI_80 | 80 | 6 | lora_qwen35_2b_seed123 | 0.5031 | n/a (6 groups) | 0.5473 | 0.7500 | 1.0 | 0.5302 | 0 |
| PKU-Market-PCB_233 | 233 | 2 | lora_qwen35_2b_seed123 | 0.2046 | n/a (2 groups) | 0.3176 | 0.3698 | 1.0 | 0.2178 | 0 |
| DeepPCB_42 | 42 | 3 | lora_qwen35_2b_seed123 | 0.8475 | n/a (3 groups) | 0.8552 | 0.6077 | 0.8333 | n/a* (0.6644) | 0 |
| Without_VisA_355 | 355 | 11 | lora_qwen3_vl_2b | 0.5934 | [0.3311, 0.6819] | 0.5489 | 0.3423 | 1.0 | 0.5826 | 9 |
| Amazon-VisA_188 | 188 | 188 | lora_qwen3_vl_2b | 0.5469 | [0.4550, 0.6002] | 0.8088 | 0.5833 | 1.0 | 0.5301 | 3 |
| SolDef_AI_80 | 80 | 6 | lora_qwen3_vl_2b | 0.6221 | n/a (6 groups) | 0.6381 | 0.8148 | 1.0 | 0.6282 | 9 |
| PKU-Market-PCB_233 | 233 | 2 | lora_qwen3_vl_2b | 0.1432 | n/a (2 groups) | 0.2318 | 0.2062 | 1.0 | 0.1564 | 0 |
| DeepPCB_42 | 42 | 3 | lora_qwen3_vl_2b | 0.8414 | n/a (3 groups) | 0.8505 | 0.4904 | 1.0 | 0.7776 | 0 |
| Without_VisA_355 | 355 | 11 | lora_smolvlm2_2_2b | 0.4024 | [0.1413, 0.5439] | 0.4852 | 0.2533 | 0.9296 | 0.2135 | 9 |
| Amazon-VisA_188 | 188 | 188 | lora_smolvlm2_2_2b | 0.2465 | [0.1838, 0.2936] | 0.4962 | 0.4500 | 1.0 | 0.2020 | 13 |
| SolDef_AI_80 | 80 | 6 | lora_smolvlm2_2_2b | 0.2700 | n/a (6 groups) | 0.3425 | 0.4846 | 1.0 | 0.2658 | 9 |
| PKU-Market-PCB_233 | 233 | 2 | lora_smolvlm2_2_2b | 0.0529 | n/a (2 groups) | 0.1888 | 0.1648 | 1.0 | 0.0529 | 0 |
| DeepPCB_42 | 42 | 3 | lora_smolvlm2_2_2b | 0.8549 | n/a (3 groups) | 0.8604 | 0.4466 | 0.4048 | n/a* (0.3215) | 0 |

## Table 3: Prompt-Matched Fine-Tuned LoRA Tier 4 (96 Tokens vs. 224 Tokens; Zero-Shot Excluded)

| model | has_prompt_matched_224 | parse_t4_96 | t4_macro21_96_gated | deeppcb_parse_96 | deeppcb_t4_act21_96_gated | deeppcb_contra_t2_t4_96 | all_contra_t2_t4_96 | all_contra_t2_t4_incl_unparsed_96 | parse_t4_224 | t4_macro21_224_gated | deeppcb_parse_224 | deeppcb_t4_act21_224_gated | deeppcb_contra_t2_t4_224 | all_contra_t2_t4_224 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| lora_internvl3_5_2b | True | 1.0 | 0.3202 | 1.0 | 0.7215 | 42 | 93 | 93 | 1.0 | 0.3440 | 1.0 | 0.8577 | 0 | 51 |
| lora_qwen35_2b | True | 0.9227 | 0.3695 | 0.0 | n/a* (0.0000) | 0 | 22 | 64 | 1.0 | 0.4890 | 1.0 | 0.7273 | 5 | 27 |
| lora_qwen35_2b_seed123 | True | 0.9871 | 0.5451 | 0.8333 | n/a* (0.6644) | 35 | 49 | 56 | 1.0 | 0.5813 | 1.0 | 0.8617 | 5 | 19 |
| lora_qwen3_vl_2b | True | 1.0 | 0.5463 | 1.0 | 0.7776 | 33 | 65 | 65 | 1.0 | 0.5624 | 1.0 | 0.8582 | 9 | 41 |
| lora_smolvlm2_2_2b | True | 0.954 | 0.1837 | 0.4048 | n/a* (0.3215) | 17 | 135 | 160 | 1.0 | 0.2675 | 1.0 | 0.7651 | 19 | 137 |

### Methodological Disclosures & Claim Calibration
- **Zero-shot T4 token cap:** Locked at `T4` (96 tokens by default for Table 1 parity; when exact-parity zero-shot runs include `T4_224`, Table 3b reports 96- vs. 224-token comparisons separately).
- **Excluded records:** 4,866 active split records out of 5,348 total (`482` DeepPCB CAD reference templates excluded via `eval_exclude=True`).
- **Amazon-VisA split granularity & pHash scope:** Unit-level (188 test boards across 188 groups), not template-disjoint; Table 2 reports results both *With* and *Without* VisA. Zero `pHash <= 6` cross-split collision holds **strictly** for `{PKU-Market-PCB, SolDef_AI, DeepPCB}` — **not** Amazon-VisA (where 181/188 test boards lie within ≤ 6 Hamming bits of a train/val board).
- **InternVL3.5-2B-HF tiling:** Evaluated and fine-tuned in single-tile `448×448` mode (`256` visual tokens = `16×16` grid; ~`37.5×37.5 px` = `1,406 px²`/token on a 600 px PKU board).
- **SmolVLM2-2.2B-Instruct tiling & resolution:** Evaluated and fine-tuned in single-tile mode (`do_image_splitting=False`, `max_image_size.longest_edge=384 px`, `81` visual tokens = `9×9` grid; ~`66.7×66.7 px` = `4,444 px²`/token on a 600 px PKU board) to fit within the 12 h Kaggle batch cap.
- **DeepPCB output diversity ('near-constant'):** On DeepPCB (`N = 42`, 16 unique GT label sets), only `InternVL3.5-2B` emits a strictly constant prediction (`1` unique T2/T4 string, `42/42`); the other four LoRA runs emit `2–3` unique T2 strings with `64.3%–97.6%` collapsing onto the top combination ('near-constant', not strictly constant).
- **PKU perception bottleneck ('consistent with, not proof of'):** Median defect area drops below the `32×32 px` visual-token area (`1,024 px²`) for trace defects (audit covers all active splits, 2,823 boxes), which is **consistent with, not proof of**, a token-resolution bottleneck—`missing hole` overlaps trace classes in visual scale while achieving markedly higher recall on dynamic-resolution Qwen runs.
- **Two-seed reporting (`n = 2`):** Standard deviation (`sd`) is intentionally omitted when `n_seeds < 3`; Table 1b reports mean and `[min, max]` range for Qwen3.5-2B (seeds 42 & 123).
- **Human audit reporting:** Reported **per tier** (T1–T4) using strict majority (`> 50%` of independent raters pass, `≥3/4`; `2–2` ties fail), alongside the per-rater mean pass rate. Inter-rater agreement uses Gwet's AC1 (2014) exact multi-rater (`r = 4`) linearised subject-level variance estimator 95% CIs (conservative analytic CI) plus 2,000-resample subject-level bootstrap 95% CIs in the exported CSV. **T3 is the weakest tier.**
- **ResNet-50 augmentation control (543 active boards):** Discovered (`resnet50_aug_control_543_summary.json`).
