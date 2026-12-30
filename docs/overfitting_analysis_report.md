# Technical Diagnostic Report: Why Fine-Tuned Lightweight VLMs Overfitted After Epochs 1–2 on PCBDefect-VQA

**Date:** 22 December 2026  
**Scope:** Exact-parity 16-bit LoRA runs across 4 VLM families (< 2.5B parameters), plus the Option-1 PKU-only FP32 Vision-LoRA diagnostic.  
**Data Sources:** Executed Kaggle notebook logs in `Paper 1 Final Notebooks/` (`lora_audit_dump.txt`). Archived 8 Dec Run 1 numbers are excluded from this paper-facing report; see Section 3.10.1 of `Project Vision_ PCBDefect-VQA.docx` for internal historical provenance only.

---

## 1. Complete Epoch 1–4 Train & Validation Loss Trajectories

All five full-corpus LoRA runs share identical optimization hyperparameters: `r = 16`, `alpha = 32`, `dropout = 0.05`, `lr = 2e-4`, cosine schedule with 5% linear warmup, `weight_decay = 0.01`, `effective_batch_size = 8` (1,907 opt steps/epoch; 7,628 total steps over 4 epochs on `3,813` active `train_full` boards / `15,252` 4-tier QA pairs), answer-only cross-entropy masking, frozen vision encoder, and `510` holdout `val` boards (`2,040` QA pairs).

| Model (Tiling / Resolution) | Adapted Params (Modules) | Ep 1 Train / Val | Ep 2 Train / Val | Ep 3 Train / Val | Ep 4 Train / Val | Best Ep (Val Loss) | Val Rebound (Best → Ep 4) | Ep 4 Gen. Gap (`Val - Train`) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **InternVL3.5-2B-HF** (single-tile `448×448`, `256` vis tok) | 17,596,416 (198) | 0.4016 / **0.3304** | 0.2262 / 0.3729 | 0.1495 / 0.4891 | 0.0979 / 0.6335 | **Ep 1** (0.3304) | **+91.7%** (+0.3031) | **0.5356** |
| **SmolVLM2-2.2B-Instruct** (single-tile `384 px`, `81` vis tok) | 18,286,592 (169) | 0.4779 / **0.3539** | 0.2298 / 0.3818 | 0.1551 / 0.3671 | 0.1115 / 0.4713 | **Ep 1** (0.3539) | **+33.2%** (+0.1174) | **0.3598** |
| **Qwen3-VL-2B-Instruct** (dynamic `512 px`) | 18,350,080 (204) | 0.4233 / 0.3507 | 0.2171 / **0.2909** | 0.1391 / 0.3128 | 0.0922 / 0.4070 | **Ep 2** (0.2909) | **+39.9%** (+0.1161) | **0.3148** |
| **Qwen3.5-2B s42** *(exact-parity, dynamic `512 px`)*† | 15,859,712 (152) | 0.4121 / 0.3280 | 0.2417 / **0.3199** | 0.1423 / 0.3597 | 0.0846 / 0.4116 | **Ep 2** (0.3199) | **+28.7%** (+0.0917) | **0.3270** |
| *Excluded: Qwen3.5-2B s42 (12/20 re-run, dynamic `512 px`)*† | 15,859,712 (152) | 0.4173 / 0.3306 | 0.2426 / **0.3130** | 0.1450 / 0.3524 | 0.0853 / 0.4223 | **Ep 2** (0.3130) | **+34.9%** (+0.1093) | **0.3370** |
| **Qwen3.5-2B s123** (dynamic `512 px`) | 15,859,712 (152 actual*) | 0.4144 / 0.4703 | 0.2423 / 0.3716 | 0.1454 / **0.3223** | 0.0885 / 0.3745 | **Ep 3** (0.3223) | **+16.2%** (+0.0522) | **0.2860** |
| *Uncontrolled obs.: Option-1 PKU-only FP32 Vision-LoRA (`600×600`, 3 ep, 931 boards)*‡ | Vision+LLM LoRA | 0.8487 / 0.8493 | 0.6305 / 0.5217 | 0.5490 / **0.5161** | — | Ep 3 (0.5161) | **Plateau (no rebound)** | **-0.0329** |

*\*Seed-123 logged raw `188` from a pre-regex helper, while `LoraConfig`'s regex actually adapted `152` layers (`15,859,712` trainable parameters — identical to Seed 42).*  
*†The 12/20 Seed-42 re-run is **excluded/superseded** because it used PyTorch's default `GradScaler("cuda")` (`init_scale=65536.0`), triggering 11 silent NaN skips in the first 100 steps while logging `nan_overflow_skips=0`. The clean 23 Dec exact-parity Seed-42 run (`init_scale=1024.0`, `7` logged overflow skips, `465.58 min`) replaces it above.*  
*‡Option-1 is **not** a controlled comparison against the 4-domain runs (domain count, board count, epoch count, image resolution, and vision-encoder freezing all changed simultaneously) and must **not** be used as causal proof.*

---

## 2. Key Empirical Pattern: Single-Tile vs. Dynamic-Resolution Divergence

Every full-corpus run drives **training loss down almost identically**—from `0.40–0.48` in Epoch 1 to `0.085–0.112` in Epoch 4 (a **74–80% drop**). Yet **validation loss diverges sharply by visual architecture**:

- **Both single-tile capped models peak at Epoch 1** (`InternVL3.5-2B` at `0.3304`, rebounding **+91.7%** to `0.6335`; `SmolVLM2-2.2B` at `0.3539`, rebounding **+33.2%** to `0.4713`).
- **All completed dynamic-resolution Qwen models peak at Epochs 2–3** (`Qwen3-VL-2B` Ep 2 `0.2909`, +39.9%; `Qwen3.5-2B s42` Ep 2 `0.3199`, +28.7%; `Qwen3.5-2B s123` Ep 3 `0.3223`, +16.2%).
- **Uncontrolled observational note — Option-1 PKU-only Vision-LoRA (3 epochs):** On 931 single-domain PKU boards with an unfrozen FP32 vision encoder at native `600×600`, validation loss plateaued (`0.8493 → 0.5217 → 0.5161`) near `~0.52 nats/token` (`(5/6) * ln(5) / 2.58`), which is the **5-trace uniform-guess no-information baseline — NOT an entropy ceiling or upper limit on task learnability** (the leak-free 8-fold LOTO oracle-box crop classifier reaches `0.9657` 5-trace / `0.9710` 6-class pooled OOF F1, confirming the task is learnable from PKU pixels). Because Option 1 simultaneously changed five variables (domain count, board count, epoch count, image resolution, and unfrozen vision LoRA), it is **not a controlled comparison** and **must not be used as causal proof** of what drives full-corpus Epoch 1–4 overfitting.

---

## 3. Five Candidate Hypotheses (Untested Mechanistic Explanations)

> **Epistemic Disclaimer:** None of the five mechanisms below has yet been isolated by a controlled ablation. They are **candidate hypotheses** proposed to explain the observed Epoch 1–4 trajectories and to motivate targeted Paper 2 experiments — **not** proven causal findings.

### Hypothesis 1 — High Parameter-to-Independent-Template Ratio
Although the corpus contains `3,813` training rows (`15,252` QA pairs/epoch), **independent physical board diversity is drastically smaller**:
- `PKU-Market-PCB`: only **6 training base templates** (repeated via rotations/lighting shifts and Photoshop-synthesised defects).
- `DeepPCB`: only **5 training groups** (monochrome linear scans with heavy class co-occurrence).
- `SolDef_AI`: **~21 training capture-session clusters** (out of 33 total clusters).
- Only `Amazon-VisA` contributes large board-level count (`1,841` train rows), and even VisA shares fixed-camera appearance (`181/188` test boards sit within ≤ 6 DCT pHash bits of `train_full`).

Training **15.9M–18.4M** trainable LoRA parameters (`0.71–0.86%` of a ~2.2B VLM) with `effective_batch_size = 8` executes **1,907 optimiser steps per epoch** (**7,628 total updates**). A physical PKU template is therefore visited **hundreds of times per epoch** across its 4 tiers and rotated variants, enabling rapid memorisation of template background textures, orientation cues, and source-specific label priors.

### Hypothesis 2 — Low-Entropy, Templated Tier 4 Supervision
Each of the 20 defect classes maps to **one fixed canonical Tier 4 engineering sentence** from `rec["qa_pairs"]`. Because Tier 4 is 10–40× longer than Tier 1 (`"Yes"`/`"No"`), Tier 2 (class names), or Tier 3 (grid names), **Tier 4 tokens dominate the unweighted token-level cross-entropy loss**. Once the adapter memorises the 20 fixed sentences and source-conditioned combinations (notably DeepPCB's 5-defect 646-char boilerplate), it can drive training loss from `~0.41 → ~0.09` simply by predicting overconfident token sequences—so every wrong class assignment on validation gets penalised exponentially harder (sharply inflating val cross-entropy even when greedy argmax F1 shifts slowly).

### Hypothesis 3 — Frozen Visual Information Bottleneck Accelerating Shortcut Memorisation
Because the vision encoder is frozen in all 5 benchmark runs, **the LLM adapter cannot learn sharper visual features** for hairline copper traces; it can only reweight whatever visual tokens the pretrained ViT already emits:
- In **SmolVLM2-2.2B** (`384 px`, `81` visual tokens = `9×9` grid, `~4,444 px²`/token on a 600 px PKU board) and **InternVL3.5-2B** (`448×448`, `256` tokens = `16×16` grid, `~1,406 px²`/token), fine copper-trace geometry is heavily compressed before reaching the decoder.
- Both single-tile models therefore exhaust all generalisable visual signal inside **Epoch 1**—collapsing `233/233` PKU test boards onto `"open"`—and spend Epochs 2–4 memorising session lighting, background framing, and text priors, driving validation loss straight upward (`InternVL`: `0.3304 → 0.6335`).
- Dynamic-resolution **Qwen3-VL-2B** and **Qwen3.5-2B** retain more usable spatial detail (higher token density at native aspect ratio up to `512 px`), allowing useful visual-to-text alignment to continue into **Epochs 2–3** before overfitting takes over.

### Hypothesis 4 — Aggressive Optimisation & Light Regularisation for Small Effective Diversity
Under a 4-epoch cosine schedule peaking at `lr = 2e-4` with `5%` warmup:
- Learning rate remains **`1.79e-4 → 1.09e-4`** throughout all of **Epoch 2** and **`1.09e-4 → 0.55e-4`** into Epoch 3 (verified directly in the Seed-42 step logs: Opt 1907 `LR=1.79e-04`, Opt 3814 `LR=1.09e-04`).
- Combined with **`lora_dropout = 0.05`**, **`weight_decay = 0.01`**, and small **`effective_batch_size = 8`** (high stochastic gradient variance across imbalanced domains), the LoRA weights take large, sharp steps that quickly saturate logits on repeated templates rather than settling into a flat minimum.

### Hypothesis 5 — Optical Augmentation Redundancy
`train_full` (`3,813` boards) includes **`1,403` train-only coordinate-aware optical augmentations** (+58.2% more images/steps than `train_real = 2,410`), applied to rare VisA and SolDef classes. While geometrically valid and strictly isolated to Train, those augmentations do **not** introduce new independent physical PCBs or new defect morphologies. Every epoch therefore multiplies gradient exposure on the exact same rare defects (`6` burnt components, `9` misaligned components, `15` damaged components) — inflating overfitting speed, consistent with the frozen ResNet-50 augmentation control showing a statistically null gain under group-clustered CIs. *(The clean 543-board Rare-7 ResNet-50 augmentation control completed on 23 Dec 2026: 15/18 comparisons are null, with a significant Rare-7 gain on All Test 543 under Protocol A [`+0.1746`, 95% CI `+0.0150, +0.2639`] and two significant drops on Without VisA 355 under Protocol B [`Common-14 -0.0700`, `Micro-21 -0.0394`].)*

---

## 4. Implications & Strict Paper 1 vs. Paper 2 Boundary

| Aspect | Paper 1 (Dataset & Benchmark — Keep Locked) | Paper 2 (Algorithmic Methodology — Next Phase) |
| --- | --- | --- |
| **Role of 4-epoch LoRA** | Vanilla learnability baseline with **leakage-free 510-board holdout checkpoint selection** (best epoch automatically restored, preventing Ep 4 overfitting from leaking into test scores). | Controlled ablation baseline to beat with principled regularisation and architectural fixes. |
| **Diagnostic framing** | Explicitly disclose Epoch 1 (single-tile) vs. Epoch 2–3 (dynamic) peaking and +16% to +92% validation rebound as empirical evidence of **low template diversity × token bottleneck × templated Tier 4 entropy**. | Test: (1) lower peak LR (`5e-5`–`1e-4`), smaller rank (`r=8`) / higher dropout (`0.10–0.15`) & early stopping; (2) template-balanced sampling + label smoothing (`0.05–0.10`); (3) **tier-balanced loss weighting** (preventing templated T4 tokens from dominating gradients); (4) **automated region-crop / high-res tile routing** for PKU copper traces; (5) paraphrased/de-templated Tier 4 descriptions or separate classification/generation heads. |

---

*All final Step 1, Step 3, and Step 4 runs completed on 23 December 2026 and are archived in `Paper 1 Final Data/paper1_final_complete.zip` and `resnet50_aug_control_543_complete.zip`. Zero-shot Table 1 scores remain locked at 96 tokens (`table3b_zeroshot_t4_96_vs_224.csv` was not generated).*
