import re
from typing import Any, Dict, List, Tuple


STOPWORDS = {
    "the", "a", "an", "and", "or", "but", "in", "on", "at", "to", "for", "of",
    "with", "by", "from", "is", "are", "was", "were", "be", "been", "being",
    "this", "that", "these", "those", "it", "its", "as", "what", "which", "who",
    "whom", "whose", "when", "where", "why", "how", "can", "could", "should",
    "would", "do", "does", "did", "have", "has", "had", "will", "shall", "may",
    "about", "into", "between", "all", "only", "give", "me", "tell", "list",
    "show", "find", "please", "document", "documents", "version", "versions",
}


def tokenize(text: str) -> List[str]:
    words = re.findall(r"[a-z0-9]{2,}", text.lower())
    return [w for w in words if w not in STOPWORDS]


def build_chunks(docs_by_slot: Dict[str, Dict[str, Any]], max_chars: int = 900) -> List[Dict[str, Any]]:
    """Group document blocks into retrieval chunks with location metadata."""
    chunks: List[Dict[str, Any]] = []
    for slot in sorted(docs_by_slot.keys()):
        doc = docs_by_slot[slot]
        blocks = doc.get("blocks", [])
        buf: List[str] = []
        buf_len = 0
        start_page = 1
        current_section = None

        for b in blocks:
            text = b["text"]
            if not buf:
                start_page = b.get("page", 1)
                current_section = b.get("section")
            if buf_len + len(text) > max_chars and buf:
                chunks.append(
                    {
                        "slot": slot,
                        "filename": doc["original_filename"],
                        "page": start_page,
                        "section": current_section,
                        "text": "\n".join(buf),
                    }
                )
                buf = [text]
                buf_len = len(text)
                start_page = b.get("page", 1)
                current_section = b.get("section")
            else:
                buf.append(text)
                buf_len += len(text) + 1

        if buf:
            chunks.append(
                {
                    "slot": slot,
                    "filename": doc["original_filename"],
                    "page": start_page,
                    "section": current_section,
                    "text": "\n".join(buf),
                }
            )
    return chunks


def retrieve_relevant_chunks(
    query: str,
    docs_by_slot: Dict[str, Dict[str, Any]],
    top_k: int = 8,
) -> List[Dict[str, Any]]:
    """Retrieve the most relevant chunks across uploaded documents for a query."""
    chunks = build_chunks(docs_by_slot)
    if not chunks:
        return []

    q_tokens = set(tokenize(query))
    q_lower = query.lower()

    # Check if user specifically mentions Document A / B / C
    mentioned_slots = set()
    for slot in ("A", "B", "C"):
        if re.search(rf"\b(document|doc|version)\s+{slot.lower()}\b", q_lower) or re.search(
            rf"\bv{1 if slot == 'A' else 2 if slot == 'B' else 3}\b", q_lower
        ):
            mentioned_slots.add(slot)

    scored: List[Tuple[float, int, Dict[str, Any]]] = []
    for idx, ch in enumerate(chunks):
        c_tokens = tokenize(ch["text"])
        if not c_tokens:
            continue
        c_set = set(c_tokens)
        overlap = len(q_tokens & c_set)
        score = float(overlap)
        if ch["section"] and any(t in ch["section"].lower() for t in q_tokens):
            score += 2.0
        if mentioned_slots and ch["slot"] in mentioned_slots:
            score += 1.5
        # Slight boost for earlier chunks when query is broad (e.g., summarize)
        if not q_tokens:
            score += max(0.0, 1.0 - idx * 0.05)
        scored.append((score, idx, ch))

    scored.sort(key=lambda x: (-x[0], x[1]))
    selected = [item[2] for item in scored[:top_k]]

    # Ensure at least 1 chunk per uploaded document if available
    seen_slots = {c["slot"] for c in selected}
    for slot in sorted(docs_by_slot.keys()):
        if slot not in seen_slots:
            for ch in chunks:
                if ch["slot"] == slot:
                    selected.append(ch)
                    break

    return selected


def extract_key_facts(docs_by_slot: Dict[str, Dict[str, Any]]) -> Dict[str, List[str]]:
    """Deterministic extraction of dates, durations, monetary figures, and sections."""
    date_re = re.compile(
        r"\b(?:\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4}"
        r"|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+\d{4}"
        r"|\d{4}-\d{2}-\d{2}|\d{1,2}/\d{1,2}/\d{2,4})\b",
        re.IGNORECASE,
    )
    duration_re = re.compile(
        r"\b(?:one|two|three|four|five|six|seven|eight|nine|ten|\d+)\s*\(?\d*\)?\s*(?:year|years|month|months|day|days)\b",
        re.IGNORECASE,
    )
    money_re = re.compile(
        r"(?:\$|USD|EUR|GBP|INR|₹|€|£)\s?\d[\d,]*(?:\.\d{2})?(?:\s*(?:million|billion|thousand))?",
        re.IGNORECASE,
    )

    facts: Dict[str, List[str]] = {"dates": [], "durations": [], "financial": [], "headings": []}
    for slot in sorted(docs_by_slot.keys()):
        doc = docs_by_slot[slot]
        for b in doc.get("blocks", []):
            txt = b["text"]
            loc = f"Doc {slot}, p.{b.get('page', 1)}"
            if b.get("kind") == "heading":
                facts["headings"].append(f"{loc}: {txt}")
            for m in date_re.findall(txt):
                facts["dates"].append(f"{loc}: {m}")
            for m in duration_re.findall(txt):
                facts["durations"].append(f"{loc}: {m}")
            for m in money_re.findall(txt):
                facts["financial"].append(f"{loc}: {m}")

    for k in facts:
        # Deduplicate while preserving order
        seen = set()
        deduped = []
        for item in facts[k]:
            if item not in seen:
                seen.add(item)
                deduped.append(item)
        facts[k] = deduped[:25]
    return facts
