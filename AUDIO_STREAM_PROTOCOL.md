# Module 4 audio stream protocol

## Transport and privacy

ESP32 opens `wss://<Pi TLS proxy>/api/v2/module4/audio` with a signed request. `SAFEBATH_AUDIO_DEVICE_SECRETS` contains device-specific HMAC keys on the Pi. Signature input is UTF-8 `GET\n/path\ndevice-id\nepoch-seconds\nnonce`; SHA-256 HMAC is lowercase hex. The server accepts a ±60 second timestamp and one-use 16–64 hex nonce (bounded replay cache). ESP32 waits for network time before signing. TLS certificate fingerprint pinning is required; no plaintext fallback. Dashboard WebSocket uses a first-message token and does not receive audio until `start_diagnostics` or consented `start_conversation`.

There is no continuous audio upload in standby: the ESP32 holds capture locally, and only forwards frames when the authenticated gateway sends `{"type":"capture","enabled":true}`. Session end, mute, browser disconnect and AI playback send `false`. Device heartbeats contain health metadata only.

## Binary frame, little endian

| Offset | Size | Field |
| --- | ---: | --- |
| 0 | 4 | ASCII `SBA1` |
| 4 | 1 | Protocol version `1` |
| 5 | 1 | Channels `1` (mono) |
| 6 | 2 | Header size `40` |
| 8 | 4 | Unsigned sequence number |
| 12 | 8 | Monotonic capture milliseconds since device boot |
| 20 | 4 | Sample rate (initially 16000 Hz) |
| 24 | 2 | Samples per frame (initially 320) |
| 26 | 2 | Clipped samples in this frame |
| 28 | 2 | PCM16 RMS magnitude |
| 30 | 2 | PCM16 peak magnitude |
| 32 | 4 | Cumulative device dropped frames |
| 36 | 4 | PCM payload byte length (640 initially) |
| 40 | variable | Signed PCM16 little-endian samples |

Sequence wrap is supported; duplicate, backward, malformed, oversized, non-mono, wrong-length and >100 ms frames are rejected. Initial transport target is 20 ms = 320 samples = 640 audio bytes. Dashboard event ordering is JSON `{type:audio,source,...}` then one binary payload; assistant audio is similarly tagged before bytes. No WAV wrapper is sent.

The gateway exposes bounded, lossy subscriber queues; consumers must not block capture. Per-device/session statistics track frames, gaps, reported drops, bytes, rate, clipping, RMS, peak and last arrival. Capture timestamps are monotonic and are not cross-device wall-clock forensic timestamps.
