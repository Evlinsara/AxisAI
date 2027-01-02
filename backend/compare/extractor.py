import html
import re
import subprocess
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import fitz  # PyMuPDF
from docx import Document as DocxDocument

from .config import settings
from .schemas import TextBlock


SECTION_HEADING_RE = re.compile(r"^(\d+(?:\.\d+)*\.?\s+[A-Z][^\n]{1,80}|[A-Z][A-Z\s]{3,50})$")


def normalize_whitespace(text: str) -> str:
    return re.sub(r"[ \t]+", " ", text).strip()


def _detect_heading(text: str, font_size: Optional[float] = None, avg_size: Optional[float] = None) -> bool:
    stripped = text.strip()
    if not stripped or len(stripped) > 100:
        return False
    if font_size and avg_size and font_size >= avg_size * 1.18:
        return True
    if SECTION_HEADING_RE.match(stripped):
        return True
    return False


def _run_ocr_on_page(page: fitz.Page, tesseract_cmd: str) -> str:
    """Run Tesseract OCR on a rendered PDF page image if Tesseract is available."""
    if not tesseract_cmd:
        return ""
    pix = page.get_pixmap(dpi=200)
    img_bytes = pix.tobytes("png")
    proc = subprocess.run(
        [tesseract_cmd, "stdin", "stdout", "--psm", "6"],
        input=img_bytes,
        capture_output=True,
        timeout=30,
    )
    if proc.returncode == 0:
        return proc.stdout.decode("utf-8", errors="replace").strip()
    return ""


def extract_pdf(file_path: Path) -> Dict[str, Any]:
    """Extract structured blocks, pages, and metadata from a PDF file."""
    try:
        doc = fitz.open(str(file_path))
    except Exception as exc:
        raise ValueError(f"Unable to open PDF file (corrupted or invalid): {exc}") from exc

    try:
        if doc.needs_pass:
            raise ValueError(
                "This PDF is password-protected. Please upload an unlocked PDF."
            )

        page_count = len(doc)
        if page_count == 0:
            raise ValueError("The uploaded PDF contains 0 pages.")

        blocks: List[TextBlock] = []
        warnings: List[str] = []
        current_section: Optional[str] = None
        para_idx = 0
        total_chars = 0
        tesseract_cmd = settings.detect_tesseract()
        ocr_used = False

        # Compute average font size on first 3 pages to help detect headings
        font_sizes: List[float] = []
        for pno in range(min(page_count, 3)):
            pdict = doc[pno].get_text("dict")
            for b in pdict.get("blocks", []):
                for line in b.get("lines", []):
                    for span in line.get("spans", []):
                        sz = span.get("size")
                        if sz and span.get("text", "").strip():
                            font_sizes.append(sz)
        avg_font_size = sum(font_sizes) / len(font_sizes) if font_sizes else None

        for page_index in range(page_count):
            page = doc[page_index]
            page_num = page_index + 1
            rect = page.rect
            pw = rect.width or 1.0
            ph = rect.height or 1.0

            pdict = page.get_text("dict")
            page_blocks_added = 0

            for b in pdict.get("blocks", []):
                if b.get("type", 0) != 0:
                    continue
                lines_text: List[str] = []
                max_span_size = 0.0
                for line in b.get("lines", []):
                    spans_text = "".join(s.get("text", "") for s in line.get("spans", []))
                    for s in line.get("spans", []):
                        max_span_size = max(max_span_size, float(s.get("size", 0.0)))
                    cleaned_line = normalize_whitespace(spans_text)
                    if cleaned_line:
                        lines_text.append(cleaned_line)

                text = normalize_whitespace(" ".join(lines_text))
                if not text:
                    continue

                total_chars += len(text)
                is_heading = _detect_heading(text, max_span_size, avg_font_size)
                if is_heading:
                    current_section = text

                bbox = b.get("bbox", [0, 0, 0, 0])
                norm_bbox = [
                    round(bbox[0] / pw, 4),
                    round(bbox[1] / ph, 4),
                    round(bbox[2] / pw, 4),
                    round(bbox[3] / ph, 4),
                ]

                para_idx += 1
                page_blocks_added += 1
                blocks.append(
                    TextBlock(
                        block_id=f"p{page_num}_b{para_idx}",
                        text=text,
                        page=page_num,
                        section=current_section,
                        paragraph_index=para_idx,
                        bbox=norm_bbox,
                        kind="heading" if is_heading else "paragraph",
                    )
                )

            # Fallback to OCR if page had no selectable text
            if page_blocks_added == 0 and tesseract_cmd:
                ocr_text = _run_ocr_on_page(page, tesseract_cmd)
                if ocr_text:
                    ocr_used = True
                    for raw_para in re.split(r"\n{2,}", ocr_text):
                        cleaned = normalize_whitespace(raw_para.replace("\n", " "))
                        if not cleaned:
                            continue
                        total_chars += len(cleaned)
                        is_heading = _detect_heading(cleaned)
                        if is_heading:
                            current_section = cleaned
                        para_idx += 1
                        blocks.append(
                            TextBlock(
                                block_id=f"p{page_num}_b{para_idx}",
                                text=cleaned,
                                page=page_num,
                                section=current_section,
                                paragraph_index=para_idx,
                                bbox=None,
                                kind="heading" if is_heading else "paragraph",
                            )
                        )

        if total_chars == 0:
            if not tesseract_cmd:
                warnings.append(
                    "No selectable text was found in this PDF (it may be a scanned document), "
                    "and Tesseract OCR is not installed on this system."
                )
            else:
                warnings.append("No text could be extracted from this PDF even after OCR.")

        full_text = "\n\n".join(b.text for b in blocks)
        extraction_method = "pymupdf+ocr" if ocr_used else "pymupdf"

        return {
            "page_count": page_count,
            "page_count_reliable": True,
            "extraction_method": extraction_method,
            "warnings": warnings,
            "blocks": [b.model_dump() for b in blocks],
            "full_text": full_text,
            "html_preview": None,
        }
    finally:
        doc.close()


def extract_docx(file_path: Path) -> Dict[str, Any]:
    """Extract structured blocks and safe HTML preview from a DOCX file."""
    try:
        doc = DocxDocument(str(file_path))
    except Exception as exc:
        raise ValueError(f"Unable to open DOCX file (corrupted or invalid): {exc}") from exc

    blocks: List[TextBlock] = []
    warnings: List[str] = []
    html_parts: List[str] = []
    current_section: Optional[str] = None
    para_idx = 0

    # Iterate through document body elements in order (paragraphs and tables)
    from docx.oxml.text.paragraph import CT_P
    from docx.oxml.table import CT_Tbl
    from docx.table import Table
    from docx.text.paragraph import Paragraph

    for child in doc.element.body.iterchildren():
        if isinstance(child, CT_P):
            para = Paragraph(child, doc)
            text = normalize_whitespace(para.text)
            if not text:
                continue

            style_name = (para.style.name or "").lower() if para.style else ""
            is_heading = "heading" in style_name or "title" in style_name or _detect_heading(text)
            is_list = "list" in style_name

            if is_heading:
                current_section = text
                tag = "h3" if "heading 1" in style_name or "title" in style_name else "h4"
                html_parts.append(
                    f'<{tag} data-block-id="p1_b{para_idx + 1}" class="docx-heading">{html.escape(text)}</{tag}>'
                )
            elif is_list:
                html_parts.append(
                    f'<p data-block-id="p1_b{para_idx + 1}" class="docx-list-item">• {html.escape(text)}</p>'
                )
            else:
                html_parts.append(
                    f'<p data-block-id="p1_b{para_idx + 1}" class="docx-para">{html.escape(text)}</p>'
                )

            para_idx += 1
            blocks.append(
                TextBlock(
                    block_id=f"p1_b{para_idx}",
                    text=text,
                    page=1,
                    section=current_section,
                    paragraph_index=para_idx,
                    bbox=None,
                    kind="heading" if is_heading else ("list_item" if is_list else "paragraph"),
                )
            )
        elif isinstance(child, CT_Tbl):
            table = Table(child, doc)
            rows_html: List[str] = []
            for row in table.rows:
                cells = [normalize_whitespace(cell.text) for cell in row.cells]
                row_text = " | ".join(c for c in cells if c)
                if row_text:
                    para_idx += 1
                    bid = f"p1_b{para_idx}"
                    blocks.append(
                        TextBlock(
                            block_id=bid,
                            text=row_text,
                            page=1,
                            section=current_section,
                            paragraph_index=para_idx,
                            bbox=None,
                            kind="table_row",
                        )
                    )
                    tds = "".join(f"<td>{html.escape(c)}</td>" for c in cells)
                    rows_html.append(f'<tr data-block-id="{bid}">{tds}</tr>')
            if rows_html:
                html_parts.append(f'<table class="docx-table"><tbody>{"".join(rows_html)}</tbody></table>')

    if not blocks:
        raise ValueError("The uploaded DOCX file contains no readable text.")

    libreoffice_cmd = settings.detect_libreoffice()
    if not libreoffice_cmd:
        warnings.append(
            "DOCX rendered using structured text preview (LibreOffice is not installed for exact page layout conversion)."
        )

    full_text = "\n\n".join(b.text for b in blocks)
    return {
        "page_count": None,
        "page_count_reliable": False,
        "extraction_method": "python-docx",
        "warnings": warnings,
        "blocks": [b.model_dump() for b in blocks],
        "full_text": full_text,
        "html_preview": "\n".join(html_parts),
    }


def extract_document(file_path: Path, file_type: str) -> Dict[str, Any]:
    if file_type == "pdf":
        return extract_pdf(file_path)
    if file_type == "docx":
        return extract_docx(file_path)
    raise ValueError(f"Unsupported file type: {file_type}")
