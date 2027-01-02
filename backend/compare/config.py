import os
import shutil
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_DIR = Path(__file__).resolve().parents[1]
STORAGE_DIR = BACKEND_DIR / "data" / "compare"
UPLOADS_DIR = STORAGE_DIR / "uploads"
DB_PATH = STORAGE_DIR / "axis_compare.db"


class CompareSettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    AI_PROVIDER: str = ""
    AI_API_KEY: str = ""
    AI_BASE_URL: str = ""
    AI_MODEL: str = ""

    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"

    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-4o-mini"

    TESSERACT_CMD: str = ""
    LIBREOFFICE_CMD: str = ""

    MAX_FILE_SIZE_MB: int = 25
    MAX_DOCUMENTS_PER_CONVERSATION: int = 3

    @property
    def resolved_api_key(self) -> str:
        return (self.AI_API_KEY or self.GEMINI_API_KEY or self.OPENAI_API_KEY or "").strip()

    @property
    def resolved_base_url(self) -> str:
        if self.AI_BASE_URL.strip():
            return self.AI_BASE_URL.strip()
        if self.AI_API_KEY.strip() and self.AI_PROVIDER.lower() == "gemini":
            return "https://generativelanguage.googleapis.com/v1beta/openai"
        if self.GEMINI_API_KEY.strip() and not self.OPENAI_API_KEY.strip():
            return "https://generativelanguage.googleapis.com/v1beta/openai"
        return "https://api.openai.com/v1"

    @property
    def resolved_model(self) -> str:
        if self.AI_MODEL.strip():
            return self.AI_MODEL.strip()
        if self.GEMINI_API_KEY.strip() and not self.OPENAI_API_KEY.strip():
            return self.GEMINI_MODEL.strip() or "gemini-2.5-flash"
        return self.OPENAI_MODEL.strip() or "gpt-4o-mini"

    @property
    def max_file_size_bytes(self) -> int:
        return self.MAX_FILE_SIZE_MB * 1024 * 1024

    def detect_tesseract(self) -> str:
        if self.TESSERACT_CMD and Path(self.TESSERACT_CMD).exists():
            return self.TESSERACT_CMD
        found = shutil.which("tesseract")
        if found:
            return found
        win_default = Path(r"C:\Program Files\Tesseract-OCR\tesseract.exe")
        return str(win_default) if win_default.exists() else ""

    def detect_libreoffice(self) -> str:
        if self.LIBREOFFICE_CMD and Path(self.LIBREOFFICE_CMD).exists():
            return self.LIBREOFFICE_CMD
        found = shutil.which("soffice") or shutil.which("libreoffice")
        if found:
            return found
        win_default = Path(r"C:\Program Files\LibreOffice\program\soffice.exe")
        return str(win_default) if win_default.exists() else ""


settings = CompareSettings()
STORAGE_DIR.mkdir(parents=True, exist_ok=True)
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
