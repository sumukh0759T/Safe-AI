# Proposed frontend data contracts

These contracts describe normalized frontend state, **not finalized hardware telemetry**. TypeScript interfaces are in `frontend-next/src/domain.ts`; runtime schemas are in `src/contracts.ts` and the reading/device schemas in `domain.ts`.

## Core entities

| Entity | Important fields and rules |
| --- | --- |
| Device | Stable ID, name, module 1–5, hardware description, unassigned IP placeholder, firmware description, enabled, location |
| SensorModule | Purpose, actual planned sensor inventory and associated algorithms |
| Reading | Nullable finite value, unit, quality (`valid`, `invalid`, `stale`, `offline`), source, ISO timestamp, simulated flag |
| Heartbeat | Device ID, observed/received timestamps, sequence and quality |
| Telemetry | Sequence, timestamp, location, occupancy nullable, four corners, three distances, exactly 64 thermal cells, environment/audio/vitals/water, gateway and predictions |
| Calibration | Target, module, reference, offset, monotonically increasing demo version, timestamp and simulated flag |
| Prediction | Algorithm, input sources/features, output vocabulary/current output, optional confidence, latency, version, dataset/training/evaluation/deployment status and limitations |
| RiskAssessment | Nullable 0–100 scenario score, explicit state, five illustrative contributions, evidence, uncertainty and rule |
| Evidence | Observation/inference/action discriminator, supporting/contradictory/missing relationship, module and timestamp |
| Incident | Stable ID, scenario/location, severity, lifecycle state, detection time/tick, assignment, notes, explicit resolution, events, notification attempts and bounded retained telemetry frames |
| Notification | Channel, attempt number, timestamp and explicitly simulated delivery/failure status |
| ConversationSession | Script ID, state, intent, turns, timestamp, latency and retrieved context |
| ForensicEvent | Event ID, replay offset, timestamp, source, observation/inference/action, model and configuration versions |
| OccupantProfile | Fictional identity/contact labels, caregiver, consent, audio/sensitive visibility, retention, baseline and notes |
| GatewayMetrics | Quality gates CPU/RAM/storage/temperature/network/uptime/RTC/service metrics |
| AuditEvent | ID, actor, timestamp, action; in-memory and not tamper-proof |

Unknown risk must have a null score. Invalid/missing measurements must render as unavailable, never zero-as-safe. Gas is in relative ADC units. Load-cell kilograms are illustrative simulated engineering values, not a conversion of legacy ADC data. Physiological output requires contact settling in its scenario.

## Provisional REST interface

| Operation | Proposed endpoint | Semantics |
| --- | --- | --- |
| Session | `POST /api/v2/sessions` | Server authentication; secure session cookie; no client secrets |
| Registry | `GET/POST /api/v2/devices`, `PATCH /api/v2/devices/:id` | Validate identity, permissions, module assignment and configuration revision |
| Snapshot | `GET /api/v2/locations/:id/snapshot` | Normalized readings with quality, timestamps and provenance |
| History | `GET /api/v2/locations/:id/history?from=&to=&cursor=` | Bounded pagination and explicit missing intervals |
| Incidents | `GET /api/v2/incidents?state=&location=&cursor=` | Authoritative durable lifecycle |
| Response | `POST /api/v2/incidents/:id/transitions` | Expected state/version, target state, actor, reason and idempotency key |
| Configuration | `POST /api/v2/devices/:id/configurations` | Versioned proposed change; actual apply/confirmation separate |
| Evidence | `GET /api/v2/incidents/:id/evidence?cursor=` | Timestamped frames, model/config versions, integrity metadata |
| Privacy | `PATCH /api/v2/profiles/:id/preferences` | Consent, access checks, retention enforcement and audit |
| Audit | `GET /api/v2/audit?cursor=` | Server-side access-controlled immutable records |

No endpoint is implemented or called by this frontend. Do not change the existing `/api/v1/telemetry` firmware based on these UI contracts.

## Streaming and error handling

Proposed SSE event types: `telemetry.snapshot`, `device.heartbeat`, `incident.transition`, `conversation.state`, `config.status`. Include event ID, schema version, received timestamp, source timestamp, device boot ID, sequence, location ID and source quality. WebSocket can carry equivalent envelopes when bidirectional interaction is actually needed. The adapter must deduplicate, reject malformed values, detect stale timestamps and handle reconnect cursors.

Suggested errors: 401 unauthenticated, 403 unauthorized, 409 conflicting expected incident/config version, 422 invalid data, 503 unavailable. Loss of transport must produce unknown/unavailable state; it must never fall back silently to mock readings. An incident transition is not successful until confirmed by the server. Future live notification statuses must be separate from the demonstration-only enum.

Schema tests cover every scenario at representative timestamps and reject incorrect thermal-array size. These schemas are proposed normalization rules and still require integration review, firmware compatibility mapping and real malformed-payload testing.
