"""
Live Hugging Face + PEFT LoRA inference engine for TraceQuery (RTX 3050 6GB friendly).

Automatically maps TraceQuery model IDs to your local `best_adapter` folders on disk,
loads the matching base VLM in FP16 with `device_map="auto"` (offloading only if VRAM
gets tight), attaches the trained LoRA adapter, and runs the exact locked 4-tier
prompts and generation token caps used in PCBDefect-VQA.
"""

from __future__ import annotations

import base64
import hashlib
import io
import json
import os

# Disable HF Hub custom Triton/FLA kernels on Windows (uses native PyTorch CUDA fallback)
os.environ.setdefault("USE_HUB_KERNELS", "NO")
import sys
import threading
import time
from datetime import datetime
from pathlib import Path
from typing import Any

from .parsers import DEFECT_20


def _log(msg: str) -> None:
    ts = datetime.now().strftime("%H:%M:%S")
    print(f"[TraceQuery GPU {ts}] {msg}", flush=True)

DEFECT_20_STR = ", ".join(DEFECT_20)

PCB_GATE_PROMPT = (
    "You are an optical-inspection intake gate for a Printed Circuit Board (PCB) defect detector. "
    "Decide whether this image is a REAL PCB inspection image and classify its domain.\n"
    "IMPORTANT: Real PCBs often have white or yellow silkscreen markings, component outlines, "
    "text labels (such as 'PWR', '330', 'R1', 'GND'), and small manufacturer logos printed on "
    "green, blue, red, black, or white soldermask alongside metallic pads, plated through-holes, "
    "vias, or copper traces — ALL of those are REAL PCBs (answer YES).\n"
    "Answer NO only if the ENTIRE image is NOT a circuit board or PCB trace scan: standalone flat "
    "clipart/icons on a plain background (even icons of a CPU/chip), website or app screenshots, "
    "text documents/slides, people, animals, food, or unrelated everyday objects.\n"
    "If YES, choose the closest domain:\n"
    "- PKU-Market-PCB: bare/unpopulated PCB with soldermask, copper traces, pads, holes, or silkscreen (no mounted 3D components)\n"
    "- Amazon-VisA: assembled PCBA with mounted electronic components (ICs, resistors, capacitors, connectors, or pins)\n"
    "- SolDef_AI: tight macro close-up of metallic solder joints or component leads\n"
    "- DeepPCB: monochrome/binary black-and-white scanned PCB copper-trace layout\n"
    "Reply with exactly one line in this format:\n"
    "PCB: YES | DOMAIN: <PKU-Market-PCB|Amazon-VisA|SolDef_AI|DeepPCB> | <brief description>\n"
    "or\n"
    "PCB: NO | DOMAIN: NONE | <brief description of what is shown instead>"
)


def _normalize_domain(text: str) -> str | None:
    low = (text or "").strip().lower()
    if not low or low == "none":
        return None
    if "pku" in low or "bare" in low or "unpopulated" in low:
        return "PKU-Market-PCB"
    if "visa" in low or "pcba" in low or "assembled" in low or "populated" in low:
        return "Amazon-VisA"
    if "soldef" in low or "solder" in low:
        return "SolDef_AI"
    if "deeppcb" in low or "deep" in low or "monochrome" in low or "binary" in low:
        return "DeepPCB"
    return None


def parse_pcb_gate(raw_text: str) -> tuple[bool, str | None, str]:
    """Fail-closed parser for the base-VLM PCB domain gate + visual domain classifier."""
    cleaned = " ".join((raw_text or "").strip().splitlines()).strip()
    if not cleaned:
        return False, None, "empty domain-gate response"

    domain: str | None = None
    reason = ""
    if "|" in cleaned:
        parts = [p.strip() for p in cleaned.split("|") if p.strip()]
        upper_head = parts[0].upper()
        rest = parts[1:]
        if rest and rest[0].upper().startswith("DOMAIN:"):
            dom_raw = rest[0].split(":", 1)[1].strip()
            domain = _normalize_domain(dom_raw)
            reason = " | ".join(rest[1:]).strip().rstrip(".")
        else:
            reason = " | ".join(rest).strip().rstrip(".")
    elif ":" in cleaned:
        parts = cleaned.split(":", 2)
        if len(parts) == 3 and parts[0].strip().upper() == "PCB":
            upper_head = f"PCB: {parts[1].strip().upper()}"
            reason = parts[2].strip().rstrip(".")
        else:
            upper_head = cleaned.upper()
    else:
        upper_head = cleaned.upper()

    upper = cleaned.upper()
    is_yes = (
        upper_head.startswith("PCB: YES")
        or upper_head.startswith("PCB:YES")
        or upper_head in ("YES", "YES.")
        or upper.startswith("PCB: YES")
        or upper.startswith("YES ")
        or upper.startswith("YES,")
    )
    is_no = (
        upper_head.startswith("PCB: NO")
        or upper_head.startswith("PCB:NO")
        or upper_head in ("NO", "NO.")
        or upper.startswith("PCB: NO")
        or upper.startswith("NO ")
        or upper.startswith("NO,")
    )

    if is_yes and not is_no:
        return True, domain, reason or "real PCB image detected"
    if is_no:
        return False, None, reason or "image does not show a real PCB"
    return False, None, f"unconfirmed PCB gate response ({cleaned[:80]})"

LOCKED_PROMPTS: dict[str, str] = {
    "T1": "Answer with a single word only: Yes or No.",
    "T2": (
        f"Answer ONLY with a comma-separated list from these exact 21 classes: "
        f"clean, {DEFECT_20_STR}. Do not add explanations."
    ),
    "T3": (
        "Answer ONLY with a comma-separated list of 3x3 grid regions from: "
        "top-left, top-middle, top-right, centre-left, centre, centre-right, "
        "bottom-left, bottom-middle, bottom-right, or none if clean. "
        "Do not add explanations."
    ),
    "T4": (
        "Inspect the PCB image carefully. List each visible defect on a new line "
        "in the format <class_name>: <one-sentence functional impact on the circuit>, "
        f"choosing <class_name> ONLY from: {DEFECT_20_STR}. Only if the board is "
        "completely free of all 20 defects above, reply with the single word: clean."
    ),
}

DEFAULT_DATA_ROOT = Path(
    os.environ.get("TRACEQUERY_MODELS_ROOT", r"E:\Research\Project Vision\PCBDefect-VQA")
)


def _matches_adapter(model_id: str, cfg_path: Path) -> bool:
    """Match a discovered best_adapter/adapter_config.json to a TraceQuery model_id."""
    try:
        meta = json.loads(cfg_path.read_text(encoding="utf-8"))
        base = str(meta.get("base_model_name_or_path", "")).lower()
    except Exception:
        return False
    full_low = str(cfg_path).lower()
    if model_id == "lora_qwen35_2b_seed123":
        return "qwen3.5-2b" in base and "seed123" in full_low
    if model_id == "lora_qwen35_2b":
        return "qwen3.5-2b" in base and "seed123" not in full_low
    if model_id == "lora_qwen3_vl_2b":
        return "qwen3-vl" in base
    if model_id == "lora_internvl3_5_2b":
        return "internvl" in base
    if model_id == "lora_smolvlm2_2_2b":
        return "smolvlm2" in base
    return False


def _resolve_adapter_dir(model_id: str) -> Path | None:
    if model_id not in ADAPTER_REGISTRY:
        return None
    env_override = os.environ.get(f"TRACEQUERY_ADAPTER_{model_id.upper()}")
    if env_override:
        p = Path(env_override)
        if p.exists():
            return p
    kaggle_extracted = Path("/kaggle/working/adapters") / model_id / "best_adapter"
    if (kaggle_extracted / "adapter_config.json").exists():
        return kaggle_extracted
    configured: Path = ADAPTER_REGISTRY[model_id]["adapter_path"]
    if configured.exists():
        return configured
    search_roots = [DEFAULT_DATA_ROOT, Path("/kaggle/input")]
    for root in search_roots:
        if not root.exists():
            continue
        try:
            for dirpath, _, filenames in os.walk(root):
                if "adapter_config.json" in filenames and Path(dirpath).name == "best_adapter":
                    cfg_path = Path(dirpath) / "adapter_config.json"
                    if _matches_adapter(model_id, cfg_path):
                        return Path(dirpath)
        except Exception:
            continue
    return None


def list_available_adapters() -> dict[str, bool]:
    return {mid: (_resolve_adapter_dir(mid) is not None) for mid in ADAPTER_REGISTRY}

ADAPTER_REGISTRY: dict[str, dict[str, Any]] = {
    "lora_qwen35_2b_seed123": {
        "base_model": "Qwen/Qwen3.5-2B",
        "adapter_path": DEFAULT_DATA_ROOT
        / "lora_qwen35_2b_seed123_4ep_holdout_complete"
        / "lora_qwen35_2b_seed123_work"
        / "best_adapter",
        "max_edge": 512,
        "stop_ids": [248046, 248044],
        "single_tile": False,
    },
    "lora_qwen35_2b": {
        "base_model": "Qwen/Qwen3.5-2B",
        "adapter_path": DEFAULT_DATA_ROOT
        / "Paper 1 Final Data"
        / "lora_qwen35_2b_4ep_holdout_complete"
        / "lora_qwen35_2b_work"
        / "best_adapter",
        "max_edge": 512,
        "stop_ids": [248046, 248044],
        "single_tile": False,
    },
    "lora_qwen3_vl_2b": {
        "base_model": "Qwen/Qwen3-VL-2B-Instruct",
        "adapter_path": DEFAULT_DATA_ROOT
        / "lora_qwen3_vl_2b_4ep_holdout_complete"
        / "lora_qwen3_vl_2b_work"
        / "best_adapter",
        "max_edge": 512,
        "stop_ids": [151645, 151643],
        "single_tile": False,
    },
    "lora_internvl3_5_2b": {
        "base_model": "OpenGVLab/InternVL3_5-2B-HF",
        "adapter_path": DEFAULT_DATA_ROOT
        / "lora_internvl3_5_2b_4ep_holdout_complete"
        / "lora_internvl3_5_2b_work"
        / "best_adapter",
        "max_edge": 448,
        "stop_ids": [151645, 151643],
        "single_tile": True,
    },
    "lora_smolvlm2_2_2b": {
        "base_model": "HuggingFaceTB/SmolVLM2-2.2B-Instruct",
        "adapter_path": DEFAULT_DATA_ROOT
        / "lora_smolvlm2_2_2b_4ep_holdout_complete"
        / "lora_smolvlm2_2_2b_work"
        / "best_adapter",
        "max_edge": 384,
        "stop_ids": [49279, 2],
        "single_tile": True,
    },
}


def decode_data_url_to_pil(image_url: str, max_edge: int) -> Any:
    from PIL import Image

    if image_url.startswith("data:image/svg+xml"):
        raise ValueError(
            "Built-in starter chips use vector SVG thumbnails. "
            "Upload a real PNG, JPG, or WebP PCB photo for live GPU LoRA inference, "
            "or switch to Demo Mode."
        )

    if image_url.startswith("data:"):
        header, b64_part = image_url.split(",", 1)
        if ";base64" in header:
            raw = base64.b64decode(b64_part)
            img = Image.open(io.BytesIO(raw)).convert("RGB")
        else:
            raise ValueError(
                "Non-base64 data URL is not supported for live GPU inference. "
                "Upload a PNG, JPG, or WebP image."
            )
    else:
        img = Image.open(image_url).convert("RGB")

    if max(img.size) > max_edge:
        img = img.copy()
        img.thumbnail((max_edge, max_edge), Image.Resampling.BICUBIC)
    return img


class LocalLoraInferenceEngine:
    """Thread-safe lazy loader keeping ONE model+adapter resident for 6 GB VRAM."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._active_id: str | None = None
        self._model: Any = None
        self._processor: Any = None
        self._stop_ids: list[int] = []
        self._max_edge: int = 512
        self._img_cache_key: tuple[str, int] | None = None
        self._img_cache: Any = None
        self._status: dict[str, Any] = {
            "state": "idle",
            "active_model_id": None,
            "loading_model_id": None,
            "detail": "GPU engine idle (will download/load model on first real image).",
            "last_error": None,
        }

    def get_status(self) -> dict[str, Any]:
        snap = dict(self._status)
        torch_mod = sys.modules.get("torch")
        if torch_mod is not None:
            try:
                if torch_mod.cuda.is_available():
                    snap["vram_allocated_mb"] = round(
                        torch_mod.cuda.memory_allocated(0) / (1024 * 1024), 1
                    )
            except Exception:
                pass
        return snap

    def _set_status(
        self,
        state: str,
        detail: str,
        *,
        loading_model_id: str | None = None,
        last_error: str | None = None,
    ) -> None:
        self._status = {
            "state": state,
            "active_model_id": self._active_id,
            "loading_model_id": loading_model_id,
            "detail": detail,
            "last_error": last_error,
        }

    def _unload_current(self) -> None:
        if self._model is not None:
            import gc
            import torch

            _log(f"Unloading previous model '{self._active_id}' to free VRAM…")
            del self._model
            del self._processor
            self._model = None
            self._processor = None
            self._active_id = None
            self._img_cache_key = None
            self._img_cache = None
            gc.collect()
            if torch.cuda.is_available():
                torch.cuda.empty_cache()

    def _input_device(self) -> Any:
        import torch

        if self._model is None:
            return torch.device("cpu")
        if hasattr(self._model, "get_input_embeddings"):
            try:
                emb = self._model.get_input_embeddings()
                if emb is not None and hasattr(emb, "weight"):
                    return emb.weight.device
            except Exception:
                pass
        for param in self._model.parameters():
            if param.device.type == "cuda":
                return param.device
        return next(self._model.parameters()).device

    def _ensure_loaded_locked(self, model_id: str) -> None:
        if self._active_id == model_id and self._model is not None:
            return
        if model_id not in ADAPTER_REGISTRY:
            raise ValueError(f"Unknown model_id '{model_id}'. Expected one of: {sorted(ADAPTER_REGISTRY)}")

        cfg = ADAPTER_REGISTRY[model_id]
        adapter_dir = _resolve_adapter_dir(model_id)
        if adapter_dir is None or not adapter_dir.exists():
            raise FileNotFoundError(
                f"LoRA adapter folder not found for '{model_id}'. "
                f"Attach its Kaggle run output via '+ Add Input' or set TRACEQUERY_ADAPTER_{model_id.upper()}."
            )

        try:
            self._set_status(
                "loading_model",
                f"Importing PyTorch / Transformers / PEFT for {model_id}…",
                loading_model_id=model_id,
            )
            _log(f"Importing PyTorch, Transformers, and PEFT for '{model_id}'…")
            t0 = time.perf_counter()
            import torch
            from peft import PeftModel
            from transformers import AutoModelForImageTextToText, AutoProcessor

            self._unload_current()
            hf_token = os.environ.get("HF_TOKEN") or None
            base_repo = str(cfg["base_model"])

            self._set_status(
                "loading_model",
                f"Loading processor for {base_repo}…",
                loading_model_id=model_id,
            )
            _log(f"Loading processor: {base_repo}")
            processor = AutoProcessor.from_pretrained(base_repo, token=hf_token)
            if cfg["single_tile"]:
                ip = getattr(processor, "image_processor", None)
                if ip is not None:
                    if hasattr(ip, "crop_to_patches"):
                        ip.crop_to_patches = False
                    if hasattr(ip, "max_patches"):
                        ip.max_patches = 1
                    if hasattr(ip, "do_image_splitting"):
                        ip.do_image_splitting = False

            cuda_ok = torch.cuda.is_available()
            total_gib = 0.0
            full_gpu = False
            if cuda_ok:
                total_gib = torch.cuda.get_device_properties(0).total_memory / (1024 ** 3)
                full_gpu = total_gib >= 10.0

            self._set_status(
                "loading_model",
                f"Downloading / loading {base_repo} weights (first run caches ~4.4 GB from Hugging Face)…",
                loading_model_id=model_id,
            )
            if full_gpu:
                _log(
                    f"Downloading / loading base model '{base_repo}' "
                    f"(Full GPU placement, {total_gib:.1f} GiB VRAM detected)…"
                )
                common_kwargs: dict[str, Any] = {
                    "low_cpu_mem_usage": True,
                    "attn_implementation": "sdpa",
                    "use_kernels": False,
                    "device_map": {"": 0},
                    "token": hf_token,
                }
            else:
                _log(
                    f"Downloading / loading base model '{base_repo}' "
                    f"(CUDA={cuda_ok}, total={total_gib:.1f} GiB, max_memory=4.8GiB GPU / 16GiB CPU)…"
                )
                common_kwargs = {
                    "low_cpu_mem_usage": True,
                    "attn_implementation": "sdpa",
                    "use_kernels": False,
                    "device_map": "auto" if cuda_ok else "cpu",
                    "max_memory": {0: "4.8GiB", "cpu": "16GiB"} if cuda_ok else None,
                    "token": hf_token,
                }
            try:
                base_model = AutoModelForImageTextToText.from_pretrained(
                    base_repo,
                    dtype=torch.float16,
                    **common_kwargs,
                )
            except TypeError:
                _log("Retrying from_pretrained with torch_dtype=torch.float16 fallback…")
                fallback_kwargs = dict(common_kwargs)
                fallback_kwargs.pop("use_kernels", None)
                base_model = AutoModelForImageTextToText.from_pretrained(
                    base_repo,
                    torch_dtype=torch.float16,
                    **fallback_kwargs,
                )

            self._set_status(
                "loading_model",
                f"Attaching trained LoRA adapter ({adapter_dir.parent.name})…",
                loading_model_id=model_id,
            )
            _log(f"Attaching LoRA adapter: {adapter_dir}")
            model = PeftModel.from_pretrained(base_model, str(adapter_dir))
            model.eval()

            stop_ids = list(cfg["stop_ids"])
            eos = processor.tokenizer.eos_token_id
            if isinstance(eos, int) and eos not in stop_ids:
                stop_ids.append(eos)

            self._active_id = model_id
            self._model = model
            self._processor = processor
            self._stop_ids = stop_ids
            self._max_edge = int(cfg["max_edge"])

            elapsed = round(time.perf_counter() - t0, 1)
            vram_txt = ""
            if cuda_ok:
                vram_mb = round(torch.cuda.memory_allocated(0) / (1024 * 1024), 1)
                vram_txt = f" · VRAM {vram_mb} MiB"
            _log(f"Model '{model_id}' ready in {elapsed}s{vram_txt}.")
            self._set_status(
                "ready",
                f"Model {model_id} ready{vram_txt}.",
                loading_model_id=None,
            )
        except Exception as exc:
            _log(f"ERROR loading model '{model_id}': {type(exc).__name__}: {exc}")
            self._set_status(
                "error",
                f"Failed to load {model_id}: {exc}",
                loading_model_id=None,
                last_error=f"{type(exc).__name__}: {exc}",
            )
            raise

    def ensure_loaded(self, model_id: str) -> None:
        with self._lock:
            self._ensure_loaded_locked(model_id)

    def _get_cached_image(self, image_url: str, max_edge: int) -> Any:
        digest = hashlib.sha256(image_url.encode("utf-8")).hexdigest()
        key = (digest, max_edge)
        if self._img_cache_key == key and self._img_cache is not None:
            return self._img_cache
        img = decode_data_url_to_pil(image_url, max_edge=max_edge)
        self._img_cache_key = key
        self._img_cache = img
        return img

    def _format_prompt(self, prompt_text: str) -> str:
        messages = [{"role": "user", "content": [{"type": "image"}, {"type": "text", "text": prompt_text}]}]
        tmpl = getattr(self._processor, "chat_template", None) or getattr(
            self._processor.tokenizer, "chat_template", None
        ) or ""
        kwargs: dict[str, Any] = {"tokenize": False, "add_generation_prompt": True}
        if "enable_thinking" in str(tmpl):
            kwargs["enable_thinking"] = False
        try:
            return str(self._processor.apply_chat_template(messages, **kwargs))
        except TypeError:
            kwargs.pop("enable_thinking", None)
            return str(self._processor.apply_chat_template(messages, **kwargs))

    def _generate_tier_locked(self, img: Any, tier: str, max_new_tokens: int) -> tuple[str, int, int]:
        import torch

        t0 = time.perf_counter()
        self._set_status(
            "generating",
            f"Running Tier {tier} on GPU ({self._active_id}, max {max_new_tokens} tok)…",
        )
        prompt_str = self._format_prompt(LOCKED_PROMPTS[tier])
        inputs = self._processor(text=[prompt_str], images=[img], return_tensors="pt")
        device = self._input_device()
        inputs = {k: v.to(device) if torch.is_tensor(v) else v for k, v in inputs.items()}
        in_len = inputs["input_ids"].shape[1]

        with torch.inference_mode():
            out = self._model.generate(
                **inputs,
                max_new_tokens=max_new_tokens,
                do_sample=False,
                eos_token_id=self._stop_ids,
            )
        gen_ids = out[0, in_len:]
        tokens_used = int(gen_ids.shape[0])
        text = str(self._processor.tokenizer.decode(gen_ids, skip_special_tokens=True)).strip()
        latency_ms = max(1, int((time.perf_counter() - t0) * 1000))
        preview = text.replace("\n", " | ")[:90]
        _log(f"Tier {tier} (cap {max_new_tokens}) -> {latency_ms} ms, {tokens_used} tok: {preview}")
        self._set_status("ready", f"Completed Tier {tier} ({latency_ms} ms).")
        return text, latency_ms, tokens_used

    def check_is_pcb(self, model_id: str, image_url: str) -> tuple[bool, str | None, str, int, int]:
        """Run the pretrained base VLM (adapter disabled) as a zero-extra-VRAM PCB domain gate & visual domain router."""
        cfg = ADAPTER_REGISTRY.get(model_id)
        if cfg is None:
            raise ValueError(f"Unknown model_id '{model_id}'. Expected one of: {sorted(ADAPTER_REGISTRY)}")
        max_edge = int(cfg["max_edge"])

        with self._lock:
            img = self._get_cached_image(image_url, max_edge=max_edge)
            self._ensure_loaded_locked(model_id)
            import torch

            t0 = time.perf_counter()
            self._set_status(
                "generating",
                "Checking if image is a real PCB & detecting domain (base-VLM gate)…",
            )
            try:
                prompt_str = self._format_prompt(PCB_GATE_PROMPT)
                inputs = self._processor(text=[prompt_str], images=[img], return_tensors="pt")
                device = self._input_device()
                inputs = {k: v.to(device) if torch.is_tensor(v) else v for k, v in inputs.items()}
                in_len = inputs["input_ids"].shape[1]

                with self._model.disable_adapter(), torch.inference_mode():
                    out = self._model.generate(
                        **inputs,
                        max_new_tokens=48,
                        do_sample=False,
                        eos_token_id=self._stop_ids,
                    )
                gen_ids = out[0, in_len:]
                tokens_used = int(gen_ids.shape[0])
                raw = str(self._processor.tokenizer.decode(gen_ids, skip_special_tokens=True)).strip()
                latency_ms = max(1, int((time.perf_counter() - t0) * 1000))
                is_pcb, domain, reason = parse_pcb_gate(raw)
                preview = raw.replace("\n", " | ")[:120]
                _log(
                    f"Domain Gate -> is_pcb={is_pcb} domain={domain} "
                    f"({latency_ms} ms, {tokens_used} tok): {preview}"
                )
                self._set_status(
                    "ready",
                    (
                        f"Domain gate passed ({domain or 'PCB'}, {latency_ms} ms)."
                        if is_pcb
                        else f"Domain gate rejected non-PCB ({latency_ms} ms)."
                    ),
                )
                return is_pcb, domain, reason, latency_ms, tokens_used
            except Exception as exc:
                _log(f"ERROR running PCB domain gate with '{model_id}': {type(exc).__name__}: {exc}")
                self._set_status(
                    "error",
                    f"PCB domain gate failed: {exc}",
                    last_error=f"{type(exc).__name__}: {exc}",
                )
                raise

    def predict_single_tier(
        self, model_id: str, image_url: str, tier: str, max_new_tokens: int
    ) -> tuple[str, int, int]:
        if tier not in LOCKED_PROMPTS:
            raise ValueError(f"Unknown tier '{tier}'. Expected one of: {sorted(LOCKED_PROMPTS)}")
        # Validate image before paying the cost of loading/downloading a multi-GB base model.
        cfg = ADAPTER_REGISTRY.get(model_id)
        if cfg is None:
            raise ValueError(f"Unknown model_id '{model_id}'. Expected one of: {sorted(ADAPTER_REGISTRY)}")
        max_edge = int(cfg["max_edge"])

        with self._lock:
            img = self._get_cached_image(image_url, max_edge=max_edge)
            self._ensure_loaded_locked(model_id)
            try:
                return self._generate_tier_locked(img, tier, max_new_tokens)
            except Exception as exc:
                _log(f"ERROR generating {tier} with '{model_id}': {type(exc).__name__}: {exc}")
                self._set_status(
                    "error",
                    f"Generation failed on Tier {tier}: {exc}",
                    last_error=f"{type(exc).__name__}: {exc}",
                )
                raise

    def predict_tiers(self, model_id: str, image_url: str, t4_cap: int = 96) -> dict[str, str]:
        return {
            "T1": self.predict_single_tier(model_id, image_url, "T1", 16)[0],
            "T2": self.predict_single_tier(model_id, image_url, "T2", 48)[0],
            "T3": self.predict_single_tier(model_id, image_url, "T3", 48)[0],
            "T4": self.predict_single_tier(model_id, image_url, "T4", t4_cap)[0],
        }
