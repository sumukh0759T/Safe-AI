# Repository audit — 7 December 2026

Baseline: `e38275de566748b29e3d1d0747a8faaea17658e8`. Development branch: `codex/safebath-frontend-rebuild`.

## Original purpose and structure

SafeBath is an offline-first bathroom safety prototype intended to combine multiple distributed sensors with local risk fusion and caregiver response. The existing repository contains more than a dashboard: it includes acquisition firmware, ingestion, validation, persistence, notifications, training scripts and deployment utilities.

| Area | Existing implementation | Rebuild decision |
| --- | --- | --- |
| Frontend | React 18, esbuild, separate dashboard/caretaker/voice entry points; large JSX files; root and nested dashboard copies | Preserve; add isolated TypeScript SPA in `frontend-next/` |
| Dashboard simulation | Component-owned mock generators and random jitter mixed with live polling paths | Replace in new app with one deterministic provider |
| Caregiver app | REST/SSE alerts, optional notifications, geolocation/map dependencies and service worker | Do not import; no external requests or permissions in Phase 1 |
| Voice test | Backend voice-test adapter plus browser/hardware output paths | Preserve; new app uses text-only scripts |
| Backend | Python FastAPI, ingestion API, device manager, schema validators, telemetry store, fusion and caretaker endpoints | Read as reference; no modifications or execution |
| Persistence | SQLite events, risk_state, state_log, invalid_events, alerts, emergency_events, outbox, notification deliveries, voice requests, telemetry heartbeat/device tables | Future adapter must preserve identities and explicit lifecycle semantics |
| Remote synchronization | Supabase emergency migration, RLS, outbox retry/sync worker | Not used by new app |
| Transport | Current README and shared firmware favor HTTP telemetry; historical MQTT bridge/mosquitto and MQTT terminology remain | New contracts are provisional; no assumption that historical wire shapes are final |
| Firmware | Mat, radar, toilet, audio and ToF/thermal/voice nodes; common HTTP/envelope code | Entire tree preserved, no pin or connection changes |
| AI | Synthetic generators, ConvLSTM/CNN-LSTM/RF/audio/KWS/routine training scripts, conversion and evaluation scripts; embedded model-data headers | Preserved; not trained, loaded, evaluated or deployed by rebuild |
| Deployment | Pi installer, updater, services and health checks | Preserved; no execution or public deployment |

## Material incompatibilities and limitations

1. Historical pressure hardware includes Velostat grids and a later four-zone ADC mat. The new planned module is four load cells with independent HX711s. Neither the legacy grid model nor ADC normalization is a valid load-cell calibration.
2. Historical model documentation contains differing grid dimensions and high synthetic-dataset performance claims. Those claims are not evidence of clinical or current hardware accuracy and are not transferred into the new model registry.
3. Historical audio paths use an analog microphone and label/energy heuristics. The new INMP441/PCM5102A chain and conversational streaming remain planned.
4. Historical gas payload fields named `gas_ppm` and `voc_ppm` do not establish real calibration. The new UI uses relative ADC units and does not infer disease.
5. Historical guides differ about DS18B20 inclusion, hardware assignments and transport. The user's new plan takes precedence; none of the old pin maps is endorsed.
6. Existing firmware contains machine-specific configuration. It is not copied into the new client. Before a later hardware phase, configuration/secret hygiene should be reviewed without embedding secrets in frontend assets.
7. Legacy emergency acknowledgment and persistence are valuable reference concepts, but real backend behavior has not been tested in this phase. The new simulated workflow explicitly separates acknowledgment, assistance, resolution and closure.

## Recoverability

The rebuild is additive. No tracked legacy file is intentionally edited or removed. `frontend-next/` has its own manifest, lockfile, ignored build artifacts, tests and styles. Original functionality remains accessible by checking out the baseline or using its original folder. Legacy trained artifacts that are gitignored and not present in this clone cannot be inspected; existing tracked embedded headers are preserved byte-for-byte by leaving them untouched.
