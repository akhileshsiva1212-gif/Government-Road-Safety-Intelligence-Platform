"""GRSIP assistant routes — natural-language Q&A over platform data."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.features.gov_assistant.llm import ask_llm
from app.features.gov_assistant.service import SUGGESTED_QUESTIONS, AssistantAnswer
from app.features.gov_auth.service import get_current_user

router = APIRouter(prefix="/gov/assistant", tags=["gov-assistant"], dependencies=[Depends(get_current_user)])


class AskRequest(BaseModel):
    question: str = Field(min_length=2, max_length=300)


@router.post("/ask", response_model=AssistantAnswer)
async def ask_assistant(body: AskRequest) -> AssistantAnswer:
    """LLM-grounded answer with automatic fallback to the data-driven intent engine."""
    return await ask_llm(body.question)


@router.get("/suggestions", response_model=list[str])
def suggestions() -> list[str]:
    return SUGGESTED_QUESTIONS
