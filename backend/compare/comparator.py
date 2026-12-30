import difflib
import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from .schemas import (
    ChangeItem,
    CompareMode,
    ComparisonResponse,
    PairComparisonResult,
    PairComparisonStats,
    SlotType,
)


def _norm_for_match(text: str) -> str:
    return re.sub(r"\s+", " ", text.strip().lower())


def _summarize_word_diff(old_text: str, new_text: str) -> str:
    old_words = old_text.split()
    new_words = new_text.split()
    sm = difflib.SequenceMatcher(None, old_words, new_words, autojunk=False)
    removed_parts: List[str] = []
    added_parts: List[str] = []
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag in ("replace", "delete") and i2 > i1:
            removed_parts.append(" ".join(old_words[i1:i2]))
        if tag in ("replace", "insert") and j2 > j1:
            added_parts.append(" ".join(new_words[j1:j2]))

    if removed_parts and added_parts:
        r_snip = removed_parts[0][:45] + ("..." if len(removed_parts[0]) > 45 else "")
        a_snip = added_parts[0][:45] + ("..." if len(added_parts[0]) > 45 else "")
        return f'Modified "{r_snip}" to "{a_snip}".'
    if added_parts:
        a_snip = added_parts[0][:55] + ("..." if len(added_parts[0]) > 55 else "")
        return f'Updated text with "{a_snip}".'
    if removed_parts:
        r_snip = removed_parts[0][:55] + ("..." if len(removed_parts[0]) > 55 else "")
        return f'Removed "{r_snip}" from paragraph.'
    return "Paragraph text modified."


def _short_snippet(text: str, limit: int = 65) -> str:
    t = text.strip()
    if len(t) <= limit:
        return t
    return t[: limit - 3].rstrip() + "..."


def compare_two_documents(
    source_doc: Dict[str, Any],
    target_doc: Dict[str, Any],
) -> PairComparisonResult:
    """Deterministically compare two extracted documents at the block/paragraph level."""
    s_slot: SlotType = source_doc["slot"]
    t_slot: SlotType = target_doc["slot"]
    pair_key = f"{s_slot}->{t_slot}"

    s_blocks: List[Dict[str, Any]] = source_doc.get("blocks", [])
    t_blocks: List[Dict[str, Any]] = target_doc.get("blocks", [])

    s_norm = [_norm_for_match(b["text"]) for b in s_blocks]
    t_norm = [_norm_for_match(b["text"]) for b in t_blocks]

    sm = difflib.SequenceMatcher(None, s_norm, t_norm, autojunk=False)
    changes: List[ChangeItem] = []
    change_counter = 0

    def next_id() -> str:
        nonlocal change_counter
        change_counter += 1
        return f"{s_slot}{t_slot}_{change_counter}"

    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            continue

        if tag == "insert":
            for j in range(j1, j2):
                tb = t_blocks[j]
                changes.append(
                    ChangeItem(
                        id=next_id(),
                        pair=pair_key,
                        type="addition",
                        source_slot=s_slot,
                        target_slot=t_slot,
                        source_filename=source_doc["original_filename"],
                        target_filename=target_doc["original_filename"],
                        page=tb.get("page", 1),
                        target_page=tb.get("page", 1),
                        section=tb.get("section"),
                        original_text="",
                        revised_text=tb["text"],
                        description=f'Added: "{_short_snippet(tb["text"])}"',
                        source_block_id=None,
                        target_block_id=tb.get("block_id"),
                    )
                )

        elif tag == "delete":
            for i in range(i1, i2):
                sb = s_blocks[i]
                changes.append(
                    ChangeItem(
                        id=next_id(),
                        pair=pair_key,
                        type="deletion",
                        source_slot=s_slot,
                        target_slot=t_slot,
                        source_filename=source_doc["original_filename"],
                        target_filename=target_doc["original_filename"],
                        page=sb.get("page", 1),
                        target_page=None,
                        section=sb.get("section"),
                        original_text=sb["text"],
                        revised_text="",
                        description=f'Removed: "{_short_snippet(sb["text"])}"',
                        source_block_id=sb.get("block_id"),
                        target_block_id=None,
                    )
                )

        elif tag == "replace":
            s_slice = list(range(i1, i2))
            t_slice = list(range(j1, j2))

            # Score all (s_idx, t_idx) pairs by text similarity
            candidates: List[Tuple[float, int, int]] = []
            for si in s_slice:
                for tj in t_slice:
                    ratio = difflib.SequenceMatcher(
                        None, s_norm[si], t_norm[tj], autojunk=False
                    ).ratio()
                    candidates.append((ratio, si, tj))
            candidates.sort(reverse=True, key=lambda x: x[0])

            matched_s = set()
            matched_t = set()
            paired: List[Tuple[int, int]] = []

            for ratio, si, tj in candidates:
                if si in matched_s or tj in matched_t:
                    continue
                if ratio >= 0.35:
                    matched_s.add(si)
                    matched_t.add(tj)
                    paired.append((si, tj))

            # Emit paired modifications in document order
            paired.sort(key=lambda x: (x[0], x[1]))
            for si, tj in paired:
                sb = s_blocks[si]
                tb = t_blocks[tj]
                changes.append(
                    ChangeItem(
                        id=next_id(),
                        pair=pair_key,
                        type="modification",
                        source_slot=s_slot,
                        target_slot=t_slot,
                        source_filename=source_doc["original_filename"],
                        target_filename=target_doc["original_filename"],
                        page=sb.get("page", 1),
                        target_page=tb.get("page", 1),
                        section=tb.get("section") or sb.get("section"),
                        original_text=sb["text"],
                        revised_text=tb["text"],
                        description=_summarize_word_diff(sb["text"], tb["text"]),
                        source_block_id=sb.get("block_id"),
                        target_block_id=tb.get("block_id"),
                    )
                )

            # Unmatched source blocks -> deletions
            for si in s_slice:
                if si not in matched_s:
                    sb = s_blocks[si]
                    changes.append(
                        ChangeItem(
                            id=next_id(),
                            pair=pair_key,
                            type="deletion",
                            source_slot=s_slot,
                            target_slot=t_slot,
                            source_filename=source_doc["original_filename"],
                            target_filename=target_doc["original_filename"],
                            page=sb.get("page", 1),
                            target_page=None,
                            section=sb.get("section"),
                            original_text=sb["text"],
                            revised_text="",
                            description=f'Removed: "{_short_snippet(sb["text"])}"',
                            source_block_id=sb.get("block_id"),
                            target_block_id=None,
                        )
                    )

            # Unmatched target blocks -> additions
            for tj in t_slice:
                if tj not in matched_t:
                    tb = t_blocks[tj]
                    changes.append(
                        ChangeItem(
                            id=next_id(),
                            pair=pair_key,
                            type="addition",
                            source_slot=s_slot,
                            target_slot=t_slot,
                            source_filename=source_doc["original_filename"],
                            target_filename=target_doc["original_filename"],
                            page=tb.get("page", 1),
                            target_page=tb.get("page", 1),
                            section=tb.get("section"),
                            original_text="",
                            revised_text=tb["text"],
                            description=f'Added: "{_short_snippet(tb["text"])}"',
                            source_block_id=None,
                            target_block_id=tb.get("block_id"),
                        )
                    )

    add_count = sum(1 for c in changes if c.type == "addition")
    del_count = sum(1 for c in changes if c.type == "deletion")
    mod_count = sum(1 for c in changes if c.type == "modification")
    total = len(changes)

    if total == 0:
        summary = (
            f"Document {s_slot} ({source_doc['original_filename']}) and "
            f"Document {t_slot} ({target_doc['original_filename']}) have identical extracted text."
        )
    else:
        summary = (
            f"Compared Document {s_slot} to Document {t_slot}: "
            f"{total} total changes ({add_count} additions, {del_count} deletions, {mod_count} modifications)."
        )

    return PairComparisonResult(
        pair=pair_key,
        source_slot=s_slot,
        target_slot=t_slot,
        source_filename=source_doc["original_filename"],
        target_filename=target_doc["original_filename"],
        stats=PairComparisonStats(
            additions=add_count,
            deletions=del_count,
            modifications=mod_count,
            total=total,
        ),
        changes=changes,
        summary=summary,
        identical=(total == 0),
    )


def run_comparison(
    conversation_id: str,
    docs_by_slot: Dict[str, Dict[str, Any]],
    mode: CompareMode = "ALL_THREE",
    active_pair: Optional[str] = None,
) -> ComparisonResponse:
    """Compute requested pairwise or three-way comparisons for a conversation."""
    slots = sorted(docs_by_slot.keys())
    if len(slots) < 2:
        raise ValueError("At least two uploaded documents are required for comparison.")

    available_pairs: List[str] = []
    if "A" in docs_by_slot and "B" in docs_by_slot:
        available_pairs.append("A->B")
    if "B" in docs_by_slot and "C" in docs_by_slot:
        available_pairs.append("B->C")
    if "A" in docs_by_slot and "C" in docs_by_slot:
        available_pairs.append("A->C")

    if not available_pairs:
        raise ValueError("No valid document pairs available for comparison.")

    # Determine which pairs to compute
    pairs_to_compute: List[str] = []
    if mode == "ALL_THREE":
        pairs_to_compute = available_pairs
    else:
        requested_pair = mode.replace("_", "->")
        if requested_pair in available_pairs:
            pairs_to_compute = [requested_pair]
        else:
            raise ValueError(
                f"Comparison mode {mode} requires both documents in {requested_pair} to be uploaded."
            )

    pair_results: Dict[str, PairComparisonResult] = {}
    for pair_key in pairs_to_compute:
        s_slot, t_slot = pair_key.split("->")
        pair_results[pair_key] = compare_two_documents(docs_by_slot[s_slot], docs_by_slot[t_slot])

    resolved_active = active_pair if active_pair in pair_results else pairs_to_compute[0]

    limitations = [
        "Comparison analyzes extracted text blocks; visual formatting, fonts, colors, and embedded images are not compared.",
    ]
    for slot in slots:
        for w in docs_by_slot[slot].get("warnings", []):
            limitations.append(f"Document {slot}: {w}")

    return ComparisonResponse(
        conversation_id=conversation_id,
        mode=mode,
        active_pair=resolved_active,
        available_pairs=available_pairs,
        pairs=pair_results,
        limitations=limitations,
        updated_at=datetime.now(timezone.utc).isoformat(),
    )
