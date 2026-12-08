import { useState } from 'react';
import type { Role } from '../domain';
import { useData } from '../store';
import { Badge, Card, Modal, PageHeading, Empty } from '../components/ui';
export default function Access() {
  const s = useData();
  const users = s.users;
  const [name, setName] = useState('');
  const [role, setRole] = useState('Caregiver');
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [reason, setReason] = useState('');
  return (
    <>
      <PageHeading
        eyebrow="USERS & ACCESS"
        title="The right view for every role."
        description="Frontend permission previews are not security boundaries. Backend authorization is required before real use."
        action={<button onClick={() => setOpen(true)}>Add demo user</button>}
      />
      <div className="grid two">
        <Card title="Demo user management">
          {users.map((u) => (
            <div className="list-row" key={u.id}>
              <div>
                <strong>{u.name}</strong>
                <small>{u.active ? 'Session active' : 'Session revoked'}</small>
                <select
                  aria-label={`Role for ${u.name}`}
                  value={u.role}
                  onChange={(e) =>
                    s.dispatch({ type: 'user', user: { ...u, role: e.target.value as Role } })
                  }
                >
                  <option value="care">Caregiver</option>
                  <option value="admin">Administrator</option>
                </select>
              </div>
              <button
                className="small secondary"
                onClick={() => {
                  s.dispatch({ type: 'user', user: { ...u, active: !u.active } });
                  s.dispatch({
                    type: 'audit',
                    action: `${u.active ? 'Revoked' : 'Restored'} demo session for ${u.name}`,
                  });
                }}
              >
                {u.active ? 'Revoke session' : 'Restore session'}
              </button>
            </div>
          ))}
          <p>Assigned caregiver: {s.profile.caregiver}</p>
          <p className="footnote">
            Demo users persist across navigation for this in-memory session. No account is created
            on a server.
          </p>
        </Card>
        <Card title="Permission overview">
          <table>
            <thead>
              <tr>
                <th>Capability</th>
                <th>Caregiver</th>
                <th>Admin</th>
              </tr>
            </thead>
            <tbody>
              {[
                ['Care and incident response', 'Yes', 'Review'],
                ['Device configuration', 'No', 'Yes'],
                ['AI registry / calibration', 'No', 'Yes'],
                ['Privacy / care preferences', 'Yes', 'Preview'],
              ].map((row) => (
                <tr key={row[0]}>
                  {row.map((v, i) => (
                    <td key={i}>{v}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card title="Emergency access preview">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              s.dispatch({
                type: 'audit',
                action: `Emergency access request recorded (not granted): ${reason}`,
              });
              setReason('');
            }}
          >
            <label>
              Reason for requesting emergency access
              <textarea
                required
                minLength={10}
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
            <button>Record demo request</button>
          </form>
          <p>
            Recording a request does not grant privileges or bypass consent. Server review is a
            future dependency.
          </p>
        </Card>
        <Card title="Privacy settings">
          <p>
            Monitoring consent: <Badge>{s.profile.consent ? 'enabled' : 'disabled'}</Badge>
          </p>
          <p>Audio preference: {s.profile.audio ? 'allowed in simulation' : 'muted'}</p>
          <p>Sensitive values: {s.profile.sensitive ? 'visible' : 'hidden'}</p>
          <p>Retention preference: {s.profile.retention} days</p>
          <p>
            Enforcement and data deletion require the backend. Reload discards this demo session.
          </p>
        </Card>
      </div>
      <Card
        title="Access history & audit log"
        action={
          <input
            aria-label="Search audit log"
            placeholder="Filter audit events…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        }
      >
        {s.audit.filter((a) => a.action.toLowerCase().includes(query.toLowerCase())).length ? (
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
                  <th>Actor</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {s.audit
                  .filter((a) => a.action.toLowerCase().includes(query.toLowerCase()))
                  .map((a) => (
                    <tr key={a.id}>
                      <td>{a.timestamp}</td>
                      <td>{a.actor}</td>
                      <td>{a.action}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="No matching audit events" />
        )}
      </Card>
      {open && (
        <Modal title="Add fictional user" onClose={() => setOpen(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              s.dispatch({
                type: 'user',
                user: {
                  id: Math.max(...users.map((u) => u.id)) + 1,
                  name: name.trim(),
                  role: role === 'Caregiver' ? 'care' : 'admin',
                  active: true,
                },
              });
              s.dispatch({ type: 'audit', action: `Created fictional ${role}: ${name}` });
              setName('');
              setOpen(false);
            }}
          >
            <label>
              Fictional name
              <input
                required
                minLength={3}
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              Role
              <select value={role} onChange={(e) => setRole(e.target.value)}>
                <option>Caregiver</option>
                <option>Administrator</option>
              </select>
            </label>
            <button>Create demo user</button>
          </form>
        </Modal>
      )}
    </>
  );
}
