import time
import os
import json
from pathlib import Path

from fastapi import APIRouter, File, HTTPException, UploadFile
from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()

router = APIRouter(
    prefix="/api/ocr",
    tags=["OCR - Image and PDF Extraction"]
)

api_key = os.getenv("GEMINI_API_KEY")

if not api_key:
    raise RuntimeError("GEMINI_API_KEY is missing from the server .env file")

client = genai.Client(api_key=api_key)


@router.post("/extract")
async def extract_table(file: UploadFile = File(...)):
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
        You are an intelligent OCR and table extraction assistant.

        Examine the uploaded image or PDF carefully.

        Extract all visible tabular information into structured rows
        and columns.

        Instructions:
        1. Detect table headers wherever available.
        2. Preserve the original row and column order.
        3. Extract printed and handwritten text as accurately as possible.
        4. Do not invent missing values.
        5. Represent empty cells as empty strings.
        6. If multiple tables exist, extract them in reading order.
        7. If no table exists, organize clearly structured information
           into appropriate columns where possible.
        8. Return only valid JSON in this exact structure:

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
                error_message = str(error)

                if (
                    attempt < 2
                    and ("503" in error_message or "429" in error_message)
                ):
                    time.sleep(2 * (attempt + 1))
                else:
                    raise

        if not response or not response.text:
            raise ValueError("Gemini returned an empty response.")

        result = json.loads(response.text)
        tables = result.get("tables", [])

        if not isinstance(tables, list):
            raise ValueError("Invalid table extraction response.")

        for table in tables:
            if not isinstance(table.get("rows"), list):
                raise ValueError("Invalid table rows returned.")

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
            detail=f"OCR extraction failed: {str(error)}"
        )
