from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND / ".env", extra="ignore")

    manthan_api_key: str = ""
    manthan_base_url: str = "https://api.manthanlabs.io"
    manthan_model: str = "anthropic.manthan.deepseek-v4.1-flash"

    # Speech-to-text. Scribe is used when both keys are present.
    elevenlabs_api_key: str = ""
    elevenlabs_model: str = "scribe_v2"
    # Pip's voice ("Piku"), for reading chat answers aloud.
    elevenlabs_voice_id: str = "EeQEodFZVtBkjtgK3HBc"
    elevenlabs_tts_model: str = "eleven_flash_v2_5"
    deepgram_api_key: str = ""
    deepgram_model: str = "nova-3"
    stt_language: str = ""  # e.g. "ml" or "en"; empty lets the provider decide

    # SQLite by default. For Supabase, paste its Postgres connection string
    # (postgresql+psycopg://...) and `uv add "psycopg[binary]"`.
    database_url: str = f"sqlite:///{(BACKEND / 'data' / 'tracker.db').as_posix()}"
    data_dir: Path = BACKEND / "data"

    @property
    def stt_provider(self) -> str | None:
        if self.elevenlabs_api_key:
            return "elevenlabs"
        if self.deepgram_api_key:
            return "deepgram"
        return None


settings = Settings()
