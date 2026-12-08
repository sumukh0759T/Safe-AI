# Simulation engine

`generateFrame(scenario, tick, location)` is pure: the same inputs produce identical values. There is no `Math.random()` in the rebuild. Fixed epoch: **7 December 2026, 09:00 IST** (`2026-12-07T03:30:00Z`). Every sensor in a frame shares this simulation clock; gateway-offline readings carry unavailable values and their last scripted timestamp.

The application starts paused. Start/resume, pause, reset, scenario selection and speed are shared by both roles. Scenario selection starts at tick zero, paused. Reset changes playback only; it never deletes open incidents. Suite 02 always demonstrates missing connectivity.

| Scenario | Behavior |
| --- | --- |
| Normal activity | Distributed 68kg illustrative load, motion, warm region, standing and ordinary water use |
| Empty bathroom | No occupancy/load/warm region/flow |
| Entry and exit | Empty before 5s and after 35s; occupancy between; no fabricated directional people count |
| Weight imbalance | Rear-right shift, asymmetric centre of pressure, caution |
| Possible fall | At 10s, load transfer, reduced motion and low-level posture pattern; higher rule score after scripted verification window |
| Prolonged inactivity | Persistent stillness and caution/routine-anomaly output |
| Emergency help request | Help intent and high risk after 5s |
| High water temperature | At 5s, 49°C simulated measurement, closed simulated relay and zero flow |
| Unattended water flow | Empty room with nonzero flow and accumulating volume |
| Environmental anomaly | Elevated relative gas/temperature/humidity; no ppm or diagnosis |
| Voluntary measurement | Invalid contact for first 8s, then illustrative HR/SpO₂ and synthetic PPG |
| Sensor failure | Invalid load/ToF evidence and unknown overall risk |
| Gateway disconnection | Unknown occupancy/risk and unavailable measurements/services |
| GSM failure | Fall sequence with failed simulated SMS delivery |
| Emergency recovery | Fall sequence through 49s, routine signals from 50s; open case still requires human resolution |

## State machine

`suspected → evidence → verifying → active → acknowledged → assisting → resolved → closed`

Detection above the demonstration threshold creates one case for the current run/location. The provider advances the first three verification stages at 2/4/8 seconds after detection. The active case remains open until explicit actions. Acknowledgment is not resolution. Resolution requires a caregiver assignment and a description of at least ten characters. Invalid jumps are rejected and surfaced. A closed case does not regenerate continuously from the same scenario run. Scripted manual help can activate an incident immediately, even while microphone privacy is enabled, because it is a manual text demonstration.

Risk scores and relative contributions are illustrative rules, not calibrated probabilities. Independent component predictions are derived from their own scenario signals. Disabled devices are masked immediately, even while paused, and their predictions/evidence become unavailable. Aggregate risk becomes unknown.

## Replay

The forensic replay reads frames retained on each incident. Pressure, thermal, ToF, radar, audio, environment, water and risk update together from the selected recorded frame. Playback controls, event markers, speed and range input operate on one clock. The fixed `DEMO-001` includes pre-incident observations, verification, notification attempt, acknowledgment, assistance and explicit fictional resolution.

New incidents retain the generated frames that were actually shown during the session, alongside caregiver actions and notification events. Gaps report unavailable evidence instead of generating a plausible replacement frame. The recording exists only in memory; it is not a persisted physical record. The final hardware/backend phase must durably store original frames, identities, provenance and calibration/model versions for evidentiary replay.

## Boundaries

Telemetry and each incident's retained frames are bounded at 120 frames; replay chart generation at 60. Audit, calibration and incident stores are also bounded. Reports therefore summarize available samples in a chosen calendar window; they do not synthesize a month of longitudinal monitoring. No timers send external messages or access hardware. Notification delivery is a string in memory, not an SMS/call/push request.
