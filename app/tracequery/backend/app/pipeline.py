"""
6-step agentic inspection pipeline for TraceQuery FastAPI backend.

Set TRACEQUERY_INFERENCE_MODE=mock (default) for instant local operation,
or extend `ModelInferenceBackend` to wire a live Hugging Face / LoRA checkpoint.
"""

from __future__ import annotations

import os
import random
import time
from datetime import datetime, timezone
from typing import Any

from .parsers import (
    COLLAPSE_RULES,
    format_impact_lines,
    parse_t1,
    parse_t2,
    parse_t3,
    parse_t4,
    sort_row_major,
)


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class ModelInferenceBackend:
    """
    Set TRACEQUERY_INFERENCE_MODE=hf_local to run your local LoRA adapters on RTX 3050 6GB.
    Defaults to 'mock' (fast deterministic predictor feeding the real canonical parsers,
    collapse guard, and T4 retry logic).
    """

    def __init__(self) -> None:
        self.mode = os.environ.get("TRACEQUERY_INFERENCE_MODE", "mock").lower()
        self._hf_engine: Any = None
        if self.mode == "hf_local":
            from .hf_inference import LocalLoraInferenceEngine

            self._hf_engine = LocalLoraInferenceEngine()

    def get_engine_status(self) -> dict[str, Any]:
        if self.mode == "hf_local" and self._hf_engine is not None:
            return self._hf_engine.get_status()
        return {
            "state": "mock",
            "active_model_id": None,
            "loading_model_id": None,
            "detail": "Deterministic mock predictor active.",
            "last_error": None,
        }

    def available_models(self) -> dict[str, bool]:
        if self.mode == "hf_local":
            from .hf_inference import list_available_adapters

            return list_available_adapters()
        return {
            "lora_qwen35_2b_seed123": True,
            "lora_qwen35_2b": True,
            "lora_qwen3_vl_2b": True,
            "lora_internvl3_5_2b": True,
            "lora_smolvlm2_2_2b": True,
        }

    def check_is_pcb(self, req: dict[str, Any]) -> tuple[bool, str | None, str, int, int]:
        if self.mode == "hf_local" and self._hf_engine is not None:
            return self._hf_engine.check_is_pcb(
                model_id=str(req["model_id"]),
                image_url=str(req["image_url"]),
            )

        filename = str(req.get("filename", "")).lower()
        non_pcb_tokens = (
            "icon",
            "logo",
            "cpu",
            "screenshot",
            "selfie",
            "meme",
            "cat",
            "dog",
            "person",
            "web",
            "nonpcb",
            "non_pcb",
            "avatar",
        )
        for tok in non_pcb_tokens:
            if tok in filename:
                return (
                    False,
                    None,
                    f"filename '{req.get('filename', '')}' appears to be a non-PCB image ({tok})",
                    14,
                    10,
                )
        return True, None, "PCB inspection image accepted (mock gate)", 9, 8

    def predict_tier(self, req: dict[str, Any], tier: str, max_new_tokens: int) -> tuple[str, int, int]:
        if self.mode == "hf_local" and self._hf_engine is not None:
            return self._hf_engine.predict_single_tier(
                model_id=str(req["model_id"]),
                image_url=str(req["image_url"]),
                tier=tier,
                max_new_tokens=max_new_tokens,
            )

        preds = self.predict_tiers(req, t4_cap=max_new_tokens if tier == "T4" else 96)
        text = preds[tier]
        if tier == "T1":
            return text, 12 + random.randint(4, 18), 4
        if tier == "T2":
            return text, 16 + random.randint(5, 22), 14
        if tier == "T3":
            return text, 19 + random.randint(6, 24), 14
        # T4
        est_tok = min(max_new_tokens, max(4, 24 + len(text.split()) * 2))
        return text, 35 + random.randint(10, 40), est_tok

    def predict_tiers(self, req: dict[str, Any], t4_cap: int = 96) -> dict[str, str]:
        if self.mode == "hf_local" and self._hf_engine is not None:
            return self._hf_engine.predict_tiers(
                model_id=str(req["model_id"]),
                image_url=str(req["image_url"]),
                t4_cap=t4_cap,
            )

        filename = str(req.get("filename", "")).lower()
        source = str(req.get("source", "Amazon-VisA"))

        if "clean" in filename or "good" in filename or "ok" in filename:
            return {"T1": "No", "T2": "clean", "T3": "none", "T4": "clean"}

        if "contra" in filename or (source == "SolDef_AI" and "0209" in filename):
            return {
                "T1": "No",
                "T2": "defective solder joint",
                "T3": "centre",
                "T4": format_impact_lines(["defective solder joint"]),
            }

        if source == "DeepPCB":
            classes = ["mousebite", "open", "pin-hole", "short", "spur"]
            full_t4 = format_impact_lines(classes)
            # Simulate 96-token truncation recovery when retrying at 224 tokens
            t4_out = "\n".join(full_t4.splitlines()[:-1]) if t4_cap == 96 else full_t4
            return {
                "T1": "Yes",
                "T2": ", ".join(classes),
                "T3": "top-left, centre, centre-right, bottom-middle",
                "T4": t4_out,
            }

        if source == "PKU-Market-PCB":
            if "hole" in filename or "0703" in filename:
                return {
                    "T1": "Yes",
                    "T2": "missing hole",
                    "T3": "top-middle",
                    "T4": format_impact_lines(["missing hole"]),
                }
            cls = "spur" if "spur" in filename else "open"
            return {
                "T1": "Yes",
                "T2": cls,
                "T3": "centre-left",
                "T4": format_impact_lines([cls]),
            }

        if source == "SolDef_AI":
            classes = ["excessive solder", "solder spike"]
            return {
                "T1": "Yes",
                "T2": ", ".join(classes),
                "T3": "centre, centre-right",
                "T4": format_impact_lines(classes),
            }

        # Default Amazon-VisA macro defect
        classes = ["bent pin", "misaligned component"]
        return {
            "T1": "Yes",
            "T2": ", ".join(classes),
            "T3": "top-right, centre-right",
            "T4": format_impact_lines(classes),
        }


def _empty_steps() -> list[dict[str, Any]]:
    return [
        {"stepNumber": 1, "roleId": "t1_screener", "title": "Step 1 · Screen Agent (T1)", "status": "pending", "latencyMs": 0, "tokensUsed": 0, "detail": "Awaiting intake."},
        {"stepNumber": 2, "roleId": "t2_clean_gate", "title": "Step 2 · Clean Check / Early-Stop Gate", "status": "pending", "latencyMs": 0, "tokensUsed": 0, "detail": "Triggered if T1 answers No."},
        {"stepNumber": 3, "roleId": "t2_collapse_guard", "title": "Step 3 · Classifier & Collapse Guard (T2)", "status": "pending", "latencyMs": 0, "tokensUsed": 0, "detail": "Triggered if T1 answers Yes."},
        {"stepNumber": 4, "roleId": "t3_localiser", "title": "Step 4 · Localisation Agent (T3 · 3×3)", "status": "pending", "latencyMs": 0, "tokensUsed": 0, "detail": "Row-major grid prediction."},
        {"stepNumber": 5, "roleId": "t4_impact_retry", "title": "Step 5 · Impact & Retry Agent (T4)", "status": "pending", "latencyMs": 0, "tokensUsed": 0, "detail": "Bidirectional T4 == T2 check + 1 bounded 224-tok retry."},
        {"stepNumber": 6, "roleId": "human_review", "title": "Step 6 · Human Review & Escalation Gate", "status": "pending", "latencyMs": 0, "tokensUsed": 0, "detail": "Final routing ledger."},
    ]


def _finalise_escalation(record: dict[str, Any], trigger: str, reason: str) -> dict[str, Any]:
    record["escalationTrigger"] = trigger
    record["escalationReason"] = reason
    record["outcome"] = "escalated"
    record["completedAtIso"] = _utc_now_iso()
    record["steps"][5].update(
        {
            "status": "escalated",
            "latencyMs": 6,
            "tokensUsed": 0,
            "detail": f"Routed to Human Review Queue ({trigger}).",
        }
    )
    record["totalLatencyMs"] = sum(s["latencyMs"] for s in record["steps"])
    record["totalTokens"] = sum(s["tokensUsed"] for s in record["steps"])
    return record


def run_agentic_pipeline(req: dict[str, Any], backend: ModelInferenceBackend) -> dict[str, Any]:
    board_id = str(req["board_id"])
    source = str(req["source"])
    t4_cap = 224 if int(req.get("t4_token_cap") or 96) == 224 else 96

    steps = _empty_steps()
    record: dict[str, Any] = {
        "id": f"{board_id}-{int(time.time() * 1000)}",
        "boardId": board_id,
        "source": source,
        "modelId": str(req["model_id"]),
        "filename": str(req["filename"]),
        "imageUrl": str(req["image_url"]),
        "operatorNote": req.get("operator_note"),
        "isDemoPreset": False,
        "startedAtIso": _utc_now_iso(),
        "outcome": "running",
        "escalationTrigger": "none",
        "savedCalls": 0,
        "savedTokens": 0,
        "totalLatencyMs": 0,
        "totalTokens": 0,
        "tiers": {
            "t1": None,
            "t2": None,
            "t3": None,
            "t4": None,
            "t4TokenCapUsed": None,
            "t4Retried": False,
            "t4ExactSetMatch": None,
        },
        "steps": steps,
    }

    def _log_summary() -> None:
        if backend.mode == "hf_local":
            print(
                f"[TraceQuery GPU] DONE board={board_id} source={source} outcome={record['outcome']} "
                f"t2={record['tiers']['t2']} latency={record['totalLatencyMs']} ms "
                f"tokens={record['totalTokens']}",
                flush=True,
            )

    # Step 0 — Base-VLM PCB Domain Gate & Visual Domain Router (zero extra VRAM via disable_adapter())
    is_pcb, detected_domain, gate_reason, l0, tok0 = backend.check_is_pcb(req)
    if not is_pcb:
        record["outcome"] = "rejected_non_pcb"
        record["escalationTrigger"] = "non_pcb_image"
        record["escalationReason"] = (
            f"Rejected by PCB Domain Gate: {gate_reason}. "
            "TraceQuery only inspects real PCB/PCBA photos, macro solder-joint close-ups, "
            "and monochrome PCB trace scans."
        )
        record["savedCalls"] = 4
        record["savedTokens"] = 208
        record["completedAtIso"] = _utc_now_iso()
        record["totalLatencyMs"] = l0
        record["totalTokens"] = tok0
        steps[0].update(
            {
                "status": "escalated",
                "latencyMs": l0,
                "tokensUsed": tok0,
                "rawOutput": f"PCB: NO | DOMAIN: NONE | {gate_reason}",
                "parserCheck": "fail",
                "detail": f"Domain gate rejected non-PCB input ({gate_reason}). Halted before T1–T4.",
            }
        )
        for idx in (1, 2, 3, 4):
            steps[idx].update({"status": "skipped", "detail": "Skipped (non-PCB image rejected at intake)."})
        steps[5].update(
            {
                "status": "skipped",
                "latencyMs": 0,
                "tokensUsed": 0,
                "detail": "Rejected at intake — not routed to defect review queue.",
            }
        )
        _log_summary()
        return record

    if detected_domain:
        source = detected_domain
        record["source"] = source

    gate_tag = f"{detected_domain} · {gate_reason}" if detected_domain else gate_reason

    # Step 1 — Screen Agent (T1)
    raw_t1, l1, tok1 = backend.predict_tier(req, "T1", 16)
    ok1, p1 = parse_t1(raw_t1)
    record["tiers"]["t1"] = "Yes" if p1 == "yes" else ("No" if p1 == "no" else "unparsed")
    steps[0].update(
        {
            "status": "completed" if ok1 else "escalated",
            "latencyMs": l0 + l1,
            "tokensUsed": tok0 + tok1,
            "rawOutput": raw_t1,
            "parserCheck": "pass" if ok1 else "fail",
            "detail": (
                f'Domain gate passed ({gate_tag}) · Parsed "{record["tiers"]["t1"]}" cleanly.'
                if ok1
                else f"Domain gate passed ({gate_tag}) · Unparseable T1 output."
            ),
        }
    )
    if not ok1:
        res = _finalise_escalation(record, "t1_unparseable", "T1 Screener returned unparseable text.")
        _log_summary()
        return res

    # Step 2 — Clean Check / Early-Stop Gate (T2 on "No")
    if p1 == "no":
        raw_t2, l2, tok2 = backend.predict_tier(req, "T2", 48)
        ok2, p2_set = parse_t2(raw_t2)
        record["tiers"]["t2"] = sorted(p2_set) if ok2 else None
        if (not ok2) or (p2_set != {"clean"}):
            reason = (
                "Unparseable T2 output on clean-screened board."
                if not ok2
                else f'T1 answered "No" but T2 listed: {", ".join(sorted(p2_set))}.'
            )
            steps[1].update(
                {
                    "status": "escalated",
                    "latencyMs": l2,
                    "tokensUsed": tok2,
                    "rawOutput": raw_t2,
                    "parserCheck": "pass" if ok2 else "fail",
                    "contradictionCheck": "fail",
                    "detail": reason,
                }
            )
            steps[2]["status"] = "skipped"
            steps[3]["status"] = "skipped"
            steps[4]["status"] = "skipped"
            res = _finalise_escalation(
                record,
                "t2_unparseable" if not ok2 else "t1_t2_contradiction",
                reason,
            )
            _log_summary()
            return res

        record["savedCalls"] = 2
        record["savedTokens"] = 144
        record["tiers"]["t3"] = "none"
        record["tiers"]["t4"] = "clean"
        record["tiers"]["t4TokenCapUsed"] = 96
        record["tiers"]["t4ExactSetMatch"] = True
        steps[1].update(
            {
                "status": "completed",
                "latencyMs": l2,
                "tokensUsed": tok2,
                "rawOutput": raw_t2,
                "parserCheck": "pass",
                "contradictionCheck": "pass",
                "detail": "Verified clean. Stopped early — skipped T3 & T4 (saved 2 calls / ~144 tokens).",
            }
        )
        steps[2].update({"status": "skipped", "detail": "Skipped (T1 answered No)."})
        steps[3].update({"status": "skipped", "detail": "Skipped via Step 2 early-stop."})
        steps[4].update({"status": "skipped", "detail": "Skipped via Step 2 early-stop."})
        steps[5].update({"status": "completed", "latencyMs": 4, "tokensUsed": 0, "detail": "Accepted — Clean."})
        record["outcome"] = "accepted_clean"
        record["completedAtIso"] = _utc_now_iso()
        record["totalLatencyMs"] = sum(s["latencyMs"] for s in steps)
        record["totalTokens"] = sum(s["tokensUsed"] for s in steps)
        _log_summary()
        return record

    # Step 3 — Classifier & Collapse Guard (T2 on "Yes")
    steps[1].update({"status": "skipped", "detail": "Skipped (T1 answered Yes)."})
    raw_t2, l3, tok3 = backend.predict_tier(req, "T2", 48)
    ok2, p2_set = parse_t2(raw_t2)
    if not ok2:
        steps[2].update(
            {
                "status": "escalated",
                "latencyMs": l3,
                "tokensUsed": tok3,
                "rawOutput": raw_t2,
                "parserCheck": "fail",
                "detail": "T2 output failed canonical 21-class parser.",
            }
        )
        steps[3]["status"] = "skipped"
        steps[4]["status"] = "skipped"
        res = _finalise_escalation(record, "t2_invalid_class", "T2 emitted invalid or out-of-taxonomy class.")
        _log_summary()
        return res

    record["tiers"]["t2"] = sorted(p2_set)
    collapse_reason = COLLAPSE_RULES.get((source, frozenset(p2_set)))
    if collapse_reason:
        steps[2].update(
            {
                "status": "escalated",
                "latencyMs": l3,
                "tokensUsed": tok3,
                "rawOutput": raw_t2,
                "parserCheck": "pass",
                "contradictionCheck": "pass",
                "collapseCheck": "flagged",
                "detail": collapse_reason,
            }
        )
        steps[3].update({"status": "skipped", "detail": "Escalated before localisation."})
        steps[4].update({"status": "skipped", "detail": "Escalated before impact generation."})
        res = _finalise_escalation(record, "collapse_guard_hit", collapse_reason)
        _log_summary()
        return res

    steps[2].update(
        {
            "status": "completed",
            "latencyMs": l3,
            "tokensUsed": tok3,
            "rawOutput": raw_t2,
            "parserCheck": "pass",
            "contradictionCheck": "pass",
            "collapseCheck": "pass",
            "detail": f"Verified {len(p2_set)} canonical class(es); no collapse rule triggered.",
        }
    )

    # Step 4 — Localisation Agent (T3 · 3x3)
    raw_t3, l4, tok4 = backend.predict_tier(req, "T3", 48)
    ok3, p3_set = parse_t3(raw_t3)
    if not ok3:
        steps[3].update(
            {
                "status": "escalated",
                "latencyMs": l4,
                "tokensUsed": tok4,
                "rawOutput": raw_t3,
                "parserCheck": "fail",
                "detail": "T3 output failed 3×3 grid parser.",
            }
        )
        steps[4]["status"] = "skipped"
        res = _finalise_escalation(record, "t3_unparseable", "T3 returned unparseable grid regions.")
        _log_summary()
        return res

    ordered_cells = sort_row_major(p3_set)
    record["tiers"]["t3"] = ordered_cells if ordered_cells else "none"
    if not ordered_cells and "clean" not in p2_set:
        steps[3].update(
            {
                "status": "escalated",
                "latencyMs": l4,
                "tokensUsed": tok4,
                "rawOutput": raw_t3,
                "parserCheck": "pass",
                "contradictionCheck": "fail",
                "detail": "T3 emitted 'none' while T2 reported a defect.",
            }
        )
        steps[4]["status"] = "skipped"
        res = _finalise_escalation(record, "t3_none_with_defect", "T3 returned 'none' while T2 detected defects.")
        _log_summary()
        return res

    steps[3].update(
        {
            "status": "completed",
            "latencyMs": l4,
            "tokensUsed": tok4,
            "rawOutput": ", ".join(ordered_cells) if ordered_cells else "none",
            "parserCheck": "pass",
            "contradictionCheck": "pass",
            "detail": f"Row-major cells: {', '.join(ordered_cells)}.",
        }
    )

    # Step 5 — Impact & Retry Agent (T4, bidirectional T4 == T2 + max 1 bounded retry at 224 tok)
    raw_t4, l5, used_tokens = backend.predict_tier(req, "T4", t4_cap)
    ok4, p4_set = parse_t4(raw_t4)
    exact_match = ok4 and (p4_set == p2_set)

    if (not exact_match) and t4_cap == 96:
        record["tiers"]["t4Retried"] = True
        raw_t4_224, l5_retry, tok5_retry = backend.predict_tier(req, "T4", 224)
        ok4_r, p4_r = parse_t4(raw_t4_224)
        exact_r = ok4_r and (p4_r == p2_set)
        used_tokens += tok5_retry
        l5 += l5_retry
        record["tiers"]["t4"] = raw_t4_224
        record["tiers"]["t4TokenCapUsed"] = 224
        record["tiers"]["t4ExactSetMatch"] = exact_r

        if not exact_r:
            steps[4].update(
                {
                    "status": "escalated",
                    "latencyMs": l5,
                    "tokensUsed": used_tokens,
                    "rawOutput": raw_t4_224,
                    "parserCheck": "pass" if ok4_r else "fail",
                    "contradictionCheck": "fail",
                    "retriedAt224": True,
                    "detail": "224-token retry still failed exact bidirectional T4 == T2 equality.",
                }
            )
            res = _finalise_escalation(
                record,
                "t4_parse_or_equality_failed",
                "T4 failed exact bidirectional set equality (T4 == T2) even after 224-token retry.",
            )
            _log_summary()
            return res

        steps[4].update(
            {
                "status": "completed",
                "latencyMs": l5,
                "tokensUsed": used_tokens,
                "rawOutput": raw_t4_224,
                "parserCheck": "pass",
                "contradictionCheck": "pass",
                "retriedAt224": True,
                "detail": f"Recovered at 224 tokens — exact bidirectional T4 == T2 match ({len(p2_set)}/{len(p2_set)} classes).",
            }
        )
    elif not exact_match:
        record["tiers"]["t4"] = raw_t4
        record["tiers"]["t4TokenCapUsed"] = t4_cap
        record["tiers"]["t4ExactSetMatch"] = False
        steps[4].update(
            {
                "status": "escalated",
                "latencyMs": l5,
                "tokensUsed": used_tokens,
                "rawOutput": raw_t4,
                "parserCheck": "pass" if ok4 else "fail",
                "contradictionCheck": "fail",
                "detail": f"T4 failed exact equality at {t4_cap} tokens.",
            }
        )
        res = _finalise_escalation(
            record,
            "t4_parse_or_equality_failed",
            f"T4 failed exact bidirectional set equality at {t4_cap} tokens.",
        )
        _log_summary()
        return res
    else:
        record["tiers"]["t4"] = raw_t4
        record["tiers"]["t4TokenCapUsed"] = t4_cap
        record["tiers"]["t4ExactSetMatch"] = True
        steps[4].update(
            {
                "status": "completed",
                "latencyMs": l5,
                "tokensUsed": used_tokens,
                "rawOutput": raw_t4,
                "parserCheck": "pass",
                "contradictionCheck": "pass",
                "detail": f"Exact bidirectional T4 == T2 match ({len(p2_set)}/{len(p2_set)} classes) at {t4_cap} tokens.",
            }
        )

    # Step 6 — Accepted Defective
    steps[5].update(
        {
            "status": "completed",
            "latencyMs": 4,
            "tokensUsed": 0,
            "detail": "Accepted — Defective (all guardrails and equality checks passed).",
        }
    )
    record["outcome"] = "accepted_defective"
    record["completedAtIso"] = _utc_now_iso()
    record["totalLatencyMs"] = sum(s["latencyMs"] for s in steps)
    record["totalTokens"] = sum(s["tokensUsed"] for s in steps)
    _log_summary()
    return record
