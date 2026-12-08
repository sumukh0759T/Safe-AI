import { deviceQuality } from '../deviceStatus';
import { visibleTelemetry } from '../privacy';
import { useState } from 'react';
import { Plus } from 'lucide-react';
import type { Device } from '../domain';
import { modules, deviceSchema } from '../domain';
import { useData } from '../store';
import { Badge, Card, Empty, Modal, PageHeading, download } from '../components/ui';
export default function Devices() {
  const s = useData();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('name');
  const [draft, setDraft] = useState<Device | null>(null);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState<Device | null>(null);
  const rows = s.devices
    .filter(
      (d) =>
        `${d.name} ${d.id}`.toLowerCase().includes(search.toLowerCase()) &&
        (filter === 'all' || (filter === 'enabled' ? d.enabled : !d.enabled)),
    )
    .sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : a.module - b.module));
  return (
    <>
      <PageHeading
        eyebrow="DEVICE REGISTRY"
        title="Connected by design."
        description="Planned hardware, simulated heartbeats and explicit integration boundaries."
        action={
          <button
            onClick={() => {
              setDraft({
                id: '',
                name: '',
                module: 1,
                hardware: 'ESP32 (planned)',
                ip: 'Not assigned',
                firmware: 'Not connected',
                enabled: true,
                location: 'Suite 01',
              });
              setEditing(false);
              setError('');
            }}
          >
            <Plus size={16} />
            Register device
          </button>
        }
      />
      <div className="toolbar">
        <input
          aria-label="Search devices"
          placeholder="Search name or device ID…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          aria-label="Device status filter"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="all">All devices</option>
          <option value="enabled">Enabled</option>
          <option value="disabled">Disabled</option>
        </select>
        <select aria-label="Sort devices" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="name">Sort by name</option>
          <option value="module">Sort by module</option>
        </select>
      </div>
      <Card title="Sensor node inventory" subtitle={`${rows.length} matching devices`}>
        {rows.length ? (
          <div
            className="table-scroll"
            tabIndex={0}
            role="region"
            aria-label="Scrollable data table"
          >
            <table>
              <thead>
                <tr>
                  <th>Device</th>
                  <th>Module</th>
                  <th>Hardware</th>
                  <th>Status / freshness</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <strong>{d.name}</strong>
                      <small>
                        {d.id} · {d.location}
                      </small>
                    </td>
                    <td>{d.module.toString().padStart(2, '0')}</td>
                    <td>
                      {d.hardware}
                      <small>{d.ip}</small>
                    </td>
                    <td>
                      <Badge tone={deviceQuality(d, s.scenario) !== 'valid' ? 'unknown' : 'normal'}>
                        {!d.enabled
                          ? 'Disabled'
                          : deviceQuality(d, s.scenario) !== 'valid'
                            ? deviceQuality(d, s.scenario) === 'invalid'
                              ? 'Invalid telemetry'
                              : 'Offline'
                            : 'Simulated online'}
                      </Badge>
                      <small>
                        {deviceQuality(d, s.scenario) === 'valid'
                          ? s.frame.timestamp
                          : 'No fresh heartbeat'}
                      </small>
                    </td>
                    <td>
                      <div className="inline">
                        <button className="small secondary" onClick={() => setDetail(d)}>
                          Inspect
                        </button>
                        <button
                          className="small secondary"
                          onClick={() => {
                            setDraft({ ...d });
                            setEditing(true);
                            setError('');
                          }}
                        >
                          Edit
                        </button>
                        <button
                          className="small secondary"
                          onClick={() =>
                            s.dispatch({ type: 'device', device: { ...d, enabled: !d.enabled } })
                          }
                        >
                          {d.enabled ? 'Disable' : 'Enable'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="No matching devices">Register a device or adjust your filters.</Empty>
        )}
      </Card>
      {draft && (
        <Modal
          title={editing ? 'Edit device' : 'Register simulated device'}
          onClose={() => setDraft(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const parsed = deviceSchema.safeParse(draft);
              if (!parsed.success) {
                setError(parsed.error.issues[0].message);
                return;
              }
              if (!editing && s.devices.some((d) => d.id === draft.id)) {
                setError('Device ID already exists');
                return;
              }
              s.dispatch({ type: 'device', device: draft });
              setDraft(null);
            }}
          >
            <label>
              Device ID
              <input
                required
                pattern="[a-zA-Z0-9-]{3,32}"
                readOnly={editing}
                value={draft.id}
                onChange={(e) => setDraft({ ...draft, id: e.target.value })}
              />
            </label>
            <label>
              Device name
              <input
                required
                minLength={3}
                maxLength={60}
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </label>
            <label>
              Module
              <select
                value={draft.module}
                onChange={(e) => setDraft({ ...draft, module: Number(e.target.value) })}
              >
                {modules.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.id} · {m.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Hardware type
              <input
                required
                value={draft.hardware}
                onChange={(e) => setDraft({ ...draft, hardware: e.target.value })}
              />
            </label>
            <label>
              Location
              <select
                value={draft.location}
                onChange={(e) => setDraft({ ...draft, location: e.target.value })}
              >
                <option>Suite 01</option>
                <option>Suite 02</option>
              </select>
            </label>
            {error && (
              <p role="alert" className="error-text">
                {error}
              </p>
            )}
            <button>Save simulated device</button>
          </form>
        </Modal>
      )}
      {detail && (
        <Modal title={detail.name} onClose={() => setDetail(null)}>
          <dl>
            <dt>Firmware</dt>
            <dd>{detail.firmware}</dd>
            <dt>Inventory</dt>
            <dd>{modules.find((m) => m.id === detail.module)?.sensors.join(', ')}</dd>
            <dt>Diagnostics</dt>
            <dd>
              {!detail.enabled
                ? 'Device disabled'
                : deviceQuality(detail, s.scenario) !== 'valid'
                  ? `Telemetry ${deviceQuality(detail, s.scenario)}`
                  : 'Scripted telemetry available'}
            </dd>
            <dt>Error history</dt>
            <dd>
              {s.scenario === 'Sensor failure'
                ? 'Invalid sample in current scenario'
                : 'No simulated error recorded'}
            </dd>
            <dt>Configuration</dt>
            <dd>
              {s.calibrations.filter((c) => c.module === detail.module).length} demo calibration
              versions
            </dd>
          </dl>
          <button
            onClick={() =>
              download(`${detail.id}-telemetry.json`, {
                device: detail,
                frame:
                  detail.location === s.location
                    ? visibleTelemetry(s.frame, s.profile.sensitive)
                    : null,
                telemetryNote:
                  detail.location === s.location
                    ? 'Current selected-location snapshot'
                    : 'Select this device location to inspect telemetry',
                calibrations: s.calibrations.filter((c) => c.module === detail.module),
              })
            }
          >
            Export diagnostic snapshot
          </button>
          <p className="footnote">Device registration does not provision physical hardware.</p>
        </Modal>
      )}
    </>
  );
}
