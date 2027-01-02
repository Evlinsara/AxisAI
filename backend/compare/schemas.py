from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field

SlotType = Literal["A", "B", "C"]
ChangeType = Literal["addition", "deletion", "modification"]
CompareMode = Literal["A_B", "B_C", "A_C", "ALL_THREE"]


class ConversationCreate(BaseModel):
    title: Optional[str] = Field(default=None, max_length=120)


class ConversationUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=120)
    ai_consent_granted: Optional[bool] = None


class ConversationSummary(BaseModel):
    id: str
    title: str
    ai_consent_granted: bool
    document_count: int
    message_count: int
    created_at: str
    updated_at: str


class TextBlock(BaseModel):
    block_id: str
    text: str
    page: int
    section: Optional[str] = None
    paragraph_index: int
    bbox: Optional[List[float]] = None
    kind: Literal["heading", "paragraph", "table_row", "list_item"] = "paragraph"


class DocumentMetadata(BaseModel):
    id: str
    conversation_id: str
    slot: SlotType
    version_label: str
    original_filename: str
    file_type: Literal["pdf", "docx"]
    file_size: int
    page_count: Optional[int] = None
    page_count_reliable: bool = True
    extraction_method: str
    warnings: List[str] = []
    created_at: str
    updated_at: str


class DocumentDetail(DocumentMetadata):
    blocks: List[TextBlock] = []
    full_text: str = ""
    html_preview: Optional[str] = None


class ChangeItem(BaseModel):
    id: str
    pair: str
    type: ChangeType
    source_slot: SlotType
    target_slot: SlotType
    source_filename: str
    target_filename: str
    page: int
    target_page: Optional[int] = None
    section: Optional[str] = None
    original_text: str = ""
    revised_text: str = ""
    description: str
    source_block_id: Optional[str] = None
    target_block_id: Optional[str] = None


class PairComparisonStats(BaseModel):
    additions: int = 0
    deletions: int = 0
    modifications: int = 0
    total: int = 0


class PairComparisonResult(BaseModel):
    pair: str
    source_slot: SlotType
    target_slot: SlotType
    source_filename: str
    target_filename: str
    stats: PairComparisonStats
    changes: List[ChangeItem] = []
    summary: str = ""
    identical: bool = False


class ComparisonResponse(BaseModel):
    conversation_id: str
    mode: CompareMode
    active_pair: str
    available_pairs: List[str] = []
    pairs: Dict[str, PairComparisonResult] = {}
    limitations: List[str] = []
    updated_at: str


class CompareRequest(BaseModel):
    mode: CompareMode = "ALL_THREE"
    active_pair: Optional[str] = None


class MessageOut(BaseModel):
    id: str
    conversation_id: str
    role: Literal["user", "assistant", "system"]
    content: str
    metadata: Dict[str, Any] = {}
    created_at: str


class ChatRequest(BaseModel):
    prompt: str = Field(..., min_length=1, max_length=6000)
    use_external_ai: bool = True
    compare_mode: Optional[CompareMode] = None


class ChatResponse(BaseModel):
    conversation_id: str
    conversation_title: str
    user_message: MessageOut
    assistant_message: MessageOut
    comparison_updated: bool = False
    comparison: Optional[ComparisonResponse] = None


class ConversationDetail(BaseModel):
    conversation: ConversationSummary
    documents: List[DocumentDetail] = []
    messages: List[MessageOut] = []
    comparison: Optional[ComparisonResponse] = None


class HealthResponse(BaseModel):
    status: str
    ai_configured: bool
    ai_model: str
    tesseract_available: bool
    libreoffice_available: bool
    max_file_size_mb: int
    max_documents: int
