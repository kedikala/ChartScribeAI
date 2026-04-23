import os
from dataclasses import dataclass
from functools import lru_cache


def read_env(name: str, default: str | None = None, required: bool = False) -> str | None:
    value = os.getenv(name, default)

    if required and (value is None or str(value).strip() == ''):
        raise RuntimeError(f'Missing required environment variable: {name}')

    return value


@dataclass(frozen=True)
class Settings:
    aws_region: str
    aws_access_key_id: str
    aws_secret_access_key: str
    aws_bedrock_model_id: str
    tavily_api_key: str | None


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings(
        aws_region=read_env('AWS_REGION', required=True),
        aws_access_key_id=read_env('AWS_ACCESS_KEY_ID', required=True),
        aws_secret_access_key=read_env('AWS_SECRET_ACCESS_KEY', required=True),
        aws_bedrock_model_id=read_env('AWS_BEDROCK_MODEL_ID', required=True),
        tavily_api_key=read_env('TAVILY_API_KEY'),
    )
