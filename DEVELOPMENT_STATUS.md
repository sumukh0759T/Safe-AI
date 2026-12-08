# SafeBath AI development status

Updated 8 December 2026. Scope: Phase 1 simulated frontend on `codex/safebath-frontend-rebuild`. No firmware or hardware integration was changed.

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
| `npm run test:browser` | All 11 Chrome workflow, visual route, responsive and accessibility cases passed; the local runner did not exit after the last case and was interrupted during teardown |

Browser coverage includes every role-visible route at desktop and mobile widths, automated accessibility checks, console/page errors, navigation and the emergency lifecycle shared between care and admin dashboards. Representative desktop/mobile screenshots were inspected. The browser checks detect common accessibility failures but are not a substitute for assistive-technology usability testing.

## Remaining limits

- Everything is a fictional, in-memory demonstration. Reload resets simulated state. There is no authentication, enforced authorization, backend, durable audit, notification transport, microphone/audio capture, physical actuator or medical device connection.
- Risk and component scores are scripted rules without model training, calibration, clinical validation or approved emergency thresholds. Conversation responses are text scripts. Profile names and contacts are fictional.
- A 120-frame memory cap limits forensic history and reports. Replay is suitable for UI review, not evidence-grade retention. Browser-generated downloads are local JSON/CSV and do not represent server records.
- Connectivity and service status are simulated. Physical offline, stale-data, recovery and relay behavior require hardware and backend testing. Accessibility still requires manual screen-reader and keyboard evaluation with representative users.

## Awaiting later integration

Finalize actual board/sensor variants and acquisition units; design a validated telemetry adapter with source timestamps, quality and provenance; implement backend authentication and server-authoritative incident transitions; persist telemetry and audit events; provide real notification delivery confirmation; evaluate models and thresholds with appropriate datasets; test physical safety interlocks, calibration and gateway resource budget. See [hardware integration plan](HARDWARE_INTEGRATION_PLAN.md), [AI integration plan](AI_INTEGRATION_PLAN.md) and [data contracts](DATA_CONTRACTS.md). No frontend demo state should silently substitute for missing live telemetry.
