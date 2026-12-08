"""Bounded Module 4 PCM frame protocol and session bookkeeping."""
from __future__ import annotations

import asyncio
import struct
import time
from collections import deque
from dataclasses import dataclass
from typing import Deque

MAGIC = b"SBA1"
VERSION = 1
HEADER = struct.Struct("<4sBBHIQ I H H H H I I")
HEADER_BYTES = HEADER.size
MAX_SAMPLE_RATE = 48000
MAX_FRAME_SAMPLES = 2048
MAX_PACKET_BYTES = HEADER_BYTES + MAX_FRAME_SAMPLES * 2


class FrameError(ValueError):
    """Invalid binary audio frame."""


@dataclass(frozen=True)
class AudioFrame:
    sequence: int
    capture_ms: int
    sample_rate: int
    samples: int
    clipped: int
    rms: int
    peak: int
    dropped_total: int
    pcm: bytes

    @property
    def duration_ms(self) -> float:
        return self.samples * 1000 / self.sample_rate


def encode_frame(frame: AudioFrame) -> bytes:
    validate_frame(frame)
    return HEADER.pack(MAGIC, VERSION, 1, HEADER_BYTES, frame.sequence,
                       frame.capture_ms, frame.sample_rate, frame.samples,
                       frame.clipped, frame.rms, frame.peak,
                       frame.dropped_total, len(frame.pcm)) + frame.pcm


def validate_frame(frame: AudioFrame) -> None:
    if not 0 <= frame.sequence <= 0xFFFFFFFF:
        raise FrameError("sequence out of range")
    if not 0 <= frame.capture_ms <= 0xFFFFFFFFFFFFFFFF:
        raise FrameError("capture timestamp out of range")
    if not 8000 <= frame.sample_rate <= MAX_SAMPLE_RATE:
        raise FrameError("unsupported sample rate")
    if not 1 <= frame.samples <= MAX_FRAME_SAMPLES:
        raise FrameError("unsupported sample count")
    if frame.samples * 1000 / frame.sample_rate > 100:
        raise FrameError("audio frame exceeds 100 ms")
    if len(frame.pcm) != frame.samples * 2:
        raise FrameError("PCM payload length does not match sample count")
    if not 0 <= frame.clipped <= frame.samples:
        raise FrameError("clipped sample count out of range")
    if not 0 <= frame.rms <= 65535 or not 0 <= frame.peak <= 32768:
        raise FrameError("audio level out of range")


def decode_frame(packet: bytes) -> AudioFrame:
    if len(packet) < HEADER_BYTES or len(packet) > MAX_PACKET_BYTES:
        raise FrameError("packet length out of range")
    (magic, version, channels, header_bytes, seq, capture, rate, samples,
     clipped, rms, peak, dropped, pcm_bytes) = HEADER.unpack_from(packet)
    if magic != MAGIC or version != VERSION or channels != 1 or header_bytes != HEADER_BYTES:
        raise FrameError("unsupported frame header")
    if pcm_bytes != len(packet) - HEADER_BYTES:
        raise FrameError("declared PCM payload length mismatch")
    frame = AudioFrame(seq, capture, rate, samples, clipped, rms, peak,
                       dropped, packet[HEADER_BYTES:])
    validate_frame(frame)
    return frame


@dataclass
class StreamStats:
    connected: bool = False
    last_frame_at: float | None = None
    last_sequence: int | None = None
    frames_received: int = 0
    frames_dropped_reported: int = 0
    sequence_gaps: int = 0
    malformed_frames: int = 0
    bytes_received: int = 0
    sample_rate: int = 0
    frame_samples: int = 0
    rms: float | None = None
    peak: int | None = None
    clipped_samples: int = 0

    def observe(self, frame: AudioFrame, packet_size: int,
                now: float | None = None) -> None:
        if self.last_sequence is not None:
            delta = (frame.sequence - self.last_sequence) & 0xFFFFFFFF
            if delta == 0 or delta >= 0x80000000:
                raise FrameError("duplicate or out-of-order sequence")
            self.sequence_gaps += max(0, delta - 1)
        self.last_sequence = frame.sequence
        self.frames_received += 1
        self.frames_dropped_reported = frame.dropped_total
        self.bytes_received += packet_size
        self.last_frame_at = time.monotonic() if now is None else now
        self.sample_rate, self.frame_samples = frame.sample_rate, frame.samples
        self.rms, self.peak = float(frame.rms), frame.peak
        self.clipped_samples += frame.clipped


class BoundedAudioBuffer:
    """Per-connection queue bounded by frame count and total bytes."""
    def __init__(self, max_frames: int = 50, max_bytes: int = 64_000):
        if max_frames < 1 or max_bytes < HEADER_BYTES + 2:
            raise ValueError("buffer bounds are too small")
        self._queue: Deque[AudioFrame] = deque()
        self.max_frames, self.max_bytes = max_frames, max_bytes
        self._bytes = 0
        self._condition = asyncio.Condition()

    @property
    def utilization(self) -> float:
        return min(1.0, max(len(self._queue) / self.max_frames,
                            self._bytes / self.max_bytes))

    async def put(self, frame: AudioFrame) -> bool:
        size = len(frame.pcm)
        if size > self.max_bytes:
            return False
        async with self._condition:
            while self._queue and (len(self._queue) >= self.max_frames or
                                   self._bytes + size > self.max_bytes):
                self._bytes -= len(self._queue.popleft().pcm)
            self._queue.append(frame)
            self._bytes += size
            self._condition.notify()
        return True

    async def get(self) -> AudioFrame:
        async with self._condition:
            await self._condition.wait_for(lambda: bool(self._queue))
            frame = self._queue.popleft()
            self._bytes -= len(frame.pcm)
            return frame


def now_ms() -> int:
    return time.monotonic_ns() // 1_000_000
