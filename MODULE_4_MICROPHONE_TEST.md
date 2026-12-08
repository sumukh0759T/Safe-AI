# Module 4 microphone test

## Stage 1: serial diagnostic

1. Verify the six confirmed connections in [Module 4 wiring](MODULE_4_WIRING.md).
2. Install/select Arduino-ESP32 3.x for the confirmed board and compile `safebath-ai/firmware/module4_mic_diagnostic/module4_mic_diagnostic.ino`.
3. Flash and open Serial Monitor at 115200 baud.
4. Expect a 16 kHz mono/left-channel initialization message and periodic `samples`, `rms_pcm16`, `peak_pcm16`, `clipped` rows.
5. Speak at normal distance, then allow silence. RMS/peak should change; clipping should remain near zero at ordinary volume. Do not infer speech or emotion from amplitude.

If all values stay zero, check shared ground, 3V3, SD, WS, SCK and L/R=GND; confirm 3.x framework selected. A compile failure on 2.x is intentional. Do not change pins to get around a driver-version mismatch.

## Stage 2: streaming

After TLS gateway and server secrets are configured, flash `safebath-ai/firmware/module4_audio_stream/module4_audio_stream.ino`. It must report WSS connected while upload remains disabled. In admin Module 4, connect and explicitly start diagnostics. Confirm live waveform, sample rate 16000, approximately 50 frames/s, signal levels, sequence gap count and clipping. Stop diagnostics and confirm capture status returns to standby. Repeat after Wi-Fi disconnect/reconnect. Current CI cannot perform physical microphone, Wi-Fi, WSS/TLS or 30-minute soak tests; report those as unverified until run on the actual board.
