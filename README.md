# PCBDefect-VQA

**Auditing and Benchmarking Lightweight Vision-Language Models (< 2.5B) for Multi-Tier Industrial PCB Defect Inspection**

`PCBDefect-VQA` harmonises four complementary optical inspection datasets across three PCB manufacturing stages into a single, leakage-audited, four-tier Visual Question Answering benchmark targeting edge-deployable VLMs (`< 2.5B` parameters):

1. **Bare PCB (Monochrome Optical Scan):** `DeepPCB` (non-template active boards; `482` binarised CAD `_temp` templates excluded via `eval_exclude=True`)
2. **Bare PCB (RGB Photo):** `PKU-Market-PCB` (template-disjoint `6 train / 2 val / 2 test`; `0` pHash ≤ 6 leaks)
3. **Assembled PCBA (RGB Fixed Camera):** `Amazon-VisA` (`pcb1`–`pcb4`; primary Tier 1 screening subset, unit-level split — results always reported *With* and *Without* VisA)
4. **Macro Solder Joints (RGB Close-Up):** `SolDef_AI` (session-disjoint; `33` clusters)

- **Dataset (Hugging Face):** `tahsinttalha/PCBDefect-VQA`
- **Package:** `pcbdefect-vqa`

---

## Benchmark Overview

- **Total Frozen Corpus:** `5,348` images (`21,392` four-tier QA pairs) = `3,945` untouched real captures + `1,403` train-only coordinate-aware optical augmentations.
- **Excluded Reference Templates:** `482` DeepPCB binarised CAD templates (`392` Train / `44` Val / `46` Test, `eval_exclude=True`).
- **Active Evaluation Corpus:** `4,866` boards (`3,813` Train\_full / `510` Val / `543` Test) with zero path, perceptual-hash, or `split_group_id` overlap.
- **Canonical Taxonomy:** `21` classes (`1` clean anchor + `20` physical defect classes), partitioned on `train_real` into **7 Rare** (`< 40` real train boards) and **14 Common** classes.
- **Four-Tier Inspection Protocol:**
  - **Tier 1:** Binary screening (`Yes`/`No`; headline on `Amazon-VisA`, `N = 188`, Balanced Accuracy)
  - **Tier 2:** Multi-label classification across 21 canonical classes (Macro-F1, Def-20, Rare-7 / Common-14)
  - **Tier 3:** `3×3` spatial grid localisation in row-major order (Defective-Only Micro-F1 & Jaccard)
  - **Tier 4:** Ontology-grounded, class-conditioned functional circuit impact reporting (locked at 96 tokens, with 224-token truncation audit for fine-tuned models)
- **Human Quality Audit:** `160` real boards audited across independent annotators (per-tier pass rates and Gwet's AC1 reported in `audit/human_audit_160/`, `results/audits/human_audit_per_tier_ac1.csv`, and `figures/fig7b_human_audit_ac1.png`).

---

## Headline Results (All Eval Test `N = 543`; VisA T1 `N = 188`; Unified 96-Token Cap)

Full locked tables — including per-source breakdowns, 224-token Tier 4 truncation audits, and two-seed variance — live in [`results/tables/paper1_final_locked_tables.md`](results/tables/paper1_final_locked_tables.md).

| Model | VisA T1 BalAcc (Acc) | T2 Macro-21 (95% CI) | Rare-7 / Comm-14 | T3 Def-Only Jaccard | T4-96 Macro-21 | T1–T2 Contra |
| --- | ---: | --- | --- | ---: | ---: | ---: |
| `Dummy_AlwaysNo_Centre` | 0.5000 (0.6809) | 0.0210 `[0.0132, 0.0343]` | 0.0000 / 0.0316 | 0.2893 | 0.0210 | 0 |
| `Dummy_DefOnlyConst_TrainOpt` | 0.5000 (0.6809) | 0.2409 `[0.0637, 0.3010]` | 0.0000 / 0.3613 | 0.3479 | 0.2409 | 0 |
| `Dummy_SourceConst_TrainMaj` | 0.5000 (0.6809) | 0.2409 `[0.0637, 0.3010]` | 0.0000 / 0.3613 | 0.2096 | 0.2409 | 0 |
| `zeroshot_qwen3_vl_2b` (best ZS T1) | 0.6753 (0.7447) | 0.0821 `[0.0474, 0.1127]` | 0.0683 / 0.0890 | 0.1563 | 0.0343 | 193 |
| `zeroshot_qwen3_5_2b` (best ZS T2/T3) | 0.5250 (0.6968) | 0.1297 `[0.0899, 0.1761]` | 0.0414 / 0.1738 | 0.2248 | n/a* (0.0398) | 43 |
| `lora_smolvlm2_2_2b` (single-tile 384px) | 0.7430 (0.6862) | 0.3285 `[0.1703, 0.4189]` | 0.2448 / 0.3703 | 0.2836 | 0.1837 | 22 |
| `lora_internvl3_5_2b` (single-tile 448px) | 0.8031 (0.8404) | 0.3847 `[0.2103, 0.4755]` | 0.3279 / 0.4131 | 0.2954 | 0.3202 | 24 |
| `lora_qwen35_2b` (seed 42) | 0.8242 (0.8511) | 0.4947 `[0.3457, 0.5432]` | 0.3827 / 0.5507 | 0.3464 | 0.3695 | 18 |
| `lora_qwen3_vl_2b` (v2 parity) | 0.8771 (0.8989) | 0.5675 `[0.4015, 0.6263]` | 0.5034 / 0.5995 | 0.3795 | 0.5463 | 12 |
| `lora_qwen35_2b_seed123` (seed 123) | 0.8721 (0.9043) | 0.5719 `[0.3962, 0.6292]` | 0.4262 / 0.6447 | 0.4838 | 0.5451 | 2 |

*`n/a*` marks metrics whose strict format parse rate fell below the 90% compliance gate. Cluster-bootstrap 95% CIs (2,000 resamples) are omitted for per-source subsets with fewer than 10 independent groups.*

---

## Repository Structure

```text
PCBDefect-VQA/
├── pcbdefect_vqa/          # Installable Python package (loader + canonical locked eval.py)
├── data/                   # Frozen release JSONs, datasheet, leakage audits & figure_data CSVs
├── audit/
│   ├── human_audit_160/    # Anonymised 160-board human audit CSVs, template & HTML tool
│   └── stage1_diagnostics/ # Stage 1 probe report & SolDef_c02 visual flip audit
├── notebooks/
│   ├── 01_dataset_construction/
│   ├── 02_zero_shot/
│   ├── 03_lora_finetuning/
│   └── 04_audit_and_figures/
├── training/               # Exact-parity 16-bit LoRA training scripts
├── results/
│   ├── tables/             # Final locked Paper 1 tables (CSV & Markdown)
│   ├── audits/             # Uniqueness, invented classes, metadata, PKU recall, seed variance, train-only T3
│   ├── diagnostics/        # PKU perception bottleneck, Vision-LoRA diagnostic, 8-fold LOTO, VisA pHash, ResNet-50 aug control
│   ├── zero_shot/          # 8-model zero-shot predictions & summary CSVs
│   ├── lora/               # 5 LoRA run predictions, logs & manifests (weights hosted externally)
│   └── t4_224/             # Prompt-matched fine-tuned T4 224-token audit & parser visual spot-check
├── figures/                # Publication-ready Fig 1–7 and Fig A1 (PDF + 300 DPI PNG)
├── scripts/                # Local dataset verification helper
└── docs/
    ├── EXPERIMENT_LOG.md   # Technical decision log, parity catches & methodological disclosures
    └── overfitting_analysis_report.md # Post-epoch 1–2 overfitting diagnostic report
```

---

## Installation & Quick Start

```bash
pip install -e .
python scripts/verify_local_dataset.py
```

The canonical evaluation harness (frozen 4-tier parser, per-source 90% gating, leak-free `train_full` Tier 3 constant baseline, 2,000-resample group-clustered bootstrap CIs, cross-tier contradiction auditing, and Gwet's AC1 human-audit helpers) lives in `pcbdefect_vqa/eval.py`.

---

## Heavy Artefacts Hosted Externally

Raw upstream image datasets (`DeepPCB`, `PKU-Market-PCB`, `Amazon-VisA`, `SolDef_AI`), `.zip` result archives, LoRA `.safetensors` weights, and `.npz` feature embeddings are excluded via `.gitignore`. See `results/lora/*_manifest.json` for exact run provenance.

## Key Methodological Disclosures

- **Zero-shot Tier 4 cap:** Locked at 96 tokens because an earlier zero-shot 224-token rerun mixed prompts and is excluded.
- **Amazon-VisA split:** Unit-level (`188` single-board groups), not template-disjoint; always reported *With* and *Without* VisA.
- **Single-tile budgets:** `InternVL3.5-2B-HF` used single-tile `448×448` (`256` tokens); `SmolVLM2-2.2B-Instruct` used single-tile `384px` (`81` tokens).
- **PKU copper-trace bottleneck:** Box area alone does not explain collapse on the five trace classes; oracle-box cropped ResNet-18 diagnostics verify pixel/label separability while explicitly disclosing ground-truth box conditioning and potential synthetic edit artefacts.
- **Two-paper boundary:** Paper 1 establishes the audited dataset, evaluation protocol, zero-shot benchmark, and vanilla 16-bit LoRA learnability baseline. Novel architectures/algorithms are reserved for Paper 2.
