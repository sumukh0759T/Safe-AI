import { memo, useState } from 'react';
import type { Telemetry } from '../domain';
import { Badge, Card, Chart, Measure, Stat } from './ui';
export const Pressure = memo(function Pressure({
  frame,
  history = [],
}: {
  frame: Telemetry;
  history?: Telemetry[];
}) {
  const total = frame.corners.reduce((sum, c) => sum + (c.value ?? 0), 0);
  return (
    <Card
      title="Balance platform"
      subtitle="Four independent load cells · simulated kg"
      action={<Badge tone={frame.cop ? 'normal' : 'unknown'}>{frame.corners[0].quality}</Badge>}
    >
      <div className="pressure-layout">
        <div className="pressure-platform">
          <span className="platform-front">FRONT</span>
          {frame.corners.map((c, i) => (
            <div key={i} className="corner">
              <small>{['Front left', 'Front right', 'Rear left', 'Rear right'][i]}</small>
              <strong>
                {c.value ?? '—'} <small>kg</small>
              </strong>
            </div>
          ))}
          <svg className="cop" viewBox="0 0 100 100" aria-label="Estimated centre of pressure">
            <polyline
              points={history
                .filter((f) => f.cop)
                .map((f) => `${15 + f.cop!.x * 70},${15 + f.cop!.y * 70}`)
                .join(' ')}
              fill="none"
              stroke="#a8c6af"
              strokeWidth="1"
            />
            {frame.cop && (
              <>
                <circle
                  cx={15 + frame.cop.x * 70}
                  cy={15 + frame.cop.y * 70}
                  r="5"
                  fill="#f9fbf8"
                  stroke="#1a6b52"
                  strokeWidth="2"
                />
                <circle
                  cx={15 + frame.cop.x * 70}
                  cy={15 + frame.cop.y * 70}
                  r="1.5"
                  fill="#1a6b52"
                />
              </>
            )}
          </svg>
        </div>
        <div className="stack">
          <Stat
            label="Supported weight"
            value={frame.corners.some((c) => c.value === null) ? '—' : total.toFixed(1)}
            unit="kg"
          />
          <p>
            Left / right{' '}
            <strong>
              {frame.cop
                ? `${Math.round((1 - frame.cop.x) * 100)} / ${Math.round(frame.cop.x * 100)}%`
                : 'Unknown'}
            </strong>
          </p>
          <p>
            Front / rear{' '}
            <strong>
              {frame.cop
                ? `${Math.round((1 - frame.cop.y) * 100)} / ${Math.round(frame.cop.y * 100)}%`
                : 'Unknown'}
            </strong>
          </p>
          <small>Marker: estimated centre of pressure. Calibration is illustrative only.</small>
        </div>
      </div>
    </Card>
  );
});
export const Thermal = memo(function Thermal({ frame }: { frame: Telemetry }) {
  const [smooth, setSmooth] = useState(false);
  const values = frame.thermal.flatMap((r) => (r.value === null ? [] : [r.value]));
  const weighted = values.reduce((s, v) => s + Math.max(0, v - 26), 0);
  const cx = weighted
    ? frame.thermal.reduce((s, r, i) => s + (i % 8) * Math.max(0, (r.value ?? 0) - 26), 0) /
      weighted
    : null;
  const cy = weighted
    ? frame.thermal.reduce(
        (sum, r, i) => sum + Math.floor(i / 8) * Math.max(0, (r.value ?? 0) - 26),
        0,
      ) / weighted
    : null;
  return (
    <Card
      title="Thermal activity"
      subtitle="Privacy-preserving · AMG8833"
      action={
        <button className="small" onClick={() => setSmooth(!smooth)}>
          {smooth ? 'Show raw 8×8' : 'Interpolate display'}
        </button>
      }
    >
      <div className="thermal-layout">
        <div
          className={`thermal-grid ${smooth ? 'smooth' : ''}`}
          role="img"
          aria-label={`${smooth ? 'Interpolated display from' : 'Raw'} 8 by 8 simulated thermal measurements`}
        >
          {frame.thermal.map((r, i) => (
            <div
              key={i}
              title={`${Math.floor(i / 8) + 1}, ${(i % 8) + 1}: ${r.value ?? 'unavailable'} °C`}
              style={{
                background:
                  r.value === null
                    ? 'var(--border)'
                    : `hsl(${245 - (r.value - 22) * 18} 65% ${24 + (r.value - 22) * 2}%)`,
              }}
            >
              {!smooth && <span>{r.value?.toFixed(0) ?? '—'}</span>}
            </div>
          ))}
        </div>
        <div className="thermal-legend">
          <span>36 °C</span>
          <div />
          <span>22 °C</span>
        </div>
        <div className="stack">
          <Badge tone={values.length ? 'normal' : 'unknown'}>
            {values.length ? `${values.length} valid samples` : 'Unavailable'}
          </Badge>
          <p>
            Range{' '}
            <strong>
              {values.length
                ? `${Math.min(...values).toFixed(1)}–${Math.max(...values).toFixed(1)} °C`
                : 'Unknown'}
            </strong>
          </p>
          <p>
            Warm centroid{' '}
            <strong>
              {cx === null ? 'No warm region' : `column ${cx.toFixed(1)}, row ${cy?.toFixed(1)}`}
            </strong>
          </p>
          <small>
            {smooth
              ? 'Interpolated display only; no additional sensor resolution.'
              : 'Each tile represents one actual sensor pixel in the simulated frame.'}
          </small>
        </div>
      </div>
    </Card>
  );
});
export function ToF({ frame }: { frame: Telemetry }) {
  return (
    <Card
      title="Posture sensing"
      subtitle="Three independent beams · no depth camera"
      action={
        <Badge tone={frame.posture === 'unknown' ? 'unknown' : 'neutral'}>{frame.posture}</Badge>
      }
    >
      <div className="tof">
        {frame.tof.map((r, i) => (
          <div className="beam" key={i}>
            <span>{['Upper', 'Middle', 'Lower'][i]}</span>
            <div className="beam-track">
              <span style={{ width: r.value === null ? '0' : `${Math.min(100, r.value / 20)}%` }} />
            </div>
            <strong>
              {r.value ?? '—'} <small>mm</small>
            </strong>
            <Badge>{r.quality}</Badge>
          </div>
        ))}
      </div>
      <p className="footnote">
        Mounting geometry and posture thresholds await hardware validation.
      </p>
    </Card>
  );
}
export function Radar({ frame }: { frame: Telemetry }) {
  return (
    <Card title="Presence & movement" subtitle="C4001 · no spatial position inferred">
      <div className="radar-layout">
        <div className={`presence-orbit ${frame.occupancy ? 'occupied' : ''}`}>
          <span>{frame.occupancy === null ? '?' : frame.occupancy ? 'Yes' : 'No'}</span>
          <small>
            {frame.occupancy === null ? 'UNKNOWN' : frame.occupancy ? 'PRESENCE' : 'EMPTY'}
          </small>
        </div>
        <div className="stack">
          <Measure label="Motion intensity" reading={frame.motion} />
          <p>
            Stillness <strong>{frame.stillness} s</strong>
          </p>
          <p>
            Session elapsed <strong>{frame.elapsed} s</strong>
          </p>
          <small>IR crossing is an event, not a reliable directional count.</small>
        </div>
      </div>
    </Card>
  );
}
export function Water({ frame }: { frame: Telemetry }) {
  return (
    <Card
      title="Water safety"
      subtitle="Simulated interlock · no physical control"
      action={
        <Badge tone={frame.relay === 'closed' ? 'caution' : 'neutral'}>Relay {frame.relay}</Badge>
      }
    >
      <div className="stats three">
        <Measure label="Water temperature" reading={frame.waterTemperature} />
        <Measure label="Flow rate" reading={frame.flow} />
        <Stat
          label="Consumption"
          value={frame.flow.quality !== 'valid' ? '—' : frame.consumption}
          unit="L"
        />
      </div>
      <p className="footnote">
        Demonstration threshold: 43 °C. Physical protection and relay behavior require later design
        and validation.
      </p>
    </Card>
  );
}
export function Acoustic({ frame }: { frame: Telemetry }) {
  return (
    <Card
      title="Acoustic activity"
      subtitle="Synthesized waveform · no microphone capture"
      action={<Badge>{frame.acoustic}</Badge>}
    >
      <Chart values={frame.waveform.map((v) => 50 + v * 45)} label="Simulated amplitude" />
      <div className="spectrogram" role="img" aria-label="Synthetic audio spectrogram">
        {frame.spectrogram.map((v, i) => (
          <i key={i} style={{ background: `hsl(${170 + v * 70} 40% ${15 + v * 55}%)` }} />
        ))}
      </div>
      <small>Illustrative frequency energy; not recorded audio.</small>
    </Card>
  );
}
