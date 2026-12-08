import { visibleTelemetry, visibleIncident } from '../privacy';
import { useEffect, useMemo, useState } from 'react';
import { Pause, Play, Download } from 'lucide-react';
import { useData } from '../store';
import { frameAt } from '../replay';
import { Acoustic, Pressure, Radar, Thermal, ToF, Water } from '../components/sensors';
import { Badge, Card, Chart, Empty, PageHeading, download } from '../components/ui';
import { IncidentActions } from './Emergencies';
export default function Forensics() {
  const s = useData();
  const [selected, setSelected] = useState(s.incidents[0].id);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [kind, setKind] = useState('all');
  const incident = s.incidents.find((i) => i.id === selected) ?? s.incidents[0];
  const end = Math.max(
    ...incident.frames.map((f) => f.elapsed),
    ...incident.events.map((e) => e.at),
  );
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setAt((t) => Math.min(end, t + speed)), 1000);
    return () => clearInterval(timer);
  }, [playing, speed, end]);
  const replayFrame = useMemo(() => frameAt(incident, at), [incident, at]);
  const history = useMemo(
    () =>
      Array.from({ length: Math.min(60, at + 1) }, (_, i) =>
        frameAt(incident, Math.max(0, at - 59) + i),
      ),
    [at, incident],
  );
  const list = s.incidents.filter(
    (i) =>
      `${i.id} ${i.reason} ${i.location}`.toLowerCase().includes(query.toLowerCase()) &&
      (filter === 'all' || i.severity === filter),
  );
  const events = incident.events.filter((e) => e.at <= at && (kind === 'all' || e.kind === kind));
  return (
    <>
      <PageHeading
        eyebrow="FORENSIC INTELLIGENCE CENTRE"
        title="Understand the moments that matter."
        description="Synchronized, deterministic scenario reconstruction. Not legal forensic evidence or tamper-proof storage."
        action={
          <button
            onClick={() =>
              download(`${incident.id}-report.json`, {
                incident: visibleIncident(incident, s.profile.sensitive),
                replayTimestamp: at,
                evidence: visibleTelemetry(replayFrame, s.profile.sensitive),
                provenance: 'retained simulated frames; not a physical recording',
              })
            }
          >
            <Download size={16} />
            Export incident
          </button>
        }
      />
      <div className="toolbar">
        <input
          aria-label="Search forensic incidents"
          placeholder="Search incident library…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          aria-label="Incident severity"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          {['all', 'emergency', 'high-risk', 'caution', 'unknown'].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </div>
      <Card title="Incident library">
        {list.length ? (
          <div className="incident-library">
            {list.map((i) => (
              <button
                key={i.id}
                className={selected === i.id ? 'selected' : ''}
                onClick={() => {
                  setSelected(i.id);
                  setAt(0);
                  setPlaying(false);
                }}
              >
                <span>
                  <strong>
                    {i.id} · {i.location}
                  </strong>
                  <small>{i.reason}</small>
                </span>
                <Badge tone={i.state === 'closed' ? 'normal' : 'emergency'}>{i.state}</Badge>
              </button>
            ))}
          </div>
        ) : (
          <Empty title="No incidents match these filters" />
        )}
      </Card>
      <Card
        title={`${incident.id} · Interactive replay`}
        subtitle="All sensor panels below use this single replay timestamp"
        action={<Badge tone="caution">SIMULATED SCENARIO</Badge>}
      >
        <div className="replay-controls">
          <button
            aria-label={playing && at < end ? 'Pause replay' : 'Play replay'}
            onClick={() => {
              if (at === end) setAt(0);
              setPlaying(!playing || at === end);
            }}
          >
            {playing && at < end ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <strong className="mono" data-testid="replay-time">
            {at}s / {end}s
          </strong>
          <input
            type="range"
            min={0}
            max={end}
            value={at}
            aria-label="Replay timestamp"
            onChange={(e) => {
              setAt(Number(e.target.value));
              setPlaying(false);
            }}
          />
          <select
            aria-label="Replay speed"
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
          >
            {[1, 2, 4].map((v) => (
              <option key={v} value={v}>
                {v}×
              </option>
            ))}
          </select>
        </div>
        <div className="event-markers">
          {incident.events.map((e) => (
            <button
              className={at >= e.at ? 'reached' : ''}
              key={e.id}
              title={e.text}
              onClick={() => {
                setAt(e.at);
                setPlaying(false);
              }}
            >
              {e.at}s<small>{e.text}</small>
            </button>
          ))}
        </div>
        <div className="inline">
          <Badge>
            {at < incident.detectedTick
              ? 'Pre-incident'
              : incident.events.some((e) => e.at <= at && e.text.toLowerCase().includes('resolv'))
                ? 'Post-incident'
                : 'Incident'}
          </Badge>
          <span>
            Replay activity: <strong data-testid="replay-activity">{replayFrame.activity}</strong>
          </span>
          <Badge tone={replayFrame.risk.level}>Risk {replayFrame.risk.score ?? 'unknown'}</Badge>
        </div>
        <p className="footnote">
          DEMO-001 contains a scripted human response. New incidents retain bounded simulated frames
          and action history. Missing frames remain unknown; current device settings do not rewrite
          retained evidence.
        </p>
      </Card>
      <div className="grid two">
        <Pressure frame={replayFrame} history={history} />
        <Thermal frame={replayFrame} />
        <ToF frame={replayFrame} />
        <Radar frame={replayFrame} />
        <Acoustic frame={replayFrame} />
        <Water frame={replayFrame} />
        <Card title="Environment & risk at replay time">
          <div className="stats two">
            <div>
              Ambient <strong>{replayFrame.temperature.value ?? '—'} °C</strong>
            </div>
            <div>
              Humidity <strong>{replayFrame.humidity.value ?? '—'}%</strong>
            </div>
          </div>
          <Chart values={history.map((f) => f.risk.score)} label="Replay risk progression" />
          <p>{replayFrame.risk.rule}</p>
        </Card>
        <Card
          title="Evidence & response timeline"
          action={
            <select
              aria-label="Forensic event type"
              value={kind}
              onChange={(e) => setKind(e.target.value)}
            >
              {['all', 'observation', 'inference', 'action'].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          }
        >
          <div
            className="event-list"
            tabIndex={0}
            role="region"
            aria-label="Scrollable event history"
          >
            {events.length ? (
              events.map((e) => (
                <div key={e.id}>
                  <Badge>{e.kind}</Badge>
                  <strong>
                    {' '}
                    {e.at}s · {e.text}
                  </strong>
                  <small>
                    {e.source} · {e.modelVersion} · config v{e.configVersion}
                  </small>
                </div>
              ))
            ) : (
              <Empty title="No events at this timestamp" />
            )}
          </div>
        </Card>
      </div>
      <Card
        title="Current case record"
        subtitle="Caregiver actions change the case, not the replay clock"
      >
        <p>
          Assigned to {incident.assignedTo} · {incident.state}
        </p>
        <p>Resolution: {incident.resolution || 'Awaiting explicit confirmation'}</p>
        <IncidentActions incident={incident} />
        <details>
          <summary>Notification attempts and audit provenance</summary>
          {incident.notifications.map((n) => (
            <p key={n.id}>
              {n.timestamp} · {n.channel} · {n.status}
            </p>
          ))}
          <p>
            Timestamp source: fixed simulation epoch. Sequence, source, model and configuration
            version metadata are retained in exported events. Cryptographic integrity and clock
            verification are future work.
          </p>
        </details>
      </Card>
    </>
  );
}
