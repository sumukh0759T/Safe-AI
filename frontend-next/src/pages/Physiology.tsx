import { useState } from 'react';
import { useData } from '../store';
import { Badge, Card, Chart, Empty, Measure, PageHeading, Stat } from '../components/ui';
export default function Physiology() {
  const s = useData();
  const [note, setNote] = useState('');
  const [quality, setQuality] = useState('all');
  const valid = s.history.filter(
    (h) =>
      h.scenario === 'Voluntary measurement' && (quality === 'all' || h.heart.quality === quality),
  );
  return (
    <>
      <PageHeading
        eyebrow="VOLUNTARY MEASUREMENTS"
        title="A moment to check in."
        description="Experimental fingertip measurements. No continuous monitoring or clinical accuracy is claimed."
        action={
          <button
            onClick={() => {
              s.dispatch({ type: 'scenario', scenario: 'Voluntary measurement' });
              s.dispatch({ type: 'running', value: true });
            }}
          >
            Start demo measurement
          </button>
        }
      />
      <div className="notice">
        Fictional data only. The script waits eight seconds for stable contact. Values are hidden
        when privacy preferences disable sensitive data.
      </div>
      <div className="stats four">
        <Measure
          label="Heart rate"
          reading={s.profile.sensitive ? s.frame.heart : { ...s.frame.heart, value: null }}
        />
        <Measure
          label="Estimated SpO₂"
          reading={s.profile.sensitive ? s.frame.spo2 : { ...s.frame.spo2, value: null }}
        />
        <Stat
          label="Signal quality"
          value={s.frame.heart.quality}
          detail="Contact-dependent measurement"
        />
        <Stat
          label="Duration"
          value={s.scenario === 'Voluntary measurement' ? s.tick : 0}
          unit="s"
          detail="Simulated measurement session"
        />
      </div>
      <div className="grid two">
        <Card title="PPG waveform" subtitle="Synthetic signal · not recorded physiology">
          <Chart
            values={s.profile.sensitive ? s.frame.ppg.map((v) => 30 + v * 60) : []}
            label="Relative PPG amplitude"
          />
        </Card>
        <Card
          title="Personal baseline"
          subtitle="Fictional configuration · no health interpretation"
        >
          <Chart
            values={s.profile.sensitive ? s.history.map((h) => h.heart.value) : []}
            max={120}
            label="Heart rate / bpm"
          />
          <p>
            Configured baseline: {s.profile.sensitive ? `${s.profile.baseline} bpm` : 'Hidden'} ·
            Differences are not a diagnosis.
          </p>
          <Chart
            values={s.profile.sensitive ? s.history.map((h) => h.spo2.value) : []}
            label="Estimated oxygen saturation / %"
          />
        </Card>
        <Card
          title="Measurement history"
          action={
            <select
              aria-label="Measurement quality filter"
              value={quality}
              onChange={(e) => setQuality(e.target.value)}
            >
              <option value="all">All qualities</option>
              <option value="valid">Valid</option>
              <option value="invalid">Invalid</option>
            </select>
          }
        >
          {valid.length ? (
            <div
              className="table-scroll"
              tabIndex={0}
              role="region"
              aria-label="Scrollable data table"
            >
              <table>
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>HR</th>
                    <th>SpO₂</th>
                    <th>Quality</th>
                  </tr>
                </thead>
                <tbody>
                  {valid
                    .slice(-12)
                    .reverse()
                    .map((h) => (
                      <tr key={h.sequence}>
                        <td>{h.elapsed}s</td>
                        <td>{s.profile.sensitive ? (h.heart.value ?? '—') : 'Hidden'}</td>
                        <td>{s.profile.sensitive ? (h.spo2.value ?? '—') : 'Hidden'}</td>
                        <td>
                          <Badge>{h.heart.quality}</Badge>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty title="No matching measurements">
              Start the voluntary measurement scenario.
            </Empty>
          )}
        </Card>
        <Card title="Caregiver observations" subtitle="Use fictional notes only">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              s.dispatch({ type: 'note', note });
              setNote('');
            }}
          >
            <label>
              Observation
              <textarea
                required
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Add a demonstration observation…"
              />
            </label>
            <button>Add observation</button>
          </form>
          <p className="pre-line">{s.profile.notes || 'No observations recorded.'}</p>
        </Card>
      </div>
    </>
  );
}
