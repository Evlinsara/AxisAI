
import time
import json
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Any
from google import genai
from app.gemini_client import get_gemini_client, get_gemini_model

router = APIRouter(prefix="/api/ai", tags=["AI Assistant"])


class FormulaRequest(BaseModel):
    prompt: str
    selected_cell: str = "A1"

class AnalysisRequest(BaseModel):
    prompt: str
    data: list[list[Any]]
class TextToTableRequest(BaseModel):
    text: str
    instruction: str = "Convert the provided text into a structured spreadsheet table."
class ReportRequest(BaseModel):
    data: list[list[Any]]
    report_title: str = "Spreadsheet Analysis Report"
@router.post("/formula")
def generate_formula(request: FormulaRequest):
    try:
        instruction = f"""
You are an expert spreadsheet formula assistant.

The user wants this calculation:
{request.prompt}

The currently selected spreadsheet cell is:
{request.selected_cell}

Generate a formula suitable for a spreadsheet using Excel-compatible syntax.

Rules:
1. Return only a valid formula and a short explanation.
2. Do not use Markdown code fences.
3. Do not invent cell references that are not specified by the user.
4. If the required cell references are unclear, ask the user to provide them.
5. Never return multiple formulas.

Respond in this format:

FORMULA: [formula]
EXPLANATION: [short explanation]
"""

        client = get_gemini_client()
        response = client.models.generate_content(
            model=get_gemini_model(),
            contents=instruction
        )

        result = response.text.strip()

        return {
            "status": "success",
            "result": result
        }

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"AI formula generation failed: {str(error)}"
        )
@router.post("/analyze")
def analyze_spreadsheet(request: AnalysisRequest):
    try:
        instruction = f"""
You are AXIS AI, a friendly and intelligent spreadsheet assistant.

Spreadsheet data:
{request.data}

User's question:
{request.prompt}

Response guidelines:
1. Answer the user's question directly.
2. Be concise, natural and conversational.
3. Use simple, human-friendly language.
4. Keep answers to 2-5 short sentences whenever possible.
5. Highlight important numbers and findings using Markdown bold.
6. Avoid unnecessary introductions and lengthy headings.
7. Do not repeat the entire spreadsheet data.
8. Only mention missing values, duplicates or errors when relevant.
9. Never invent information or calculations.
10. If the user asks for detailed analysis, provide more detail.
11. If the data is insufficient, explain briefly what is missing.

Respond like a helpful colleague explaining spreadsheet results.
"""

        client = get_gemini_client()
        response = client.models.generate_content(
            model=get_gemini_model(),
            contents=instruction
        )

        return {
            "status": "success",
            "result": response.text.strip()
        }

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Spreadsheet analysis failed: {str(error)}"
        )

@router.post("/text-to-table")
def convert_text_to_table(request: TextToTableRequest):
    try:
        text = request.text.strip()

        if not text:
            raise HTTPException(
                status_code=400,
                detail="Please provide some text to convert."
            )

        if len(text) > 50000:
            raise HTTPException(
                status_code=413,
                detail="Text is too long. Maximum allowed length is 50,000 characters."
            )

        prompt = f"""
You are AXIS AI, an intelligent spreadsheet builder and text-to-table assistant.

The user wants to create a spreadsheet table or convert details into a structured table.

USER INSTRUCTION:
{request.instruction}

SOURCE TEXT:
{text}

YOUR TASK:
1. Identify meaningful information that can be organized into rows and columns, with clear column headings in the first row.
2. If the user provided specific details, names, items, or numbers, extract ALL of them accurately without changing their values.
3. If the user asked to create or generate a spreadsheet (such as a budget, schedule, tracker, marksheet, inventory, sales sheet, invoice, or template) with partial details or categories, build a well-structured, practical spreadsheet table using the user's details and sensible starter rows/columns or Excel formulas (like =SUM(...)) where appropriate.
4. Keep every row the same number of columns. Use an empty string "" for blank cells.
5. Keep numeric values clean (e.g. "15000" or 15000) so spreadsheet formulas and charts work smoothly.
6. If multiple distinct tables are present, return them separately.
7. Only return an empty tables array if the request has nothing to do with creating or structuring tabular data.
8. Do not include explanations outside the JSON response.

Return ONLY valid JSON in this exact structure:

{{
    "tables": [
        {{
            "title": "Descriptive Table Title",
            "rows": [
                ["Column 1", "Column 2", "Column 3"],
                ["Value 1", "Value 2", "Value 3"]
            ]
        }}
    ]
}}
"""

        # Gemini request with automatic retry
        client = get_gemini_client()
        model = get_gemini_model()
        response = None

        for attempt in range(3):
            try:
                response = client.models.generate_content(
                    model=model,
                    contents=prompt,
                    config=genai.types.GenerateContentConfig(
                        response_mime_type="application/json"
                    )
                )
                break

            except Exception as error:
                error_text = str(error).upper()

                status_code = (
                    getattr(error, "status_code", None)
                    or getattr(error, "code", None)
                )

                retryable = (
                    str(status_code) in ("429", "503")
                    or "503" in error_text
                    or "429" in error_text
                    or "UNAVAILABLE" in error_text
                    or "RESOURCE_EXHAUSTED" in error_text
                )

                if not retryable:
                    raise

                if attempt == 2:
                    raise HTTPException(
                        status_code=503,
                        detail=(
                            "AXIS AI is temporarily experiencing high demand. "
                            "Please try your table conversion again in a few moments."
                        )
                    )

                # Wait 2 seconds, then 4 seconds before retrying
                time.sleep(2 ** (attempt + 1))

        if response is None or not response.text:
            raise ValueError("AXIS AI returned an empty response.")

        result = json.loads(response.text)
        tables = result.get("tables", [])

        if not isinstance(tables, list):
            raise ValueError("Invalid table extraction response.")

        for table in tables:
            if not isinstance(table, dict):
                raise ValueError("Invalid table structure.")

            rows = table.get("rows")

            if not isinstance(rows, list):
                raise ValueError("Invalid table rows.")

            if not all(isinstance(row, list) for row in rows):
                raise ValueError("Table rows must contain lists of values.")

        return {
            "status": "success",
            "tables": tables,
            "table_count": len(tables)
        }

    except HTTPException:
        raise

    except json.JSONDecodeError:
        raise HTTPException(
            status_code=500,
            detail="Could not interpret the AI table conversion response."
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Text-to-table conversion failed: {str(error)}"
        )

@router.post("/generate-report")
def generate_report(request: ReportRequest):
    try:
        data = request.data

        if not data or not isinstance(data, list):
            raise HTTPException(
                status_code=400,
                detail="No spreadsheet data available. Please enter some data first."
            )

        if len(data) > 10000:
            raise HTTPException(
                status_code=413,
                detail="Spreadsheet is too large to generate a report."
            )

        if len(str(data)) > 100000:
            raise HTTPException(
                status_code=413,
                detail="Spreadsheet data is too large for report generation."
            )

        prompt = f"""
You are AXIS AI, an expert business data analyst.

Generate a professional report using the spreadsheet data below.

REPORT TITLE:
{request.report_title}

SPREADSHEET DATA:
{json.dumps(data, ensure_ascii=False, default=str)}

Instructions:
1. Treat the first row as column headers when appropriate.
2. Describe what the dataset contains.
3. Identify meaningful patterns, trends and important findings.
4. Include accurate statistics wherever possible.
5. Identify missing or unusual values only when relevant.
6. Provide practical recommendations supported by the data.
7. Never invent values, statistics or conclusions.
8. If the dataset is insufficient for a conclusion, state that clearly.
9. Use professional but understandable language.
10. Keep the report structured and concise.

Return ONLY valid JSON in this structure:

{{
    "title": "Report title",
    "executive_summary": "Overview of the dataset and its main insights.",
    "dataset_overview": "Description of the available data.",
    "key_findings": [
        "Finding 1",
        "Finding 2"
    ],
    "statistics": [
        {{
            "label": "Statistic name",
            "value": "Accurate value",
            "explanation": "Brief explanation"
        }}
    ],
    "recommendations": [
        "Recommendation 1",
        "Recommendation 2"
    ],
    "conclusion": "Overall conclusion based on the data."
}}
"""

        client = get_gemini_client()
        model = get_gemini_model()
        response = None

        for attempt in range(3):
            try:
                response = client.models.generate_content(
                    model=model,
                    contents=prompt,
                    config=genai.types.GenerateContentConfig(
                        response_mime_type="application/json"
                    )
                )
                break

            except Exception as error:
                error_text = str(error).upper()

                status_code = (
                    getattr(error, "status_code", None)
                    or getattr(error, "code", None)
                )

                retryable = (
                    str(status_code) in ("429", "503")
                    or "503" in error_text
                    or "429" in error_text
                    or "UNAVAILABLE" in error_text
                    or "RESOURCE_EXHAUSTED" in error_text
                )

                if not retryable:
                    raise

                if attempt == 2:
                    raise HTTPException(
                        status_code=503,
                        detail="AXIS AI is temporarily busy. Please try generating the report again."
                    )

                time.sleep(2 ** (attempt + 1))

        if response is None or not response.text:
            raise ValueError("AXIS AI returned an empty report.")

        report = json.loads(response.text)

        required_fields = [
            "title",
            "executive_summary",
            "dataset_overview",
            "key_findings",
            "statistics",
            "recommendations",
            "conclusion"
        ]

        if not isinstance(report, dict) or any(
            field not in report for field in required_fields
        ):
            raise ValueError("The generated report has an invalid structure.")

        if not isinstance(report["key_findings"], list):
            raise ValueError("Invalid key findings format.")

        if not isinstance(report["statistics"], list):
            raise ValueError("Invalid statistics format.")

        if not isinstance(report["recommendations"], list):
            raise ValueError("Invalid recommendations format.")

        return {
            "status": "success",
            "report": report
        }

    except HTTPException:
        raise

    except json.JSONDecodeError:
        raise HTTPException(
            status_code=500,
            detail="Could not interpret the generated report."
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Report generation failed: {str(error)}"
        )
