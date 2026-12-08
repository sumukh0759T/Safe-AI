# Hardware integration plan — deferred to a later phase

No hardware testing, firmware edits, GPIO configuration, network provisioning, relay commands or real emergency notifications were performed. Original firmware and model headers remain unchanged. The Pi 3 Model B family revision is unconfirmed.

| Module | UI support prepared | Decisions still required |
| --- | --- | --- |
| 1 | Four corner readings, supported weight, left/right/front/rear ratio, centre of pressure/trail, calibration/validity | Three-wire load-cell bridge topology, four HX711 acquisition, Pi vs ESP32, mechanical mounting, offsets/gains, wet-floor compatibility |
| 2 | Presence, motion, stillness, occupancy duration, GSM availability and delivery attempts | Actual C4001 output capability, IR event meaning, SIM800L power/network suitability, durable offline escalation and delivery confirmation |
| 3 | DHT11, relative MQ135/MQ3, optical RGB/reference, voluntary HR/estimated SpO₂/PPG/quality | Actual sensor variant, units and calibration, contact quality, SG90 reference procedure, consent and measurement limits |
| 4 | Synthetic waveform/spectrogram, scripted recognition/intent/dialogue, privacy and fallback | I2S acquisition/output, buffering/streaming, amplifier interface, physical mute semantics, latency, permitted external AI use |
| 5 | Three separate ToF beams, 64 thermal cells, centroid, water temperature/flow/volume, relay/audio state | Sensor mounting geometry, address configuration, thermal background, pulse conversion, water thresholds, physical interlocks and fail-safe behavior |
| Gateway | CPU/RAM/storage/temp/network/services/RTC/clock health and logical architecture | Exact Pi revision/resources, power/storage, DB retention, network topology, time synchronization, service lifecycle and lightweight inference budget |

## Next integration sequence

1. Receive the finalized board-by-board wiring and sensor variants from the user.
2. Define validated acquisition units, quality states, timestamps, boot IDs, sequence and source provenance without assuming historical payload compatibility.
3. Design and test power, water protection and emergency fail-safes separately from UI behavior.
4. Create a backend adapter to normalize real telemetry to frontend contracts; do not repurpose the mock generator as ingestion.
5. Implement server authentication, permissions, durable incident transitions, idempotent notifications and audit history.
6. Implement calibration procedures with explicit reference uncertainty and device confirmation.
7. Integrate one module at a time; verify invalid/stale/offline paths before presenting usable monitoring.
8. Benchmark gateway CPU/RAM/storage and end-to-end latency. Keep heavy inference off the Pi unless measurements justify it.

None of the illustrative frontend threshold values is an approved operational safety setting. The UI's relay state is visualization only.
