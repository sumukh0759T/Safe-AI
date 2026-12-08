import { useData } from '../store';
import { Acoustic, Pressure, Radar, Thermal, ToF, Water } from '../components/sensors';
import { Badge, Card, Measure, PageHeading } from '../components/ui';
export default function Monitor() {
  const s = useData();
  return (
    <>
      <PageHeading
        eyebrow="LIVE MONITORING"
        title="One room. A complete picture."
        description={`Session DEMO-SESSION · ${s.location} · ${s.frame.timestamp} · ${s.running ? 'Updating every second' : 'Playback paused'}`}
        action={<Badge tone={s.frame.risk.level}>{s.frame.risk.level}</Badge>}
      />
      <div className="notice">
        All panels share one timestamp. Freshness: {s.frame.quality}; paused values do not represent
        live measurements.
      </div>
      <div className="grid two">
        <Pressure frame={s.frame} history={s.history} />
        <Radar frame={s.frame} />
        <Thermal frame={s.frame} />
        <ToF frame={s.frame} />
        <Water frame={s.frame} />
        <Card title="Room conditions" subtitle="Relative gas values are not calibrated ppm">
          <div className="stats two">
            <Measure label="Temperature" reading={s.frame.temperature} />
            <Measure label="Humidity" reading={s.frame.humidity} />
            {s.frame.gas.map((r, i) => (
              <Measure key={i} label={i ? 'MQ3' : 'MQ135'} reading={r} />
            ))}
          </div>
        </Card>
        <Acoustic frame={s.frame} />
        <Card title="Assistant & risk context" subtitle="Simulated conversational intelligence">
          <Badge>{s.muted ? 'Microphone muted' : s.conversation.status}</Badge>
          <h3>{s.frame.risk.rule}</h3>
          <p>{s.frame.risk.uncertainty}</p>
          <p>Activity: {s.frame.activity}</p>
          <p>Acoustic event: {s.frame.acoustic}</p>
          <a className="text-link" href="#/care/conversation">
            Open assistant sessions →
          </a>
        </Card>
      </div>
    </>
  );
}
