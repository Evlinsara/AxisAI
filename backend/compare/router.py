import json
import re
import shutil
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import List, Optional

from fastapi import APIRouter, File, Form, HTTPException, Query, Response, UploadFile

from .ai_service import is_ai_configured
from .chat_service import process_chat_turn
from .comparator import run_comparison
from .config import UPLOADS_DIR, settings
from .database import get_db, init_db
from .extractor import extract_document
from .renderer import render_pdf_page_png
from .schemas import (
    ChatRequest,
    ChatResponse,
    CompareRequest,
    ComparisonResponse,
    ConversationCreate,
    ConversationDetail,
    ConversationSummary,
    ConversationUpdate,
    DocumentDetail,
    DocumentMetadata,
    HealthResponse,
    MessageOut,
    SlotType,
    TextBlock,
)

init_db()

router = APIRouter(prefix="/api/compare", tags=["document-compare"])

SLOT_LABELS = {"A": "Original", "B": "Revised", "C": "Latest"}
ALLOWED_EXTENSIONS = {".pdf", ".docx"}


def _safe_filename(original: str) -> str:
    base = Path(original).name
    return re.sub(r"[^A-Za-z0-9._-]", "_", base) or "document"


def _row_to_summary(row) -> ConversationSummary:
    return ConversationSummary(
        id=row["id"],
        title=row["title"],
        ai_consent_granted=bool(row["ai_consent_granted"]),
        document_count=row["document_count"],
        message_count=row["message_count"],
        created_at=row["created_at"],
        updated_at=row["updated_at"],
    )


def _validate_conversation(conversation_id: str) -> None:
    with get_db() as conn:
        row = conn.execute("SELECT id FROM conversations WHERE id = ?", (conversation_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Conversation not found.")


@router.get("/health", response_model=HealthResponse)
def compare_health() -> HealthResponse:
    return HealthResponse(
        status="ok",
        ai_configured=is_ai_configured(),
        ai_model=settings.resolved_model,
        tesseract_available=bool(settings.detect_tesseract()),
        libreoffice_available=bool(settings.detect_libreoffice()),
        max_file_size_mb=settings.MAX_FILE_SIZE_MB,
        max_documents=settings.MAX_DOCUMENTS_PER_CONVERSATION,
    )


@router.get("/conversations", response_model=List[ConversationSummary])
def list_conversations(search: Optional[str] = Query(default=None)) -> List[ConversationSummary]:
    with get_db() as conn:
        query = """
            SELECT
                c.*,
                (SELECT COUNT(*) FROM documents d WHERE d.conversation_id = c.id) AS document_count,
                (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count
            FROM conversations c
        """
        params: tuple = ()
        if search and search.strip():
            query += " WHERE LOWER(c.title) LIKE ?"
            params = (f"%{search.strip().lower()}%",)
        query += " ORDER BY c.updated_at DESC"
        rows = conn.execute(query, params).fetchall()
    return [_row_to_summary(r) for r in rows]


@router.post("/conversations", response_model=ConversationSummary, status_code=201)
def create_conversation(payload: Optional[ConversationCreate] = None) -> ConversationSummary:
    conv_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    title = (payload.title.strip() if payload and payload.title else "") or "New Chat"
    with get_db() as conn:
        conn.execute(
            "INSERT INTO conversations (id, title, ai_consent_granted, created_at, updated_at) VALUES (?, ?, 0, ?, ?)",
            (conv_id, title, now, now),
        )
    return ConversationSummary(
        id=conv_id,
        title=title,
        ai_consent_granted=False,
        document_count=0,
        message_count=0,
        created_at=now,
        updated_at=now,
    )


@router.get("/conversations/{conversation_id}", response_model=ConversationDetail)
def get_conversation(conversation_id: str) -> ConversationDetail:
    with get_db() as conn:
        conv = conn.execute(
            """
            SELECT
                c.*,
                (SELECT COUNT(*) FROM documents d WHERE d.conversation_id = c.id) AS document_count,
                (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count
            FROM conversations c WHERE c.id = ?
            """,
            (conversation_id,),
        ).fetchone()
        if not conv:
            raise HTTPException(status_code=404, detail="Conversation not found.")
        doc_rows = conn.execute(
            "SELECT * FROM documents WHERE conversation_id = ? ORDER BY slot ASC", (conversation_id,)
        ).fetchall()
        msg_rows = conn.execute(
            "SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC", (conversation_id,)
        ).fetchall()
        comp_row = conn.execute(
            "SELECT * FROM comparison_results WHERE conversation_id = ?", (conversation_id,)
        ).fetchone()

    documents: List[DocumentDetail] = []
    for r in doc_rows:
        extracted = json.loads(r["extracted_json"])
        documents.append(
            DocumentDetail(
                id=r["id"],
                conversation_id=r["conversation_id"],
                slot=r["slot"],
                version_label=r["version_label"],
                original_filename=r["original_filename"],
                file_type=r["file_type"],
                file_size=r["file_size"],
                page_count=r["page_count"],
                page_count_reliable=bool(r["page_count_reliable"]),
                extraction_method=r["extraction_method"],
                warnings=json.loads(r["warnings_json"]),
                created_at=r["created_at"],
                updated_at=r["updated_at"],
                blocks=[TextBlock(**b) for b in extracted.get("blocks", [])],
                full_text=extracted.get("full_text", ""),
                html_preview=extracted.get("html_preview"),
            )
        )

    messages = [
        MessageOut(
            id=m["id"],
            conversation_id=m["conversation_id"],
            role=m["role"],
            content=m["content"],
            metadata=json.loads(m["metadata_json"]),
            created_at=m["created_at"],
        )
        for m in msg_rows
    ]
    comparison = ComparisonResponse.model_validate_json(comp_row["result_json"]) if comp_row else None
    return ConversationDetail(
        conversation=_row_to_summary(conv),
        documents=documents,
        messages=messages,
        comparison=comparison,
    )


@router.patch("/conversations/{conversation_id}", response_model=ConversationSummary)
def update_conversation(conversation_id: str, payload: ConversationUpdate) -> ConversationSummary:
    now = datetime.now(timezone.utc).isoformat()
    with get_db() as conn:
        existing = conn.execute("SELECT * FROM conversations WHERE id = ?", (conversation_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Conversation not found.")
        new_title = payload.title.strip() if payload.title is not None else existing["title"]
        new_consent = (
            int(payload.ai_consent_granted)
            if payload.ai_consent_granted is not None
            else existing["ai_consent_granted"]
        )
        conn.execute(
            "UPDATE conversations SET title = ?, ai_consent_granted = ?, updated_at = ? WHERE id = ?",
            (new_title, new_consent, now, conversation_id),
        )
        updated = conn.execute(
            """
            SELECT
                c.*,
                (SELECT COUNT(*) FROM documents d WHERE d.conversation_id = c.id) AS document_count,
                (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count
            FROM conversations c WHERE c.id = ?
            """,
            (conversation_id,),
        ).fetchone()
    return _row_to_summary(updated)


@router.delete("/conversations/{conversation_id}", status_code=204)
def delete_conversation(conversation_id: str) -> None:
    with get_db() as conn:
        existing = conn.execute("SELECT id FROM conversations WHERE id = ?", (conversation_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Conversation not found.")
        conn.execute("DELETE FROM conversations WHERE id = ?", (conversation_id,))
    conv_upload_dir = (UPLOADS_DIR / conversation_id).resolve()
    if conv_upload_dir.exists() and UPLOADS_DIR.resolve() in conv_upload_dir.parents:
        shutil.rmtree(conv_upload_dir, ignore_errors=True)


@router.post("/conversations/{conversation_id}/documents", response_model=DocumentDetail, status_code=201)
async def upload_document(
    conversation_id: str,
    file: UploadFile = File(...),
    slot: Optional[SlotType] = Form(default=None),
) -> DocumentDetail:
    _validate_conversation(conversation_id)
    if not file.filename:
        raise HTTPException(status_code=400, detail="Missing filename.")
    ext = Path(file.filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Only PDF and DOCX files are supported.",
        )
    file_type = ext.lstrip(".")
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="The uploaded file is empty (0 bytes).")
    if len(content) > settings.max_file_size_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds the maximum allowed size of {settings.MAX_FILE_SIZE_MB} MB.",
        )

    with get_db() as conn:
        existing_rows = conn.execute(
            "SELECT id, slot, file_path FROM documents WHERE conversation_id = ?", (conversation_id,)
        ).fetchall()
    existing_by_slot = {r["slot"]: r for r in existing_rows}

    if slot is None:
        for candidate in ("A", "B", "C"):
            if candidate not in existing_by_slot:
                slot = candidate
                break
        if slot is None:
            raise HTTPException(
                status_code=400,
                detail="Maximum of 3 documents per conversation reached. Remove or replace an existing document.",
            )

    conv_dir = (UPLOADS_DIR / conversation_id).resolve()
    conv_dir.mkdir(parents=True, exist_ok=True)
    doc_id = str(uuid.uuid4())
    safe_name = f"{slot}_{doc_id[:8]}_{_safe_filename(file.filename)}"
    target_path = (conv_dir / safe_name).resolve()
    if conv_dir not in target_path.parents:
        raise HTTPException(status_code=400, detail="Invalid file path.")
    target_path.write_bytes(content)

    try:
        extracted = extract_document(target_path, file_type)
    except ValueError as exc:
        target_path.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        target_path.unlink(missing_ok=True)
        raise HTTPException(status_code=500, detail=f"Failed to process document: {exc}") from exc

    now = datetime.now(timezone.utc).isoformat()
    version_label = SLOT_LABELS[slot]
    old_row = existing_by_slot.get(slot)
    if old_row:
        Path(old_row["file_path"]).unlink(missing_ok=True)

    with get_db() as conn:
        if old_row:
            conn.execute("DELETE FROM documents WHERE id = ?", (old_row["id"],))
        conn.execute(
            """
            INSERT INTO documents (
                id, conversation_id, slot, version_label, original_filename,
                stored_filename, file_path, file_type, file_size, page_count,
                page_count_reliable, extraction_method, warnings_json,
                extracted_json, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                doc_id,
                conversation_id,
                slot,
                version_label,
                Path(file.filename).name,
                safe_name,
                str(target_path),
                file_type,
                len(content),
                extracted["page_count"],
                int(extracted["page_count_reliable"]),
                extracted["extraction_method"],
                json.dumps(extracted["warnings"]),
                json.dumps(
                    {
                        "blocks": extracted["blocks"],
                        "full_text": extracted["full_text"],
                        "html_preview": extracted["html_preview"],
                    }
                ),
                now,
                now,
            ),
        )
        conn.execute("DELETE FROM comparison_results WHERE conversation_id = ?", (conversation_id,))
        conn.execute("UPDATE conversations SET updated_at = ? WHERE id = ?", (now, conversation_id))

    return DocumentDetail(
        id=doc_id,
        conversation_id=conversation_id,
        slot=slot,
        version_label=version_label,
        original_filename=Path(file.filename).name,
        file_type=file_type,
        file_size=len(content),
        page_count=extracted["page_count"],
        page_count_reliable=extracted["page_count_reliable"],
        extraction_method=extracted["extraction_method"],
        warnings=extracted["warnings"],
        created_at=now,
        updated_at=now,
        blocks=[TextBlock(**b) for b in extracted["blocks"]],
        full_text=extracted["full_text"],
        html_preview=extracted["html_preview"],
    )


@router.get("/conversations/{conversation_id}/documents/{document_id}/pages/{page_num}")
def get_document_page_image(
    conversation_id: str,
    document_id: str,
    page_num: int,
    zoom: float = Query(default=1.5, ge=0.5, le=3.0),
) -> Response:
    with get_db() as conn:
        r = conn.execute(
            "SELECT file_path, file_type FROM documents WHERE id = ? AND conversation_id = ?",
            (document_id, conversation_id),
        ).fetchone()
    if not r:
        raise HTTPException(status_code=404, detail="Document not found.")
    if r["file_type"] != "pdf":
        raise HTTPException(status_code=400, detail="Page image rendering is only available for PDF files.")
    file_path = Path(r["file_path"])
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Document file is missing from storage.")
    try:
        png_bytes = render_pdf_page_png(file_path, page_num, zoom=zoom)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return Response(content=png_bytes, media_type="image/png")


@router.delete("/conversations/{conversation_id}/documents/{document_id}", status_code=204)
def delete_document(conversation_id: str, document_id: str) -> None:
    with get_db() as conn:
        r = conn.execute(
            "SELECT id, file_path FROM documents WHERE id = ? AND conversation_id = ?",
            (document_id, conversation_id),
        ).fetchone()
        if not r:
            raise HTTPException(status_code=404, detail="Document not found.")
        conn.execute("DELETE FROM documents WHERE id = ?", (document_id,))
        conn.execute("DELETE FROM comparison_results WHERE conversation_id = ?", (conversation_id,))
        conn.execute(
            "UPDATE conversations SET updated_at = ? WHERE id = ?",
            (datetime.now(timezone.utc).isoformat(), conversation_id),
        )
    Path(r["file_path"]).unlink(missing_ok=True)


@router.post("/conversations/{conversation_id}/compare", response_model=ComparisonResponse)
def compare_conversation_documents(
    conversation_id: str,
    payload: CompareRequest = CompareRequest(),
) -> ComparisonResponse:
    with get_db() as conn:
        conv = conn.execute("SELECT id FROM conversations WHERE id = ?", (conversation_id,)).fetchone()
        if not conv:
            raise HTTPException(status_code=404, detail="Conversation not found.")
        doc_rows = conn.execute(
            "SELECT * FROM documents WHERE conversation_id = ? ORDER BY slot ASC", (conversation_id,)
        ).fetchall()

    docs_by_slot = {}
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

    try:
        result = run_comparison(
            conversation_id=conversation_id,
            docs_by_slot=docs_by_slot,
            mode=payload.mode,
            active_pair=payload.active_pair,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    now = datetime.now(timezone.utc).isoformat()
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
                result.mode,
                result.active_pair,
                result.model_dump_json(),
                now,
                now,
            ),
        )
        conn.execute("UPDATE conversations SET updated_at = ? WHERE id = ?", (now, conversation_id))
    return result


@router.post("/conversations/{conversation_id}/chat", response_model=ChatResponse)
async def chat_with_documents(conversation_id: str, payload: ChatRequest) -> ChatResponse:
    try:
        result = await process_chat_turn(
            conversation_id=conversation_id,
            prompt=payload.prompt.strip(),
            use_external_ai=payload.use_external_ai,
            requested_mode=payload.compare_mode,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Chat processing failed: {exc}") from exc
    return ChatResponse(**result)
