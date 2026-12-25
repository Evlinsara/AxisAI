import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import HTTPException
from google import genai

ENV_PATH = Path(__file__).resolve().parent.parent / ".env"
DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"

load_dotenv(ENV_PATH)

_cached_key: str | None = None
_cached_client: genai.Client | None = None


def get_gemini_model() -> str:
    return (os.getenv("GEMINI_MODEL") or DEFAULT_GEMINI_MODEL).strip() or DEFAULT_GEMINI_MODEL


def get_gemini_client() -> genai.Client:
    global _cached_key, _cached_client

    load_dotenv(ENV_PATH, override=False)
    api_key = (os.getenv("GEMINI_API_KEY") or "").strip()

    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="GEMINI_API_KEY is missing from backend/.env. Set it to enable AI features.",
        )

    if _cached_client is None or _cached_key != api_key:
        _cached_client = genai.Client(api_key=api_key)
        _cached_key = api_key

    return _cached_client
