"""Authenticated, bounded Module 4 audio WebSocket gateway."""
from __future__ import annotations

import asyncio
import hashlib
import hmac
import json
import logging
import os
import re
import time
import secrets
from datetime import datetime, timezone
from collections import OrderedDict
from collections import deque
from dataclasses import dataclass, field
from typing import Any

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from .protocol import BoundedAudioBuffer, FrameError, StreamStats, decode_frame
from .realtime import OpenAIRealtimeProvider, VoiceProviderError
from .processing import AudioProcessingPipeline
import base64

log = logging.getLogger("safebath.module4.gateway")
router = APIRouter(prefix="/api/v2/module4", tags=["module4-audio"])
DEVICE_ID = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
NONCE = re.compile(r"^[A-Fa-f0-9]{16,64}$")
MAX_CONTROL_BYTES = 2048
MAX_CONNECTIONS = 4
MAX_AUTH_NONCES = 4096
AUTH_SKEW_SECONDS = 60


@dataclass
class AudioSession:
    session_id: str
    device_id: str
    started_at: float = field(default_factory=time.time)
    last_seen: float = field(default_factory=time.time)
    stats: StreamStats = field(default_factory=StreamStats)
    buffer: BoundedAudioBuffer = field(default_factory=BoundedAudioBuffer)
    listeners: set[asyncio.Queue] = field(default_factory=set)
    state: str = "standby"
    last_error: str | None = None
    heartbeat: dict[str, Any] | None = None
    device_socket: WebSocket | None = None
    pipeline: AudioProcessingPipeline | None = None
    voice_activity: dict[str, Any] = field(default_factory=lambda: {"state": "unknown", "method": "unavailable"})
    features: dict[str, Any] = field(default_factory=lambda: {"status": "insufficient_speech"})
    acoustic_event: dict[str, Any] = field(default_factory=lambda: {"event": "unknown", "experimental": True})
    emotion: dict[str, Any] = field(default_factory=lambda: {"label": "unknown", "score": None, "status": "not_enabled"})
    emotion_enabled: bool = False
    transcript_enabled: bool = False
    acoustic_enabled: bool = False
    dashboard_dropped_frames: int = 0
    emotion_model: str = "mock: unknown"
    forensic_events: deque = field(default_factory=lambda: deque(maxlen=100))

    def record_event(self, kind: str, *, sequence: int | None = None,
                     data_quality: str = "unknown", uncertainty: str = "not evaluated",
                     model_version: str = "none", detail: str = "") -> None:
        self.forensic_events.append({
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "session_id": self.session_id, "device_id": self.device_id,
            "sequence": sequence, "kind": kind[:64], "detail": detail[:160],
            "model_version": model_version[:96], "data_quality": data_quality[:48],
            "uncertainty": uncertainty[:160], "raw_audio_stored": False,
        })

    def snapshot(self) -> dict[str, Any]:
        stats = self.stats
        return {
            "session_id": self.session_id, "device_id": self.device_id,
            "state": self.state, "connected": stats.connected,
            "last_seen": self.last_seen, "sample_rate": stats.sample_rate,
            "frame_samples": stats.frame_samples,
            "frames_received": stats.frames_received,
            "sequence_gaps": stats.sequence_gaps,
            "dropped_frames_reported": stats.frames_dropped_reported,
            "dashboard_dropped_frames": self.dashboard_dropped_frames,
            "bytes_received": stats.bytes_received,
            "rms_pcm16": stats.rms, "peak_pcm16": stats.peak,
            "clipped_samples": stats.clipped_samples,
            "buffer_utilization": self.buffer.utilization,
            "voice_activity": self.voice_activity,
            "features": self.features,
            "acoustic_event": self.acoustic_event,
            "emotion": self.emotion,
            "emotion_model": self.emotion_model,
            "forensic_events": list(self.forensic_events),
            "pipeline": self.pipeline.snapshot() if self.pipeline else {"status": "unavailable"},
            "error": self.last_error,
        }


class AudioHub:
    """Fan out one captured stream to isolated consumers with bounded queues."""
    def __init__(self) -> None:
        self.sessions: dict[str, AudioSession] = {}
        self._nonces: OrderedDict[str, float] = OrderedDict()
        self._lock = asyncio.Lock()

    def _secret(self, device_id: str) -> str | None:
        # Explicit device-to-secret pairs; never infer trust from device ID.
        for entry in os.getenv("SAFEBATH_AUDIO_DEVICE_SECRETS", "").split(","):
            device, sep, secret = entry.partition(":")
            if sep and hmac.compare_digest(device.strip(), device_id):
                return secret.strip() or None
        return None

    async def authorize(self, websocket: WebSocket) -> tuple[bool, str]:
        device_id = websocket.headers.get("x-safebath-device", "")
        timestamp = websocket.headers.get("x-safebath-timestamp", "")
        nonce = websocket.headers.get("x-safebath-nonce", "")
        signature = websocket.headers.get("x-safebath-signature", "").lower()
        if not DEVICE_ID.fullmatch(device_id) or not NONCE.fullmatch(nonce):
            return False, "invalid authentication envelope"
        try:
            issued = int(timestamp)
        except ValueError:
            return False, "invalid authentication timestamp"
        if abs(time.time() - issued) > AUTH_SKEW_SECONDS:
            return False, "authentication timestamp expired"
        secret = self._secret(device_id)
        if not secret:
            return False, "device is not provisioned"
        path = websocket.url.path
        message = f"GET\n{path}\n{device_id}\n{timestamp}\n{nonce}".encode()
        expected = hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()
        if not hmac.compare_digest(expected, signature):
            return False, "invalid device signature"
        async with self._lock:
            now = time.time()
            while self._nonces and next(iter(self._nonces.values())) < now - AUTH_SKEW_SECONDS:
                self._nonces.popitem(last=False)
            if nonce in self._nonces:
                return False, "authentication nonce already used"
            self._nonces[nonce] = now
            while len(self._nonces) > MAX_AUTH_NONCES:
                self._nonces.popitem(last=False)
        return True, device_id

    async def subscribe(self, session: AudioSession, maxsize: int = 25) -> asyncio.Queue:
        queue: asyncio.Queue = asyncio.Queue(maxsize=maxsize)
        session.listeners.add(queue)
        return queue

    async def unsubscribe(self, session: AudioSession, queue: asyncio.Queue) -> None:
        session.listeners.discard(queue)
        while not queue.empty():
            try:
                queue.get_nowait()
            except asyncio.QueueEmpty:
                break

    async def publish(self, session: AudioSession, frame: Any) -> None:
        await session.buffer.put(frame)
        if session.pipeline:
            await session.pipeline.submit(frame)
        for queue in tuple(session.listeners):
            if queue.full():
                try:
                    queue.get_nowait()
                    session.dashboard_dropped_frames += 1
                except asyncio.QueueEmpty:
                    pass
            try:
                queue.put_nowait(frame)
            except asyncio.QueueFull:
                pass

    def stats_snapshot(self) -> dict[str, Any]:
        return {device: session.snapshot() for device, session in self.sessions.items()}


hub = AudioHub()


@router.websocket("/audio")
async def audio_device_socket(websocket: WebSocket) -> None:
    ok, identity = await hub.authorize(websocket)
    if not ok:
        await websocket.close(code=4401, reason=identity)
        return
    active_sessions = sum(1 for item in hub.sessions.values() if item.stats.connected)
    if active_sessions >= MAX_CONNECTIONS and identity not in hub.sessions:
        await websocket.close(code=4429, reason="device connection capacity reached")
        return
    await websocket.accept()
    session = AudioSession(session_id=secrets.token_urlsafe(18), device_id=identity)
    session.pipeline = AudioProcessingPipeline(session)
    await session.pipeline.start()
    previous = hub.sessions.get(identity)
    if previous:
        previous.stats.connected = False
        previous.state = "reconnected"
        for listener in previous.listeners:
            try:
                listener.put_nowait(None)
            except asyncio.QueueFull:
                pass
    hub.sessions[identity] = session
    session.device_socket = websocket
    session.stats.connected = True
    session.state = "standby"
    session.record_event("microphone_connected", model_version="firmware 0.1.0",
                         uncertainty="hardware signal not yet validated")
    log.info("module4 device connected", extra={"device_id": identity, "session_id": session.session_id})
    await websocket.send_json({"type": "ready", "session_id": session.session_id,
                               "device_id": identity, "format": "pcm_s16le",
                               "sample_rate": 16000, "channels": 1,
                               "frame_samples": 320, "raw_audio_retained": False})
    try:
        while True:
            message = await websocket.receive()
            if message.get("bytes") is not None:
                packet = message["bytes"]
                if len(packet) > 8192:
                    session.stats.malformed_frames += 1
                    continue
                try:
                    frame = decode_frame(packet)
                    session.stats.observe(frame, len(packet))
                except FrameError as exc:
                    session.stats.malformed_frames += 1
                    session.last_error = str(exc)
                    continue
                session.last_seen = time.time()
                await hub.publish(session, frame)
            elif message.get("text") is not None:
                raw = message["text"]
                if len(raw.encode("utf-8")) > MAX_CONTROL_BYTES:
                    session.last_error = "control message too large"
                    continue
                try:
                    body = json.loads(raw)
                except (ValueError, TypeError):
                    session.last_error = "invalid control JSON"
                    continue
                if not isinstance(body, dict) or body.get("device_id") != identity:
                    session.last_error = "invalid control envelope"
                    continue
                kind = body.get("type")
                if kind == "heartbeat":
                    session.heartbeat = {k: body[k] for k in
                                         ("firmware", "sample_rate", "frame_samples", "sequence", "capture_ms", "dropped_frames")
                                         if k in body}
                    session.last_seen = time.time()
                    if session.pipeline:
                        session.pipeline.heartbeat = body
                elif kind == "state" and body.get("state") in {"standby", "listening", "muted"}:
                    session.state = body["state"]
                    session.last_seen = time.time()
    except WebSocketDisconnect:
        pass
    except Exception as exc:
        session.last_error = type(exc).__name__
        log.exception("module4 device socket failed", extra={"device_id": identity})
    finally:
        session.stats.connected = False
        session.record_event("microphone_disconnected", sequence=session.stats.last_sequence,
                             uncertainty="check heartbeat and network; raw audio not stored")
        session.device_socket = None
        if session.pipeline:
            await session.pipeline.stop()
        if hub.sessions.get(identity) is session:
            session.state = "offline"
        for listener in tuple(session.listeners):
            try:
                listener.put_nowait(None)
            except asyncio.QueueFull:
                pass
        log.info("module4 device disconnected", extra={"device_id": identity, "session_id": session.session_id})


@router.websocket("/dashboard")
async def dashboard_audio_socket(websocket: WebSocket) -> None:
    expected = os.getenv("SAFEBATH_AUDIO_DASHBOARD_TOKEN", "")
    if not expected:
        await websocket.close(code=4401, reason="dashboard audio token required")
        return
    await websocket.accept()
    provider = None
    try:
        auth = await asyncio.wait_for(websocket.receive_json(), timeout=5)
        supplied = auth.get("token", "") if isinstance(auth, dict) and auth.get("type") == "auth" else ""
        if not hmac.compare_digest(str(supplied), expected):
            await websocket.close(code=4401, reason="invalid dashboard token")
            return
    except (asyncio.TimeoutError, ValueError, WebSocketDisconnect):
        await websocket.close(code=4401, reason="dashboard authentication required")
        return
    try:
        while True:
            # No audio leaves the gateway until a dashboard explicitly starts
            # a diagnostic session. Idle sockets receive status only.
            session = next((s for s in hub.sessions.values() if s.stats.connected), None)
            if session is None:
                await websocket.send_json({"type": "status", "microphone": "offline", "source": "live"})
                try:
                    raw = await asyncio.wait_for(websocket.receive_text(), timeout=1.0)
                    try:
                        body = json.loads(raw)
                    except (ValueError, TypeError):
                        body = {}
                    if isinstance(body, dict) and body.get("type") in {
                        "start_diagnostics", "start_conversation", "emotion_analysis"
                    }:
                        await websocket.send_json({"type": "error", "code": "microphone_device_offline"})
                except asyncio.TimeoutError:
                    pass
                continue
            try:
                command = await asyncio.wait_for(websocket.receive_json(), timeout=1.0)
            except asyncio.TimeoutError:
                await websocket.send_json({"type": "status", "microphone": "standby",
                                           "device_id": session.device_id, "source": "live"})
                continue
            if not isinstance(command, dict) or command.get("type") not in {"start_diagnostics", "start_conversation", "end_conversation", "stop_diagnostics", "emotion_analysis", "transcript_access", "acoustic_analysis"}:
                await websocket.send_json({"type": "error", "code": "invalid_control"})
                continue
            if command["type"] == "emotion_analysis":
                session.emotion_enabled = command.get("enabled") is True and command.get("consent") is True
                session.emotion = {"label": "unknown", "score": None,
                                   "status": "enabled" if session.emotion_enabled else "disabled",
                                   "uncertainty": "estimated vocal affect; not a diagnosis"}
                await websocket.send_json({"type": "emotion_status", "enabled": session.emotion_enabled,
                                           "model": session.emotion_model, "source": "live"})
                continue
            if command["type"] == "transcript_access":
                session.transcript_enabled = command.get("enabled") is True and command.get("consent") is True
                session.record_event("transcript_access_enabled" if session.transcript_enabled else "transcript_access_disabled",
                    sequence=session.stats.last_sequence,
                    uncertainty="transcript remains transient in authorized administrator session")
                await websocket.send_json({"type": "transcript_status", "enabled": session.transcript_enabled})
                continue
            if command["type"] == "acoustic_analysis":
                session.acoustic_enabled = command.get("enabled") is True and command.get("consent") is True
                if not session.acoustic_enabled:
                    session.acoustic_event = {"event": "unknown", "status": "disabled",
                                              "reason": "acoustic analysis disabled by operator"}
                await websocket.send_json({"type": "acoustic_status", "enabled": session.acoustic_enabled})
                continue
            if command["type"] == "end_conversation":
                session.record_event("conversation_ended", model_version=session.emotion_model,
                                     uncertainty="no transcript retained")
                if provider:
                    await provider.cancel_response()
                    await provider.close()
                    provider = None
                session.state = "standby"
                session.emotion_enabled = False
                session.transcript_enabled = False
                session.acoustic_enabled = False
                session.emotion = {"label": "unknown", "score": None, "status": "disabled"}
                if session.device_socket:
                    await session.device_socket.send_json({"type": "capture", "enabled": False})
                await websocket.send_json({"type": "conversation", "state": "ended",
                                           "output": "browser", "source": "live"})
                continue
            if command["type"] == "start_conversation":
                if provider is not None:
                    await websocket.send_json({"type": "error", "code": "conversation_already_active"})
                    continue
                if command.get("consent") is not True:
                    await websocket.send_json({"type": "error", "code": "explicit_consent_required"})
                    continue
                try:
                    provider = OpenAIRealtimeProvider.from_env()
                    await provider.connect()
                except (ValueError, VoiceProviderError) as exc:
                    provider = None
                    session.state = "offline_fallback"
                    await websocket.send_json({"type": "error", "code": "voice_provider_unavailable",
                                               "detail": str(exc)[:100], "source": "live"})
                    continue
                session.state = "listening"
                session.record_event("conversation_activated", model_version=provider.model,
                                     uncertainty="provider performance not evaluated")
                if session.device_socket:
                    await session.device_socket.send_json({"type": "capture", "enabled": True})
                await websocket.send_json({"type": "conversation", "state": "listening",
                                           "output": "browser", "half_duplex": True,
                                           "source": "live"})
            if command["type"] == "stop_diagnostics":
                if provider:
                    await provider.cancel_response()
                    await provider.close()
                    provider = None
                if session.device_socket:
                    await session.device_socket.send_json({"type": "capture", "enabled": False})
                session.state = "standby"
                session.emotion_enabled = False
                session.transcript_enabled = False
                session.acoustic_enabled = False
                session.emotion = {"label": "unknown", "score": None, "status": "disabled"}
                await websocket.send_json({"type": "status", "microphone": "standby", "source": "live"})
                continue
            if command["type"] == "start_diagnostics" and session.state in {"listening", "speaking"}:
                await websocket.send_json({"type": "error", "code": "conversation_active_end_it_first"})
                continue
            queue = await hub.subscribe(session)
            session.record_event("diagnostics_activated", model_version="firmware 0.1.0",
                                 uncertainty="audio is transient; diagnostics are not a safety decision")
            if session.device_socket:
                await session.device_socket.send_json({"type": "capture", "enabled": True})
            await websocket.send_json({"type": "status", "microphone": "listening",
                                       "session_id": session.session_id, "source": "live"})
            provider_task = asyncio.create_task(provider.receive()) if provider else None
            message_task = None
            playback_active = False
            try:
                while session.stats.connected:
                    # Explicit stop arrives as text; use a task pair to keep
                    # control responsive while PCM arrives independently.
                    try:
                        message_task = asyncio.create_task(websocket.receive())
                        frame_task = asyncio.create_task(queue.get())
                        waiters = {message_task, frame_task}
                        if provider_task:
                            waiters.add(provider_task)
                        done, pending = await asyncio.wait(
                            waiters, timeout=1.0,
                            return_when=asyncio.FIRST_COMPLETED)
                        for task in pending:
                            if task is not provider_task:
                                task.cancel()
                        message_ready = message_task in done
                        if not done:
                            await websocket.send_json({"type": "stats", **session.snapshot()})
                            continue
                        if message_ready:
                            control = message_task.result()
                            message_task = None
                            if control.get("text"):
                                try:
                                    body = json.loads(control["text"])
                                except ValueError:
                                    body = {}
                                if isinstance(body, dict) and body.get("type") == "stop_diagnostics":
                                    session.record_event("diagnostics_stopped", sequence=session.stats.last_sequence,
                                                         uncertainty="raw audio not retained")
                                    if provider:
                                        await provider.cancel_response()
                                        await provider.close()
                                        provider = None
                                    if session.device_socket:
                                        await session.device_socket.send_json({"type": "capture", "enabled": False})
                                    session.state = "standby"
                                    session.emotion_enabled = False
                                    session.transcript_enabled = False
                                    session.acoustic_enabled = False
                                    session.emotion = {"label": "unknown", "score": None, "status": "disabled"}
                                    break
                                if isinstance(body, dict) and body.get("type") == "end_conversation":
                                    session.record_event("conversation_ended", sequence=session.stats.last_sequence,
                                                         model_version=provider.model if provider else "none",
                                                         uncertainty="no transcript retained")
                                    if provider:
                                        await provider.cancel_response()
                                        await provider.close()
                                        provider = None
                                    session.state = "standby"
                                    session.emotion_enabled = False
                                    session.transcript_enabled = False
                                    session.acoustic_enabled = False
                                    session.emotion = {"label": "unknown", "score": None, "status": "disabled"}
                                    if session.device_socket:
                                        await session.device_socket.send_json({"type": "capture", "enabled": False})
                                    break
                                if isinstance(body, dict) and body.get("type") == "mute_microphone":
                                    session.record_event("microphone_muted", sequence=session.stats.last_sequence,
                                                         uncertainty="capture disabled by gateway")
                                    if session.device_socket:
                                        await session.device_socket.send_json({"type": "capture", "enabled": False})
                                    if provider:
                                        await provider.cancel_response()
                                    playback_active = False
                                    session.state = "muted"
                                    session.emotion_enabled = False
                                    session.transcript_enabled = False
                                    session.acoustic_enabled = False
                                    session.emotion = {"label": "unknown", "score": None, "status": "disabled"}
                                if isinstance(body, dict) and body.get("type") == "resume_microphone":
                                    if provider and session.state == "muted" and not playback_active:
                                        session.record_event("microphone_resumed", sequence=session.stats.last_sequence,
                                                             uncertainty="half-duplex session")
                                        session.state = "listening"
                                        if session.device_socket:
                                            await session.device_socket.send_json({"type": "capture", "enabled": True})
                                        await websocket.send_json({"type": "conversation", "state": "listening",
                                                                   "half_duplex": True, "source": "live"})
                                    else:
                                        await websocket.send_json({"type": "error", "code": "cannot_resume_microphone"})
                                if isinstance(body, dict) and body.get("type") == "cancel_response":
                                    session.record_event("playback_cancelled", sequence=session.stats.last_sequence,
                                                         model_version=provider.model if provider else "none",
                                                         uncertainty="browser playback cancellation requested")
                                    if provider:
                                        await provider.cancel_response()
                                    playback_active = False
                                    await asyncio.sleep(0.7)
                                    if provider and session.state != "muted":
                                        if session.device_socket:
                                            await session.device_socket.send_json({"type": "capture", "enabled": True})
                                        session.state = "listening"
                                        await websocket.send_json({"type": "conversation", "state": "listening",
                                                                   "half_duplex": True, "source": "live"})
                                if isinstance(body, dict) and body.get("type") == "start_conversation":
                                    if body.get("consent") is not True:
                                        await websocket.send_json({"type": "error", "code": "explicit_consent_required"})
                                    elif provider is not None:
                                        await websocket.send_json({"type": "error", "code": "conversation_already_active"})
                                    else:
                                        try:
                                            provider = OpenAIRealtimeProvider.from_env()
                                            await provider.connect()
                                            provider_task = asyncio.create_task(provider.receive())
                                            session.state = "listening"
                                            await websocket.send_json({"type": "conversation", "state": "listening",
                                                                       "output": "browser", "half_duplex": True,
                                                                       "source": "live"})
                                        except (ValueError, VoiceProviderError) as exc:
                                            provider = None
                                            session.state = "offline_fallback"
                                            await websocket.send_json({"type": "error", "code": "voice_provider_unavailable",
                                                                       "detail": str(exc)[:100], "source": "live"})
                                if isinstance(body, dict) and body.get("type") == "emotion_analysis":
                                    session.emotion_enabled = body.get("enabled") is True and body.get("consent") is True
                                    session.emotion = {"label": "unknown", "score": None,
                                        "status": "enabled" if session.emotion_enabled else "disabled",
                                        "uncertainty": "estimated vocal affect; not a diagnosis"}
                                    await websocket.send_json({"type": "emotion_status",
                                        "enabled": session.emotion_enabled,
                                        "model": session.emotion_model, "source": "live"})
                                if isinstance(body, dict) and body.get("type") == "transcript_access":
                                    session.transcript_enabled = body.get("enabled") is True and body.get("consent") is True
                                    await websocket.send_json({"type": "transcript_status",
                                                               "enabled": session.transcript_enabled})
                                if isinstance(body, dict) and body.get("type") == "acoustic_analysis":
                                    session.acoustic_enabled = body.get("enabled") is True and body.get("consent") is True
                                    if not session.acoustic_enabled:
                                        session.acoustic_event = {"event": "unknown", "status": "disabled",
                                                                  "reason": "acoustic analysis disabled by operator"}
                                    await websocket.send_json({"type": "acoustic_status",
                                                               "enabled": session.acoustic_enabled})
                                if isinstance(body, dict) and body.get("type") == "playback_complete":
                                    playback_active = False
                                    await asyncio.sleep(0.7)  # half-duplex echo tail
                                    if provider and session.state != "muted":
                                        if session.device_socket:
                                            await session.device_socket.send_json({"type": "capture", "enabled": True})
                                        session.state = "listening"
                                        await websocket.send_json({"type": "conversation", "state": "listening",
                                                                   "half_duplex": True, "source": "live"})
                            continue
                        if provider_task and provider_task in done:
                            try:
                                event = provider_task.result()
                            except VoiceProviderError as exc:
                                session.last_error = str(exc)
                                session.record_event("ai_provider_failure", sequence=session.stats.last_sequence,
                                    model_version=provider.model if provider else "unknown",
                                    uncertainty=str(exc)[:160])
                                await websocket.send_json({"type": "error", "code": "voice_provider_failed"})
                                if provider:
                                    await provider.close()
                                provider = None
                                session.state = "offline_fallback"
                                provider_task = None
                                continue
                            kind = event.get("type", "event")
                            if kind == "input_audio_buffer.speech_started":
                                session.record_event("speech_detected", sequence=session.stats.last_sequence,
                                    model_version=provider.model if provider else "none",
                                    data_quality="valid" if session.stats.clipped_samples == 0 else "clipped",
                                    uncertainty="provider VAD; detection performance not evaluated")
                            elif kind == "input_audio_buffer.speech_stopped":
                                session.record_event("speech_stopped", sequence=session.stats.last_sequence,
                                    model_version=provider.model if provider else "none",
                                    uncertainty="provider VAD; no transcript stored")
                            elif kind == "response.output_audio.done":
                                session.record_event("assistant_playback_generated", sequence=session.stats.last_sequence,
                                    model_version=provider.model if provider else "none",
                                    uncertainty="playback completion awaits browser acknowledgement")
                            if kind == "response.output_audio.delta" and not playback_active:
                                playback_active = True
                                session.state = "speaking"
                                if session.device_socket:
                                    await session.device_socket.send_json({"type": "capture", "enabled": False})
                                await websocket.send_json({"type": "conversation", "state": "speaking",
                                                           "output": "browser", "half_duplex": True,
                                                           "source": "live"})
                            if kind == "response.output_audio.delta":
                                await websocket.send_json({"type": "audio", "source": "assistant",
                                                           "sample_rate": 24000,
                                                           "sequence": event.get("item_id", "response")})
                                await websocket.send_bytes(base64.b64decode(event.get("delta", ""), validate=True))
                            else:
                                safe = {k: event[k] for k in ("type", "delta", "transcript", "item_id") if k in event}
                                if kind in {"response.output_audio.done", "response.done",
                                            "input_audio_buffer.speech_started",
                                            "input_audio_buffer.speech_stopped", "error", "rate_limits.updated"}:
                                    await websocket.send_json({"type": "provider_event", "event_type": kind,
                                                               **{k: v for k, v in safe.items() if k != "type"},
                                                               "source": "live"})
                                if kind == "response.output_audio_transcript.delta" and session.transcript_enabled:
                                    await websocket.send_json({"type": "transcript_delta",
                                        "item_id": event.get("item_id", "assistant"),
                                        "text": str(event.get("delta", ""))[:500], "source": "live"})
                            provider_task = asyncio.create_task(provider.receive()) if provider else None
                            continue
                        frame = frame_task.result()
                    except asyncio.TimeoutError:
                        await websocket.send_json({"type": "stats", **session.snapshot()})
                        continue
                    if frame is None:
                        break
                    # Dashboard gets PCM16 only during an explicitly authorized session.
                    if provider and not playback_active and session.state != "muted":
                        try:
                            await provider.send_audio(frame.pcm, frame.sample_rate)
                        except VoiceProviderError as exc:
                            session.last_error = str(exc)
                            session.record_event("ai_provider_failure", sequence=frame.sequence,
                                model_version=provider.model if provider else "unknown",
                                data_quality="clipped" if frame.clipped else "valid",
                                uncertainty=str(exc)[:160])
                            await websocket.send_json({"type": "error", "code": "voice_provider_failed"})
                            await provider.close()
                            provider = None
                            session.state = "offline_fallback"
                    await websocket.send_json({"type": "audio", "source": "microphone",
                                               "sequence": frame.sequence, "sample_rate": frame.sample_rate,
                                               "samples": frame.samples})
                    await websocket.send_bytes(frame.pcm)
                    await websocket.send_json({"type": "frame", "session_id": session.session_id,
                                               "sequence": frame.sequence, "capture_ms": frame.capture_ms,
                                               "sample_rate": frame.sample_rate, "samples": frame.samples,
                                               "rms_pcm16": frame.rms, "peak_pcm16": frame.peak,
                                               "clipped": frame.clipped, "source": "live"})
            finally:
                await hub.unsubscribe(session, queue)
                if message_task and not message_task.done():
                    message_task.cancel()
                    await asyncio.gather(message_task, return_exceptions=True)
                if provider_task and not provider_task.done():
                    provider_task.cancel()
    except WebSocketDisconnect:
        return
    finally:
        session = next((s for s in hub.sessions.values() if s.stats.connected), None)
        if session and session.device_socket:
            try:
                await session.device_socket.send_json({"type": "capture", "enabled": False})
            except Exception:
                pass
        if provider:
            await provider.cancel_response()
            await provider.close()
