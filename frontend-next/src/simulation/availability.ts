import type { Device, Telemetry } from '../domain';
/** Central masking: a disabled module cannot contribute a safe reading or prediction. */
export function applyAvailability(source: Telemetry, devices: Device[]): Telemetry {
  const disabled = [1, 2, 3, 4, 5].filter(
    (module) =>
      !devices.some((d) => d.enabled && d.location === source.location && d.module === module),
  );
  if (!disabled.length) return source;
  const f = { ...source };
  const missing = (r: typeof f.motion) => ({ ...r, value: null, quality: 'offline' as const });
  const modelModules = [1, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 2, 0];
  f.risk = {
    ...f.risk,
    score: null,
    level: 'unknown',
    rule: 'Disabled device: incomplete evidence',
    evidence: f.risk.evidence.map((e) =>
      disabled.includes(e.module)
        ? { ...e, relation: 'missing', text: 'Module disabled — evidence unavailable' }
        : e,
    ),
  };
  f.predictions = f.predictions.map((p, i) =>
    disabled.includes(modelModules[i]) || i === 12
      ? { ...p, prediction: 'unavailable', deployment: 'unavailable' }
      : p,
  );
  if (disabled.includes(1)) {
    f.corners = f.corners.map(missing);
    f.cop = null;
  }
  if (disabled.includes(2)) {
    f.motion = missing(f.motion);
    f.occupancy = null;
    f.gsm = false;
  }
  if (disabled.includes(3)) {
    f.temperature = missing(f.temperature);
    f.humidity = missing(f.humidity);
    f.gas = f.gas.map(missing);
    f.heart = missing(f.heart);
    f.spo2 = missing(f.spo2);
    f.ppg = [];
  }
  if (disabled.includes(4)) {
    f.acoustic = 'unavailable';
    f.waveform = [];
    f.spectrogram = [];
  }
  if (disabled.includes(5)) {
    f.tof = f.tof.map(missing);
    f.thermal = f.thermal.map(missing);
    f.waterTemperature = missing(f.waterTemperature);
    f.flow = missing(f.flow);
    f.relay = 'unknown';
    f.posture = 'unknown';
  }
  return f;
}
