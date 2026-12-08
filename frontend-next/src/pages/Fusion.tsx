import { useState } from 'react';
import { useData } from '../store';
import { Badge, Card, Chart, PageHeading, Stat } from '../components/ui';
export default function Fusion() {
  const s = useData();
  const [relation, setRelation] = useState('all');
  const f = s.frame;
  return (
    <>
      <PageHeading
        eyebrow="EXPLAINABLE RISK FUSION"
        title="Behind every safety decision."
        description="Observed evidence, inferred states and system actions remain distinct."
        action={<Badge tone={f.risk.level}>{f.risk.level}</Badge>}
      />
      <div className="grid two-wide">
        <Card title="How the decision is made">
          <div className="pipeline">
            {[
              'Sensor observation',
              'Feature extraction',
              'Independent inference',
              'Multimodal fusion',
              'Risk decision',
              'Emergency action',
            ].map((v, i) => (
              <span key={v}>
                <small>0{i + 1}</small>
                {v}
              </span>
            ))}
          </div>
          <p>{f.risk.uncertainty}</p>
          <div className="insight-strip">
            <p>
              <strong>Current deterministic rule</strong>
              <span>{f.risk.rule}</span>
            </p>
          </div>
        </Card>
        <Card title="Current assessment">
          <Stat
            label="Scenario risk"
            value={f.risk.score ?? 'Unknown'}
            unit={f.risk.score === null ? '' : '/100'}
          />
          <p>
            Uncertainty:{' '}
            {f.risk.level === 'unknown'
              ? 'High · required evidence missing'
              : 'Unquantified · no calibrated probabilities'}
          </p>
          <p>Open incident persistence is independent of this score.</p>
        </Card>
      </div>
      <div className="grid two">
        <Card
          title="Module contributions"
          subtitle="Illustrative relative evidence weights, not additive probabilities"
        >
          {f.risk.contributions.map((v, i) => (
            <div className="contribution" key={i}>
              <span>
                {['Balance', 'Presence', 'Environment', 'Acoustics', 'Posture & water'][i]}
              </span>
              <div>
                <i style={{ width: f.risk.level === 'unknown' ? '0%' : `${v * 2}%` }} />
              </div>
              <strong>{f.risk.level === 'unknown' ? '—' : v}</strong>
            </div>
          ))}
          <Chart values={s.history.map((h) => h.risk.score)} label="Risk progression / 100" />
        </Card>
        <Card
          title="Evidence explorer"
          action={
            <select
              aria-label="Evidence relationship"
              value={relation}
              onChange={(e) => setRelation(e.target.value)}
            >
              {['all', 'supporting', 'contradictory', 'missing'].map((v) => (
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
            {f.risk.evidence
              .filter((e) => relation === 'all' || e.relation === relation)
              .map((e) => (
                <div key={e.id}>
                  <div className="inline">
                    <Badge
                      tone={
                        e.relation === 'missing'
                          ? 'unknown'
                          : e.relation === 'supporting'
                            ? 'caution'
                            : 'neutral'
                      }
                    >
                      {e.relation}
                    </Badge>
                    <span className="eyebrow">
                      {e.kind} · MODULE {e.module}
                    </span>
                  </div>
                  <p>{e.text}</p>
                  <small>{e.timestamp}</small>
                </div>
              ))}
            {!f.risk.evidence.some((e) => relation === 'all' || e.relation === relation) && (
              <p>No evidence in this category.</p>
            )}
          </div>
        </Card>
      </div>
      <Card title="Decisions & human response">
        {s.incidents.map((i) => (
          <div className="list-row" key={i.id}>
            <div>
              <strong>
                {i.id} · {i.reason}
              </strong>
              <small>
                Resolution reason: {i.resolution || 'No human-confirmed resolution recorded'}
              </small>
            </div>
            <Badge>{i.state}</Badge>
          </div>
        ))}
      </Card>
    </>
  );
}
