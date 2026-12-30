from pathlib import Path
import fitz  # PyMuPDF


def render_pdf_page_png(file_path: Path, page_num: int, zoom: float = 1.5) -> bytes:
    """Render a 1-indexed PDF page to PNG bytes."""
    zoom = max(0.5, min(zoom, 3.0))
    doc = fitz.open(str(file_path))
    try:
        if doc.needs_pass:
            raise ValueError("PDF is password-protected.")
        if page_num < 1 or page_num > len(doc):
            raise ValueError(f"Page {page_num} is out of range (1-{len(doc)}).")
        page = doc[page_num - 1]
        mat = fitz.Matrix(zoom, zoom)
        pix = page.get_pixmap(matrix=mat, alpha=False)
        return pix.tobytes("png")
    finally:
        doc.close()
