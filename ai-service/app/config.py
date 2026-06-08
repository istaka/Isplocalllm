from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    ollama_base_url: str = "http://localhost:11434"
    ollama_model: str = "qwen2.5:7b"
    ocr_engine: str = "tesseract"
    log_level: str = "INFO"
    upload_dir: str = "/app/uploads"

    class Config:
        env_file = ".env"


settings = Settings()
