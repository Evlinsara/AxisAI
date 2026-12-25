
import csv
import io
from datetime import date, datetime
from pathlib import Path

from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from openpyxl import Workbook, load_workbook


router = APIRouter(
    prefix="/api/spreadsheets",
    tags=["Spreadsheet Import and Export"]
)


def serialize_value(value):
    if isinstance(value, (datetime, date)):
        return value.isoformat()

    return value


@router.post("/import")
async def import_spreadsheet(file: UploadFile = File(...)):
    try:
        extension = Path(file.filename or "").suffix.lower()

        if extension not in [".xlsx", ".csv"]:
            raise HTTPException(
                status_code=400,
                detail="Only XLSX and CSV files are supported."
            )

        content = await file.read()

        if len(content) > 15 * 1024 * 1024:
            raise HTTPException(
                status_code=413,
                detail="File size must not exceed 15 MB."
            )

        if not content:
            raise HTTPException(
                status_code=400,
                detail="The uploaded file is empty."
            )

        if extension == ".csv":
            try:
                decoded = content.decode("utf-8-sig")
                reader = csv.reader(io.StringIO(decoded))
                rows = list(reader)
            except UnicodeDecodeError:
                raise HTTPException(
                    status_code=400,
                    detail="Could not read CSV encoding. Please use UTF-8."
                )

        else:
            workbook = load_workbook(
                io.BytesIO(content),
                read_only=True,
                data_only=False
            )

            worksheet = workbook.active

            rows = [
                [serialize_value(cell) for cell in row]
                for row in worksheet.iter_rows(values_only=True)
            ]

            workbook.close()

        return {
            "status": "success",
            "filename": file.filename,
            "rows": rows,
            "row_count": len(rows),
            "column_count": max(
                (len(row) for row in rows),
                default=0
            )
        }

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Spreadsheet import failed: {str(error)}"
        )


class ExportRequest(BaseModel):
    data: list[list]
    format: str


@router.post("/export")
def export_spreadsheet(request: ExportRequest):
    try:
        if request.format not in ["xlsx", "csv"]:
            raise HTTPException(
                status_code=400,
                detail="Export format must be xlsx or csv."
            )

        if not request.data:
            raise HTTPException(
                status_code=400,
                detail="There is no spreadsheet data to export."
            )

        output = io.BytesIO()

        if request.format == "csv":
            text_output = io.StringIO()
            writer = csv.writer(text_output)
            writer.writerows(request.data)

            output.write(
                text_output.getvalue().encode("utf-8-sig")
            )

            media_type = "text/csv"
            filename = "spreadsheet_export.csv"

        else:
            workbook = Workbook()
            worksheet = workbook.active
            worksheet.title = "Sheet1"

            for row in request.data:
                worksheet.append(row)

            workbook.save(output)

            media_type = (
                "application/vnd.openxmlformats-officedocument."
                "spreadsheetml.sheet"
            )
            filename = "spreadsheet_export.xlsx"

        output.seek(0)

        return StreamingResponse(
            output,
            media_type=media_type,
            headers={
                "Content-Disposition": f'attachment; filename="{filename}"'
            }
        )

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Spreadsheet export failed: {str(error)}"
        )
