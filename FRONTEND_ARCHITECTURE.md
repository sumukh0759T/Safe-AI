# Frontend architecture

## Decisions

- React 19 + strict TypeScript and Vite produce a static SPA; no Next.js server or SSR is required on a Raspberry Pi.
- React Router hash routing works on ordinary static hosting without rewrite rules.
- Native accessible form elements and modal `<dialog>` provide a small component foundation. Lucide supplies local SVG icons. No CDN fonts, map SDKs or animation frameworks are loaded.
- CSS variables define both themes; plain CSS keeps the design explicit and portable.
- Small SVG charts and a 64-cell thermal grid avoid a heavyweight chart runtime. Route modules are lazy loaded with Suspense; common runtime and validation code are separately chunked.
- A `DataProvider` interface with `getSnapshot`, `subscribe`, `dispatch` and `start` isolates views from data production. React subscribes using `useSyncExternalStore` through `ProviderContext`.
- Zod runtime schemas validate device forms and define the normalized integration boundary. TypeScript interfaces express all domain entities.
- Vitest tests rules and lifecycle invariants. Playwright exercises complete workflows in Chrome. ESLint checks TypeScript and Hook usage; Prettier maintains source readability.

References: [Vite static deployment](https://vite.dev/guide/static-deploy.html), [React external store subscriptions](https://react.dev/reference/react/useSyncExternalStore). Dependency versions are reproducibly recorded in `frontend-next/package-lock.json`.

## Structure

```text
frontend-next/
  src/
    App.tsx                 role selection, shell, route guards and lazy routes
    main.tsx                entry point and styles
    domain.ts               domain interfaces, scenario/module metadata
    contracts.ts            runtime schemas for future normalized input
    store.tsx               injected data-provider context and React hook
    privacy.ts              physiological presentation/export redaction
    simulation/
      engine.ts             pure timestamped scenario generator
      availability.ts       disabled-module evidence masking
      provider.ts           bounded store, commands, lifecycle and audit
    components/
      ui.tsx                cards, chart, dialog, export, error boundary
      sensors.tsx           pressure, thermal, ToF, radar, audio and water
    pages/                  fifteen lazy route modules, module-specific branches
    styles.css              tokens, layouts, themes, responsive and print rules
  tests/                    unit/integration and browser tests
```

## State and performance

The provider emits at 1 Hz. Playback speeds of 1×, 2× and 4× process intermediate ticks before publishing once; emergency thresholds are not skipped. Telemetry history is capped at 120 frames, incident library at 100 records, audit log at 200, calibration history at 100. Replay computes at most 60 chart frames per render. Browser timers are cleared on unmount. Selected sensor components are memoized. The initial snapshot is stable between provider updates.

All demo data is memory-only, including profiles, devices, users, incidents and conversations. Only the non-sensitive theme preference uses localStorage. Reload discards the session. Simulation runs across route changes; replay has its own view clock and does not mutate live telemetry.

## Future adapters

Implement the same `DataProvider` against REST plus SSE or WebSocket updates. Normalize and validate data before publishing immutable snapshots. Reject malformed arrays, unknown units and invalid quality metadata. Never replace failed live data with demo values. A future provider must obtain authoritative server incident states, permissions and configuration versions. `FutureTransport` records the intended transport lifecycle but deliberately makes no connection.

Production authentication, access enforcement, durable storage, service workers, offline caching and remote synchronization are outside this implementation. Role routing is a UX preview only.
