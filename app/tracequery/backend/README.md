# TraceQuery FastAPI Backend

Implements the exact 6-step agentic PCB defect inspection pipeline and API contract consumed by `src/services/fastApiAdapter.ts`.

## Local Setup

```powershell
cd "e:\Research\Project Vision\PCBDefect-VQA\Paper 1 Final Notebooks\tracequery\backend"
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Then in `tracequery/`:
1. Ensure `.env` contains `VITE_API_BASE_URL=http://localhost:8000` (defaults to `http://localhost:8000` automatically).
2. Switch the bottom-left toggle pill in TraceQuery from **Demo Mode** to **Live API**.

## Endpoints

- `GET /api/health` — Server status & inference mode
- `POST /api/inspect` — Single board 6-step inspection
- `POST /api/batch` — Batch board inspection
- `GET /api/agents/stream` — Server-Sent Events stream of `AgentStreamSnapshot`
- `GET /api/review-queue` — Escalated & resolved boards
- `POST /api/review/{board_id}` — Persist human reviewer approval/corrections (`backend/data/records_store.json`)

## Wiring a Live GPU / LoRA Checkpoint

By default `TRACEQUERY_INFERENCE_MODE=mock` runs a deterministic local predictor paired with the **real canonical 4-tier parsers, collapse guard rules, and bidirectional T4 retry logic** ported from `pcbdefect_vqa/eval.py` (`@8f2594e`). To hook up real VLM inference on a GPU server (or Colab/Kaggle tunnel), override `ModelInferenceBackend.predict_tiers()` in `app/pipeline.py` to return raw `{"T1": ..., "T2": ..., "T3": ..., "T4": ...}` strings.
