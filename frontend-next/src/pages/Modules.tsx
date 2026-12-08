import { visibleTelemetry } from '../privacy';
import { useParams, Navigate, Link } from 'react-router-dom';
import { modules } from '../domain';
import { useData } from '../store';
import { Acoustic, Pressure, Radar, Thermal, ToF, Water } from '../components/sensors';
import { Badge, Card, Chart, Measure, PageHeading, Stat, download } from '../components/ui';
export default function Modules() {
  const { id } = useParams();
  const s = useData();
  const m = modules.find((m) => m.id === Number(id));
  if (!m) return <Navigate to="/admin/overview" replace />;
  const f = s.frame;
  const moduleQuality =
    m.id === 1
      ? f.corners[0].quality
      : m.id === 2
        ? f.motion.quality
        : m.id === 3
          ? f.temperature.quality
          : m.id === 5
            ? f.tof[0].quality
            : f.acoustic === 'unavailable'
              ? 'offline'
              : f.quality;
  return (
    <>
      <PageHeading
        eyebrow={`MODULE ${String(m.id).padStart(2, '0')} · TECHNICAL WORKSPACE`}
        title={m.name}
        description={m.purpose}
        action={
          <button
            className="secondary"
            onClick={() =>
              download(`module-${m.id}-snapshot.json`, {
                module: m,
                frame: visibleTelemetry(f, s.profile.sensitive),
              })
            }
          >
            Export snapshot
          </button>
        }
      />
      <div className="notice">
        Integration pending. Final acquisition hardware, GPIO, telemetry and calibration are not
        specified. All displayed measurements are simulated.
      </div>
      <div className="grid two">
        {m.id === 1 && (
          <>
            <Pressure frame={f} history={s.history} />
            <Card title="Weight transfer history" subtitle="Relative left-to-right shift">
              <Chart
                values={s.history.map((h) => (h.cop ? h.cop.x * 100 : null))}
                label="Right supported load / %"
              />
              <p>
                Occupancy: {f.occupancy === null ? 'unknown' : f.occupancy ? 'present' : 'absent'}
              </p>
              <p>Wet-floor probe: optional, not integrated.</p>
            </Card>
          </>
        )}
        {m.id === 2 && (
          <>
            <Radar frame={f} />
            <Card title="Emergency communication" subtitle="SIM800L · demonstration only">
              <div className="stats two">
                <Stat
                  label="GSM network"
                  value={f.gsm ? 'Available' : 'Unavailable'}
                  detail="Simulated network state"
                />
                <Stat
                  label="Signal strength"
                  value={f.gsm ? '18' : '—'}
                  unit="/31"
                  detail="Demo CSQ, not measured"
                />
              </div>
              <h3>Communication attempts</h3>
              {s.incidents
                .flatMap((i) => i.notifications)
                .map((n) => (
                  <p key={n.id}>
                    {n.channel} · {n.status} · {n.timestamp}
                  </p>
                ))}
              <p>Offline fallback: local alarm and dashboard are planned; no real SMS or calls.</p>
              <Chart
                values={s.history.map((h) => h.motion.value)}
                label="Motion intensity / relative"
              />
            </Card>
          </>
        )}
        {m.id === 3 && (
          <>
            <Card title="Environmental readings">
              <div className="stats two">
                <Measure label="Ambient temperature" reading={f.temperature} />
                <Measure label="Relative humidity" reading={f.humidity} />
                {f.gas.map((r, i) => (
                  <Measure key={i} label={i ? 'MQ3' : 'MQ135'} reading={r} />
                ))}
              </div>
              <p>Gas values are relative ADC readings, never verified ppm.</p>
              <Chart
                values={s.history.map((h) => h.humidity.value)}
                label="Relative humidity / %"
              />
            </Card>
            <Card title="Optical & voluntary physiology">
              <div
                className="optical-swatch"
                style={{
                  background:
                    moduleQuality === 'valid' ? `rgb(${f.optical.join(',')})` : 'var(--border)',
                }}
              />
              <p>
                Raw optical RGB: {moduleQuality === 'valid' ? f.optical.join(' / ') : 'Unavailable'}{' '}
                · arbitrary demo units
              </p>
              <p>SG90 reference: calibration pending.</p>
              <div className="stats two">
                <Measure
                  label="Heart rate"
                  reading={s.profile.sensitive ? f.heart : { ...f.heart, value: null }}
                />
                <Measure
                  label="Estimated SpO₂"
                  reading={s.profile.sensitive ? f.spo2 : { ...f.spo2, value: null }}
                />
              </div>
              <Chart
                values={s.profile.sensitive ? f.ppg.map((v) => 30 + v * 60) : []}
                label="Synthetic PPG"
              />
            </Card>
          </>
        )}
        {m.id === 4 && (
          <>
            <Acoustic frame={f} />
            <Card title="Audio pipeline">
              <div className="pipeline vertical">
                {[
                  'INMP441 capture (planned)',
                  'Speech recognition (scripted)',
                  'Context retrieval (simulated)',
                  'Assistant response (text only)',
                  'PCM5102A → PAM8610 (planned)',
                ].map((v) => (
                  <span key={v}>{v}</span>
                ))}
              </div>
              <p>
                Privacy: {s.muted ? 'muted' : 'simulated listening permitted'} · No actual capture.
              </p>
              <Link className="text-link" to="/admin/conversation">
                Open conversation studio →
              </Link>
            </Card>
          </>
        )}
        {m.id === 5 && (
          <>
            <ToF frame={f} />
            <Thermal frame={f} />
            <Water frame={f} />
            <Card title="Distance history">
              <Chart
                values={s.history.map((h) => h.tof[0].value)}
                max={2000}
                label="Upper beam / mm"
              />
              <Chart
                values={s.history.map((h) => h.tof[1].value)}
                max={2000}
                label="Middle beam / mm"
              />
              <Chart
                values={s.history.map((h) => h.tof[2].value)}
                max={2000}
                label="Lower beam / mm"
              />
              <p>
                DFPlayer emergency audio:{' '}
                {f.risk.level === 'emergency' ? 'scripted playback event' : 'idle'} · no speaker
                connected.
              </p>
            </Card>
          </>
        )}
      </div>
      <div className="grid three">
        <Card title="Sensor inventory">
          {m.sensors.map((sensor) => (
            <div className="list-row" key={sensor}>
              <span>{sensor}</span>
              <Badge>{moduleQuality}</Badge>
            </div>
          ))}
        </Card>
        <Card title="Calibration & validity">
          <p>
            {s.calibrations.filter((c) => c.module === m.id).length} simulated configurations saved.
          </p>
          <p>Real calibration: not performed.</p>
          <p>Timestamp: {f.timestamp}</p>
          <p>Communication: {f.quality} · simulated HTTP</p>
          <Link className="text-link" to="/admin/configuration">
            Configure demonstration →
          </Link>
        </Card>
        <Card title="Algorithms & events">
          {m.models.map((model) => (
            <p key={model}>{model} · planned</p>
          ))}
          {f.risk.evidence
            .filter((e) => e.module === m.id)
            .map((e) => (
              <div key={e.id}>
                <Badge>{e.kind}</Badge>
                <p>{e.text}</p>
              </div>
            ))}
          <Link className="text-link" to="/admin/intelligence">
            Model registry →
          </Link>
        </Card>
      </div>
      <Card
        title="Raw and processed telemetry"
        subtitle="Normalized frontend contract; not a finalized wire protocol"
      >
        <details>
          <summary>Inspect current module snapshot</summary>
          <pre>
            {JSON.stringify(
              {
                module: m.id,
                source: 'simulation',
                quality: moduleQuality,
                timestamp: f.timestamp,
                raw:
                  m.id === 1
                    ? f.corners
                    : m.id === 2
                      ? f.motion
                      : m.id === 3
                        ? { gas: f.gas, optical: moduleQuality === 'valid' ? f.optical : null }
                        : m.id === 4
                          ? f.waveform
                          : { tof: f.tof, thermal: f.thermal },
                processed:
                  m.id === 1
                    ? f.cop
                    : m.id === 5
                      ? f.posture
                      : f.risk.evidence.filter((e) => e.module === m.id),
              },
              null,
              2,
            )}
          </pre>
        </details>
      </Card>
    </>
  );
}
