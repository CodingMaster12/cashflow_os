import re
from functools import lru_cache
from pathlib import Path
from typing import Annotated
from urllib.parse import urlsplit

from pydantic import AfterValidator
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_ENV = Path(__file__).resolve().parents[4] / ".env"


# Neon shows addresses that start with postgresql://. This names the driver, so they can be pasted as they are.
Database = Annotated[str, AfterValidator(lambda v: re.sub(r"^postgres(ql)?://", "postgresql+psycopg://", v.strip()))]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT_ENV, extra="ignore")
    database_url: Database
    neon_auth_base_url: str
    site_url: str
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    mail_from: str = ""

    @property
    def issuer(self) -> str:
        """Neon signs tokens as the origin of the sign-in address, without its path."""
        at = urlsplit(self.neon_auth_base_url)
        return f"{at.scheme}://{at.netloc}"

    @property
    def jwks_url(self) -> str:
        return f"{self.neon_auth_base_url.rstrip('/')}/.well-known/jwks.json"


class _Migration(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT_ENV, extra="ignore")
    migration_database_url: Database


@lru_cache
def settings() -> Settings:
    return Settings()  # type: ignore[call-arg]


def migration_url() -> str:
    return _Migration().migration_database_url  # type: ignore[call-arg]
