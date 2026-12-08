# SafeBath AI — Phase 1 frontend rebuild

The new application lives in **`frontend-next/`** on `codex/safebath-frontend-rebuild`. The original implementation under `safebath-ai/`, root dashboard, firmware, training code and embedded model headers are preserved.

This is a frontend engineering prototype with fictional people, deterministic simulated telemetry and text-only conversations. It does not provide real healthcare monitoring, medical diagnosis, authentication, hardware control or emergency delivery.

## Run locally

Requires Node.js 22.12+ or a compatible current LTS (verified with Node 24.14.1) and npm.

```powershell
cd frontend-next
npm ci
npm run dev
```

Open <http://127.0.0.1:5173>. Select Healthcare & caregiver or System administrator. Press Start in the persistent simulation bar. Suite 02 intentionally demonstrates an offline location. Change scenarios to exercise the safety workflow; open incidents are retained when playback is reset.

```powershell
npm run build         # TypeScript + static dist/ output
npm run preview       # local production preview
npm run typecheck
npm run lint
npm test              # deterministic engine / lifecycle / schema tests
npm run test:browser  # local Chrome browser workflows
npm run format:check
```

Browser tests use installed Chrome and a local Vite server on port 5187. If Chrome is absent, run `npx playwright install chrome`. No backend, API keys, microphone permissions or sensor connection is needed. There is no public deployment or main-branch merge in this phase.

## Documentation

- [Repository audit](REPOSITORY_AUDIT.md): original system, differences and preservation boundaries.
- [Frontend architecture](FRONTEND_ARCHITECTURE.md): stack, provider and component layout.
- [Design system](UI_UX_DESIGN_SYSTEM.md): visual, responsive and accessibility conventions.
- [Routes](FRONTEND_ROUTES.md): both workspaces and their functional workflows.
- [Data contracts](DATA_CONTRACTS.md): TypeScript/runtime schemas and provisional API design.
- [Simulation engine](SIMULATION_ENGINE.md): scenarios, clock, lifecycle and replay semantics.
- [Hardware integration plan](HARDWARE_INTEGRATION_PLAN.md): unresolved physical interfaces.
- [AI integration plan](AI_INTEGRATION_PLAN.md): model registry and evaluation boundaries.
- [Development status](DEVELOPMENT_STATUS.md): verification, limitations and remaining work.

The old `safebath-ai/README.md` describes historical functionality and hardware assumptions. It is retained for recovery and reference; it is not the specification for this rebuild.
