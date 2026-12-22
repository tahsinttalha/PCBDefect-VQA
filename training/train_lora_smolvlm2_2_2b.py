import datetime
import inspect
import json
import logging
import math
import os
import random
import shutil
import time
from pathlib import Path

import numpy as np
from PIL import Image
import torch
import torch.distributed as dist
from torch.nn.parallel import DistributedDataParallel as DDP
from transformers import AutoModelForImageTextToText, AutoProcessor, get_cosine_schedule_with_warmup
from peft import LoraConfig, get_peft_model
from pcbdefect_vqa import load_benchmark

# Silence noisy harmless transformers v5 processor_kwargs deprecation spam
logging.getLogger("transformers.processing_utils").setLevel(logging.ERROR)

MODEL_ID = "HuggingFaceTB/SmolVLM2-2.2B-Instruct"
SHORT_TAG = "smolvlm2_2_2b"
TRUST_REMOTE_CODE = False
# "capped" keeps multi-tiling alive up to 2x2+1 = 5 tiles (avoids 13-tile T4 blowup);
# set SMOL_TILE_MODE="single" in env to force 1 global tile if VRAM or runtime exceeds budget.
TILE_MODE = os.environ.get("SMOL_TILE_MODE", "capped").strip().lower()
WORK_DIR = Path(f"/kaggle/working/lora_{SHORT_TAG}_work")
WORK_DIR.mkdir(parents=True, exist_ok=True)

# EXACT Run 1 / v2 Parity Hyperparameters
SEED = int(os.environ.get("RUN_SEED", "42"))
EPOCHS = int(os.environ.get("LORA_EPOCHS", "4"))
LR = 2e-4
WARMUP_RATIO = 0.05
LORA_R = 16
LORA_ALPHA = 32
LORA_DROPOUT = 0.05
MAX_IMAGE_EDGE = 512
EFFECTIVE_BATCH_SIZE = 8
SMOKE_TEST = os.environ.get("SMOKE_TEST", "0") == "1"

CANONICAL_CLASSES = [
    "clean", "bent pin", "burnt component", "damaged component",
    "defective solder joint", "excessive solder", "extra component",
    "insufficient solder", "melted solder", "misaligned component",
    "missing component", "missing hole", "mousebite", "open",
    "pin-hole", "short", "solder spike", "spur", "spurious copper",
    "surface contamination", "surface scratch",
]
DEFECT_CLASSES = [c for c in CANONICAL_CLASSES if c != "clean"]
DEFECT_20_STR = ", ".join(DEFECT_CLASSES)

# EXACT character-for-character Run 1 LOCKED_PROMPTS
LOCKED_PROMPTS = {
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
# Generate T4 ONCE at 224 tokens and save exact 96-token prefix as well
TIER_MAX_NEW_TOKENS = {"T1": 16, "T2": 48, "T3": 48, "T4": 224}


def is_clean_record(rec):
    return len(rec.get("all_classes", [])) == 0


def format_tier4_target(rec):
    # EXACT Run 1 Tier 4 target extraction directly from rec["qa_pairs"]
    if is_clean_record(rec):
        return "clean"
    raw_t4 = ""
    for qa in rec.get("qa_pairs", []):
        if "Tier 4" in qa.get("tier", ""):
            raw_t4 = qa.get("answer", "").strip()
            break
    lines = []
    for part in raw_t4.split(" | "):
        part = part.strip()
        if not part:
            continue
        if ":" in part:
            cls_name, desc = part.split(":", 1)
            lines.append(f"{cls_name.strip().lower()}: {desc.strip()}")
        else:
            lines.append(part)
    if not lines:
        return "\n".join(
            f"{c.lower()}: Visible {c.lower()} defect impairing board reliability."
            for c in rec.get("all_classes", [])
        )
    return "\n".join(lines)


def build_locked_targets(rec):
    # EXACT Run 1 target builder (preserves row-major affected_regions order!)
    clean = is_clean_record(rec)
    t1 = "No" if clean else "Yes"
    t2 = "clean" if clean else ", ".join(c.strip().lower() for c in rec["all_classes"])
    regions = [r.strip().lower() for r in rec.get("affected_regions", []) if r.strip()]
    t3 = "none" if (clean or not regions) else ", ".join(regions)
    t4 = format_tier4_target(rec)
    return {"T1": t1, "T2": t2, "T3": t3, "T4": t4}


def open_clean_resized_image(benchmark, rec, max_edge=MAX_IMAGE_EDGE):
    # EXACT Run 1 image loader (uses load_clean_image!)
    resolve_fn = benchmark["resolve_image_path"]
    load_fn = benchmark["load_clean_image"]
    sig = inspect.signature(resolve_fn)
    first_param = next(iter(sig.parameters.keys()), "")
    img_path = resolve_fn(rec) if "rec" in first_param else resolve_fn(rec["portable_path"])
    try:
        img = load_fn(img_path)
    except TypeError:
        img = Image.open(img_path).convert("RGB")
    if img.mode != "RGB":
        img = img.convert("RGB")
    if max(img.size) > max_edge:
        img = img.copy()
        img.thumbnail((max_edge, max_edge), Image.Resampling.BICUBIC)
    return img


def configure_smolvlm_tiling(processor, tile_mode=TILE_MODE):
    ip = getattr(processor, "image_processor", None)
    info = {"tile_mode": tile_mode, "do_image_splitting": None, "size": None, "max_image_size": None}
    if ip is None:
        return info

    max_img_sz = getattr(ip, "max_image_size", None)
    tile_edge = max_img_sz.get("longest_edge", 384) if isinstance(max_img_sz, dict) else 384

    if tile_mode == "single":
        if hasattr(ip, "do_image_splitting"):
            ip.do_image_splitting = False
        if isinstance(getattr(ip, "size", None), dict) and "longest_edge" in ip.size:
            ip.size = {"longest_edge": int(tile_edge)}
    elif tile_mode == "capped":
        if hasattr(ip, "do_image_splitting"):
            ip.do_image_splitting = True
        if isinstance(getattr(ip, "size", None), dict) and "longest_edge" in ip.size:
            ip.size = {"longest_edge": min(int(ip.size["longest_edge"]), 2 * int(tile_edge))}
    # tile_mode == "native" leaves defaults untouched

    info["do_image_splitting"] = getattr(ip, "do_image_splitting", None)
    info["size"] = dict(ip.size) if isinstance(getattr(ip, "size", None), dict) else getattr(ip, "size", None)
    info["max_image_size"] = dict(max_img_sz) if isinstance(max_img_sz, dict) else max_img_sz
    return info


def expand_to_4tier_examples(boards):
    examples = []
    for rec in boards:
        targets = build_locked_targets(rec)
        for tier in ("T1", "T2", "T3", "T4"):
            examples.append({
                "record": rec,
                "tier": tier,
                "prompt": LOCKED_PROMPTS[tier],
                "target": targets[tier],
            })
    return examples


def format_prompt_string(processor, prompt_text):
    messages = [{"role": "user", "content": [{"type": "image"}, {"type": "text", "text": prompt_text}]}]
    tmpl_str = getattr(processor, "chat_template", None) or getattr(processor.tokenizer, "chat_template", None) or ""
    kwargs = {"tokenize": False, "add_generation_prompt": True}
    if "enable_thinking" in str(tmpl_str):
        kwargs["enable_thinking"] = False
    try:
        return processor.apply_chat_template(messages, **kwargs)
    except TypeError:
        kwargs.pop("enable_thinking", None)
        return processor.apply_chat_template(messages, **kwargs)


def get_eos_text(tokenizer):
    if tokenizer.eos_token:
        return tokenizer.eos_token
    for cand in ("<end_of_utterance>", "<|im_end|>", "<|endoftext|>", "</s>"):
        tid = tokenizer.convert_tokens_to_ids(cand)
        if isinstance(tid, int) and tid >= 0 and tid != getattr(tokenizer, "unk_token_id", -1):
            return cand
    return ""


def encode_training_example(processor, img, prompt_text, target_text):
    # EXACT Run 1 concatenation + EOS + token-prefix answer-only masking
    prompt_str = format_prompt_string(processor, prompt_text)
    eos = get_eos_text(processor.tokenizer)
    full_str = prompt_str + target_text + eos

    prompt_inputs = processor(text=[prompt_str], images=[img], return_tensors="pt")
    full_inputs = processor(text=[full_str], images=[img], return_tensors="pt")

    prompt_ids = prompt_inputs["input_ids"][0]
    full_ids = full_inputs["input_ids"][0]

    match_len = 0
    limit = min(len(prompt_ids), len(full_ids))
    while match_len < limit and prompt_ids[match_len].item() == full_ids[match_len].item():
        match_len += 1

    labels = full_ids.clone()
    labels[:match_len] = -100
    pad_id = processor.tokenizer.pad_token_id
    if pad_id is not None:
        labels[labels == pad_id] = -100

    assert (labels != -100).sum().item() > 0, "Answer-only mask zeroed out all tokens."
    full_inputs["labels"] = labels.unsqueeze(0)
    return full_inputs


def find_lora_target_modules(model):
    # Adapt SmolVLM2 connector/modality_projection + LLM layers ONLY; freeze SigLIP vision_model
    vision_tokens = ("vision_tower", "vision_model", "visual.blocks", "visual.patch_embed")
    projector_tokens = (
        "connector", "modality_projection", "merger",
        "deepstack_merger", "multi_modal_projector", "mlp1", "projector",
    )
    llm_tokens = ("text_model.layers", "language_model.layers", "model.layers", "llm")

    targets = []
    proj_hits = []
    llm_hits = []
    for name, mod in model.named_modules():
        if not isinstance(mod, torch.nn.Linear):
            continue
        low = name.lower()
        if "lm_head" in low or "embed_tokens" in low:
            continue
        if any(v in low for v in vision_tokens):
            continue
        is_proj = any(p in low for p in projector_tokens)
        is_llm = any(l in low for l in llm_tokens)
        if is_proj or is_llm:
            targets.append(name)
            if is_proj:
                proj_hits.append(name)
            if is_llm:
                llm_hits.append(name)

    for _, p in model.named_parameters():
        p.requires_grad = False
    return sorted(set(targets)), sorted(set(proj_hits)), sorted(set(llm_hits))


def get_stop_ids(tokenizer):
    vocab_lim = len(tokenizer)
    unk_id = getattr(tokenizer, "unk_token_id", -1)
    cands = []
    eos_id = tokenizer.eos_token_id
    if isinstance(eos_id, list):
        cands.extend(eos_id)
    elif isinstance(eos_id, int):
        cands.append(eos_id)
    for tok_str in ("<end_of_utterance>", "<|im_end|>", "<|endoftext|>", "<|end|>", "</s>"):
        tid = tokenizer.convert_tokens_to_ids(tok_str)
        if isinstance(tid, int) and tid != unk_id:
            cands.append(tid)
    out = []
    for x in cands:
        if isinstance(x, int) and 0 <= x < vocab_lim and x not in out:
            out.append(x)
    assert len(out) > 0, "Could not resolve any valid stop token IDs for tokenizer!"
    return out


def load_vlm_safe(model_id, hf_token, trust_remote_code=False):
    kwargs = dict(
        dtype=torch.float16,
        low_cpu_mem_usage=True,
        attn_implementation="sdpa",
        use_kernels=False,
        token=hf_token,
        trust_remote_code=trust_remote_code,
    )
    try:
        return AutoModelForImageTextToText.from_pretrained(model_id, **kwargs)
    except TypeError:
        kwargs.pop("use_kernels", None)
        return AutoModelForImageTextToText.from_pretrained(model_id, **kwargs)


def evaluate_val_loss(raw_model, benchmark, processor, val_examples, rank, world_size, device):
    raw_model.eval()
    local_val = val_examples[rank::world_size]
    loss_sum = 0.0
    count = 0
    with torch.inference_mode():
        for ex in local_val:
            img = open_clean_resized_image(benchmark, ex["record"])
            batch = encode_training_example(processor, img, ex["prompt"], ex["target"])
            batch = {k: v.to(device, non_blocking=True) for k, v in batch.items() if torch.is_tensor(v)}
            with torch.amp.autocast("cuda", dtype=torch.float16):
                out = raw_model(**batch)
            if torch.isfinite(out.loss):
                loss_sum += float(out.loss.detach().item())
                count += 1
            del out, batch
    stats = torch.tensor([loss_sum, float(count)], dtype=torch.float64, device=device)
    if world_size > 1:
        dist.all_reduce(stats, op=dist.ReduceOp.SUM)
    return float(stats[0].item() / max(1.0, stats[1].item()))


def main():
    torch.manual_seed(SEED)
    random.seed(SEED)
    np.random.seed(SEED)

    local_rank = int(os.environ.get("LOCAL_RANK", "0"))
    rank = int(os.environ.get("RANK", "0"))
    world_size = int(os.environ.get("WORLD_SIZE", "1"))

    torch.cuda.set_device(local_rank)
    device = torch.device(f"cuda:{local_rank}")

    if world_size > 1:
        try:
            dist.init_process_group(backend="nccl", timeout=datetime.timedelta(minutes=60), device_id=device)
        except TypeError:
            dist.init_process_group(backend="nccl", timeout=datetime.timedelta(minutes=60))

    t0 = time.time()
    hf_token = os.environ["HF_TOKEN"]

    # Rank 0 pre-caches model & benchmark to prevent multi-process download races
    if rank == 0:
        WORK_DIR.mkdir(parents=True, exist_ok=True)
        (WORK_DIR / "checkpoints").mkdir(parents=True, exist_ok=True)
        print(f"[Rank 0] Pre-caching benchmark & {MODEL_ID} ({world_size} GPUs, TILE_MODE={TILE_MODE})...", flush=True)
        benchmark = load_benchmark(hf_token=hf_token)
        processor = AutoProcessor.from_pretrained(MODEL_ID, token=hf_token, trust_remote_code=TRUST_REMOTE_CODE)
        _ = load_vlm_safe(MODEL_ID, hf_token, TRUST_REMOTE_CODE)
        del _
        torch.cuda.empty_cache()
    if world_size > 1:
        dist.barrier()

    if rank != 0:
        benchmark = load_benchmark(hf_token=hf_token)
        processor = AutoProcessor.from_pretrained(MODEL_ID, token=hf_token, trust_remote_code=TRUST_REMOTE_CODE)

    tiling_info = configure_smolvlm_tiling(processor, TILE_MODE)
    if rank == 0:
        print(f"[Rank 0] Tiling config: {tiling_info}", flush=True)

    train_boards = [r for r in benchmark["splits"]["train_full"] if not r.get("eval_exclude", False)]
    val_boards = [r for r in benchmark["splits"]["val"] if not r.get("eval_exclude", False)]
    test_boards = [r for r in benchmark["splits"]["test"] if not r.get("eval_exclude", False)]

    train_groups = {r["split_group_id"] for r in train_boards}
    val_groups = {r["split_group_id"] for r in val_boards}
    test_groups = {r["split_group_id"] for r in test_boards}
    assert train_groups.isdisjoint(test_groups), "Group overlap between train_full and test!"
    assert val_groups.isdisjoint(test_groups), "Group overlap between val and test!"

    if SMOKE_TEST:
        train_boards = train_boards[:16]
        val_boards = val_boards[:8]
        test_boards = test_boards[:8]

    base_train_examples = expand_to_4tier_examples(train_boards)
    val_examples = expand_to_4tier_examples(val_boards)

    if rank == 0:
        sample_def = next(ex for ex in base_train_examples if ex["tier"] == "T4" and ex["target"] != "clean")
        sample_img = open_clean_resized_image(benchmark, sample_def["record"])
        sample_enc = encode_training_example(processor, sample_img, sample_def["prompt"], sample_def["target"])
        pv_shape = tuple(sample_enc["pixel_values"].shape) if "pixel_values" in sample_enc else None
        ids_shape = tuple(sample_enc["input_ids"].shape)
        n_ans_tok = int((sample_enc["labels"] != -100).sum().item())
        print(f"[Rank 0] Sample img={sample_img.size} | pixel_values={pv_shape} | input_ids={ids_shape} | ans_tokens={n_ans_tok}", flush=True)
        print(f"[Rank 0] Verified T4 target sample: {sample_def['target'][:120]}...", flush=True)
        print(f"[Rank 0] EOS token={processor.tokenizer.eos_token!r} | pad_id={processor.tokenizer.pad_token_id}", flush=True)
        del sample_enc

    grad_accum = max(1, EFFECTIVE_BATCH_SIZE // world_size)
    usable_train_len = (len(base_train_examples) // world_size) * world_size
    steps_per_rank_per_epoch = usable_train_len // world_size
    opt_steps_per_epoch = math.ceil(steps_per_rank_per_epoch / grad_accum)
    total_opt_steps = EPOCHS * opt_steps_per_epoch

    if rank == 0:
        print(
            f"[{SHORT_TAG}] SMOKE={SMOKE_TEST} | SEED={SEED} | Epochs={EPOCHS} | "
            f"Train QA={usable_train_len} | Val QA={len(val_examples)} | Test={len(test_boards)} | "
            f"OptSteps={total_opt_steps} | EffBatch={grad_accum * world_size}",
            flush=True,
        )

    model = load_vlm_safe(MODEL_ID, hf_token, TRUST_REMOTE_CODE)
    model.config.use_cache = False
    if hasattr(model.config, "text_config"):
        model.config.text_config.use_cache = False

    target_modules, proj_hits, llm_hits = find_lora_target_modules(model)
    assert len(proj_hits) > 0, "No connector/projector modules matched for SmolVLM2!"
    assert len(llm_hits) > 0, "No LLM decoder layers matched for SmolVLM2!"

    lora_cfg = LoraConfig(
        r=LORA_R, lora_alpha=LORA_ALPHA, lora_dropout=LORA_DROPOUT,
        bias="none", target_modules=target_modules, task_type="CAUSAL_LM",
    )
    model = get_peft_model(model, lora_cfg)

    trainable_names = []
    for name, param in model.named_parameters():
        if param.requires_grad:
            param.data = param.data.float()  # EXACT Run 1 fp32 LoRA master weights
            trainable_names.append(name)

    assert len(trainable_names) > 0, "No trainable LoRA params!"
    assert not any(
        any(v in n.lower() for v in ("vision_model", "vision_tower", "visual.blocks", "visual.patch_embed"))
        for n in trainable_names
    ), "Vision encoder leaked into trainable params!"

    model.gradient_checkpointing_enable(gradient_checkpointing_kwargs={"use_reentrant": False})
    model.enable_input_require_grads()
    model.to(device)

    total_p = sum(p.numel() for p in model.parameters())
    train_p = sum(p.numel() for p in model.parameters() if p.requires_grad)
    if rank == 0:
        print(
            f"[Rank 0] LoRA verified: {train_p:,} / {total_p:,} trainable ({100.0 * train_p / total_p:.2f}%) | "
            f"{len(target_modules)} modules ({len(proj_hits)} connector, {len(llm_hits)} LLM) | Vision frozen: True",
            flush=True,
        )
        print(f"[Rank 0] Connector modules matched: {proj_hits}", flush=True)

    ddp_model = DDP(model, device_ids=[local_rank], output_device=local_rank, find_unused_parameters=False) if world_size > 1 else model

    trainable_params = [p for p in ddp_model.parameters() if p.requires_grad]
    optimizer = torch.optim.AdamW(trainable_params, lr=LR, weight_decay=0.01)
    scheduler = get_cosine_schedule_with_warmup(
        optimizer,
        num_warmup_steps=max(1, int(WARMUP_RATIO * total_opt_steps)),
        num_training_steps=total_opt_steps,
    )
    scaler = torch.amp.GradScaler("cuda", init_scale=1024.0)

    torch.cuda.reset_peak_memory_stats(device)
    epoch_summaries = []
    global_opt_step = 0
    best_val_loss = float("inf")
    best_epoch = -1
    best_lora_cpu = None
    nan_skips_total = 0
    timing_t0 = time.time()
    timed_examples = 0

    for epoch in range(1, EPOCHS + 1):
        ep_t0 = time.time()
        epoch_examples = list(base_train_examples)
        random.Random(SEED + epoch).shuffle(epoch_examples)
        local_examples = epoch_examples[:usable_train_len][rank::world_size]
        num_local_steps = len(local_examples)

        ddp_model.train()
        optimizer.zero_grad(set_to_none=True)
        ep_loss_sum = 0.0
        ep_loss_count = 0
        window_loss_sum = 0.0
        window_steps = 0

        for step_idx, ex in enumerate(local_examples, start=1):
            img = open_clean_resized_image(benchmark, ex["record"])
            batch = encode_training_example(processor, img, ex["prompt"], ex["target"])
            batch = {k: v.to(device, non_blocking=True) for k, v in batch.items() if torch.is_tensor(v)}

            is_sync_step = (step_idx % grad_accum == 0) or (step_idx == num_local_steps)
            sync_ctx = ddp_model.no_sync() if (world_size > 1 and not is_sync_step) else torch.enable_grad()

            with sync_ctx:
                with torch.amp.autocast("cuda", dtype=torch.float16):
                    outputs = ddp_model(**batch)
                    loss = outputs.loss / grad_accum
                scaler.scale(loss).backward()

            step_loss = float(loss.detach().item()) * grad_accum
            if math.isfinite(step_loss):
                ep_loss_sum += step_loss
                ep_loss_count += 1
                window_loss_sum += step_loss
                window_steps += 1
            timed_examples += 1
            del outputs, loss, batch

            if is_sync_step:
                scaler.unscale_(optimizer)
                torch.nn.utils.clip_grad_norm_(trainable_params, max_norm=1.0)
                old_scale = scaler.get_scale()
                scaler.step(optimizer)
                scaler.update()
                if scaler.get_scale() >= old_scale:
                    scheduler.step()
                else:
                    nan_skips_total += 1
                optimizer.zero_grad(set_to_none=True)
                global_opt_step += 1

                if global_opt_step == 1 or global_opt_step % 100 == 0 or step_idx == num_local_steps:
                    if rank == 0:
                        peak_gb = torch.cuda.max_memory_allocated(device) / (1024 ** 3)
                        avg_win = window_loss_sum / max(1, window_steps)
                        sec_per_ex = (time.time() - timing_t0) / max(1, timed_examples)
                        print(
                            f"[Ep {epoch}/{EPOCHS} | Opt {global_opt_step:04d}/{total_opt_steps:04d}] "
                            f"TrainLoss={avg_win:.4f} | LR={scheduler.get_last_lr()[0]:.2e} | "
                            f"Peak={peak_gb:.2f} GB | {sec_per_ex:.2f}s/ex | Skips={nan_skips_total} | "
                            f"Elapsed={(time.time()-t0)/60:.1f}m",
                            flush=True,
                        )
                    window_loss_sum = 0.0
                    window_steps = 0

        if SMOKE_TEST and rank == 0:
            sec_per_ex = (time.time() - timing_t0) / max(1, timed_examples)
            est_h = ((15252.0 / world_size) * sec_per_ex * 4.0) / 3600.0
            print(f"[SMOKE ESTIMATE] {sec_per_ex:.2f}s/ex -> full 4-epoch train ~= {est_h:.2f} h (Kaggle cap: 12 h)", flush=True)

        train_stats = torch.tensor([ep_loss_sum, float(ep_loss_count)], dtype=torch.float64, device=device)
        if world_size > 1:
            dist.all_reduce(train_stats, op=dist.ReduceOp.SUM)
        mean_train_loss = float(train_stats[0].item() / max(1.0, train_stats[1].item()))

        raw_mod = ddp_model.module if hasattr(ddp_model, "module") else ddp_model
        val_t0 = time.time()
        val_loss = evaluate_val_loss(raw_mod, benchmark, processor, val_examples, rank, world_size, device)
        val_sec = time.time() - val_t0
        ep_min = (time.time() - ep_t0) / 60.0

        is_best = val_loss < best_val_loss
        if is_best:
            best_val_loss = val_loss
            best_epoch = epoch
            best_lora_cpu = {k: v.detach().cpu().clone() for k, v in raw_mod.named_parameters() if v.requires_grad}

        if rank == 0:
            ckpt_dir = WORK_DIR / "checkpoints" / f"epoch_{epoch}"
            raw_mod.save_pretrained(ckpt_dir)
            if is_best:
                best_dir = WORK_DIR / "best_adapter"
                if best_dir.exists():
                    shutil.rmtree(best_dir)
                raw_mod.save_pretrained(best_dir)
                processor.save_pretrained(best_dir)
            epoch_summaries.append({
                "epoch": epoch, "mean_train_loss": round(mean_train_loss, 4),
                "val_loss": round(val_loss, 4), "is_best": is_best,
                "epoch_minutes": round(ep_min, 2), "val_seconds": round(val_sec, 1),
            })
            print(f"=== EPOCH {epoch}/{EPOCHS} DONE ({ep_min:.1f}m) | TrainLoss={mean_train_loss:.4f} | ValLoss={val_loss:.4f} | Best={'YES' if is_best else 'no'} (BestEp={best_epoch}) ===", flush=True)

        if world_size > 1:
            dist.barrier()

    train_peak_gb = torch.cuda.max_memory_allocated(device) / (1024 ** 3)
    all_train_peaks = [None for _ in range(world_size)]
    if world_size > 1:
        dist.all_gather_object(all_train_peaks, round(train_peak_gb, 3))
    else:
        all_train_peaks[0] = round(train_peak_gb, 3)

    # Restore best epoch in-place & RE-ENABLE KV cache (use_cache=True) for Run 1-parity eval!
    raw_model = ddp_model.module if hasattr(ddp_model, "module") else ddp_model
    with torch.no_grad():
        for name, param in raw_model.named_parameters():
            if param.requires_grad and name in best_lora_cpu:
                param.copy_(best_lora_cpu[name].to(device=param.device, dtype=param.dtype))
    del best_lora_cpu

    raw_model.gradient_checkpointing_disable()
    raw_model.config.use_cache = True
    if hasattr(raw_model.config, "text_config"):
        raw_model.config.text_config.use_cache = True
    raw_model.eval()
    torch.cuda.empty_cache()
    torch.cuda.reset_peak_memory_stats(device)

    stop_token_ids = get_stop_ids(processor.tokenizer)
    pad_id = processor.tokenizer.pad_token_id
    safe_pad_id = pad_id if isinstance(pad_id, int) and pad_id >= 0 else stop_token_ids[-1]
    if rank == 0:
        stop_strs = [processor.tokenizer.decode([tid]) for tid in stop_token_ids]
        print(f"[Rank 0] Restored Best Epoch {best_epoch} (ValLoss={best_val_loss:.4f}). Stop IDs={stop_token_ids} ({stop_strs})", flush=True)

    local_test_boards = test_boards[rank::world_size]
    local_preds = []
    gen_t0 = time.time()

    with torch.inference_mode():
        for idx, rec in enumerate(local_test_boards, start=1):
            img = open_clean_resized_image(benchmark, rec)
            preds_96 = {}
            t4_224 = ""
            for tier in ("T1", "T2", "T3", "T4"):
                prompt_str = format_prompt_string(processor, LOCKED_PROMPTS[tier])
                gen_inputs = processor(text=[prompt_str], images=[img], return_tensors="pt")
                gen_inputs = {k: v.to(device) for k, v in gen_inputs.items() if torch.is_tensor(v)}
                in_len = gen_inputs["input_ids"].shape[1]
                with torch.amp.autocast("cuda", dtype=torch.float16):
                    out_ids = raw_model.generate(
                        **gen_inputs,
                        max_new_tokens=TIER_MAX_NEW_TOKENS[tier],
                        do_sample=False,
                        eos_token_id=stop_token_ids,
                        pad_token_id=safe_pad_id,
                    )
                new_ids = out_ids[0, in_len:]
                if tier == "T4":
                    t4_224 = processor.tokenizer.decode(new_ids, skip_special_tokens=True).strip()
                    preds_96["T4"] = processor.tokenizer.decode(new_ids[:96], skip_special_tokens=True).strip()
                else:
                    preds_96[tier] = processor.tokenizer.decode(new_ids, skip_special_tokens=True).strip()
                del gen_inputs, out_ids

            local_preds.append({
                "portable_path": rec["portable_path"],
                "source_dataset": rec["source_dataset"],
                "split_group_id": rec.get("split_group_id"),
                "targets": build_locked_targets(rec),
                "preds": preds_96,
                "pred_t4_224": t4_224,
            })
            if rank == 0 and (idx % 50 == 0 or idx == len(local_test_boards)):
                print(f"[Rank 0 Eval] {idx}/{len(local_test_boards)} local boards done ({(time.time()-gen_t0)/60:.1f}m)", flush=True)

    eval_peak_gb = torch.cuda.max_memory_allocated(device) / (1024 ** 3)
    all_eval_peaks = [None for _ in range(world_size)]
    gathered_preds = [None for _ in range(world_size)]
    if world_size > 1:
        dist.all_gather_object(all_eval_peaks, round(eval_peak_gb, 3))
        dist.all_gather_object(gathered_preds, local_preds)
    else:
        all_eval_peaks[0] = round(eval_peak_gb, 3)
        gathered_preds[0] = local_preds

    if rank == 0:
        merged_map = {item["portable_path"]: item for shard in gathered_preds for item in shard}
        ordered_preds = [merged_map[r["portable_path"]] for r in test_boards]
        assert len(ordered_preds) == len(test_boards), "Mismatch in gathered test predictions!"

        tag_suffix = "smoke" if SMOKE_TEST else "test543"
        out_json = WORK_DIR / f"preds_lora_{SHORT_TAG}_{tag_suffix}.json"
        out_json.write_text(json.dumps(ordered_preds, indent=2))

        manifest = {
            "model_id": MODEL_ID,
            "short_tag": SHORT_TAG,
            "smoke_test": SMOKE_TEST,
            "parity_protocol": "Exact Run 1 LOCKED_PROMPTS + qa_pairs T4 + load_clean_image + row-major T3 + fp32 LoRA + no_sync + use_cache eval",
            "seed": SEED,
            "epochs": EPOCHS,
            "best_epoch": best_epoch,
            "best_val_loss": round(best_val_loss, 4),
            "tiling_config": tiling_info,
            "lora_config": {
                "r": LORA_R, "alpha": LORA_ALPHA, "dropout": LORA_DROPOUT, "lr": LR,
                "effective_batch_size": grad_accum * world_size, "max_image_edge": MAX_IMAGE_EDGE,
                "vision_encoder_frozen": True,
                "n_target_modules": len(target_modules),
                "n_connector_modules": len(proj_hits),
                "n_llm_modules": len(llm_hits),
                "trainable_params": train_p, "total_params": total_p,
                "trainable_pct": round(100.0 * train_p / total_p, 4),
                "disable_multi_tile": (TILE_MODE == "single"),
            },
            "stop_token_ids": stop_token_ids,
            "nan_overflow_skips": nan_skips_total,
            "train_peak_vram_gb_by_gpu": {str(i): all_train_peaks[i] for i in range(world_size)},
            "eval_peak_vram_gb_by_gpu": {str(i): all_eval_peaks[i] for i in range(world_size)},
            "total_elapsed_minutes": round((time.time() - t0) / 60.0, 2),
            "epoch_summaries": epoch_summaries,
        }
        (WORK_DIR / f"lora_{SHORT_TAG}_manifest.json").write_text(json.dumps(manifest, indent=2, default=str))
        print(f"\n[Rank 0] DONE! BestEp={best_epoch} (ValLoss={best_val_loss:.4f}) | Saved {out_json} ({len(ordered_preds)} boards)", flush=True)

    if world_size > 1:
        dist.barrier()
        dist.destroy_process_group()


if __name__ == "__main__":
    main()
