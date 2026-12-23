from typing import Literal

from pydantic import SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # The root .env (relative to apps/api), so `uv run ...` without `just` sees it too.
    # Missing in containers, where the platform sets real environment variables.
    model_config = SettingsConfigDict(env_prefix="APP_", env_file="../../.env", extra="ignore")

    env: Literal["development", "test", "production"] = "development"
    database_url: str = "postgresql+psycopg://app:app@localhost:5432/app"
    # The web origin: links in invite and password-reset emails start here.
    base_url: str = "http://localhost:3000"
    mail_provider: Literal["console", "resend"] = "console"
    resend_api_key: SecretStr | None = None
    mail_from: str | None = None
    # Demo tools (reset, simulated replies). Never available in production.
    demo_mode: bool = True
    # Optional: scores assessor fit and rewrites the screening explanation. Screening and
    # lead scores stay deterministic; without a key the rules do everything.
    openai_api_key: SecretStr | None = None
    openai_model: str = "gpt-4.1-mini"
    # The default admin, created once by ``python -m app.admin``; unset means none.
    admin_email: str | None = None
    admin_password: SecretStr | None = None
    admin_company: str = "LSP MKS"

    @property
    def demo_enabled(self) -> bool:
        return self.demo_mode and self.env != "production"

    @model_validator(mode="after")
    def check_mail(self) -> Settings:
        if self.mail_provider == "resend" and not (self.resend_api_key and self.mail_from):
            raise ValueError("APP_MAIL_PROVIDER=resend needs APP_RESEND_API_KEY and APP_MAIL_FROM")
        return self


settings = Settings()
