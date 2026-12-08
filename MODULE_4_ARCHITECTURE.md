# Module 4 architecture

Phase 2 is isolated to Module 4. The existing simulated provider stays the default for the care and admin shell; Module 4's technical console connects to the live gateway only after an administrator supplies the gateway address/token and explicitly starts diagnostics or a voice session.

```text
INMP441 (GPIO33 SD, GPIO32 SCK, GPIO25 WS, L/R low)
  → ESP32 I2S RX / bounded 8-frame DMA consumer queue
  → pinned WSS device endpoint + signed HMAC handshake
  → Raspberry Pi FastAPI audio hub / 50-frame bounded queue
  ├→ independently scheduled VAD / acoustic features / future emotion provider
  ├→ OpenAI Realtime server-side WebSocket (only during consented session)
  └→ explicit admin diagnostic WebSocket (only while started)
  → browser AudioWorklet / laptop speaker
```

Pi-to-laptop AI output uses browser audio, not the Module 5 DFPlayer. Output interfaces exist for browser, future Pi speaker, emergency announcements and future caretaker media; only browser playback is implemented. A future destination is rejected visibly until its adapter is built.

Audio is turn based and half duplex. During output, the backend disables ESP32 capture, lets browser playback complete, waits a 700 ms echo tail, then resumes capture. This prevents the basic AI self-listening loop. It is not acoustic echo cancellation or guaranteed interruption below the current response-cancel command. The emergency state machine remains authoritative.

The existing legacy `audio_node` is an analog MAX4466 8 kHz feature-label node; it is not repurposed. The new `module4_mic_diagnostic` and `module4_audio_stream` sketches use the finalized INMP441 pins and modern Arduino-ESP32 3.x / ESP-IDF 5 I2S API. Module 5 DFPlayer files are not part of this change.

## Pipeline status

| Pipeline | Status |
| --- | --- |
| Voice activity | Basic frame RMS and provider VAD path; no VAD model/accuracy claim |
| Conversation | Replaceable provider interface and GA Realtime WebSocket adapter; live use requires gateway configuration and a valid server-side key |
| Emotion | Provider interface and measured acoustic features; current result is `unknown`, no pretrained weights/model selected |
| Acoustic events | Independent feature interface and explicitly experimental simple rules; default event `unknown` |
| Dashboard | Authenticated live diagnostics console; audio transient in memory only |
| Emergency intent | Not connected to lifecycle transitions; explicit help and sensor rules remain backend-owned |

Raspberry Pi 3 is the stream and safety gateway, not the planned host for a large emotion model. Emotion inference should be benchmarked on the connected laptop or a reviewed remote endpoint before selection. No class set, performance score, emotion probability, medical inference, or model license is implied by the current provider seam.

## Resource limits

One capture session per device is admitted (four devices maximum), binary packets are capped, and each processing subscriber has a bounded queue. The gateway retains no raw frames after its in-memory queue expires. Diagnostic delivery and provider forwarding are activation gated. The laptop dashboard token and device HMAC secrets are server/local configuration; OpenAI credentials are server only. The device WSS endpoint is expected behind a Pi TLS reverse proxy; direct plaintext audio transport is not enabled by firmware.
