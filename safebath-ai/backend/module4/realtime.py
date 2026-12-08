"""Replaceable server-side Realtime speech provider (official GA event schema)."""
from __future__ import annotations

import asyncio
import base64
import json
import os
import struct
import time
from urllib.parse import quote
from typing import Any, Protocol


class VoiceProviderError(RuntimeError):
    """Sanitized provider error; never contains credentials or raw audio."""


class VoiceAIProvider(Protocol):
    async def connect(self) -> None: ...
    async def send_audio(self, pcm16le: bytes, sample_rate: int) -> None: ...
    async def receive(self) -> dict[str, Any]: ...
    async def cancel_response(self) -> None: ...
    async def close(self) -> None: ...


class LocalFallbackProvider:
    """Offline status only; does not fabricate speech recognition or answers."""
    connected = False
    async def connect(self): raise VoiceProviderError("offline fallback has no speech model")
    async def send_audio(self, pcm16le: bytes, sample_rate: int): raise VoiceProviderError("offline speech unavailable")
    async def receive(self): raise VoiceProviderError("offline speech unavailable")
    async def cancel_response(self): return None
    async def close(self): return None


class OpenAIRealtimeProvider:
    def __init__(self, *, api_key: str, model: str, voice: str = "marin",
                 session_seconds: int = 900, max_session_seconds: int = 1800,
                 websocket_factory=None):
        if not api_key:
            raise ValueError("API key is required")
        if not 30 <= session_seconds <= max_session_seconds <= 3600:
            raise ValueError("invalid session limits")
        self._api_key, self.model, self.voice = api_key, model, voice
        self.session_seconds = session_seconds
        self._factory = websocket_factory
        self._socket = None
        self._started = 0.0
        self._response_active = False
        self.usage: dict[str, int] = {}

    @classmethod
    def from_env(cls, websocket_factory=None):
        key = os.getenv("OPENAI_API_KEY", "").strip()
        model = os.getenv("SAFEBATH_REALTIME_MODEL", "gpt-realtime-2.1").strip()
        if not key:
            raise ValueError("OPENAI_API_KEY is not configured")
        return cls(api_key=key, model=model,
                   voice=os.getenv("SAFEBATH_REALTIME_VOICE", "marin"),
                   session_seconds=int(os.getenv("SAFEBATH_REALTIME_SESSION_SECONDS", "900")),
                   max_session_seconds=int(os.getenv("SAFEBATH_REALTIME_MAX_SESSION_SECONDS", "1800")),
                   websocket_factory=websocket_factory)

    async def connect(self) -> None:
        if self._factory is None:
            try:
                from websockets.asyncio.client import connect
            except ImportError as exc:
                raise VoiceProviderError("websocket client dependency unavailable") from exc
            self._factory = connect
        url = f"wss://api.openai.com/v1/realtime?model={quote(self.model, safe='')}"
        try:
            self._socket = await self._factory(url, additional_headers={
                "Authorization": f"Bearer {self._api_key}"}, open_timeout=10,
                max_size=1_000_000, max_queue=8, ping_interval=20, ping_timeout=10)
            self._started = time.monotonic()
            await self._send({"type": "session.update", "session": {
                "type": "realtime", "model": self.model,
                "output_modalities": ["audio"],
                "instructions": (
                    "You are SafeBath AI. Speak calmly and briefly. You provide "
                    "general bathroom safety assistance, not medical diagnosis. "
                    "Never claim a caretaker was notified. Ask a clear question "
                    "when safety is uncertain. Emergency decisions belong to "
                    "the deterministic safety system. Respond in the language "
                    "the occupant is using when supported."
                ),
                "audio": {
                    "input": {"format": {"type": "audio/pcm", "rate": 24000},
                              "turn_detection": {"type": "semantic_vad"}},
                    "output": {"format": {"type": "audio/pcm", "rate": 24000},
                               "voice": self.voice},
                },
            }})
        except Exception as exc:
            self._socket = None
            raise VoiceProviderError(type(exc).__name__) from None

    async def _send(self, event: dict[str, Any]) -> None:
        if self._socket is None:
            raise VoiceProviderError("provider is disconnected")
        await self._socket.send(json.dumps(event, separators=(",", ":")))

    async def send_audio(self, pcm16le: bytes, sample_rate: int = 16000) -> None:
        if sample_rate not in {16000, 24000} or len(pcm16le) % 2 or not pcm16le:
            raise ValueError("Expected mono PCM16 at 16 kHz from Module 4 or 24 kHz")
        if time.monotonic() - self._started > self.session_seconds:
            raise VoiceProviderError("session duration limit reached")
        if sample_rate == 16000:
            samples = struct.unpack("<" + "h" * (len(pcm16le) // 2), pcm16le)
            converted = []
            for out_index in range(len(samples) * 3 // 2):
                position = out_index * 2 / 3
                left = int(position)
                fraction = position - left
                right = min(left + 1, len(samples) - 1)
                converted.append(round(samples[left] + (samples[right] - samples[left]) * fraction))
            pcm16le = struct.pack("<" + "h" * len(converted), *converted)
        await self._send({"type": "input_audio_buffer.append",
                          "audio": base64.b64encode(pcm16le).decode("ascii")})

    async def receive(self) -> dict[str, Any]:
        if self._socket is None:
            raise VoiceProviderError("provider is disconnected")
        try:
            raw = await asyncio.wait_for(self._socket.recv(), timeout=30)
            event = json.loads(raw)
            if not isinstance(event, dict) or not isinstance(event.get("type"), str):
                raise ValueError("invalid event")
            if event["type"] == "response.created":
                self._response_active = True
            elif event["type"] == "response.done":
                self._response_active = False
                response = event.get("response", {})
                usage = response.get("usage", {}) if isinstance(response, dict) else {}
                self.usage = {k: int(v) for k, v in usage.items()
                              if k.endswith("tokens") and isinstance(v, (int, float))}
            elif event["type"] == "error":
                error = event.get("error", {})
                code = error.get("code", "provider_error") if isinstance(error, dict) else "provider_error"
                raise VoiceProviderError(str(code)[:80])
            return event
        except asyncio.TimeoutError:
            raise VoiceProviderError("provider response timeout") from None
        except VoiceProviderError:
            raise
        except Exception as exc:
            raise VoiceProviderError(type(exc).__name__) from None

    async def cancel_response(self) -> None:
        if self._socket and self._response_active:
            await self._send({"type": "response.cancel"})
            self._response_active = False

    async def close(self) -> None:
        socket, self._socket = self._socket, None
        if socket:
            try:
                await socket.close()
            except Exception:
                pass
