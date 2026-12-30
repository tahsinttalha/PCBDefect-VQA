# TraceQuery — PCBDefect-VQA Agentic Inspection Interface

A responsive, Material 3 / Gemini-inspired web interface for **PCBDefect-VQA**, providing calm multi-tier PCB defect inspection, **real-time 6-step agent task distribution**, an editable Human Review Queue, and a filterable Benchmark Reference Explorer populated with the final locked Paper 1 results (23 December 2026).

All UI copy follows **British English** (*Localisation*, *Colour*, *Centre*, *Behaviour*, *Optimise*, *Labelled*).

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:5173`. Production build check:

```bash
npm run build
```

## Demo Mode (Simulated Telemetry)

By default, TraceQuery runs completely standalone using `src/services/mockAdapter.ts`:
- Procedural SVG PCB thumbnails for all four domains (**PKU-Market-PCB**, **Amazon-VisA**, **SolDef_AI**, and **DeepPCB**).
- Exact **6-step agentic routing pipeline**:
  1. **T1 Screener** — binary `Yes`/`No` check (escalates if unparseable).
  2. **T2 Clean Gate (Early-Stop)** — verifies `"No"` predictions via deterministic T2 check; stops early when clean (skipping T3 & T4 and crediting 2 calls / ~144 tokens saved), or escalates on T1–T2 contradiction.
  3. **T2 Classifier & Collapse Guard** — validates canonical 21-class taxonomy and flags validation-derived `(source, predicted_set)` collapse patterns (e.g., PKU single-label `open`/`spur` dominance).
  4. **T3 Localiser (3×3)** — predicts row-major grid regions (`top-left` to `bottom-right`).
  5. **T4 Impact & Retry Agent** — enforces bidirectional exact set equality (`T4 == T2`) and executes **at most 1 bounded retry at 224 tokens** when 96-token truncation occurs.
  6. **Human Review Queue** — routes escalated items with exact trigger reasons for reviewer approval, label correction, or audit flagging (`localStorage`-persisted in Demo Mode).
- All live throughput, queue counts, and latencies in Demo Mode are explicitly badged **`Simulated Telemetry`**.

## Connecting a Live FastAPI Backend

Copy `.env.example` to `.env` and set `VITE_API_BASE_URL`:

```env
VITE_API_BASE_URL=http://localhost:8000
```

Then switch the footer toggle pill from **Demo Mode** to **Live API** (you can also paste any backend URL directly into the **Backend URL** field in the left sidebar and click **Connect** without restarting Vite). `src/services/fastApiAdapter.ts` expects:
- `GET /api/health` — status, inference mode, live GPU engine state, and available adapters.
- `POST /api/inspect` — single board inspection (`board_id`, `source`, `filename`, `image_url`, `model_id`, `t4_token_cap`, `operator_note`).
- `POST /api/batch` — batch inspection queue.
- `POST /api/warmup` — optional model pre-load onto GPU.
- `GET /api/agents/stream` — Server-Sent Events stream of `AgentStreamSnapshot`.
- `GET /api/review-queue` — list of escalated boards.
- `POST /api/review/{board_id}` — persists reviewer approval/corrections.

## Kaggle Cloud GPU (Free T4)

To offload inference from a laptop GPU onto a free Kaggle Tesla T4 (15 GiB VRAM, full GPU placement with zero CPU offload):
1. Import [`kaggle/tracequery_kaggle_backend.ipynb`](kaggle/tracequery_kaggle_backend.ipynb) into Kaggle.
2. In **Settings**, set **Accelerator** to `GPU T4 x2` (or `GPU T4`) and **Internet** to `On`.
3. Click **+ Add Input** and attach your saved LoRA run output(s) — either unzipped `best_adapter/` folders or `lora_*_4ep_holdout_complete.zip` archives are discovered automatically.
4. Click **Run All**, copy the printed `https://xxxx.trycloudflare.com` URL from Cell 4, switch TraceQuery to **Live API**, paste it into **Backend URL** in the sidebar, and click **Connect**.

## Keyboard Shortcuts

- `⌘K` / `Ctrl+K` — Open command palette
- `Enter` — Submit inspection (`Shift+Enter` for newline)
- `J` / `K` — Navigate escalated items in Review Queue
- `A` / `E` — Approve / Edit selected item in Review Queue
- `Esc` — Close modals, drawers, or command palette

## Oversight Notice

TraceQuery is an **AI-assisted decision support** interface. Escalated and safety-critical boards require qualified human sign-off.
