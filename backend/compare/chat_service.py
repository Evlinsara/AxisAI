import json
import re
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from .database import get_db
from .schemas import CompareMode, ComparisonResponse, MessageOut
from .ai_service import (
    generate_ai_response,
    generate_deterministic_response,
    is_ai_configured,
)
from .comparator import run_comparison


COMPARE_KEYWORDS = (
    "compare", "comparison", "difference", "differences", "diff", "changed",
    "changes", "addition", "additions", "deletion", "deletions", "deleted",
    "removed", "modified", "modification", "modifications", "evolve", "evolved",
    "vs", "versus",
)


def detect_intent_and_mode(prompt: str, available_slots: List[str]) -> Tuple[str, Optional[CompareMode]]:
    p = prompt.lower()
    is_compare = any(re.search(rf"\b{kw}\b", p) for kw in COMPARE_KEYWORDS)
    if not is_compare:
        return "qa", None

    if len(available_slots) < 2:
        return "compare", None

    has_a = "A" in available_slots
    has_b = "B" in available_slots
    has_c = "C" in available_slots

    if ("all three" in p or "3 versions" in p or "three versions" in p) and has_a and has_b and has_c:
        return "compare", "ALL_THREE"
    if re.search(r"\b(a|v1)\b.*\b(c|v3)\b", p) and "b" not in p and "v2" not in p and has_a and has_c:
        return "compare", "A_C"
    if re.search(r"\b(b|v2)\b.*\b(c|v3)\b", p) and "a" not in p and "v1" not in p and has_b and has_c:
        return "compare", "B_C"
    if re.search(r"\b(a|v1)\b.*\b(b|v2)\b", p) and has_a and has_b:
        return "compare", "A_B"

    if has_a and has_b and has_c:
        return "compare", "ALL_THREE"
    if has_a and has_b:
        return "compare", "A_B"
    if has_b and has_c:
        return "compare", "B_C"
    if has_a and has_c:
        return "compare", "A_C"
    return "compare", None


def make_auto_title(prompt: str) -> str:
    cleaned = re.sub(r"\s+", " ", prompt).strip()
    if len(cleaned) <= 42:
        return cleaned
    return cleaned[:39].rstrip() + "..."


def _load_conversation_state(conversation_id: str) -> Dict[str, Any]:
    with get_db() as conn:
        conv = conn.execute(
            "SELECT * FROM conversations WHERE id = ?", (conversation_id,)
        ).fetchone()
        if not conv:
            raise KeyError("Conversation not found.")

        doc_rows = conn.execute(
            "SELECT * FROM documents WHERE conversation_id = ? ORDER BY slot ASC",
            (conversation_id,),
        ).fetchall()

        msg_rows = conn.execute(
            "SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC",
            (conversation_id,),
        ).fetchall()

        comp_row = conn.execute(
            "SELECT * FROM comparison_results WHERE conversation_id = ?",
            (conversation_id,),
        ).fetchone()

    docs_by_slot: Dict[str, Dict[str, Any]] = {}
    for r in doc_rows:
        extracted = json.loads(r["extracted_json"])
        docs_by_slot[r["slot"]] = {
            "id": r["id"],
            "slot": r["slot"],
            "version_label": r["version_label"],
            "original_filename": r["original_filename"],
            "file_type": r["file_type"],
            "page_count": r["page_count"],
            "page_count_reliable": bool(r["page_count_reliable"]),
            "warnings": json.loads(r["warnings_json"]),
            "blocks": extracted.get("blocks", []),
            "full_text": extracted.get("full_text", ""),
        }

    history = [{"role": m["role"], "content": m["content"]} for m in msg_rows]
    existing_comp = (
        ComparisonResponse.model_validate_json(comp_row["result_json"]) if comp_row else None
    )

    return {
        "conversation": dict(conv),
        "docs_by_slot": docs_by_slot,
        "history": history,
        "comparison": existing_comp,
    }


async def process_chat_turn(
    conversation_id: str,
    prompt: str,
    use_external_ai: bool = True,
    requested_mode: Optional[CompareMode] = None,
) -> Dict[str, Any]:
    state = _load_conversation_state(conversation_id)
    docs_by_slot = state["docs_by_slot"]
    available_slots = sorted(docs_by_slot.keys())
    now = datetime.now(timezone.utc).isoformat()

    user_msg_id = str(uuid.uuid4())
    user_msg = MessageOut(
        id=user_msg_id,
        conversation_id=conversation_id,
        role="user",
        content=prompt,
        metadata={},
        created_at=now,
    )

    # Save user message immediately so it persists even if downstream fails
    new_title = state["conversation"]["title"]
    if new_title == "New Chat":
        new_title = make_auto_title(prompt)

    with get_db() as conn:
        conn.execute(
            "INSERT INTO messages (id, conversation_id, role, content, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            (user_msg_id, conversation_id, "user", prompt, "{}", now),
        )
        conn.execute(
            "UPDATE conversations SET title = ?, updated_at = ? WHERE id = ?",
            (new_title, now, conversation_id),
        )

    intent, inferred_mode = detect_intent_and_mode(prompt, available_slots)
    active_comp = state["comparison"]
    comparison_updated = False

    # Run comparison only if requested or comparison intent with >= 2 docs
    effective_mode = requested_mode or inferred_mode
    if effective_mode and len(available_slots) >= 2:
        active_comp = run_comparison(conversation_id, docs_by_slot, mode=effective_mode)
        comparison_updated = True
        with get_db() as conn:
            conn.execute(
                """
                INSERT INTO comparison_results (id, conversation_id, mode, active_pair, result_json, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(conversation_id) DO UPDATE SET
                    mode = excluded.mode,
                    active_pair = excluded.active_pair,
                    result_json = excluded.result_json,
                    updated_at = excluded.updated_at
                """,
                (
                    str(uuid.uuid4()),
                    conversation_id,
                    active_comp.mode,
                    active_comp.active_pair,
                    active_comp.model_dump_json(),
                    now,
                    now,
                ),
            )

    # Generate response (AI if configured & consented, otherwise deterministic fallback)
    ai_meta: Dict[str, Any] = {}
    if use_external_ai and is_ai_configured() and bool(state["conversation"]["ai_consent_granted"]) and docs_by_slot:
        try:
            res = await generate_ai_response(prompt, docs_by_slot, state["history"], active_comp)
            assistant_text = res["content"]
            ai_meta = {"mode": res["mode"], "model": res["model"]}
        except Exception as exc:
            det = generate_deterministic_response(prompt, intent, docs_by_slot, active_comp)
            assistant_text = (
                f"> **External AI Notice:** {exc}\n\n"
                f"{det['content']}"
            )
            ai_meta = {"mode": "deterministic_fallback", "error": str(exc)}
    else:
        det = generate_deterministic_response(prompt, intent, docs_by_slot, active_comp)
        assistant_text = det["content"]
        ai_meta = {"mode": det["mode"], "model": det["model"]}

    reply_time = datetime.now(timezone.utc).isoformat()
    assistant_msg_id = str(uuid.uuid4())
    assistant_msg = MessageOut(
        id=assistant_msg_id,
        conversation_id=conversation_id,
        role="assistant",
        content=assistant_text,
        metadata=ai_meta,
        created_at=reply_time,
    )

    with get_db() as conn:
        conn.execute(
            "INSERT INTO messages (id, conversation_id, role, content, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            (
                assistant_msg_id,
                conversation_id,
                "assistant",
                assistant_text,
                json.dumps(ai_meta),
                reply_time,
            ),
        )
        conn.execute(
            "UPDATE conversations SET updated_at = ? WHERE id = ?",
            (reply_time, conversation_id),
        )

    return {
        "conversation_id": conversation_id,
        "conversation_title": new_title,
        "user_message": user_msg,
        "assistant_message": assistant_msg,
        "comparison_updated": comparison_updated,
        "comparison": active_comp if comparison_updated else None,
    }
