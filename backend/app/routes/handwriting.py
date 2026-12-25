
import time
import os
import json
from pathlib import Path

from fastapi import APIRouter, File, HTTPException, UploadFile
from google import genai
from google.genai import types
from dotenv import load_dotenv

load_dotenv()

router = APIRouter(
    prefix="/api/ocr",
    tags=["Handwriting Recognition"]
)

api_key = os.getenv("GEMINI_API_KEY")

if not api_key:
    raise RuntimeError("GEMINI_API_KEY is missing from the server .env file")

client = genai.Client(api_key=api_key)


@router.post("/handwriting-extract")
async def extract_handwriting(file: UploadFile = File(...)):
    try:
        extension = Path(file.filename or "").suffix.lower()

        supported_formats = {
            ".png": "image/png",
            ".jpg": "image/jpeg",
            ".jpeg": "image/jpeg",
            ".pdf": "application/pdf",
        }

        if extension not in supported_formats:
            raise HTTPException(
                status_code=400,
                detail="Supported formats: PNG, JPG, JPEG and PDF."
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

        mime_type = supported_formats[extension]

        prompt = """
You are AXIS AI, an advanced handwritten text recognition
and spreadsheet conversion assistant.

Carefully examine the uploaded handwritten image or PDF.

YOUR TASK:

1. Recognize handwritten words, numbers, dates and symbols.
2. Preserve the original spelling and numerical values.
3. Identify meaningful records and organize them into tables.
4. Create suitable column headings when needed.
5. Preserve the original order of records.
6. Do not invent missing or unreadable information.
7. Use an empty string for unreadable or missing values.
8. If the content contains multiple distinct tables, return them separately.
9. If the page contains a handwritten list rather than a table,
   organize the list into suitable columns.
10. Identify cells where handwriting is unclear.
11. Give each extracted cell a confidence estimate between 0 and 1.
12. Do not claim certainty when handwriting is ambiguous.
13. If no meaningful structured information exists, return
    an empty tables array.

RETURN ONLY VALID JSON:

{
  "tables": [
    {
      "title": "Handwritten Records",
      "rows": [
        ["Name", "Department", "Marks"],
        ["Anu", "CSE", "85"]
      ],
      "confidence": [
        [1.0, 1.0, 1.0],
        [0.95, 0.98, 0.90]
      ],
      "warnings": []
    }
  ]
}

The confidence array must match the dimensions of rows.
Each confidence value must be between 0 and 1.
Warnings should describe unclear handwriting and its row
and column positions.

Do not include Markdown or explanations outside the JSON.
"""

        response = None

        for attempt in range(3):
            try:
                response = client.models.generate_content(
                    model="gemini-3.5-flash-lite",
                    contents=[
                        prompt,
                        types.Part.from_bytes(
                            data=content,
                            mime_type=mime_type
                        )
                    ],
                    config=types.GenerateContentConfig(
                        response_mime_type="application/json"
                    )
                )
                break

            except Exception as error:
                error_message = str(error).upper()

                retryable = any(
                    term in error_message
                    for term in [
                        "503",
                        "429",
                        "UNAVAILABLE",
                        "RESOURCE_EXHAUSTED"
                    ]
                )

                if not retryable:
                    raise

                if attempt == 2:
                    raise HTTPException(
                        status_code=503,
                        detail=(
                            "Handwriting recognition is temporarily unavailable. "
                            "Please try again shortly."
                        )
                    )

                time.sleep(2 ** (attempt + 1))

        if not response or not response.text:
            raise ValueError("Gemini returned an empty response.")

        result = json.loads(response.text)
        tables = result.get("tables", [])

        if not isinstance(tables, list):
            raise ValueError("Invalid handwriting extraction response.")

        for table in tables:
            if not isinstance(table, dict):
                raise ValueError("Invalid table structure.")

            rows = table.get("rows")

            if not isinstance(rows, list):
                raise ValueError("Invalid table rows.")

            if not all(isinstance(row, list) for row in rows):
                raise ValueError("Table rows must contain lists.")

            confidence = table.get("confidence", [])
            warnings = table.get("warnings", [])

            if not isinstance(confidence, list):
                raise ValueError("Invalid confidence information.")

            if not isinstance(warnings, list):
                raise ValueError("Invalid warnings information.")

            # Keep only valid confidence values.
            normalized_confidence = []

            for row_index, row in enumerate(rows):
                confidence_row = (
                    confidence[row_index]
                    if row_index < len(confidence)
                    and isinstance(confidence[row_index], list)
                    else []
                )

                normalized_row = []

                for column_index, _ in enumerate(row):
                    value = (
                        confidence_row[column_index]
                        if column_index < len(confidence_row)
                        else 0.5
                    )

                    try:
                        value = float(value)
                    except (TypeError, ValueError):
                        value = 0.5

                    normalized_row.append(
                        max(0.0, min(1.0, value))
                    )

                normalized_confidence.append(normalized_row)

            table["confidence"] = normalized_confidence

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
            detail="Could not interpret the handwriting recognition response."
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Handwriting recognition failed: {str(error)}"
        )
