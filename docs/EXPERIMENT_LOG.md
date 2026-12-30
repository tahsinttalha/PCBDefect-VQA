# Experiment Log & Methodological Decisions (PCBDefect-VQA)

This log summarises the key engineering fixes, protocol parity audits, and honest claim boundaries behind the locked Paper 1 benchmark results.

## 1. Dataset Hygiene & Split Integrity
- **DeepPCB CAD Template Exclusion (`eval_exclude=True`):** 482 `_temp` clean CAD reference images were excluded after a 10-feature capture-signature probe achieved `1.0000` Tier 1 AUC without inspecting defects (`5,348 - 482 = 4,866` active boards).
- **PKU-Market-PCB Immutable Paths:** Upstream `train/`, `val/`, `test/` and `rotation_`/`light_` prefixes are preserved for traceability; split membership is governed strictly by `split_group_id` (`6 train / 2 val / 2 test`, `0` pHash ≤ 6 leaks).
- **Filename Leakage Guard:** Raw filenames encode class/template hints; the loader strips filenames and uses `portable_path` only.
- **SolDef\_AI Session Audit:** Session-disjoint (`<= 60s` + cosine `>= 0.95`, 33 clusters). All 26 clean test frames share `SolDef_c02`; visual inspection (`audit/stage1_diagnostics/soldef_c02_flip_audit.png`) confirmed timestamp label flips are distinct physical capacitors (C2–C13), though subtle solder-wetting ambiguity remains disclosed.
- **Amazon-VisA Granularity:** 188 test boards across 188 single-board units (not template-disjoint; `pcb4` exclusively holds 5 rare classes). Headline metrics are always reported both *With* and *Without* VisA, accompanied by a 64-bit DCT pHash audit (`results/diagnostics/loto_and_phash/visa_phash_audit.json`).
- **Augmentation Control:** Frozen ResNet-50 linear probes on the `543` active test boards with 2,000-resample group-clustered CIs (`results/diagnostics/resnet50_aug_control/`) showed a statistically null effect on overall Macro-21 (`+0.0526 [-0.0245, +0.0908]`) and Common-14 (`-0.0085`), while improving Rare-7 Macro-F1 (`+0.1746 [+0.0150, +0.2639]`) under Multi-Label OvR.

## 2. Protocol Parity Catches & Discarded Runs
- **Legacy Rare-8 / Common-13 Zero-Shot Table:** Replaced with aligned Rare-7 / Common-14 (`train_real < 40`) in `results/tables/table1_main_96tok.csv`.
- **Discarded v1 Cross-Family LoRA Runs:** Early v1 scripts differed from Run 1 on T1/T3/T4 prompts, Tier 4 target sentences (22.9% shorter on DeepPCB), and Tier 3 region ordering (alphabetical vs. row-major on 138/543 boards). All v1 outputs were discarded and replaced with exact-parity v2 runs.
- **Zero-Shot 224-Token Prompt-Mixing Exclusion:** Notebook 3 Cell 4's `smart_truncated` rerun mixed `'No defects visible.'` outputs with `'clean'`-prompt reruns. Those zero-shot 224-token JSONs are **excluded** from `results/t4_224/`; zero-shot models are reported strictly at 96 tokens, while the 96-vs-224 comparison applies only to prompt-matched fine-tuned LoRA runs.

## 3. Key Engineering Fixes
- **SmolVLM2 `inputs_merger` crash:** Resolved by pinning `transformers>=5.21.0,<6.0.0` + `num2words` before any import.
- **Stop-token looping & loss spikes:** Passed `eos_token_id=[248046, 248044]` and added deterministic per-epoch shuffling.
- **Dual-GPU sigstore symlink race:** Fixed via `use_kernels=False` on model loads.
- **InternVL3.5-2B T4 OOM:** Locked single-tile `448×448` (`crop_to_patches=False`, `max_patches=1`, `expandable_segments:True`).
- **Gemma 4 audio SDPA crash:** Passed `attn_implementation='eager'` for Gemma 4 only.
- **FP16 Vision-LoRA NaNs (Option 1 PKU diagnostic):** Cast `model.visual` to FP32, set `pixel_values.requires_grad_(True)`, and set `GradScaler(init_scale=16.0)` (`0` NaNs, `7.46 GB` peak VRAM).

## 4. PKU Copper-Trace Perception Bottleneck
- Visual stride audit (`32×32 px` = `1,024 px²/token` on Qwen3.5-2B) showed `missing hole` (`0.71` median tokens) is smaller than `short` (`1.20`), `spur` (`0.96`), and `spurious copper` (`0.95`), proving **box area alone** does not explain the collapse.
- Oracle-box cropped ResNet-18 (128×128 + 20% pad) separates all 5 trace classes cleanly on unseen templates (see `results/diagnostics/pku_bottleneck/` and `results/diagnostics/loto_and_phash/pku_loto_8fold_results.json`), while explicitly disclosing ground-truth box conditioning and potential synthetic PKU edit artefacts.

## 5. Reproducibility Notebooks
All dataset construction, zero-shot benchmarking, exact-parity LoRA fine-tuning, and Paper 1 audit/figure notebooks are archived under `notebooks/`:
- `notebooks/01_dataset_construction/`: `pcbdefect-vqa.ipynb`
- `notebooks/02_zero_shot/`: `8-model-zero-shot-benchmarking.ipynb`
- `notebooks/03_lora_finetuning/`: `lora_internvl3-5-2b-hf.ipynb`, `lora_qwen3-5-2b-seed123-parity.ipynb`, `lora_qwen3-5-vl-2b-instruct.ipynb`, `lora_qwen3-vl-2b-instruct.ipynb`, `lora_smolvlm2-2-2b-parity.ipynb`
- `notebooks/04_audit_and_figures/`: `final-audit-loto-and-figures.ipynb`, `fine-tuning-unfrozen-test.ipynb`, `resnet50-aug-control-543.ipynb`, `pcbdefect_vqa_paper1_audit_and_diagnostics.ipynb`
