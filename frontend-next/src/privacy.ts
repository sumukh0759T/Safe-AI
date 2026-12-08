import type { Telemetry, Incident } from './domain';
/** Presentation/export privacy, not a substitute for backend access control. */
export function visibleTelemetry(frame: Telemetry, sensitive: boolean): Telemetry {
  return sensitive
    ? frame
    : {
        ...frame,
        heart: { ...frame.heart, value: null },
        spo2: { ...frame.spo2, value: null },
        ppg: [],
      };
}

export function visibleIncident(incident: Incident, sensitive: boolean): Incident {
  return { ...incident, frames: incident.frames.map((f) => visibleTelemetry(f, sensitive)) };
}
