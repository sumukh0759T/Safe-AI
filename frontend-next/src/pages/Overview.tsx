import { deviceQuality } from '../deviceStatus';
import {
  ArrowUpRight,
  Check,
  Clock3,
  ShieldCheck,
  Activity,
  Heart,
  Wifi,
  Cpu,
  Droplets,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Role } from '../domain';
import { useData } from '../store';
import { Badge, Card, Chart, PageHeading, Stat } from '../components/ui';
import { Thermal } from '../components/sensors';
export default function Overview({ role }: { role: Role }) {
  const s = useData(),
    f = s.frame;
  const active = s.incidents.filter((i) => !['closed', 'resolved'].includes(i.state));
  const unknown = f.risk.level === 'unknown';
  const available = s.devices.filter(
    (d) =>
      deviceQuality(d, s.scenario) === 'valid' && (role === 'admin' || d.location === s.location),
  ).length;
  return (
    <>
      <PageHeading
        eyebrow={role === 'care' ? 'YOUR CARE ENVIRONMENT' : 'CONNECTED SYSTEMS'}
        title={role === 'care' ? 'A clear view of wellbeing.' : 'Every signal. One system.'}
        description={
          role === 'care'
            ? 'Stay close to what matters, with a little intelligence in the background.'
            : 'A unified view of your gateway, sensor network and intelligence services.'
        }
        action={
          <Link
            className="button secondary"
            to={`/${role}/${role === 'care' ? 'reports' : 'devices'}`}
          >
            {role === 'care' ? 'View safety report' : 'Manage devices'}
            <ArrowUpRight size={16} />
          </Link>
        }
      />
      <div className="overview-top">
        <section className={`safety-hero ${f.risk.level}`}>
          <div className="hero-top">
            <span className="eyebrow">
              {role === 'care' ? 'OCCUPANT SAFETY' : 'SYSTEM HEALTH'} · {s.location.toUpperCase()}
            </span>
            <Badge tone={f.risk.level}>{active.length ? 'Open incident' : f.risk.level}</Badge>
          </div>
          <div className="hero-content">
            <div>
              <h2>
                {active.length
                  ? 'Your attention is needed.'
                  : unknown
                    ? 'Visibility is limited.'
                    : f.risk.level === 'normal'
                      ? 'Everything in view.'
                      : 'A closer look is needed.'}
              </h2>
              <p>
                {active.length
                  ? 'An incident remains open until a caregiver records a resolution.'
                  : unknown
                    ? 'Unavailable evidence cannot confirm a safe condition.'
                    : f.risk.level === 'normal'
                      ? 'No elevated risk in the current simulated observations.'
                      : 'The simulated signals suggest a condition worth reviewing.'}
              </p>
              <Link to={`/${role}/${role === 'care' ? 'monitor' : 'fusion'}`}>
                Explore {role === 'care' ? 'live monitoring' : 'risk assessment'}
                <ArrowUpRight size={17} />
              </Link>
            </div>
            <div className="safety-emblem">
              <ShieldCheck size={58} strokeWidth={1.3} />
              <span>{unknown ? 'UNKNOWN' : active.length ? 'REVIEW' : 'MONITORING'}</span>
            </div>
          </div>
          <div className="hero-footer">
            <span>
              <span className="status-dot" />
              {f.occupancy === null
                ? 'Occupancy unknown'
                : f.occupancy
                  ? 'Occupant present'
                  : 'Bathroom unoccupied'}
            </span>
            <span>
              <Clock3 size={14} /> Session {Math.floor(s.tick / 60)}m {s.tick % 60}s
            </span>
            <span>
              <ShieldCheck size={14} /> Privacy protected
            </span>
          </div>
        </section>
        <Card
          className="risk-card"
          title="Risk at a glance"
          subtitle="Multimodal scenario assessment"
        >
          <div className="risk-score">
            <strong>{f.risk.score ?? '—'}</strong>
            <span>
              / 100<small>Rule score, not probability</small>
            </span>
          </div>
          <div className="risk-scale">
            <span style={{ left: `${f.risk.score}%` }} />
          </div>
          <div className="scale-labels">
            <span>Normal</span>
            <span>Caution</span>
            <span>High risk</span>
          </div>
          <Link className="text-link" to={`/${role}/fusion`}>
            Understand the evidence
            <ArrowUpRight size={15} />
          </Link>
        </Card>
      </div>
      <div className="summary-grid">
        {role === 'care' ? (
          <>
            <div className="summary-card">
              <div className="summary-icon">
                <Activity />
              </div>
              <Stat
                label="Current activity"
                value={
                  unknown
                    ? 'Unknown'
                    : f.posture === 'possible floor-level'
                      ? 'Floor-level?'
                      : f.occupancy
                        ? f.posture.charAt(0).toUpperCase() + f.posture.slice(1)
                        : 'Unoccupied'
                }
                detail="Inferred from the selected scenario"
              />
            </div>
            <div className="summary-card">
              <div className="summary-icon rose">
                <Heart />
              </div>
              <Stat
                label="Latest heart rate"
                value={s.profile.sensitive ? (f.heart.value?.toFixed(0) ?? '—') : 'Hidden'}
                unit="bpm"
                detail={
                  f.heart.quality === 'valid'
                    ? 'Voluntary · experimental'
                    : 'No valid fingertip measurement'
                }
              />
            </div>
            <div className="summary-card">
              <div className="summary-icon blue">
                <Droplets />
              </div>
              <Stat
                label="Environment"
                value={f.temperature.value === null ? 'Unknown' : `${f.temperature.value}°`}
                detail={
                  f.humidity.value === null
                    ? 'Humidity unavailable'
                    : `${f.humidity.value}% humidity · simulated`
                }
              />
            </div>
            <div className="summary-card">
              <div className="summary-icon">
                <Wifi />
              </div>
              <Stat
                label="Sensor availability"
                value={`${available} / ${s.devices.length}`}
                detail={
                  available === s.devices.length
                    ? 'All demo modules available'
                    : 'Some evidence is unavailable'
                }
              />
            </div>
          </>
        ) : (
          <>
            <Stat
              label="Registered devices"
              value={s.devices.length}
              detail={`${available} available · ${s.devices.length - available} unavailable`}
            />
            <Stat
              label="Gateway CPU"
              value={unknown ? '—' : f.gateway.cpu}
              unit="%"
              detail="Raspberry Pi · simulated"
            />
            <Stat
              label="Telemetry"
              value={unknown ? '0' : '18'}
              unit="KB/s"
              detail="Simulated HTTP ingestion"
            />
            <Stat
              label="Open incidents"
              value={active.length}
              detail="Explicit resolution required"
            />
          </>
        )}
      </div>
      <div className="grid two-wide">
        <Card
          title={role === 'care' ? 'Activity & safety trend' : 'Telemetry & inference activity'}
          subtitle="Last 120 simulation seconds"
          action={
            <Badge tone={s.running ? 'normal' : 'neutral'}>
              {s.running ? 'Updating' : 'Paused'}
            </Badge>
          }
        >
          <div className="trend-legend">
            <span>
              <i />
              Risk score
            </span>
            <span className="muted">
              {new Date(f.timestamp).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
              · {f.quality}
            </span>
          </div>
          <Chart values={s.history.map((h) => h.risk.score)} label="Simulated risk / 100" />
          <div className="insight-strip">
            <ShieldCheck size={19} />
            <p>
              <strong>
                {unknown
                  ? 'Missing evidence affects confidence'
                  : 'Several signals, a clearer picture'}
              </strong>
              <span>{f.risk.rule}</span>
            </p>
            <Link to={`/${role}/fusion`} aria-label="Open risk explanation">
              <ArrowUpRight size={20} />
            </Link>
          </div>
        </Card>
        <Card
          title="Monitoring locations"
          subtitle="Your connected care spaces"
          action={<Badge>02 locations</Badge>}
        >
          <button
            className={`location-card ${s.location === 'Suite 01' ? 'selected' : ''}`}
            onClick={() => s.dispatch({ type: 'location', value: 'Suite 01' })}
          >
            <span className="room-icon">
              <Activity />
            </span>
            <span>
              <strong>Suite 01</strong>
              <small>Primary bathroom · fictional residence</small>
            </span>
            <Badge tone={s.location === 'Suite 01' && unknown ? 'unknown' : 'normal'}>
              {s.location === 'Suite 01' && unknown ? 'Review' : 'Demo'}
            </Badge>
          </button>
          <button
            className={`location-card ${s.location === 'Suite 02' ? 'selected' : ''}`}
            onClick={() => s.dispatch({ type: 'location', value: 'Suite 02' })}
          >
            <span className="room-icon">
              <Wifi />
            </span>
            <span>
              <strong>Suite 02</strong>
              <small>Guest bathroom · awaiting connection</small>
            </span>
            <Badge tone="unknown">Offline</Badge>
          </button>
          <p className="footnote">Offline locations have unknown safety status.</p>
        </Card>
      </div>
      <div className="grid two-wide">
        <Card
          title="Recent activity"
          subtitle="A connected timeline of care"
          action={
            <Link className="text-link" to={`/${role}/forensics`}>
              View history
              <ArrowUpRight size={14} />
            </Link>
          }
        >
          <div className="timeline">
            {[
              { text: f.activity, detail: 'Current inferred activity', icon: Activity },
              {
                text: active.length
                  ? `${active.length} incident awaiting caregiver action`
                  : 'No open emergency in this demo',
                detail: 'Emergency workflow',
                icon: ShieldCheck,
              },
              {
                text: s.running ? 'Scenario playback running' : 'Scenario ready to play',
                detail: s.scenario,
                icon: Clock3,
              },
              {
                text: 'Care environment initialized',
                detail: 'All values are simulated',
                icon: Check,
              },
            ].map(({ text, detail, icon: Icon }, i) => (
              <div className="timeline-row" key={i}>
                <span className="timeline-icon">
                  <Icon size={16} />
                </span>
                <div>
                  <strong>{text}</strong>
                  <small>{detail}</small>
                </div>
                <time>{i === 0 ? 'Now' : `${i} events ago`}</time>
              </div>
            ))}
          </div>
        </Card>
        {role === 'care' ? (
          <Thermal frame={f} />
        ) : (
          <Card title="Gateway services" subtitle="Local-first architecture · simulated">
            <div className="service-list">
              {f.gateway.services.map((service) => (
                <div key={service.name}>
                  <Cpu size={17} />
                  <strong>{service.name}</strong>
                  <Badge tone={unknown ? 'unknown' : 'normal'}>{service.state}</Badge>
                </div>
              ))}
            </div>
            <Link className="text-link" to="/admin/gateway">
              Inspect gateway
              <ArrowUpRight size={15} />
            </Link>
          </Card>
        )}
      </div>
    </>
  );
}
