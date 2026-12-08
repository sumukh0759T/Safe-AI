import { useData } from '../store';
import { Badge, Card, Chart, PageHeading, Stat } from '../components/ui';
export default function Gateway() {
  const s = useData(),
    g = s.frame.gateway;
  const off = g.quality === 'offline';
  return (
    <>
      <PageHeading
        eyebrow="LOCAL SYSTEM GATEWAY"
        title="Intelligence, close to home."
        description="Raspberry Pi 3 Model B family · exact revision and deployment configuration pending."
        action={
          <Badge tone={off ? 'unknown' : 'normal'}>
            {off ? 'Offline / unknown' : 'Simulated online'}
          </Badge>
        }
      />
      <div className="stats four">
        <Stat label="CPU utilization" value={off ? '—' : g.cpu} unit="%" />
        <Stat label="Memory" value={off ? '—' : g.ram} unit="%" />
        <Stat label="Storage" value={off ? '—' : g.storage} unit="%" />
        <Stat label="CPU temperature" value={off ? '—' : g.temperature} unit="°C" />
      </div>
      <Card
        title="System architecture"
        subtitle="Proposed logical flow · all connectivity is simulated"
      >
        <div className="architecture">
          <div className="architecture-nodes">
            {[
              '01 · Balance',
              '02 · Presence',
              '03 · Environment',
              '04 · Voice',
              '05 · Posture & water',
            ].map((v) => (
              <div key={v}>
                {v}
                <small>Acquisition node · proposed</small>
              </div>
            ))}
          </div>
          <span className="architecture-arrow">↓ HTTP telemetry over local Wi-Fi (planned)</span>
          <div className="architecture-gateway">
            <strong>Raspberry Pi gateway</strong>
            <div className="pipeline">
              {[
                'Ingestion & validation',
                'Independent inference',
                'Risk & event manager',
                'Local database',
              ].map((v) => (
                <span key={v}>{v}</span>
              ))}
            </div>
          </div>
          <span className="architecture-arrow">↓ REST / SSE / WebSocket adapters (planned)</span>
          <div className="architecture-nodes">
            <div>Caregiver dashboard</div>
            <div>Administrator dashboard</div>
            <div>Optional remote services</div>
          </div>
        </div>
      </Card>
      <div className="grid two">
        <Card title="Resource history">
          <Chart
            values={s.history.map((h) => (h.gateway.quality === 'offline' ? null : h.gateway.cpu))}
            label="Simulated CPU / %"
          />
          <div className="stats two">
            <Stat label="Network activity" value={g.networkKbps} unit="KB/s" />
            <Stat label="Uptime" value={off ? '—' : Math.floor(g.uptime / 3600)} unit="hours" />
          </div>
        </Card>
        <Card title="Services & time integrity">
          <div className="service-list">
            {g.services.map((v) => (
              <div key={v.name}>
                <strong>{v.name}</strong>
                <Badge tone={off ? 'unknown' : 'normal'}>{v.state}</Badge>
              </div>
            ))}
          </div>
          <p>Gateway clock: {off ? 'unavailable' : s.frame.timestamp}</p>
          <p>RTC: {g.rtc}</p>
          <p>Device synchronization: {g.synchronized ? 'simulated aligned' : 'unknown'}</p>
          <p>
            AI resource use: {off ? 'unknown' : 'scripted 12% CPU'} · Remote AI service: not
            configured.
          </p>
        </Card>
      </div>
    </>
  );
}
