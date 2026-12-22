"""
eval_locked.py — Canonical Evaluation Module for PCBDefect-VQA-v3.0
Drop-in upgrade for `pcbdefect_vqa/eval.py` implementing:
  1. Frozen canonical 4-tier parser (strict format checks + clean-phrase handling).
  2. Per-source 90% format-compliance gating (n/a* (<raw>) applied per subset).
  3. Leak-free `train_full`-derived defective-only Tier 3 best-constant baseline
     (exact search over all 511 non-empty subsets of the 3x3 grid, never predicting 'none').
  4. Matched 2,000-resample group-clustered bootstrap 95% CIs (omitted when groups < 10).
  5. Cross-tier contradiction auditing (T1-T2, T1-T3, T2-T4 parsed & incl. unparsed).
  6. Deep per-class PKU recall/F1, DeepPCB uniqueness, and invented-class auditing.
  7. Multi-seed summary helper (`summarise_seeds`) reporting mean, min/max range (SD only for n >= 3).
  8. Human-audit statistics: Wilson score 95% CI for pass rates and Gwet's AC1 (Gwet, 2014)
     multi-rater (r >= 2) linearised subject-level variance estimator + subject-level bootstrap 95% CI.
"""

from collections import Counter
from itertools import combinations
import json
import math
import re
from pathlib import Path

import numpy as np
import pandas as pd

MIN_GROUPS_FOR_CI = 10
PARSE_GATE_THRESHOLD = 0.90

CANONICAL_21 = [
    "clean", "bent pin", "burnt component", "damaged component",
    "defective solder joint", "excessive solder", "extra component",
    "insufficient solder", "melted solder", "misaligned component",
    "missing component", "missing hole", "mousebite", "open",
    "pin-hole", "short", "solder spike", "spur", "spurious copper",
    "surface contamination", "surface scratch",
]
DEFECT_20 = [c for c in CANONICAL_21 if c != "clean"]
GRID_9 = [
    "top-left", "top-middle", "top-right",
    "centre-left", "centre", "centre-right",
    "bottom-left", "bottom-middle", "bottom-right",
]
VALID_GRID = set(GRID_9)
ALL_511_GRID_SUBSETS = [frozenset(c) for k in range(1, 10) for c in combinations(GRID_9, k)]
C2I_21 = {c: i for i, c in enumerate(CANONICAL_21)}
C2I_20 = {c: i for i, c in enumerate(DEFECT_20)}
CLEAN_T4_PHRASES = {
    "clean", "none", "nodefectsvisible", "nodefectvisible", "nodefects", "nodefect",
}
SOURCES_ORDER = ("Amazon-VisA", "SolDef_AI", "PKU-Market-PCB", "DeepPCB")

DEFAULT_SYNONYM_MAP = {
    "no defect": "clean", "no defects": "clean", "normal": "clean", "defect-free": "clean", "good": "clean", "none": "clean",
    "open circuit": "open", "broken trace": "open", "trace break": "open", "disconnected trace": "open", "cut trace": "open",
    "short circuit": "short", "solder bridge": "short", "bridging": "short", "trace bridge": "short",
    "mouse bite": "mousebite", "mouse-bite": "mousebite", "edge notch": "mousebite", "nibble": "mousebite",
    "pinhole": "pin-hole", "pin hole": "pin-hole", "void": "pin-hole", "solder void": "pin-hole",
    "copper spur": "spur", "protrusion": "spur", "copper protrusion": "spur",
    "spurious": "spurious copper", "extra copper": "spurious copper", "residual copper": "spurious copper", "copper residue": "spurious copper",
    "missing drill": "missing hole", "un-drilled hole": "missing hole", "undrilled hole": "missing hole", "absent hole": "missing hole",
    "scratch": "surface scratch", "scratches": "surface scratch", "trace scratch": "surface scratch",
    "contamination": "surface contamination", "dirt": "surface contamination", "stain": "surface contamination", "foreign material": "surface contamination", "flux residue": "surface contamination",
    "missing": "missing component", "absent component": "missing component", "missing ic": "missing component", "missing resistor": "missing component", "missing capacitor": "missing component",
    "extra": "extra component", "additional component": "extra component", "foreign component": "extra component",
    "misaligned": "misaligned component", "shifted component": "misaligned component", "offset component": "misaligned component", "skewed component": "misaligned component", "tombstone": "misaligned component",
    "damaged": "damaged component", "cracked component": "damaged component", "broken component": "damaged component", "chipped component": "damaged component",
    "burnt": "burnt component", "burned component": "burnt component", "charred component": "burnt component", "scorched component": "burnt component",
    "bent": "bent pin", "bent lead": "bent pin", "deformed pin": "bent pin", "damaged pin": "bent pin",
    "defective solder": "defective solder joint", "bad solder": "defective solder joint", "poor solder joint": "defective solder joint", "cold solder": "defective solder joint", "cold joint": "defective solder joint",
    "excess solder": "excessive solder", "over-soldered": "excessive solder", "too much solder": "excessive solder",
    "insufficient": "insufficient solder", "starved solder": "insufficient solder", "solder starvation": "insufficient solder", "under-soldered": "insufficient solder",
    "melted": "melted solder", "reflow defect": "melted solder", "solder splash": "melted solder", "solder ball": "melted solder",
}
SYNONYM_MAP = DEFAULT_SYNONYM_MAP


def is_clean_record(rec):
    return len(rec.get("all_classes", [])) == 0


def strip_think(text):
    text = str(text or "").strip()
    if "</think>" in text:
        text = text.split("</think>", 1)[1].strip()
    return text


def norm_syn(token, synonym_map=None):
    t = str(token).strip().lower()
    if synonym_map:
        return synonym_map.get(t, t)
    return t


def parse_t1(raw):
    c = re.sub(r"[^a-z]", "", strip_think(raw).lower())
    return (True, c) if c in ("yes", "no") else (False, None)


def parse_t2(raw, synonym_map=None):
    cleaned = strip_think(raw).strip().rstrip(".")
    if not cleaned:
        return False, set()
    parts = [p.strip().lower() for p in cleaned.split(",") if p.strip()]
    if not parts:
        return False, set()
    mapped = set()
    for p in parts:
        c = norm_syn(p, synonym_map)
        if c not in C2I_21:
            return False, set()
        mapped.add(c)
    if "clean" in mapped and len(mapped) > 1:
        return False, set()
    return True, mapped


def parse_t3(raw):
    cleaned = strip_think(raw).strip().rstrip(".")
    if not cleaned:
        return False, set()
    parts = [p.strip().lower().replace("center", "centre") for p in cleaned.split(",") if p.strip()]
    if not parts:
        return False, set()
    if parts == ["none"]:
        return True, set()
    if "none" in parts and len(parts) > 1:
        return False, set()
    cells = set()
    for p in parts:
        if p not in VALID_GRID:
            return False, set()
        cells.add(p)
    return True, cells


def parse_t4(raw, synonym_map=None):
    cleaned = strip_think(raw).strip()
    if not cleaned:
        return False, set()
    norm_only = re.sub(r"[^a-z]", "", cleaned.lower())
    if norm_only in CLEAN_T4_PHRASES:
        return True, {"clean"}
    lines = [ln.strip() for ln in cleaned.splitlines() if ln.strip()]
    if not lines:
        return False, set()
    found = set()
    for ln in lines:
        ln_c = re.sub(r"^[-*•\d\.\)\s]+", "", ln)
        if ":" not in ln_c:
            return False, set()
        cls_raw, desc = ln_c.split(":", 1)
        if not desc.strip():
            return False, set()
        c = norm_syn(cls_raw, synonym_map)
        if c not in C2I_20:
            return False, set()
        found.add(c)
    return (len(found) > 0), found


def find_invented_tokens_t2_t4(raw_t2, raw_t4, synonym_map=None):
    bad = []
    c2 = strip_think(raw_t2).strip().rstrip(".")
    if c2:
        for p in c2.split(","):
            pt = p.strip().lower()
            if pt and norm_syn(pt, synonym_map) not in C2I_21:
                bad.append(("T2", pt))
    c4 = strip_think(raw_t4).strip()
    if c4 and re.sub(r"[^a-z]", "", c4.lower()) not in CLEAN_T4_PHRASES:
        for ln in c4.splitlines():
            ln_c = re.sub(r"^[-*•\d\.\)\s]+", "", ln.strip())
            if ":" in ln_c:
                cls_raw = ln_c.split(":", 1)[0].strip().lower()
                if cls_raw and norm_syn(cls_raw, synonym_map) not in C2I_20:
                    bad.append(("T4", cls_raw))
    return bad


def extract_tier_field(item, tier):
    for container in ("preds", "predictions", "raw_preds"):
        if isinstance(item.get(container), dict) and tier in item[container]:
            return item[container][tier]
    tl = tier.lower()
    tnum = tier[1:]
    for k in (tier, tl, f"pred_{tl}", f"{tl}_pred", f"raw_{tl}", f"tier{tnum}", f"tier_{tnum}", f"tier{tnum}_pred", f"t{tnum}_response"):
        if k in item:
            return item[k]
    return ""


def load_pred_map(json_path):
    raw = json.loads(Path(json_path).read_text())
    if isinstance(raw, dict):
        for k in ("predictions", "records", "items", "results"):
            if k in raw and isinstance(raw[k], list):
                raw = raw[k]
                break
        else:
            out = {}
            for path_k, val in raw.items():
                if isinstance(val, dict):
                    out[path_k] = {t: extract_tier_field(val, t) for t in ("T1", "T2", "T3", "T4")}
                    if "pred_t4_224" in val:
                        out[path_k]["T4_224"] = val["pred_t4_224"]
            return out
    out = {}
    for item in raw:
        pp = item.get("portable_path") or item.get("image_path") or item.get("path")
        if pp:
            out[pp] = {t: extract_tier_field(item, t) for t in ("T1", "T2", "T3", "T4")}
            if "pred_t4_224" in item:
                out[pp]["T4_224"] = item["pred_t4_224"]
    return out


def multilabel_f1(yt, yp, indices=None):
    tp = (yt & yp).sum(axis=0).astype(np.float64)
    fp = ((~yt) & yp).sum(axis=0).astype(np.float64)
    fn = (yt & (~yp)).sum(axis=0).astype(np.float64)
    denom = 2.0 * tp + fp + fn
    with np.errstate(divide="ignore", invalid="ignore"):
        per_cls = np.where(denom > 0, (2.0 * tp) / denom, 0.0)
    macro = float(per_cls.mean()) if indices is None else (float(per_cls[indices].mean()) if len(indices) > 0 else 0.0)
    md = float(2.0 * tp.sum() + fp.sum() + fn.sum())
    micro = float(2.0 * tp.sum() / md) if md > 0 else 0.0
    return macro, micro, per_cls


def cluster_ci_macro_f1(yt, yp, group_ids, indices=None, n_resamples=2000, seed=42):
    uniq = sorted(set(group_ids))
    if len(uniq) < MIN_GROUPS_FOR_CI:
        return None, None
    cols = list(range(yt.shape[1])) if indices is None else list(indices)
    if not cols:
        return None, None
    yt_sub, yp_sub = yt[:, cols], yp[:, cols]
    g2i = {g: i for i, g in enumerate(uniq)}
    ng, nc = len(uniq), len(cols)
    gtp = np.zeros((ng, nc)); gfp = np.zeros((ng, nc)); gfn = np.zeros((ng, nc))
    tp_m = (yt_sub & yp_sub).astype(np.float64)
    fp_m = ((~yt_sub) & yp_sub).astype(np.float64)
    fn_m = (yt_sub & (~yp_sub)).astype(np.float64)
    for i, g in enumerate(group_ids):
        gi = g2i[g]
        gtp[gi] += tp_m[i]; gfp[gi] += fp_m[i]; gfn[gi] += fn_m[i]
    rng = np.random.default_rng(seed)
    w = rng.multinomial(ng, np.full(ng, 1.0 / ng), size=n_resamples).astype(np.float64)
    tp = w @ gtp; fp = w @ gfp; fn = w @ gfn
    d = 2.0 * tp + fp + fn
    with np.errstate(divide="ignore", invalid="ignore"):
        f1 = np.where(d > 0, 2.0 * tp / d, 0.0)
    lo, hi = np.percentile(f1.mean(axis=1), [2.5, 97.5])
    return round(float(lo), 4), round(float(hi), 4)


def fit_train_only_def_t3_constants(train_records):
    """Exact search over all 511 non-empty 3x3 subsets maximising mean sample-wise Jaccard on defective train_full boards."""
    def _mean_jaccard(gt_sets, pred_set):
        return float(np.mean([len(g & pred_set) / len(g | pred_set) for g in gt_sets]))

    best_per_source = {}
    all_gt = []
    for src in SOURCES_ORDER:
        gt_sets = []
        for r in train_records:
            if r.get("source_dataset") != src or is_clean_record(r):
                continue
            cells = frozenset(x.strip().lower().replace("center", "centre") for x in r.get("affected_regions", []) if x.strip())
            if cells:
                gt_sets.append(cells)
                all_gt.append(cells)
        if not gt_sets:
            best_per_source[src] = {"regions": ["centre"], "train_def_n": 0, "train_jaccard": 0.0}
            continue
        best_s, best_j = max(((c, _mean_jaccard(gt_sets, c)) for c in ALL_511_GRID_SUBSETS), key=lambda t: t[1])
        best_per_source[src] = {
            "regions": [g for g in GRID_9 if g in best_s],
            "train_def_n": len(gt_sets),
            "train_jaccard": round(best_j, 4),
        }

    sb_s, sb_j = max(((c, _mean_jaccard(all_gt, c)) for c in ALL_511_GRID_SUBSETS), key=lambda t: t[1])
    return {
        "per_source": best_per_source,
        "source_blind_global": {
            "regions": [g for g in GRID_9 if g in sb_s],
            "train_def_n": len(all_gt),
            "train_jaccard": round(sb_j, 4),
        },
    }


def cluster_ci_t3_diff_vs_ref(recs, pred_map, ref_pred_by_path, n_resamples=2000, seed=42):
    def_recs = [r for r in recs if not is_clean_record(r)]
    if not def_recs:
        return None, None, None
    uniq = sorted({r.get("split_group_id", f"b_{i}") for i, r in enumerate(def_recs)})
    g2i = {g: i for i, g in enumerate(uniq)}
    gsum = np.zeros(len(uniq)); gcnt = np.zeros(len(uniq))
    for i, r in enumerate(def_recs):
        pp = r["portable_path"]
        gt = {x.strip().lower().replace("center", "centre") for x in r.get("affected_regions", []) if x.strip()}
        ok3, pr = parse_t3(pred_map[pp]["T3"])
        pr = pr if ok3 else set()
        ref_set = ref_pred_by_path[pp]
        jl = len(gt & pr) / len(gt | pr) if (gt | pr) else 0.0
        jr = len(gt & ref_set) / len(gt | ref_set) if (gt | ref_set) else 0.0
        gi = g2i[r.get("split_group_id", f"b_{i}")]
        gsum[gi] += (jl - jr); gcnt[gi] += 1.0
    obs = round(float(gsum.sum() / max(1.0, gcnt.sum())), 4)
    if len(uniq) < MIN_GROUPS_FOR_CI:
        return obs, None, None
    rng = np.random.default_rng(seed)
    w = rng.multinomial(len(uniq), np.full(len(uniq), 1.0 / len(uniq)), size=n_resamples).astype(np.float64)
    diffs = (w @ gsum) / np.maximum(1.0, w @ gcnt)
    lo, hi = np.percentile(diffs, [2.5, 97.5])
    return obs, round(float(lo), 4), round(float(hi), 4)


def wilson_ci(k, n, z=1.959963984540054):
    """Wilson score 95% confidence interval for a binomial proportion k / n."""
    if n <= 0:
        return None, None, None
    p = k / n
    denom = 1.0 + (z * z) / n
    centre = (p + (z * z) / (2.0 * n)) / denom
    half = (z * math.sqrt((p * (1.0 - p)) / n + (z * z) / (4.0 * n * n))) / denom
    return round(float(p), 4), round(float(max(0.0, centre - half)), 4), round(float(min(1.0, centre + half)), 4)


def gwet_ac1_multirater_with_ci(
    ratings_matrix,
    categories=None,
    z=1.959963984540054,
    n_boot=2000,
    seed=42,
):
    """
    Gwet's AC1 coefficient for r >= 2 raters (nominal categories) with:
      1. Gwet (2014) exact multi-rater subject-level linearised variance estimator
         and 95% Wald CI (ci_lo, ci_hi).
      2. Optional subject-level multinomial bootstrap 95% CI (boot_ci_lo, boot_ci_hi).
    Reference: Gwet, K. L. (2014). Handbook of Inter-Rater Reliability (4th ed.), Ch. 2 & 5.
    Missing ratings (NaN/None) are supported row-wise as long as each retained subject has >= 2 raters.
    """
    arr = np.asarray(ratings_matrix, dtype=object)
    assert arr.ndim == 2 and arr.shape[1] >= 2, "ratings_matrix must be 2D with >= 2 raters (columns)."

    # Keep only subjects with at least 2 non-missing ratings
    rows_clean = []
    for row in arr:
        vals = [v for v in row if v is not None and not (isinstance(v, float) and math.isnan(v))]
        if len(vals) >= 2:
            rows_clean.append(vals)
    n = len(rows_clean)
    assert n >= 2, "Need at least 2 subjects with >= 2 non-missing ratings."

    if categories is not None:
        cats = list(categories)
    else:
        cats = sorted({v for row in rows_clean for v in row})
    q = max(2, len(cats))
    cat_to_idx = {c: idx for idx, c in enumerate(cats)}

    r_i = np.array([len(row) for row in rows_clean], dtype=np.float64)
    r_ik = np.zeros((n, q), dtype=np.float64)
    for i, row in enumerate(rows_clean):
        for v in row:
            if v in cat_to_idx:
                r_ik[i, cat_to_idx[v]] += 1.0

    # Pairwise observed agreement per subject
    p_a_i = np.sum(r_ik * (r_ik - 1.0), axis=1) / (r_i * (r_i - 1.0))
    p_a = float(np.mean(p_a_i))

    # Marginal category proportions across subjects
    r_frac = r_ik / r_i[:, None]
    pi = np.mean(r_frac, axis=0)
    p_e = float((1.0 / (q - 1.0)) * np.sum(pi * (1.0 - pi)))

    n_raters_min = int(np.min(r_i))
    n_raters_max = int(np.max(r_i))
    n_raters = n_raters_max if n_raters_min == n_raters_max else round(float(np.mean(r_i)), 2)

    if p_e >= 1.0:
        return {
            "ac1": 1.0,
            "se": 0.0,
            "ci_lo": 1.0,
            "ci_hi": 1.0,
            "boot_ci_lo": 1.0 if n_boot > 0 else None,
            "boot_ci_hi": 1.0 if n_boot > 0 else None,
            "p_agree": round(p_a, 4),
            "p_chance": round(p_e, 4),
            "n": int(n),
            "n_raters": n_raters,
            "q": int(q),
            "ci_method": "Gwet (2014) multi-rater analytic subject-level linearised variance",
        }

    ac1 = (p_a - p_e) / (1.0 - p_e)
    p_e_i = (1.0 / (q - 1.0)) * (r_frac @ (1.0 - pi))
    ac1_i = (p_a_i - p_e) / (1.0 - p_e)
    ac1_star = ac1_i - 2.0 * (1.0 - ac1) * (p_e_i - p_e) / (1.0 - p_e)
    var = float(np.sum((ac1_star - ac1) ** 2) / (n * (n - 1)))
    se = math.sqrt(max(0.0, var))
    ci_lo = max(-1.0, ac1 - z * se)
    ci_hi = min(1.0, ac1 + z * se)

    boot_ci_lo, boot_ci_hi = None, None
    if n_boot and n_boot > 0:
        rng = np.random.default_rng(seed)
        w = rng.multinomial(n, np.full(n, 1.0 / n), size=int(n_boot)).astype(np.float64) / float(n)
        pa_b = w @ p_a_i
        pi_b = w @ r_frac
        pe_b = (1.0 / (q - 1.0)) * np.sum(pi_b * (1.0 - pi_b), axis=1)
        ac1_b = np.where(pe_b >= 1.0, 1.0, (pa_b - pe_b) / np.maximum(1e-12, 1.0 - pe_b))
        ac1_b = np.clip(ac1_b, -1.0, 1.0)
        lo_b, hi_b = np.percentile(ac1_b, [2.5, 97.5])
        boot_ci_lo = round(float(lo_b), 4)
        boot_ci_hi = round(float(hi_b), 4)

    return {
        "ac1": round(float(ac1), 4),
        "se": round(float(se), 4),
        "ci_lo": round(float(ci_lo), 4),
        "ci_hi": round(float(ci_hi), 4),
        "boot_ci_lo": boot_ci_lo,
        "boot_ci_hi": boot_ci_hi,
        "p_agree": round(p_a, 4),
        "p_chance": round(p_e, 4),
        "n": int(n),
        "n_raters": n_raters,
        "q": int(q),
        "ci_method": "Gwet (2014) multi-rater analytic subject-level linearised variance",
    }


def gwet_ac1_with_ci(rater1, rater2, categories=None, z=1.959963984540054):
    """
    Gwet's AC1 coefficient for 2 raters with subject-level linearised variance estimator
    and 95% CI (Gwet, 2014, Handbook of Inter-Rater Reliability, 4th ed.).
    Delegates to `gwet_ac1_multirater_with_ci(..., n_boot=0)`.
    """
    r1 = list(rater1)
    r2 = list(rater2)
    assert len(r1) == len(r2) and len(r1) > 1, "Need matching rater arrays with n >= 2."
    mat = np.column_stack([r1, r2])
    return gwet_ac1_multirater_with_ci(mat, categories=categories, z=z, n_boot=0)


def gate_val(val, parse_rate, threshold=PARSE_GATE_THRESHOLD):
    if val is None or (isinstance(val, float) and np.isnan(val)):
        return "n/a"
    return f"{val:.4f}" if parse_rate >= threshold else f"n/a* ({val:.4f})"


def fmt_ci(lo, hi, n_groups):
    return f"[{lo:.4f}, {hi:.4f}]" if lo is not None else f"n/a ({n_groups} groups)"


def get_rare_common_indices(train_real_records):
    cnt = Counter()
    for r in train_real_records:
        if r.get("eval_exclude", False):
            continue
        if is_clean_record(r):
            cnt["clean"] += 1
        else:
            for c in r.get("all_classes", []):
                cnt[c.strip().lower()] += 1
    rare = sorted([c for c in CANONICAL_21 if cnt[c] < 40])
    comm = sorted([c for c in CANONICAL_21 if cnt[c] >= 40])
    return [C2I_21[c] for c in rare], [C2I_21[c] for c in comm], rare, comm


def evaluate_subset(model_name, subset_name, recs, pred_map, rare_idx, comm_idx, ref_centre_map, ref_trainopt_map, t4_field="T4", synonym_map=None):
    n = len(recs)
    y21_t = np.zeros((n, 21), dtype=bool); y21_p = np.zeros((n, 21), dtype=bool)
    y20_t = np.zeros((n, 20), dtype=bool); y20_p = np.zeros((n, 20), dtype=bool)
    y4_p = np.zeros((n, 21), dtype=bool)
    group_ids = []
    t1_ok = t2_ok = t3_ok = t4_ok = 0
    tp1 = tn1 = fp1 = fn1 = 0
    t3_tp = t3_fp = t3_fn = 0
    t3_jacc = []
    c_t1_t2 = c_t1_t3 = c_t2_t4_parsed = c_t2_t4_all = 0

    for i, r in enumerate(recs):
        p = pred_map[r["portable_path"]]
        clean_gt = is_clean_record(r)
        group_ids.append(r.get("split_group_id", f"b_{i}"))

        ok1, p1 = parse_t1(p["T1"]); t1_ok += int(ok1)
        gt_pos = not clean_gt
        pr_pos = (p1 == "yes") if ok1 else False
        tp1 += int(gt_pos and pr_pos); tn1 += int((not gt_pos) and (not pr_pos))
        fp1 += int((not gt_pos) and pr_pos); fn1 += int(gt_pos and (not pr_pos))

        gt_21 = {"clean"} if clean_gt else {c.strip().lower() for c in r["all_classes"]}
        for c in gt_21:
            if c in C2I_21: y21_t[i, C2I_21[c]] = True
            if c in C2I_20: y20_t[i, C2I_20[c]] = True

        ok2, p2 = parse_t2(p["T2"], synonym_map); t2_ok += int(ok2)
        if ok2:
            for c in p2:
                y21_p[i, C2I_21[c]] = True
                if c in C2I_20: y20_p[i, C2I_20[c]] = True

        ok3, p3 = parse_t3(p["T3"]); t3_ok += int(ok3)
        if not clean_gt:
            gt_cells = {x.strip().lower().replace("center", "centre") for x in r.get("affected_regions", []) if x.strip()}
            pr_cells = p3 if ok3 else set()
            inter = len(gt_cells & pr_cells); union = len(gt_cells | pr_cells)
            t3_tp += inter; t3_fp += len(pr_cells - gt_cells); t3_fn += len(gt_cells - pr_cells)
            t3_jacc.append(inter / union if union > 0 else 0.0)

        raw_t4 = p.get(t4_field, p.get("T4", ""))
        ok4, p4 = parse_t4(raw_t4, synonym_map); t4_ok += int(ok4)
        if ok4:
            for c in p4:
                if c in C2I_21: y4_p[i, C2I_21[c]] = True

        if ok1 and ok2 and ((p1 == "yes") != ("clean" not in p2)): c_t1_t2 += 1
        if ok1 and ok3 and ((p1 == "yes") != (len(p3) > 0)): c_t1_t3 += 1
        if ok2:
            if (not ok4) or (p2 != p4): c_t2_t4_all += 1
            if ok4 and (p2 != p4): c_t2_t4_parsed += 1

    n_groups = len(set(group_ids))
    act21 = [j for j in range(21) if y21_t[:, j].any()]
    act20 = [j for j in range(20) if y20_t[:, j].any()]

    t2_mac21, t2_mic21, _ = multilabel_f1(y21_t, y21_p)
    t2_mac20, t2_mic20, _ = multilabel_f1(y20_t, y20_p)
    t2_act21, _, _ = multilabel_f1(y21_t, y21_p, act21)
    t2_act20, _, _ = multilabel_f1(y20_t, y20_p, act20)
    t2_rare7, _, _ = multilabel_f1(y21_t, y21_p, rare_idx)
    t2_comm14, _, _ = multilabel_f1(y21_t, y21_p, comm_idx)
    t4_mac21, _, _ = multilabel_f1(y21_t, y4_p)
    t4_act21, _, _ = multilabel_f1(y21_t, y4_p, act21)

    ci21_lo, ci21_hi = cluster_ci_macro_f1(y21_t, y21_p, group_ids, None)
    cia21_lo, cia21_hi = cluster_ci_macro_f1(y21_t, y21_p, group_ids, act21)
    cia20_lo, cia20_hi = cluster_ci_macro_f1(y20_t, y20_p, group_ids, act20)

    p1r, p2r, p3r, p4r = t1_ok / n, t2_ok / n, t3_ok / n, t4_ok / n
    t1_acc = (tp1 + tn1) / n
    tpr = tp1 / (tp1 + fn1) if (tp1 + fn1) > 0 else np.nan
    tnr = tn1 / (tn1 + fp1) if (tn1 + fp1) > 0 else np.nan
    t1_bal = 0.5 * (tpr + tnr) if (not np.isnan(tpr) and not np.isnan(tnr)) else np.nan

    t3_mic = (2 * t3_tp) / (2 * t3_tp + t3_fp + t3_fn) if (2 * t3_tp + t3_fp + t3_fn) > 0 else 0.0
    t3_jac = float(np.mean(t3_jacc)) if t3_jacc else 0.0

    dc_obs, dc_lo, dc_hi = cluster_ci_t3_diff_vs_ref(recs, pred_map, ref_centre_map)
    do_obs, do_lo, do_hi = cluster_ci_t3_diff_vs_ref(recs, pred_map, ref_trainopt_map)

    def _fmt_diff(obs, lo, hi):
        if obs is None:
            return "n/a"
        if lo is not None:
            return f"{obs:+.4f} [{lo:+.4f}, {hi:+.4f}]"
        return f"{obs:+.4f} (no CI: {n_groups} groups)"

    return {
        "model": model_name,
        "subset": subset_name,
        "n_boards": n,
        "n_groups": n_groups,
        "t1_acc": round(t1_acc, 4),
        "t1_bal_acc": round(t1_bal, 4) if not np.isnan(t1_bal) else None,
        "t1_bal_acc_gated": gate_val(t1_bal, p1r) if not np.isnan(t1_bal) else "n/a",
        "t2_macro21": round(t2_mac21, 4),
        "t2_macro21_gated": gate_val(t2_mac21, p2r),
        "t2_macro21_ci95": fmt_ci(ci21_lo, ci21_hi, n_groups),
        "t2_macro20_def": round(t2_mac20, 4),
        "t2_active_macro21": round(t2_act21, 4),
        "t2_active_macro21_gated": gate_val(t2_act21, p2r),
        "t2_active_macro21_ci95": fmt_ci(cia21_lo, cia21_hi, n_groups),
        "t2_active_macro20_def": round(t2_act20, 4),
        "t2_active_macro20_def_ci95": fmt_ci(cia20_lo, cia20_hi, n_groups),
        "t2_micro21": round(t2_mic21, 4),
        "t2_micro20_def": round(t2_mic20, 4),
        "t2_rare7_macro": round(t2_rare7, 4),
        "t2_comm14_macro": round(t2_comm14, 4),
        "t3_def_micro": round(t3_mic, 4),
        "t3_def_jaccard": round(t3_jac, 4),
        "t3_def_jaccard_gated": gate_val(t3_jac, p3r),
        "t3_diff_vs_centre_ci95": _fmt_diff(dc_obs, dc_lo, dc_hi),
        "t3_diff_vs_trainopt_ci95": _fmt_diff(do_obs, do_lo, do_hi),
        "t4_macro21": round(t4_mac21, 4),
        "t4_macro21_gated": gate_val(t4_mac21, p4r),
        "t4_active_macro21": round(t4_act21, 4),
        "t4_active_macro21_gated": gate_val(t4_act21, p4r),
        "parse_t1": round(p1r, 4),
        "parse_t2": round(p2r, 4),
        "parse_t3": round(p3r, 4),
        "parse_t4": round(p4r, 4),
        "parse_gate_pass_t4": bool(p4r >= PARSE_GATE_THRESHOLD),
        "contra_t1_t2": c_t1_t2,
        "contra_t1_t3": c_t1_t3,
        "contra_t2_t4_parsed": c_t2_t4_parsed,
        "contra_t2_t4_incl_unparsed": c_t2_t4_all,
    }


def summarise_seeds(df_main, model_keys, metrics=None):
    """Aggregate multiple seeds of one architecture into mean, min/max range (and SD only when n >= 3)."""
    if metrics is None:
        metrics = [
            "visa_t1_acc", "visa_t1_bal_acc", "t2_macro21", "t2_macro20_def",
            "t2_micro21", "t2_rare7_macro", "t2_comm14_macro",
            "t3_def_jaccard", "t3_def_micro", "t4_macro21", "contra_t1_t2",
        ]
    sub = df_main[df_main["model"].isin(model_keys)]
    rows = []
    for mc in metrics:
        if mc not in sub.columns:
            continue
        vals = pd.to_numeric(sub[mc], errors="coerce").dropna().values
        if len(vals) == 0:
            continue
        mean = float(np.mean(vals))
        mn = float(np.min(vals))
        mx = float(np.max(vals))
        if len(vals) < 3:
            sd_val = None
            spread = f"{mean:.4f} [{mn:.4f}, {mx:.4f}]"
        else:
            sd_f = float(np.std(vals, ddof=1))
            sd_val = round(sd_f, 4)
            spread = f"{mean:.4f} ± {sd_f:.4f} [{mn:.4f}, {mx:.4f}]"
        rows.append({
            "metric": mc,
            "n_seeds": int(len(vals)),
            "mean": round(mean, 4),
            "sd": sd_val,
            "min": round(mn, 4),
            "max": round(mx, 4),
            "range_str": f"[{mn:.4f}, {mx:.4f}]",
            "mean_with_spread": spread,
        })
    return pd.DataFrame(rows)


def pku_per_class_table(model_name, test_records, pred_map, synonym_map=None):
    pku_recs = [r for r in test_records if r["source_dataset"] == "PKU-Market-PCB"]
    pku_classes = ["missing hole", "mousebite", "open", "short", "spur", "spurious copper"]
    rows = []
    for c in pku_classes:
        tp = fp = fn = sup = pred_cnt = 0
        for r in pku_recs:
            gt = {x.strip().lower() for x in r.get("all_classes", [])}
            ok2, pr = parse_t2(pred_map[r["portable_path"]]["T2"], synonym_map)
            pr = pr if ok2 else set()
            g_in, p_in = (c in gt), (c in pr)
            sup += int(g_in); pred_cnt += int(p_in)
            tp += int(g_in and p_in); fp += int((not g_in) and p_in); fn += int(g_in and (not p_in))
        prec = tp / (tp + fp) if (tp + fp) else 0.0
        rec = tp / (tp + fn) if (tp + fn) else 0.0
        f1 = 2 * tp / (2 * tp + fp + fn) if (2 * tp + fp + fn) else 0.0
        rows.append({
            "model": model_name, "class": c, "support": sup, "pred_count": pred_cnt,
            "tp": tp, "fp": fp, "fn": fn,
            "precision": round(prec, 4), "recall": round(rec, 4), "f1": round(f1, 4),
        })
    return pd.DataFrame(rows)


def deeppcb_uniqueness_row(model_name, test_records, pred_map, train_maj_deeppcb_str, t4_field="T4"):
    deep_recs = [r for r in test_records if r["source_dataset"] == "DeepPCB"]
    t2_strs = [str(pred_map[r["portable_path"]]["T2"]).strip() for r in deep_recs]
    t4_strs = [str(pred_map[r["portable_path"]].get(t4_field, pred_map[r["portable_path"]]["T4"])).strip() for r in deep_recs]
    c2 = Counter(t2_strs); c4 = Counter(t4_strs)
    top2_str, top2_n = c2.most_common(1)[0]
    top4_str, top4_n = c4.most_common(1)[0]
    top2_canon = ", ".join(sorted(x.strip().lower() for x in top2_str.split(",") if x.strip()))
    maj_canon = ", ".join(sorted(x.strip().lower() for x in train_maj_deeppcb_str.split(",") if x.strip()))
    return {
        "model": model_name,
        "n_deeppcb": len(deep_recs),
        "n_unique_t2": len(c2),
        "top_t2_count": top2_n,
        "top_t2_frac": round(top2_n / max(1, len(deep_recs)), 4),
        "top_t2_is_trainmaj": bool(top2_canon == maj_canon),
        "top_t2_str": top2_str,
        "n_unique_t4": len(c4),
        "top_t4_count": top4_n,
        "top_t4_frac": round(top4_n / max(1, len(deep_recs)), 4),
    }
