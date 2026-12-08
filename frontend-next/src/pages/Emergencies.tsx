import { useState } from 'react';
import { useData } from '../store';
import type { Incident } from '../domain';
import { transitions } from '../simulation/engine';
import { Badge, Card, Empty, Modal, PageHeading } from '../components/ui';
export function IncidentActions({ incident }: { incident: Incident }) {
  const s = useData();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [assignee, setAssignee] = useState(incident.assignedTo);
  const next = transitions[incident.state][0];
  const labels: Record<string, string> = {
    evidence: 'Collect evidence',
    verifying: 'Begin verification',
    active: 'Activate emergency',
    acknowledged: 'Acknowledge',
    assisting: 'Record assistance',
    resolved: 'Resolve incident',
    closed: 'Close incident',
  };
  return (
    <>
      {next && (
        <button className={next === 'resolved' ? 'secondary' : ''} onClick={() => setOpen(true)}>
          {labels[next]}
        </button>
      )}
      {['active', 'acknowledged', 'assisting'].includes(incident.state) && (
        <>
          {(['SMS', 'call'] as const).map((channel) => (
            <button
              key={channel}
              className="secondary small"
              onClick={() => s.dispatch({ type: 'notify', id: incident.id, channel })}
            >
              Simulate {channel} attempt
            </button>
          ))}
        </>
      )}
      {open && (
        <Modal title={labels[next]} onClose={() => setOpen(false)}>
          <p>
            {next === 'acknowledged'
              ? 'Acknowledging confirms receipt. It does not resolve the incident.'
              : next === 'resolved'
                ? 'Explicitly record what the fictional caregiver confirmed. Risk decreasing does not resolve an incident.'
                : 'This changes only the simulated workflow.'}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (next === 'resolved' && note.trim().length < 10) return;
              s.dispatch({ type: 'incident', id: incident.id, state: next, note, assignee });
              setOpen(false);
            }}
          >
            <label>
              Assigned caregiver
              <input
                required
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                maxLength={80}
              />
            </label>
            <label>
              {next === 'resolved' ? 'Confirmed resolution (10+ characters)' : 'Incident note'}
              <textarea
                required={next === 'resolved'}
                minLength={next === 'resolved' ? 10 : undefined}
                maxLength={1000}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
            <button type="submit">Confirm {labels[next].toLowerCase()}</button>
          </form>
        </Modal>
      )}
    </>
  );
}
export default function Emergencies() {
  const s = useData();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('open');
  const list = s.incidents.filter(
    (i) =>
      (filter === 'all' ||
        (filter === 'open' ? !['resolved', 'closed'].includes(i.state) : i.state === filter)) &&
      `${i.id} ${i.reason} ${i.location}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <>
      <PageHeading
        eyebrow="EMERGENCY CENTRE"
        title="Every response matters."
        description="From first observation to human-confirmed resolution. All alerts and deliveries are simulated."
        action={
          <button
            onClick={() => {
              s.dispatch({ type: 'scenario', scenario: 'Possible fall' });
              s.dispatch({ type: 'running', value: true });
            }}
          >
            Run possible-fall scenario
          </button>
        }
      />
      <div className="toolbar">
        <input
          aria-label="Search incidents"
          placeholder="Search incidents or locations…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          aria-label="Incident status filter"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="open">Open incidents</option>
          <option value="all">All incidents</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>
      </div>
      {list.length ? (
        list.map((i) => (
          <Card
            key={i.id}
            title={`${i.id} · ${i.location}`}
            subtitle={`${i.reason} · Detected ${i.createdAt}`}
            action={
              <Badge tone={i.state === 'closed' || i.state === 'resolved' ? 'normal' : 'emergency'}>
                {i.state}
              </Badge>
            }
          >
            <div className="incident-layout">
              <div>
                <div className="lifecycle">
                  {Object.keys(transitions).map((stage) => (
                    <span key={stage} className={stage === i.state ? 'current' : ''}>
                      {stage}
                    </span>
                  ))}
                </div>
                <p>
                  Assigned to <strong>{i.assignedTo}</strong> · Severity {i.severity}
                </p>
                <p>Resolution: {i.resolution || 'Not yet confirmed'}</p>
                <div className="inline">
                  <IncidentActions incident={i} />
                  <a className="text-link" href="#/care/forensics">
                    Explore evidence →
                  </a>
                </div>
                <h3>Notification attempts</h3>
                {i.notifications.length ? (
                  i.notifications.map((n) => (
                    <p key={n.id}>
                      {n.channel} · {n.status} · attempt {n.attempt} · {n.timestamp}
                    </p>
                  ))
                ) : (
                  <p>Verification in progress; no delivery attempted.</p>
                )}
              </div>
              <div
                className="event-list"
                tabIndex={0}
                role="region"
                aria-label="Scrollable event history"
              >
                {i.events.map((e) => (
                  <div key={e.id}>
                    <Badge>{e.kind}</Badge>
                    <p>{e.text}</p>
                    <small>{e.timestamp}</small>
                  </div>
                ))}
              </div>
            </div>
            {i.notes.length > 0 && <p className="pre-line">Notes: {i.notes.join('\n')}</p>}
          </Card>
        ))
      ) : (
        <Empty title="No incidents in this view">
          Run a scenario or change the filter. Normal telemetry does not imply an offline room is
          safe.
        </Empty>
      )}
    </>
  );
}
