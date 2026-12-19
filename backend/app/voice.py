"""Pip reads chat answers aloud, with ElevenLabs text-to-speech."""

import httpx

from .config import settings


class VoiceError(RuntimeError):
    pass


async def speak(text: str, transport: httpx.AsyncBaseTransport | None = None) -> bytes:
    """The text as MP3."""
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(60, connect=10), transport=transport) as client:
            response = await client.post(
                f"https://api.elevenlabs.io/v1/text-to-speech/{settings.elevenlabs_voice_id}",
                params={"output_format": "mp3_44100_128"},
                headers={"xi-api-key": settings.elevenlabs_api_key},
                json={"text": text, "model_id": settings.elevenlabs_tts_model},
            )
    except httpx.HTTPError as e:
        raise VoiceError("ElevenLabs could not be reached. Try again.") from e
    if response.status_code == 401:
        raise VoiceError("ElevenLabs did not accept the key in backend/.env.")
    if response.is_error:
        raise VoiceError(f"ElevenLabs could not read this aloud (error {response.status_code}).")
    return response.content
