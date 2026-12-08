"""Independent bounded consumers for one shared Module 4 audio stream."""
from __future__ import annotations

import asyncio
import os
from collections import deque

from .acoustics import pcm16_features, speech_window_features
from .acoustic_events import MockAcousticEventProvider, provider_from_env
from .emotion import MockEmotionProvider, PretrainedEmotionProvider
from .protocol import AudioFrame

QUEUE_FRAMES = 50
VAD_THRESHOLD_PCM16 = int(os.getenv("SAFEBATH_VAD_RMS_THRESHOLD", "350"))
WINDOW_SECONDS = min(4, max(2, int(os.getenv("SAFEBATH_AUDIO_FEATURE_WINDOW_SECONDS", "2"))))


class AudioProcessingPipeline:
    """Drops stale work instead of slowing the acquisition/WebSocket loop."""
    def __init__(self, session):
        self.session = session
        self.queues = {name: asyncio.Queue(maxsize=QUEUE_FRAMES)
                       for name in ("vad", "features", "events")}
        self.tasks: list[asyncio.Task] = []
        self._stopping = False
        self.dropped_queue_frames = {name: 0 for name in ("vad", "features", "events")}
        self._vad_window: deque[bool] = deque(maxlen=5)
        self._window: deque[AudioFrame] = deque(maxlen=WINDOW_SECONDS * 50)
        self._events_window: list[AudioFrame] = []
        self._emo_provider = MockEmotionProvider()
        try:
            self._event_provider = provider_from_env()
        except ValueError:
            self._event_provider = MockAcousticEventProvider()
        self.heartbeat: dict | None = None
        self._processed_frames = 0
        self._feature_frames = 0
        self._inference_latency_ms: float | None = None
        self._inference_status = "not_configured"
        self._last_vad_active: bool | None = None
        self._last_emotion_label = "unknown"
        self._last_acoustic_event = "unknown"
        self._event_inference_latency_ms: float | None = None
        self._emotion_history: deque = deque(maxlen=3)

    def snapshot(self):
        try:
            import resource
            memory_mb = round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024, 1)
        except (ImportError, AttributeError, OSError):
            memory_mb = None
        try:
            import psutil
            cpu_percent = psutil.cpu_percent(interval=None)
        except ImportError:
            cpu_percent = None
        return {"status": "running", "deployment": "Raspberry Pi gateway",
                "heartbeat": self.heartbeat, "frames_processed": self._processed_frames,
                "queue_drops": dict(self.dropped_queue_frames),
                "emotion_inference_status": self._inference_status,
                "emotion_inference_latency_ms": self._inference_latency_ms,
                "acoustic_model": getattr(self._event_provider, "model_version", "experimental feature rules"),
                "acoustic_inference_latency_ms": self._event_inference_latency_ms,
                "cpu_percent": cpu_percent, "memory_mb": memory_mb}

    async def start(self):
        endpoint = os.getenv("SAFEBATH_EMOTION_ENDPOINT", "").strip()
        token = os.getenv("SAFEBATH_EMOTION_TOKEN", "").strip()
        model = os.getenv("SAFEBATH_EMOTION_MODEL", "").strip()
        labels = tuple(x.strip() for x in os.getenv("SAFEBATH_EMOTION_CLASSES", "").split(",") if x.strip())
        if endpoint and token and model and labels:
            try:
                self._emo_provider = PretrainedEmotionProvider(endpoint, token, model, labels)
                self.session.emotion_model = model
            except ValueError:
                self.session.emotion_model = "invalid remote configuration"
        self.tasks = [asyncio.create_task(self._vad_worker()),
                      asyncio.create_task(self._feature_worker()),
                      asyncio.create_task(self._event_worker())]

    def _put_latest(self, name: str, queue: asyncio.Queue, frame: AudioFrame):
        if queue.full():
            try: queue.get_nowait()
            except asyncio.QueueEmpty: pass
            else: self.dropped_queue_frames[name] += 1
        try: queue.put_nowait(frame)
        except asyncio.QueueFull: pass

    async def submit(self, frame: AudioFrame):
        if self._stopping:
            return
        for name, queue in self.queues.items():
            self._put_latest(name, queue, frame)

    async def stop(self):
        self._stopping = True
        for task in self.tasks:
            task.cancel()
        if self.tasks:
            await asyncio.gather(*self.tasks, return_exceptions=True)
        self.tasks.clear()

    async def _vad_worker(self):
        while True:
            frame = await self.queues["vad"].get()
            self._processed_frames += 1
            self._vad_window.append(frame.rms >= VAD_THRESHOLD_PCM16)
            active = sum(self._vad_window) >= 3
            if active != self._last_vad_active:
                self.session.record_event("speech_detected" if active else "speech_stopped",
                    sequence=frame.sequence,
                    data_quality="clipped" if frame.clipped else "valid",
                    model_version="experimental RMS VAD",
                    uncertainty="not a trained VAD; water/noise may affect activity")
                self._last_vad_active = active
            self.session.voice_activity = {
                "state": "active" if active else "inactive",
                "method": "experimental RMS gate",
                "signal_quality": "clipped" if frame.clipped else "valid",
                "threshold_pcm16": VAD_THRESHOLD_PCM16,
            }

    async def _feature_worker(self):
        target = WINDOW_SECONDS * 50
        while True:
            frame = await self.queues["features"].get()
            self._window.append(frame)
            self._feature_frames += 1
            # Overlapping 2–4s windows, recomputed at 2 Hz. This bounds Pi CPU
            # use and prevents feature extraction on every 20 ms frame.
            if len(self._window) < target or self._feature_frames % 25 != 0:
                continue
            pcm = b"".join(part.pcm for part in self._window)
            result = await asyncio.to_thread(speech_window_features, pcm, frame.sample_rate,
                                            playback_active=self.session.state == "speaking")
            self.session.features = result
            if self.session.emotion_enabled:
                if result.get("status") != "features_available":
                    self._emotion_history.clear()
                    self.session.emotion = {"label": "unknown", "score": None,
                        "uncertainty": result.get("reason", "insufficient valid speech"),
                        "status": result.get("status", "insufficient_speech")}
                elif self.session.voice_activity.get("state") != "active":
                    self._emotion_history.clear()
                    self.session.emotion = {"label": "unknown", "score": None,
                        "uncertainty": "insufficient speech activity in this window",
                        "status": "insufficient_speech"}
                else:
                    try:
                        features = await asyncio.to_thread(pcm16_features, pcm, frame.sample_rate)
                        prediction = await self._emo_provider.infer(pcm, frame.sample_rate, features)
                        if not self.session.emotion_enabled:
                            self._emotion_history.clear()
                            continue
                        if prediction.status == "available":
                            self._emotion_history.append(prediction)
                            counts = {}
                            for prior in self._emotion_history:
                                counts[prior.label] = counts.get(prior.label, 0) + 1
                            smoothed_label, count = max(counts.items(), key=lambda item: item[1])
                            stable = count >= 2
                        else:
                            self._emotion_history.clear()
                            smoothed_label, stable = "unknown", False
                        self.session.emotion = {
                            "label": smoothed_label, "score": prediction.score if stable else None,
                            "uncertainty": prediction.uncertainty if stable else "insufficient agreement across overlapping speech windows",
                            "model": prediction.model, "latency_ms": prediction.latency_ms,
                            "status": "available_smoothed" if stable else "uncertain",
                            "source": "experimental estimated vocal affect",
                        }
                        self._inference_status = prediction.status
                        self._inference_latency_ms = prediction.latency_ms
                        if smoothed_label != self._last_emotion_label:
                            self.session.record_event("emotion_prediction_changed",
                                sequence=frame.sequence,
                                data_quality=result.get("signal_quality", "unknown"),
                                uncertainty=prediction.uncertainty,
                                model_version=prediction.model,
                                detail=smoothed_label)
                            self._last_emotion_label = smoothed_label
                    except Exception as exc:
                        self.session.emotion = {"label": "unknown", "score": None,
                            "uncertainty": type(exc).__name__, "status": "model_unavailable"}
                        self._inference_status = "model_unavailable"

    async def _event_worker(self):
        while True:
            frame = await self.queues["events"].get()
            if not self.session.acoustic_enabled:
                self._events_window.clear()
                self.session.acoustic_event = {"event": "unknown", "status": "disabled",
                    "reason": "acoustic analysis requires separate session consent"}
                continue
            self._events_window.append(frame)
            if len(self._events_window) < 50:
                continue
            window, self._events_window = self._events_window[-50:], []
            pcm = b"".join(part.pcm for part in window)
            levels = sum(part.clipped for part in window)
            features = await asyncio.to_thread(pcm16_features, pcm,
                window[0].sample_rate, clipped_samples=levels, compute_spectrum=True)
            playback_active = self.session.state == "speaking"
            prediction = await self._event_provider.classify(pcm, window[0].sample_rate,
                features, playback_active=playback_active)
            self._event_inference_latency_ms = prediction.latency_ms
            self.session.acoustic_event = {"event": prediction.label,
                "experimental": prediction.status == "experimental",
                "status": prediction.status, "reason": prediction.uncertainty,
                "model": prediction.model}
            label = prediction.label
            if label != self._last_acoustic_event:
                self.session.record_event("acoustic_event_changed", sequence=window[-1].sequence,
                    data_quality=features.signal_quality,
                    model_version="experimental feature rules",
                    uncertainty=prediction.get("reason", "not evaluated"), detail=label)
                self._last_acoustic_event = label

