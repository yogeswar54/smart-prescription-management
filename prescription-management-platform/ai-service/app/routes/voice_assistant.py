"""
FastAPI route for Phase 9 Multilingual Voice Assistant.
"""
from fastapi import APIRouter

from app.schemas.voice_assistant import VoiceAssistantRequest, VoiceAssistantResponse
from app.services.voice_assistant_service import VoiceAssistantServiceFactory

router = APIRouter(prefix="/api/v1/voice-assistant", tags=["Voice Assistant"])


@router.post("/respond", response_model=VoiceAssistantResponse)
async def respond_to_voice_message(request: VoiceAssistantRequest):
    provider = VoiceAssistantServiceFactory.get_provider()
    return await provider.respond(request)
