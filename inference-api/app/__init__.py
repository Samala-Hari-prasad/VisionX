"""VisionX Inference API package."""

from pathlib import Path

_AI_ENGINE_APP = Path(__file__).resolve().parents[2] / "ai-engine" / "app"
if _AI_ENGINE_APP.is_dir() and str(_AI_ENGINE_APP) not in __path__:
    __path__.append(str(_AI_ENGINE_APP))
