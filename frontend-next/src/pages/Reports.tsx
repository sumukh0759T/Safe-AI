import { visibleIncident } from '../privacy';
import { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { useData } from '../store';
import { Card, Chart, Empty, PageHeading, Stat, download } from '../components/ui';
export default function Reports() {
  const s = useData();
  const [period, setPeriod] = useState('Daily');
  const [from, setFrom] = useState('2026-12-07');
  const [to, setTo] = useState('2026-12-07');
  const [location, setLocation] = useState('all');
  const rows = s.history.filter(
    (f) =>
      f.timestamp.slice(0, 10) >= from &&
      f.timestamp.slice(0, 10) <= to &&
      (location === 'all' || f.location === location),
  );
  const incidents = s.incidents.filter(
    (i) =>
      i.createdAt.slice(0, 10) >= from &&
      i.createdAt.slice(0, 10) <= to &&
      (location === 'all' || i.location === location),
  );
  const data = rows.map((f) => ({
    time: f.timestamp,
    location: f.location,
    risk: f.risk.score,
    ambient: f.temperature.value,
    humidity: f.humidity.value,
    heart: s.profile.sensitive ? f.heart.value : null,
    spo2: s.profile.sensitive ? f.spo2.value : null,
    quality: f.quality,
  }));
  const response = incidents.flatMap((i) => {
    const ack = i.events.find((e) => e.text.toLowerCase().includes('acknowledg'));
    return ack ? [Math.max(0, ack.at - i.detectedTick)] : [];
  });
  return (
    <>
      <PageHeading
        eyebrow="SAFETY REPORTS"
        title="The bigger picture of care."
        description="Reports summarize the bounded simulation history, not real daily, weekly or monthly monitoring."
        action={
          <div className="inline">
            <button className="secondary" onClick={() => window.print()}>
              <Printer size={16} />
              Print
            </button>
            <button
              onClick={() =>
                download('safebath-report.json', {
                  period,
                  from,
                  to,
                  location,
                  rows: data,
                  incidents: incidents.map((i) => visibleIncident(i, s.profile.sensitive)),
                })
              }
            >
              <Download size={16} />
              Export JSON
            </button>
          </div>
        }
      />
      <div className="toolbar">
        <select
          aria-label="Report period"
          value={period}
          onChange={(e) => {
            const p = e.target.value;
            setPeriod(p);
            setFrom(p === 'Daily' ? '2026-12-07' : p === 'Weekly' ? '2026-12-01' : '2026-11-08');
            setTo('2026-12-07');
          }}
        >
          {['Daily', 'Weekly', 'Monthly'].map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        <label>
          From
          <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          To
          <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
        </label>
        <select
          aria-label="Report location"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
        >
          <option value="all">All locations</option>
          <option>Suite 01</option>
          <option>Suite 02</option>
        </select>
      </div>
      <div className="stats four">
        <Stat label="Available samples" value={rows.length} detail="At most 120 simulation ticks" />
        <Stat
          label="Incidents"
          value={incidents.length}
          detail={`${incidents.filter((i) => i.state === 'closed').length} closed`}
        />
        <Stat
          label="Mean acknowledgement"
          value={
            response.length
              ? Math.round(response.reduce((a, b) => a + b, 0) / response.length)
              : '—'
          }
          unit="s"
          detail="Simulated incident records"
        />
        <Stat
          label="Valid fingertip samples"
          value={rows.filter((f) => f.heart.quality === 'valid').length}
          detail="Voluntary and experimental"
        />
      </div>
      {rows.length ? (
        <>
          <div className="grid two">
            <Card
              title={`${period} safety summary`}
              subtitle="Only available samples in the selected window"
            >
              <Chart values={rows.map((f) => f.risk.score)} label="Risk score / 100" />
            </Card>
            <Card title="Environmental trend">
              <Chart
                values={rows.map((f) => f.temperature.value)}
                max={50}
                label="Ambient temperature / °C"
              />
            </Card>
          </div>
          <Card title="Report data">
            <div
              className="table-scroll"
              tabIndex={0}
              role="region"
              aria-label="Scrollable data table"
            >
              <table>
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Location</th>
                    <th>Risk</th>
                    <th>Ambient °C</th>
                    <th>HR / SpO₂</th>
                    <th>Quality</th>
                  </tr>
                </thead>
                <tbody>
                  {data.slice(-20).map((r) => (
                    <tr key={r.time}>
                      <td>{r.time}</td>
                      <td>{r.location}</td>
                      <td>{r.risk ?? 'Unknown'}</td>
                      <td>{r.ambient ?? '—'}</td>
                      <td>
                        {s.profile.sensitive ? `${r.heart ?? '—'} / ${r.spo2 ?? '—'}` : 'Hidden'}
                      </td>
                      <td>{r.quality}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <small>Showing last 20 rows. Export includes all {data.length} filtered samples.</small>
          </Card>
        </>
      ) : (
        <Empty title="No data for these filters">Adjust dates, location or run a simulation.</Empty>
      )}
    </>
  );
}
