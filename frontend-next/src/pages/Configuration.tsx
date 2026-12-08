import { useState } from 'react';
import type { ModuleId } from '../domain';
import { useData } from '../store';
import { Badge, Card, Empty, PageHeading } from '../components/ui';
const targets: [string, ModuleId][] = [
  ['Load cells · tare / zero', 1],
  ['Load cell · front-left corner', 1],
  ['Load cell · front-right corner', 1],
  ['Load cell · rear-left corner', 1],
  ['Load cell · rear-right corner', 1],
  ['ToF distance reference', 5],
  ['Thermal background', 5],
  ['Optical reference / servo', 3],
  ['Environmental baseline', 3],
  ['Physiological signal quality', 3],
  ['Audio sensitivity', 4],
  ['Water flow factor', 5],
  ['Temperature reference', 5],
];
export default function Configuration() {
  const s = useData();
  const [target, setTarget] = useState(targets[0][0]);
  const [reference, setReference] = useState('20');
  const [offset, setOffset] = useState('0');
  const [saved, setSaved] = useState(false);
  return (
    <>
      <PageHeading
        eyebrow="CALIBRATION & CONFIGURATION"
        title="Make assumptions visible."
        description="Preview calibration configuration and version history. No physical calibration is performed."
      />
      <div className="grid two">
        <Card title="Create a simulated configuration">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              s.dispatch({
                type: 'calibrate',
                calibration: {
                  target,
                  module: targets.find((t) => t[0] === target)![1],
                  reference: Number(reference),
                  offset: Number(offset),
                },
              });
              setSaved(true);
            }}
          >
            <label>
              Calibration target
              <select
                value={target}
                onChange={(e) => {
                  setTarget(e.target.value);
                  setSaved(false);
                }}
              >
                {targets.map(([label]) => (
                  <option key={label}>{label}</option>
                ))}
              </select>
            </label>
            <label>
              Reference value (demo units)
              <input
                type="number"
                step="any"
                min="0.0001"
                required
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            </label>
            <label>
              Zero offset (demo units)
              <input
                type="number"
                step="any"
                required
                value={offset}
                onChange={(e) => setOffset(e.target.value)}
              />
            </label>
            <p className="notice">
              This saves a proposed configuration only. Sensor conversion, real gains, tolerances
              and calibration procedures await hardware specifications.
            </p>
            <button>Save simulation configuration</button>
            {saved && !s.error && (
              <p role="status">Saved a versioned demo configuration. No device commands sent.</p>
            )}
          </form>
        </Card>
        <Card title="Version history" action={<Badge>{s.calibrations.length} versions</Badge>}>
          {s.calibrations.length ? (
            <div
              className="event-list"
              tabIndex={0}
              role="region"
              aria-label="Scrollable event history"
            >
              {s.calibrations.map((c) => (
                <div key={c.id}>
                  <strong>
                    v{c.version} · {c.target}
                  </strong>
                  <p>
                    Reference {c.reference} · Offset {c.offset}
                  </p>
                  <small>{c.timestamp} · simulated only</small>
                </div>
              ))}
            </div>
          ) : (
            <Empty title="No configurations yet">
              Save a demo calibration to create the first version.
            </Empty>
          )}
        </Card>
      </div>
    </>
  );
}
