"""
FastAPI backend for TraceQuery (PCBDefect-VQA Agentic Inspection Interface).

Endpoints (exact match with src/services/fastApiAdapter.ts):
  GET  /api/health
  POST /api/inspect
  POST /api/batch
  GET  /api/agents/stream   (SSE telemetry snapshot stream)
  GET  /api/review-queue
  POST /api/review/{board_id}
"""

from __future__ import annotations

import asyncio
import json
import os
from pathlib import Path
from typing import Any, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from .pipeline import ModelInferenceBackend, run_agentic_pipeline

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)
STORE_PATH = DATA_DIR / "records_store.json"

app = FastAPI(
    title="TraceQuery API — PCBDefect-VQA",
    version="1.0.0",
    description="Agentic 6-step PCB defect inspection API compatible with TraceQuery frontend.",
)

raw_origins = os.environ.get(
    "CORS_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173",
).strip()

if raw_origins == "*":
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )
else:
    origins = [o.strip() for o in raw_origins.split(",") if o.strip()]
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?|https://.*\.(trycloudflare\.com|vercel\.app|github\.io)",
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )

backend = ModelInferenceBackend()
records_by_id: dict[str, dict[str, Any]] = {}


def _load_store() -> None:
    if STORE_PATH.exists():
        try:
            data = json.loads(STORE_PATH.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                records_by_id.update(data)
        except Exception:
            pass


def _save_store() -> None:
    STORE_PATH.write_text(json.dumps(records_by_id, indent=2), encoding="utf-8")


_load_store()


class InspectPayload(BaseModel):
    board_id: str
    source: str
    filename: str
    image_url: str
    model_id: str
    t4_token_cap: int = Field(default=96)
    operator_note: Optional[str] = None


class BatchPayload(BaseModel):
    items: list[InspectPayload]


class ReviewPayload(BaseModel):
    correctedClasses: list[str]
    correctedRegions: list[str]
    reviewerNotes: str
    action: str
    resolvedAtIso: str


def _build_snapshot() -> dict[str, Any]:
    vals = list(records_by_id.values())
    role_ids = [
        "t1_screener",
        "t2_clean_gate",
        "t2_collapse_guard",
        "t3_localiser",
        "t4_impact_retry",
        "human_review",
    ]
    role_counts = {r: 0 for r in role_ids}
    lat_sum = {r: 0 for r in role_ids}
    lat_cnt = {r: 0 for r in role_ids}

    in_flight = 0
    early_stops = 0
    retried = 0
    escalated = 0
    saved_calls = 0
    saved_tokens = 0
    completed = 0

    for rec in vals:
        if rec.get("outcome") == "running":
            in_flight += 1
        else:
            completed += 1
        if rec.get("outcome") == "accepted_clean":
            early_stops += 1
        if rec.get("outcome") == "escalated":
            escalated += 1
        if (rec.get("tiers") or {}).get("t4Retried"):
            retried += 1
        saved_calls += int(rec.get("savedCalls") or 0)
        saved_tokens += int(rec.get("savedTokens") or 0)

        for st in rec.get("steps") or []:
            rid = st.get("roleId")
            if rid in role_counts and st.get("status") in ("completed", "running", "retrying", "escalated"):
                role_counts[rid] += 1
                lm = int(st.get("latencyMs") or 0)
                if lm > 0:
                    lat_sum[rid] += lm
                    lat_cnt[rid] += 1

    role_avg = {
        r: (round(lat_sum[r] / lat_cnt[r]) if lat_cnt[r] > 0 else 0)
        for r in role_ids
    }
    return {
        "inFlight": in_flight,
        "earlyStops": early_stops,
        "totalCompleted": completed,
        "retriedCount": retried,
        "escalatedCount": escalated,
        "savedCalls": saved_calls,
        "savedTokens": saved_tokens,
        "roleCounts": role_counts,
        "roleAvgLatencyMs": role_avg,
    }


@app.get("/")
def root() -> dict[str, Any]:
    return {
        "service": "TraceQuery FastAPI Backend",
        "message": "This is the API server. Open the web UI at http://localhost:5173 or interactive API docs at http://127.0.0.1:8000/docs.",
        "health": "/api/health",
        "docs": "/docs",
    }


class WarmupPayload(BaseModel):
    model_id: str


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "inference_mode": backend.mode,
        "records_count": len(records_by_id),
        "engine": backend.get_engine_status(),
        "available_models": backend.available_models(),
    }


@app.post("/api/warmup")
def warmup_model(payload: WarmupPayload) -> dict[str, Any]:
    try:
        if backend.mode == "hf_local" and backend._hf_engine is not None:
            backend._hf_engine.ensure_loaded(payload.model_id)
        return {
            "ok": True,
            "inference_mode": backend.mode,
            "engine": backend.get_engine_status(),
        }
    except (ValueError, FileNotFoundError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        import traceback

        traceback.print_exc()
        print(f"[TraceQuery API] Warmup failed: {type(exc).__name__}: {exc}", flush=True)
        raise HTTPException(
            status_code=500,
            detail=f"Warmup failed ({type(exc).__name__}): {exc}",
        ) from exc


@app.post("/api/inspect")
def inspect_board(payload: InspectPayload) -> dict[str, Any]:
    print(
        f"[TraceQuery API] POST /api/inspect board={payload.board_id} model={payload.model_id} mode={backend.mode}",
        flush=True,
    )
    try:
        rec = run_agentic_pipeline(payload.model_dump(), backend)
        records_by_id[rec["boardId"]] = rec
        _save_store()
        return rec
    except (ValueError, FileNotFoundError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        import traceback

        traceback.print_exc()
        print(f"[TraceQuery API] Inference failed: {type(exc).__name__}: {exc}", flush=True)
        raise HTTPException(
            status_code=500,
            detail=f"Inference failed ({type(exc).__name__}): {exc}",
        ) from exc


@app.post("/api/batch")
def inspect_batch(payload: BatchPayload) -> list[dict[str, Any]]:
    print(
        f"[TraceQuery API] POST /api/batch count={len(payload.items)} mode={backend.mode}",
        flush=True,
    )
    try:
        results = []
        for item in payload.items:
            rec = run_agentic_pipeline(item.model_dump(), backend)
            records_by_id[rec["boardId"]] = rec
            results.append(rec)
        _save_store()
        return results
    except (ValueError, FileNotFoundError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        import traceback

        traceback.print_exc()
        print(f"[TraceQuery API] Batch inference failed: {type(exc).__name__}: {exc}", flush=True)
        raise HTTPException(
            status_code=500,
            detail=f"Inference failed ({type(exc).__name__}): {exc}",
        ) from exc


@app.get("/api/review-queue")
def get_review_queue() -> list[dict[str, Any]]:
    return [
        rec
        for rec in records_by_id.values()
        if rec.get("outcome") in ("escalated", "resolved_approved", "resolved_edited", "flagged_audit")
    ]


@app.post("/api/review/{board_id}")
def submit_review(board_id: str, correction: ReviewPayload) -> dict[str, bool]:
    rec = records_by_id.get(board_id)
    if rec is None:
        raise HTTPException(status_code=404, detail=f"Board '{board_id}' not found in server store.")

    data = correction.model_dump()
    rec["review"] = data
    if data["action"] == "approved":
        rec["outcome"] = "resolved_approved"
    elif data["action"] == "edited":
        rec["outcome"] = "resolved_edited"
        rec["tiers"]["t2"] = data["correctedClasses"] or ["clean"]
        rec["tiers"]["t3"] = data["correctedRegions"] if data["correctedRegions"] else "none"
    else:
        rec["outcome"] = "flagged_audit"

    records_by_id[board_id] = rec
    _save_store()
    return {"ok": True}


@app.get("/api/agents/stream")
async def stream_agents() -> StreamingResponse:
    async def event_gen():
        while True:
            snap = _build_snapshot()
            yield f"data: {json.dumps(snap)}\n\n"
            await asyncio.sleep(1.5)

    return StreamingResponse(
        event_gen(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
        },
    )
