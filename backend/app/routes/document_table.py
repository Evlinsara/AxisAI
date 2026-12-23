
import os
import json
import time
from pathlib import Path
from io import BytesIO

from fastapi import APIRouter, File, HTTPException, UploadFile
from dotenv import load_dotenv
from google import genai
from pypdf import PdfReader
from docx import Document

load_dotenv()

router = APIRouter(
    prefix="/api/documents",
    tags=["Document to Table Conversion"]
)

api_key = os.getenv("GEMINI_API_KEY")

if not api_key:
    raise RuntimeError("GEMINI_API_KEY is missing from the server .env file")

client = genai.Client(api_key=api_key)


@router.post("/table-extract")
async def extract_document_tables(file: UploadFile = File(...)):
    try:
        extension = Path(file.filename or "").suffix.lower()

        if extension not in {".pdf", ".docx", ".txt"}:
            raise HTTPException(
                status_code=400,
                detail="Only PDF, DOCX and TXT files are supported."
            )

        content = await file.read()

        if not content:
            raise HTTPException(
                status_code=400,
                detail="The uploaded file is empty."
            )

        if len(content) > 15 * 1024 * 1024:
            raise HTTPException(
                status_code=413,
                detail="File size must not exceed 15 MB."
            )

        if extension == ".pdf":
            reader = PdfReader(BytesIO(content))
            document_text = "\n".join(
                page.extract_text() or ""
                for page in reader.pages
            )

        elif extension == ".docx":
            doc = Document(BytesIO(content))
            paragraphs = [p.text for p in doc.paragraphs]
            document_text = "\n".join(paragraphs)

            for table in doc.tables:
                for row in table.rows:
                    document_text += "\n" + " | ".join(
                        cell.text for cell in row.cells
                    )

        else:
            document_text = content.decode("utf-8-sig")

        is_scanned_pdf = (
            extension == ".pdf" and not document_text.strip()
        )

        if not document_text.strip() and not is_scanned_pdf:
            raise HTTPException(
                status_code=400,
                detail="No readable text was found in this document."
            )

        prompt = f"""
You are an intelligent document-to-spreadsheet conversion assistant.

Analyze the provided document and extract all meaningful tabular
information.

If the document contains no explicit tables, identify structured
information that can be organized into tables.

Return ONLY valid JSON in this format:

{{
    "tables": [
        {{
            "title": "Table 1",
            "rows": [
                ["Column 1", "Column 2"],
                ["Value 1", "Value 2"]
            ]
        }}
    ]
}}

DOCUMENT CONTENT:
{document_text}
"""

        if is_scanned_pdf:
            prompt = """
You are an intelligent document-to-spreadsheet conversion assistant.

Read the attached scanned PDF directly. Extract all meaningful
tables and structured information.

Return ONLY valid JSON in this format:

{
    "tables": [
        {
            "title": "Table 1",
            "rows": [
                ["Column 1", "Column 2"],
                ["Value 1", "Value 2"]
            ]
        }
    ]
}
"""

            response = client.models.generate_content(
                model="gemini-3.5-flash-lite",
                contents=[
                    prompt,
                    genai.types.Part.from_bytes(
                        data=content,
                        mime_type="application/pdf"
                    )
                ],
                config=genai.types.GenerateContentConfig(
                    response_mime_type="application/json"
                )
            )

        else:
            response = client.models.generate_content(
                model="gemini-3.5-flash-lite",
                contents=prompt,
                config=genai.types.GenerateContentConfig(
                    response_mime_type="application/json"
                )
            )

        if not response.text:
            raise ValueError("Gemini returned an empty response.")

        result = json.loads(response.text)
        tables = result.get("tables", [])

        if not isinstance(tables, list):
            raise ValueError("Invalid table extraction response.")

        for table in tables:
            if not isinstance(table, dict) or not isinstance(
                table.get("rows"), list
            ):
                raise ValueError("Invalid table structure returned.")

        return {
            "status": "success",
            "filename": file.filename,
            "tables": tables,
            "table_count": len(tables)
        }

    except HTTPException:
        raise

    except json.JSONDecodeError:
        raise HTTPException(
            status_code=500,
            detail="Could not interpret the AI extraction response."
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Document extraction failed: {str(error)}"
        )
