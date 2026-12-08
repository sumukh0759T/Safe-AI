import { useState } from 'react';
import { useData } from '../store';
import { Badge, Card, Chart, Empty, PageHeading, Stat } from '../components/ui';
export default function Intelligence() {
  const s = useData();
  const [selected, setSelected] = useState('model-1');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [example, setExample] = useState(false);
  const models = s.frame.predictions.filter(
    (m) =>
      m.name.toLowerCase().includes(query.toLowerCase()) &&
      (status === 'all' || m.training === status || m.deployment === status),
  );
  const m = s.frame.predictions.find((m) => m.id === selected)!;
  return (
    <>
      <PageHeading
        eyebrow="AI INTELLIGENCE CENTRE"
        title="Intelligence you can inspect."
        description="Independent planned components across all hardware modules. Scripted outputs, explicit limits and no invented model performance."
      />
      <div className="stats four">
        <Stat label="Planned components" value={s.frame.predictions.length} />
        <Stat label="Trained in this rebuild" value="0" />
        <Stat label="Real evaluations" value="0" />
        <Stat
          label="Scenario inference"
          value={s.frame.quality === 'offline' ? 'Unavailable' : 'Scripted'}
          detail="Not a deployed ML model"
        />
      </div>
      <div className="toolbar">
        <input
          aria-label="Search algorithms"
          placeholder="Search model or algorithm…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          aria-label="Model state filter"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          {[
            'all',
            'planned',
            'not trained',
            'training',
            'evaluated',
            'deployed',
            'unavailable',
          ].map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <div className="model-layout">
        <Card title="Component registry">
          <div className="model-list">
            {models.length ? (
              models.map((model) => (
                <button
                  className={selected === model.id ? 'selected' : ''}
                  key={model.id}
                  onClick={() => setSelected(model.id)}
                >
                  <span>
                    <strong>{model.name}</strong>
                    <small>{model.sources.join(' · ')}</small>
                  </span>
                  <Badge>{model.deployment}</Badge>
                </button>
              ))
            ) : (
              <Empty title="No components in this state" />
            )}
          </div>
        </Card>
        <div className="stack">
          <Card title={m.name} subtitle={m.purpose} action={<Badge>{m.training}</Badge>}>
            <div className="stats three">
              <Stat label="Current prediction" value={m.prediction} />
              <Stat label="Scripted latency" value={m.latencyMs} unit="ms" />
              <Stat label="Confidence" value="Not calibrated" />
            </div>
            <dl className="definition-grid">
              <dt>Input sources</dt>
              <dd>{m.sources.join(', ')}</dd>
              <dt>Features</dt>
              <dd>{m.features.join(', ')}</dd>
              <dt>Outputs</dt>
              <dd>{m.outputs.join(', ')}</dd>
              <dt>Version</dt>
              <dd>{m.version}</dd>
              <dt>Dataset</dt>
              <dd>{m.dataset}</dd>
              <dt>Evaluation</dt>
              <dd>{m.evaluation}</dd>
              <dt>Limitations</dt>
              <dd>{m.limitations}</dd>
            </dl>
            <Chart
              values={s.history.map(
                (h) => h.predictions.find((p) => p.id === selected)?.latencyMs ?? 0,
              )}
              max={50}
              label="Scripted inference latency / ms"
            />
            <details>
              <summary>Recent predictions and associated incidents</summary>
              <div
                className="event-list"
                tabIndex={0}
                role="region"
                aria-label="Scrollable event history"
              >
                {s.history
                  .slice(-5)
                  .reverse()
                  .map((h) => (
                    <p key={h.sequence}>
                      {h.timestamp} · {h.predictions.find((p) => p.id === selected)?.prediction}
                    </p>
                  ))}
                {s.incidents.map((i) => (
                  <p key={i.id}>
                    {i.id} · {i.reason}
                  </p>
                ))}
              </div>
            </details>
          </Card>
          <Card
            title="Evaluation workspace"
            subtitle="Real evaluation results are unavailable"
            action={
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={example}
                  onChange={(e) => setExample(e.target.checked)}
                />
                Show example metrics
              </label>
            }
          >
            {example ? (
              <>
                <div className="notice">
                  SIMULATED DEMONSTRATION VALUES — not trained-model performance. Example confusion
                  matrix: 45 TP, 5 FN, 8 FP, 42 TN.
                </div>
                <div className="stats four">
                  <Stat label="Accuracy" value="87%" />
                  <Stat label="Precision" value="84.9%" />
                  <Stat label="Recall" value="90%" />
                  <Stat label="F1 score" value="87.4%" />
                </div>
                <table className="confusion">
                  <caption>Example confusion matrix · actual rows / predicted columns</caption>
                  <thead>
                    <tr>
                      <th>Actual \ Predicted</th>
                      <th>Anomaly</th>
                      <th>Nominal</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th>Anomaly</th>
                      <td>45</td>
                      <td>5</td>
                    </tr>
                    <tr>
                      <th>Nominal</th>
                      <td>8</td>
                      <td>42</td>
                    </tr>
                  </tbody>
                </table>
                <p>Example false positive rate: 16% (8 / 50 nominal samples).</p>
                <Chart
                  values={[65, 70, 76, 80, 82, 87]}
                  label="Illustrative accuracy history / %"
                />
              </>
            ) : (
              <Empty title="Awaiting evaluation">
                Dataset provenance, held-out evaluation, false alarms and hardware latency must be
                established in a later phase.
              </Empty>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
