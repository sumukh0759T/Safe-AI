import type { Incident, Telemetry, Reading } from './domain';
/** Re-time a retained frame onto its incident's uninterrupted timeline. */
export function retimeFrame(frame: Telemetry, at: number): Telemetry {
  const timestamp = new Date(
    Date.parse(frame.timestamp) + (at - frame.elapsed) * 1000,
  ).toISOString();
  const reading = (r: Reading): Reading => ({
    ...r,
    timestamp: r.quality === 'valid' ? timestamp : r.timestamp,
  });
  return {
    ...frame,
    elapsed: at,
    timestamp,
    corners: frame.corners.map(reading),
    tof: frame.tof.map(reading),
    thermal: frame.thermal.map(reading),
    gas: frame.gas.map(reading),
    motion: reading(frame.motion),
    temperature: reading(frame.temperature),
    humidity: reading(frame.humidity),
    heart: reading(frame.heart),
    spo2: reading(frame.spo2),
    waterTemperature: reading(frame.waterTemperature),
    flow: reading(frame.flow),
    risk: { ...frame.risk, evidence: frame.risk.evidence.map((e) => ({ ...e, timestamp })) },
  };
}
/** No generator or network dependency: future providers can supply original frames. */
export function frameAt(incident: Incident, at: number): Telemetry {
  const exact = incident.frames.find((f) => f.elapsed === at);
  if (exact) return exact;
  const source = incident.frames[0];
  const missing = (r: Reading): Reading => ({ ...r, value: null, quality: 'stale' });
  return {
    ...retimeFrame(source, at),
    quality: 'stale',
    occupancy: null,
    activity: 'No retained frame at this timestamp',
    corners: source.corners.map(missing),
    cop: null,
    motion: missing(source.motion),
    tof: source.tof.map(missing),
    posture: 'unknown',
    thermal: source.thermal.map(missing),
    temperature: missing(source.temperature),
    humidity: missing(source.humidity),
    gas: source.gas.map(missing),
    heart: missing(source.heart),
    spo2: missing(source.spo2),
    ppg: [],
    waveform: [],
    spectrogram: [],
    acoustic: 'unavailable',
    waterTemperature: missing(source.waterTemperature),
    flow: missing(source.flow),
    relay: 'unknown',
    risk: {
      ...source.risk,
      score: null,
      level: 'unknown',
      rule: 'No retained evidence at this timestamp',
      evidence: source.risk.evidence.map((e) => ({
        ...e,
        relation: 'missing',
        text: 'No retained observation',
      })),
    },
    gateway: { ...source.gateway, quality: 'stale' },
    gsm: false,
    predictions: source.predictions.map((p) => ({
      ...p,
      prediction: 'unavailable',
      deployment: 'unavailable',
    })),
  };
}
