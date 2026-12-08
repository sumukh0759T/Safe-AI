"""Speech emotion provider seam. No random or rule-based emotion claims."""
from __future__ import annotations

import base64
import time
from dataclasses import dataclass
from typing import Protocol

from .acoustics import AudioFeatures


@dataclass(frozen=True)
class EmotionResult:
    label: str
    score: float | None
    uncertainty: str
    model: str
    latency_ms: float | None
    status: str


class SpeechEmotionProvider(Protocol):
    async def infer(self, pcm: bytes, sample_rate: int,
                    features: AudioFeatures) -> EmotionResult: ...


class MockEmotionProvider:
    """Test double always returns unavailable; it never invents affect."""
    async def infer(self, pcm: bytes, sample_rate: int,
                    features: AudioFeatures) -> EmotionResult:
        return EmotionResult("unknown", None, "mock provider has no inference",
                             "mock", None, "model_unavailable")


class PretrainedEmotionProvider:
    """Optional laptop/remote inference adapter; model execution is not on Pi."""
    def __init__(self, endpoint: str, token: str, model_version: str,
                 supported_classes: tuple[str, ...], timeout_seconds: float = 3.0):
        if not endpoint.startswith("https://"):
            raise ValueError("emotion inference endpoint must use HTTPS")
        if not token or not model_version:
            raise ValueError("remote inference credentials and model version required")
        if not supported_classes:
            raise ValueError("supported model classes must be configured explicitly")
        self.endpoint, self.token, self.model_version = endpoint, token, model_version
        self.supported_classes = frozenset(supported_classes)
        self.timeout_seconds = timeout_seconds

    async def infer(self, pcm: bytes, sample_rate: int,
                    features: AudioFeatures) -> EmotionResult:
        try:
            import httpx
            started = time.perf_counter()
            async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                response = await client.post(self.endpoint,
                    headers={"Authorization": f"Bearer {self.token}"},
                    json={"model_version": self.model_version,
                          "sample_rate": sample_rate,
                          "pcm_s16le_base64": base64.b64encode(pcm).decode("ascii"),
                          "features": features.as_dict()})
                response.raise_for_status()
                data = response.json()
            label, score = data.get("label"), data.get("score")
            if label not in self.supported_classes or not isinstance(score, (int, float)) or not 0 <= score <= 1:
                return EmotionResult("unknown", None, "invalid model response", self.model_version,
                                     (time.perf_counter()-started)*1000, "invalid_response")
            return EmotionResult(label, float(score),
                "model score is uncalibrated and must not be interpreted as probability",
                self.model_version, (time.perf_counter()-started)*1000, "available")
        except Exception as exc:
            return EmotionResult("unknown", None, type(exc).__name__, self.model_version,
                                 None, "model_unavailable")
