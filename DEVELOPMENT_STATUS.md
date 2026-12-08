# SafeBath AI development status

Updated 8 December 2026. Phase 1 simulated frontend is retained. Module 4 real-time audio architecture and implementation are prepared on `codex/module-4-realtime-audio`; this branch is not merged. Physical integration and device verification remain outstanding.

## Implemented

- React, TypeScript and Vite static application with separate healthcare and administrator workspaces, route guards, light/dark themes, responsive layouts, keyboard navigation and descriptive empty, invalid and offline states.
- Fifteen route modules covering overview, monitoring, emergencies, five hardware-aligned module views, model inventory, fusion, forensics, conversation, profiles, reports, devices, gateway, configuration and access. All visible actions are implemented as local simulation controls, forms, filters, dialogs, exports or navigation.
- Deterministic scenario generator with 15 scenarios, shared playback controls and clock, quality-aware readings, device availability masking, bounded telemetry, rule-based risk, explicit emergency verification/acknowledgment/assistance/resolution/closure and simulated notification attempts.
- Shared state across both roles. Incidents survive scenario reset and route changes. Forensic replay uses incident-retained frames and events on one timeline, with unavailable evidence for missing intervals.
- Source-labelled pressure, radar, thermal, ToF, water, environmental, acoustic and voluntary physiological visualizations. Gas values remain relative; predictions and risk scores are marked illustrative rather than calibrated AI or medical confidence.
- Injectable `DataProvider`, normalized TypeScript types and runtime validation schemas prepared for a separate live adapter. Exported views respect the demo privacy setting.
- Source documentation and automated CI checks in `.github/workflows/frontend-phase-one.yml`.

## Verification

Run from `frontend-next/`:

| Check | Result |
| --- | --- |
| `npm run build` | Passed: TypeScript project build and production Vite bundle |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| `npm test` | Passed: 45 unit and integration tests |
| `npm run format:check` | Passed |
| Module 4 Playwright workflow | Not verified: local runner stalled during browser test/teardown; first failure was a duplicate accessible button name in the test locator, fixed, but rerun did not produce a completed result |
| Python Module 4 tests | Not run: current Windows environment has no accessible Python interpreter (`WindowsApps/python3.12.exe` cannot be accessed) |
| Firmware compilation / device testing | Not run: `arduino-cli` is unavailable and no ESP32 or INMP441 is attached to this session |

The existing browser suite covers every role-visible route at desktop and mobile widths, accessibility checks, console/page errors, navigation and shared emergency lifecycle. Its previous Phase 1 run completed the cases but hung during teardown. The new Module 4 targeted browser test has not produced a completed result in this environment.

## Module 4 implemented

- Confirmed INMP441 pins retained: SD GPIO33, SCK GPIO32, WS GPIO25, L/R GND. Added standalone diagnostic and bounded 20 ms PCM16/16 kHz ESP32 firmware sketches using Arduino-ESP32 3.x I2S, left-slot capture, conversion, measurements, HMAC authentication, WSS, sequence/timestamp/drop metadata, heartbeat and reconnect behavior. Credentials remain local and ignored.
- Added versioned binary frame protocol, authenticated FastAPI WebSocket receiver, per-device/session bookkeeping and independent bounded VAD, feature, acoustic-event and opt-in emotion consumers. Raw PCM is transient in bounded in-memory queues and is not written to disk.
- Added server-side provider seam and OpenAI Realtime WebSocket adapter. OpenAI secrets stay server-side; conversation uses explicit consent, bounded session duration and a local offline-unavailable fallback. Browser AudioWorklet handles buffered PCM playback, sample-rate conversion, volume, queue clearing and underrun status.
- The ESP32/gateway stream remains 16 kHz mono PCM16; the Realtime API adapter linearly resamples to the documented 24 kHz PCM input/output and the browser resamples playback to the device clock. An optional admin-only assistant transcript is transient and disabled until explicit access is enabled.
- Added browser/Pi/emergency/caretaker output interfaces; only browser playback is implemented. Half-duplex capture suppression and a 700 ms playback tail reduce the basic feedback loop. Module 5 DFPlayer remains independent.
- Admin Module 4 now has a live diagnostics console with waveform, frequency-energy visualization, PCM measurements, frame/drop counters, bitrate estimate, output state, model/event unknown states and separate explicit opt-ins for emotion, acoustic events and temporary assistant transcript. Acoustic inference is gated by its own consent. Old PCM5102A UI was removed. Privacy and setup guides describe Pi TLS, secrets, local operation and deferred features.

## Module 4 remaining limits

- Gateway credentials/TLS reverse proxy, Raspberry Pi installation, ESP32 firmware compile/upload and microphone capture have not been exercised on physical devices. The test source uses ESP32 core 3.x and the WebSocketsClient library; install these before build/flash.
- Emotion inference has no selected/benchmarked pretrained model or weight file. The default provider returns `unknown`; a configurable HTTPS remote provider seam is available. Acoustic event rules are experimental; an independent acoustic provider interface allows remote inference, but no YAMNet weights are bundled and no live trained output is enabled. See [Module 4 model review](MODULE4_MODEL_EVALUATION.md). Emergency intent is not connected to the lifecycle.
- Pi CPU/memory metrics appear only when the optional metrics library is present; inference latency remains unavailable until an actual model returns it. Gateway/client latency is labeled unavailable because device and browser clocks are not synchronized.
- Dashboard playback, conversation continuity, reconnection under packet loss, model resource use, acoustic noise robustness, replay synchronization and privacy behavior still need real-device/network testing. Voice forensic markers are timestamped, bounded in-memory metadata only and are not durable, synchronized with other modules or evidence-grade; transcripts and continuous bathroom audio are not persisted. No automated test results are claimed for firmware, gateway or hardware until those tests can run in the target environment.
- Future Raspberry Pi speaker output, DFPlayer/emergency announcement adapter, full duplex/echo cancellation, Vercel deployment and caretaker WebRTC calls are deferred. No new audio-output hardware is required by this stage.

## Remaining limits

- Everything is a fictional, in-memory demonstration. Reload resets simulated state. There is no authentication, enforced authorization, backend, durable audit, notification transport, microphone/audio capture, physical actuator or medical device connection.
- Risk and component scores are scripted rules without model training, calibration, clinical validation or approved emergency thresholds. Conversation responses are text scripts. Profile names and contacts are fictional.
- A 120-frame memory cap limits forensic history and reports. Replay is suitable for UI review, not evidence-grade retention. Browser-generated downloads are local JSON/CSV and do not represent server records.
- Connectivity and service status are simulated. Physical offline, stale-data, recovery and relay behavior require hardware and backend testing. Accessibility still requires manual screen-reader and keyboard evaluation with representative users.

## Awaiting later integration

Finalize actual board/sensor variants and acquisition units; design a validated telemetry adapter with source timestamps, quality and provenance; implement backend authentication and server-authoritative incident transitions; persist telemetry and audit events; provide real notification delivery confirmation; evaluate models and thresholds with appropriate datasets; test physical safety interlocks, calibration and gateway resource budget. See [hardware integration plan](HARDWARE_INTEGRATION_PLAN.md), [AI integration plan](AI_INTEGRATION_PLAN.md) and [data contracts](DATA_CONTRACTS.md). No frontend demo state should silently substitute for missing live telemetry.
