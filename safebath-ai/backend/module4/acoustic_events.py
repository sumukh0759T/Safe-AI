"""Replaceable acoustic-event providers, independent of speech emotion."""
from __future__ import annotations

import base64
import os
import time
from dataclasses import dataclass
from typing import Protocol

from .acoustics import AudioFeatures, classify_acoustic


@dataclass(frozen=True)
class AcousticEventResult:
    label: str
    model: str
    latency_ms: float | None
    status: str
    uncertainty: str


class AcousticEventProvider(Protocol):
    async def classify(self, pcm: bytes, sample_rate: int,
                       features: AudioFeatures, *, playback_active: bool) -> AcousticEventResult: ...


class MockAcousticEventProvider:
    """Safe unknown result for tests and missing-model deployments."""
    async def classify(self, pcm, sample_rate, features, *, playback_active=False):
        return AcousticEventResult("unknown", "mock", None, "model_unavailable",
                                   "no acoustic classifier configured")


class ExperimentalRuleAcousticEventProvider:
    """Low-cost event heuristic; never presented as a trained classifier."""
    async def classify(self, pcm, sample_rate, features, *, playback_active=False):
        result = classify_acoustic(features, playback_active=playback_active)
        return AcousticEventResult(result["event"], "experimental feature rules", None,
                                   "experimental", result["reason"])


class PretrainedAcousticEventProvider:
    """Laptop/remote HTTPS model adapter. The approved model owns its labels."""
    def __init__(self, endpoint: str, token: str, model_version: str,
                 supported_classes: tuple[str, ...], timeout_seconds: float = 3.0):
        if not endpoint.startswith("https://") or not token or not model_version or not supported_classes:
            raise ValueError("HTTPS endpoint, token, model version and supported classes are required")
        self.endpoint, self.token, self.model_version = endpoint, token, model_version
        self.supported_classes = frozenset(supported_classes)
        self.timeout_seconds = timeout_seconds

    async def classify(self, pcm, sample_rate, features, *, playback_active=False):
        if playback_active or features.signal_quality != "usable":
            return AcousticEventResult("unknown", self.model_version, None, "insufficient_signal",
                                       "playback contamination or poor signal")
        try:
            import httpx
            started = time.perf_counter()
            async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                response = await client.post(self.endpoint,
                    headers={"Authorization": f"Bearer {self.token}"},
                    json={"model_version": self.model_version, "sample_rate": sample_rate,
                          "pcm_s16le_base64": base64.b64encode(pcm).decode("ascii"),
                          "features": features.as_dict()})
                response.raise_for_status()
                data = response.json()
            label = data.get("label")
            if label not in self.supported_classes:
                return AcousticEventResult("unknown", self.model_version,
                    (time.perf_counter()-started)*1000, "invalid_response", "unsupported class")
            return AcousticEventResult(label, self.model_version,
                (time.perf_counter()-started)*1000, "available",
                "event score not supplied or calibrated")
        except Exception as exc:
            return AcousticEventResult("unknown", self.model_version, None,
                                       "model_unavailable", type(exc).__name__)


def provider_from_env():
    endpoint = os.getenv("SAFEBATH_ACOUSTIC_ENDPOINT", "").strip()
    token = os.getenv("SAFEBATH_ACOUSTIC_TOKEN", "").strip()
    model = os.getenv("SAFEBATH_ACOUSTIC_MODEL", "").strip()
    labels = tuple(item.strip() for item in os.getenv("SAFEBATH_ACOUSTIC_CLASSES", "").split(",") if item.strip())
    if endpoint and token and model and labels:
        return PretrainedAcousticEventProvider(endpoint, token, model, labels)
    return ExperimentalRuleAcousticEventProvider()
