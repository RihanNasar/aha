"""Speech-to-text with speaker separation. Both providers return the same utterances."""

from pathlib import Path

import httpx

from .config import settings
from .transcript import from_words

TIMEOUT = httpx.Timeout(600, connect=15)


class SttError(RuntimeError):
    pass


def scribe_tokens(body: dict) -> list[dict]:
    return [
        {"text": w["text"].strip(), "start": w["start"], "end": w["end"], "speaker": w.get("speaker_id")}
        for w in body.get("words", [])
        if w.get("type") == "word" and w.get("start") is not None and w.get("end") is not None
    ]


def deepgram_tokens(body: dict) -> list[dict]:
    words = body["results"]["channels"][0]["alternatives"][0]["words"]
    return [
        {"text": w.get("punctuated_word") or w["word"], "start": w["start"], "end": w["end"], "speaker": w.get("speaker")}
        for w in words
    ]


async def _scribe(client: httpx.AsyncClient, path: Path) -> list[dict]:
    data = {
        "model_id": settings.elevenlabs_model,
        "diarize": "true",
        "num_speakers": "2",
        "timestamps_granularity": "word",
    }
    if settings.stt_language:
        data["language_code"] = settings.stt_language
    with path.open("rb") as f:
        response = await client.post(
            "https://api.elevenlabs.io/v1/speech-to-text",
            headers={"xi-api-key": settings.elevenlabs_api_key},
            data=data,
            files={"file": (path.name, f)},
        )
    response.raise_for_status()
    return scribe_tokens(response.json())


async def _deepgram(client: httpx.AsyncClient, path: Path) -> list[dict]:
    params = {"model": settings.deepgram_model, "diarize_model": "latest", "smart_format": "true"}
    params |= {"language": settings.stt_language} if settings.stt_language else {"detect_language": "true"}
    response = await client.post(
        "https://api.deepgram.com/v1/listen",
        params=params,
        headers={"Authorization": f"Token {settings.deepgram_api_key}", "Content-Type": "application/octet-stream"},
        content=path.read_bytes(),
    )
    response.raise_for_status()
    return deepgram_tokens(response.json())


async def transcribe(path: Path, transport: httpx.AsyncBaseTransport | None = None) -> list[dict]:
    provider = settings.stt_provider
    if not provider:
        raise SttError("Audio needs a speech-to-text key. Add one to backend/.env, or paste the transcript.")
    try:
        async with httpx.AsyncClient(timeout=TIMEOUT, transport=transport) as client:
            tokens = await (_scribe if provider == "elevenlabs" else _deepgram)(client, path)
    except httpx.HTTPStatusError as e:
        raise SttError(f"{provider} refused the recording ({e.response.status_code}): {e.response.text[:200]}") from e
    except httpx.HTTPError as e:
        raise SttError(f"Could not reach {provider}. Check the connection and run it again.") from e
    if not tokens:
        raise SttError("No speech was found in the recording.")
    return from_words(tokens)
