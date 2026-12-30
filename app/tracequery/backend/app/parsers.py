"""
Canonical 4-tier parsers, taxonomy, and validation-derived collapse guard rules
for TraceQuery FastAPI backend (aligned with pcbdefect_vqa/eval.py @8f2594e).
"""

from __future__ import annotations

import re
from typing import Optional

CANONICAL_21: list[str] = [
    "clean",
    "bent pin",
    "burnt component",
    "damaged component",
    "defective solder joint",
    "excessive solder",
    "extra component",
    "insufficient solder",
    "melted solder",
    "misaligned component",
    "missing component",
    "missing hole",
    "mousebite",
    "open",
    "pin-hole",
    "short",
    "solder spike",
    "spur",
    "spurious copper",
    "surface contamination",
    "surface scratch",
]
DEFECT_20: list[str] = [c for c in CANONICAL_21 if c != "clean"]
GRID_9: list[str] = [
    "top-left",
    "top-middle",
    "top-right",
    "centre-left",
    "centre",
    "centre-right",
    "bottom-left",
    "bottom-middle",
    "bottom-right",
]
VALID_21 = set(CANONICAL_21)
VALID_20 = set(DEFECT_20)
VALID_GRID = set(GRID_9)
CLEAN_T4_PHRASES = {
    "clean",
    "none",
    "nodefectsvisible",
    "nodefectvisible",
    "nodefects",
    "nodefect",
}

DEFAULT_SYNONYM_MAP: dict[str, str] = {
    "no defect": "clean", "no defects": "clean", "normal": "clean",
    "defect-free": "clean", "good": "clean", "none": "clean",
    "open circuit": "open", "broken trace": "open", "trace break": "open",
    "disconnected trace": "open", "cut trace": "open",
    "short circuit": "short", "solder bridge": "short", "bridging": "short", "trace bridge": "short",
    "mouse bite": "mousebite", "mouse-bite": "mousebite", "edge notch": "mousebite", "nibble": "mousebite",
    "pinhole": "pin-hole", "pin hole": "pin-hole", "void": "pin-hole", "solder void": "pin-hole",
    "copper spur": "spur", "protrusion": "spur", "copper protrusion": "spur",
    "spurious": "spurious copper", "extra copper": "spurious copper",
    "residual copper": "spurious copper", "copper residue": "spurious copper",
    "missing drill": "missing hole", "un-drilled hole": "missing hole",
    "undrilled hole": "missing hole", "absent hole": "missing hole",
    "scratch": "surface scratch", "scratches": "surface scratch", "trace scratch": "surface scratch",
    "contamination": "surface contamination", "dirt": "surface contamination",
    "stain": "surface contamination", "foreign material": "surface contamination",
    "flux residue": "surface contamination",
    "missing": "missing component", "absent component": "missing component",
    "missing ic": "missing component", "missing resistor": "missing component",
    "missing capacitor": "missing component",
    "extra": "extra component", "additional component": "extra component", "foreign component": "extra component",
    "misaligned": "misaligned component", "shifted component": "misaligned component",
    "offset component": "misaligned component", "skewed component": "misaligned component",
    "tombstone": "misaligned component",
    "damaged": "damaged component", "cracked component": "damaged component",
    "broken component": "damaged component", "chipped component": "damaged component",
    "burnt": "burnt component", "burned component": "burnt component",
    "charred component": "burnt component", "scorched component": "burnt component",
    "bent": "bent pin", "bent lead": "bent pin", "deformed pin": "bent pin", "damaged pin": "bent pin",
    "defective solder": "defective solder joint", "bad solder": "defective solder joint",
    "poor solder joint": "defective solder joint", "cold solder": "defective solder joint",
    "cold joint": "defective solder joint",
    "excess solder": "excessive solder", "over-soldered": "excessive solder", "too much solder": "excessive solder",
    "insufficient": "insufficient solder", "starved solder": "insufficient solder",
    "solder starvation": "insufficient solder", "under-soldered": "insufficient solder",
    "melted": "melted solder", "reflow defect": "melted solder",
    "solder splash": "melted solder", "solder ball": "melted solder",
}

CANONICAL_IMPACTS: dict[str, str] = {
    "bent pin": "A mechanically deformed component lead that risks open connections or bridging across adjacent pads.",
    "burnt component": "Thermal or electrical overstress damage causing permanent component failure and potential safety hazard.",
    "damaged component": "Physical cracking, chipping, or fracture impairing electrical specification and long-term reliability.",
    "defective solder joint": "An irregular or non-conforming solder joint exhibiting poor wetting or structural deformation.",
    "excessive solder": "Oversupplied solder fillet increasing the likelihood of bridging to neighbouring conductive paths.",
    "extra component": "An unintended foreign or misplaced part present on the board that can introduce unwanted shorts.",
    "insufficient solder": "Starved solder volume yielding a weak mechanical bond prone to intermittent open circuits.",
    "melted solder": "Reflow deformation or solder pooling threatening adjacent traces and joint integrity.",
    "misaligned component": "Offset or tombstoned placement disrupting pad registration and electrical continuity.",
    "missing component": "An unpopulated component site creating an open functional path in the assembled circuit.",
    "missing hole": "An absent plated through-hole preventing vertical signal routing and lead insertion.",
    "mousebite": "An edge notch along a copper trace that narrows conductor width and elevates resistance.",
    "open": "An unintended break or gap in a copper trace that interrupts electrical continuity along the circuit path.",
    "pin-hole": "A small void within a copper pad or trace that reduces current-carrying cross-section and durability.",
    "short": "An unintended conductive bridge connecting two separate traces or nets and causing circuit faults.",
    "solder spike": "A sharp, pointed projection of solder protruding from the joint that can cause short circuits or arcing.",
    "spur": "An unwanted copper protrusion extending outward from a trace edge, risking an electrical short with neighbouring tracks.",
    "spurious copper": "Residual stray copper left on the substrate after etching that may create parasitic coupling or shorts.",
    "surface contamination": "Foreign residue, stain, or flux deposit promoting corrosion, leakage currents, or solder degradation.",
    "surface scratch": "Abrasive scoring on the solder mask or copper surface exposing tracks to oxidation and wear.",
}

# Validation-derived collapse guard patterns: (source, frozenset(predicted_classes)) -> reason
COLLAPSE_RULES: dict[tuple[str, frozenset[str]], str] = {
    ("PKU-Market-PCB", frozenset({"open"})): "PKU single-label 'open' collapse (validation dominance > 80%).",
    ("PKU-Market-PCB", frozenset({"spur"})): "PKU single-label 'spur' collapse (validation dominance > 85%).",
    (
        "DeepPCB",
        frozenset({"mousebite", "open", "pin-hole", "short", "spur", "spurious copper"}),
    ): "DeepPCB near-constant 6-defect prior flagged by collapse guard.",
}


def strip_think(text: str) -> str:
    s = str(text or "").strip()
    if "</think>" in s:
        s = s.split("</think>", 1)[1].strip()
    return s


def norm_syn(token: str) -> str:
    t = str(token).strip().lower()
    return DEFAULT_SYNONYM_MAP.get(t, t)


def parse_t1(raw: str) -> tuple[bool, Optional[str]]:
    c = re.sub(r"[^a-z]", "", strip_think(raw).lower())
    return (True, c) if c in ("yes", "no") else (False, None)


def parse_t2(raw: str) -> tuple[bool, set[str]]:
    cleaned = strip_think(raw).strip().rstrip(".")
    if not cleaned:
        return False, set()
    parts = [p.strip().lower() for p in cleaned.split(",") if p.strip()]
    if not parts:
        return False, set()
    mapped: set[str] = set()
    for p in parts:
        c = norm_syn(p)
        if c not in VALID_21:
            return False, set()
        mapped.add(c)
    if "clean" in mapped and len(mapped) > 1:
        return False, set()
    return True, mapped


def parse_t3(raw: str) -> tuple[bool, set[str]]:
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
    cells: set[str] = set()
    for p in parts:
        if p not in VALID_GRID:
            return False, set()
        cells.add(p)
    return True, cells


def parse_t4(raw: str) -> tuple[bool, set[str]]:
    cleaned = strip_think(raw).strip()
    if not cleaned:
        return False, set()
    norm_only = re.sub(r"[^a-z]", "", cleaned.lower())
    if norm_only in CLEAN_T4_PHRASES:
        return True, {"clean"}
    lines = [ln.strip() for ln in cleaned.splitlines() if ln.strip()]
    if not lines:
        return False, set()
    found: set[str] = set()
    for ln in lines:
        ln_c = re.sub(r"^[-*•\d\.\)\s]+", "", ln)
        if ":" not in ln_c:
            return False, set()
        cls_raw, desc = ln_c.split(":", 1)
        if not desc.strip():
            return False, set()
        c = norm_syn(cls_raw)
        if c not in VALID_20:
            return False, set()
        found.add(c)
    return (len(found) > 0), found


def sort_row_major(cells: set[str]) -> list[str]:
    return [g for g in GRID_9 if g in cells]


def format_impact_lines(classes: list[str]) -> str:
    if classes == ["clean"]:
        return "clean"
    return "\n".join(
        f"{c}: {CANONICAL_IMPACTS[c]}" for c in classes if c in CANONICAL_IMPACTS
    )
