"""Cheap acoustic features and independent, explicitly experimental event rules."""
from __future__ import annotations

import math
import struct
from dataclasses import asdict, dataclass


@dataclass(frozen=True)
class AudioFeatures:
    duration_ms: float
    rms: float
    peak: int
    zero_crossing_rate: float
    spectral_centroid_hz: float | None
    clipping_ratio: float
    signal_quality: str
    log_mel: tuple[tuple[float, ...], ...] | None = None
    mfcc: tuple[tuple[float, ...], ...] | None = None

    def as_dict(self):
        return asdict(self)


def pcm16_features(pcm: bytes, sample_rate: int, *, clipped_samples: int = 0,
                   compute_spectrum: bool = False) -> AudioFeatures:
    if sample_rate <= 0 or len(pcm) % 2:
        raise ValueError("expected even-length PCM16 and positive sample rate")
    count = len(pcm) // 2
    if count == 0:
        return AudioFeatures(0, 0, 0, 0, None, 0, "insufficient")
    samples = struct.unpack("<" + "h" * count, pcm)
    rms = math.sqrt(sum(v * v for v in samples) / count) / 32768
    peak = max(abs(v) for v in samples)
    zcr = sum((a < 0) != (b < 0) for a, b in zip(samples, samples[1:])) / max(1, count - 1)
    centroid = None
    if compute_spectrum and count >= 64:
        try:
            import numpy as np
            n = min(count, 512)
            chunk = np.asarray(samples[:n], dtype=np.float32)
            magnitude = np.abs(np.fft.rfft(chunk * np.hanning(n)))
            frequencies = np.fft.rfftfreq(n, 1 / sample_rate)
            centroid = float((frequencies * magnitude).sum() / magnitude.sum()) if magnitude.sum() else 0.0
        except ImportError:
            centroid = None
    clip_ratio = min(1.0, max(0, clipped_samples) / count)
    if clip_ratio > 0.01:
        quality = "clipped"
    elif rms < 0.002:
        quality = "very_quiet"
    else:
        quality = "usable"
    return AudioFeatures(count * 1000 / sample_rate, rms, peak, zcr,
                         centroid, clip_ratio, quality)


def classify_acoustic(features: AudioFeatures, *, playback_active: bool = False) -> dict:
    """Low-cost monitoring rules. Not a trained classifier or safety decision."""
    if playback_active:
        event = "unknown"
        reason = "AI playback active; microphone analysis suppressed"
    elif features.signal_quality == "very_quiet":
        event, reason = "silence", "low frame RMS"
    elif features.signal_quality != "usable":
        event, reason = "unknown", "signal quality is insufficient"
    elif features.rms > 0.75 and features.spectral_centroid_hz is not None and features.spectral_centroid_hz < 1200:
        event, reason = "possible_impact", "experimental loud low-centroid frame rule"
    else:
        event, reason = "unknown", "no supported event classifier configured"
    return {"event": event, "experimental": True, "reason": reason,
            "possible_vocal_distress": "unknown"}


def speech_window_features(pcm: bytes, sample_rate: int, *, playback_active: bool = False) -> dict:
    """Extract bounded MFCC/log-mel/pitch summaries for a 2–4s speech window.

    NumPy/FFT work is called by a worker thread and is intentionally separate
    from the websocket receive loop. This extracts features only; it does not
    classify emotion or acoustic events.
    """
    if playback_active:
        return {"status": "unavailable", "reason": "assistant playback contamination"}
    if sample_rate < 8000 or len(pcm) < sample_rate * 4:
        return {"status": "insufficient_speech", "duration_ms": len(pcm) / 2 / max(1, sample_rate) * 1000}
    try:
        import numpy as np
    except ImportError:
        return {"status": "model_unavailable", "reason": "NumPy feature runtime unavailable"}
    signal = np.frombuffer(pcm, dtype="<i2").astype(np.float32) / 32768.0
    duration = len(signal) / sample_rate
    frame_len = max(256, round(sample_rate * 0.032))
    hop = max(128, round(sample_rate * 0.016))
    if len(signal) < frame_len:
        return {"status": "insufficient_speech", "duration_ms": duration * 1000}
    starts = np.arange(0, len(signal) - frame_len + 1, hop)
    window = np.hanning(frame_len).astype(np.float32)
    frames = np.stack([signal[s:s + frame_len] * window for s in starts])
    rms = np.sqrt(np.mean(frames * frames, axis=1) + 1e-12)
    active = rms >= 0.008
    if active.mean() < 0.15:
        return {"status": "insufficient_speech", "duration_ms": duration * 1000,
                "speech_fraction": float(active.mean())}
    nfft = 1 << (frame_len - 1).bit_length()
    spec = np.abs(np.fft.rfft(frames, n=nfft, axis=1))
    power = spec * spec
    hz_to_mel = lambda hz: 2595.0 * np.log10(1.0 + hz / 700.0)
    mel_to_hz = lambda mel: 700.0 * (10.0 ** (mel / 2595.0) - 1.0)
    mels = np.linspace(hz_to_mel(80), hz_to_mel(sample_rate / 2), 26)
    bins_hz = np.fft.rfftfreq(nfft, 1 / sample_rate)
    bank = np.zeros((24, len(bins_hz)), dtype=np.float32)
    hz_points = mel_to_hz(mels)
    for band in range(24):
        left, center, right = hz_points[band:band + 3]
        bank[band] = np.maximum(0, np.minimum((bins_hz-left)/(center-left), (right-bins_hz)/(right-center)))
    mel_energy = np.maximum(power @ bank.T / max(1, frame_len), 1e-10)
    log_mel = np.log(mel_energy)
    coeff = np.empty((len(log_mel), 13), dtype=np.float32)
    for k in range(13):
        coeff[:, k] = np.sum(log_mel * np.cos(np.pi*k*(np.arange(24)+0.5)/24), axis=1)
    # FFT autocorrelation pitch estimate; retain only clearly periodic voiced frames.
    centered = frames - frames.mean(axis=1, keepdims=True)
    fft = np.fft.rfft(centered, n=2*frame_len, axis=1)
    autocorr = np.fft.irfft(fft * np.conj(fft), axis=1)[:, :frame_len]
    low_lag = max(1, int(sample_rate / 400))
    high_lag = min(frame_len - 1, int(sample_rate / 65))
    region = autocorr[:, low_lag:high_lag+1]
    lag = low_lag + region.argmax(axis=1)
    strength = region.max(axis=1) / np.maximum(autocorr[:, 0], 1e-10)
    voiced = active & (strength >= 0.35)
    pitches = sample_rate / lag[voiced] if voiced.any() else np.array([], dtype=np.float32)
    centroid = (spec * bins_hz).sum(axis=1) / np.maximum(spec.sum(axis=1), 1e-10)
    zcr = np.mean(np.signbit(frames[:, 1:]) != np.signbit(frames[:, :-1]), axis=1)
    return {
        "status": "features_available", "duration_ms": round(duration * 1000),
        "speech_fraction": float(active.mean()), "rms_mean": float(rms.mean()),
        "rms_variation": float(rms.std()),
        "pitch_median_hz": float(np.median(pitches)) if len(pitches) else None,
        "pitch_variation_hz": float(np.std(pitches)) if len(pitches) else None,
        "spectral_centroid_hz": float(centroid.mean()),
        "zero_crossing_rate": float(zcr.mean()),
        "pause_fraction": float(1 - active.mean()),
        "background_noise_rms": float(np.median(rms[~active])) if (~active).any() else None,
        "log_mel_mean": log_mel.mean(axis=0).astype(float).tolist(),
        "mfcc_mean": coeff.mean(axis=0).astype(float).tolist(),
        "mfcc_variation": coeff.std(axis=0).astype(float).tolist(),
        "speaking_rate": None,
        "signal_quality": "clipped" if np.mean(np.abs(signal) >= .995) > .01 else "usable",
    }
