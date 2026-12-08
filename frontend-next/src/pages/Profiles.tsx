import { useState } from 'react';
import { useData } from '../store';
import { Badge, Card, PageHeading } from '../components/ui';
export default function Profiles() {
  const s = useData();
  const [draft, setDraft] = useState(s.profile);
  const [saved, setSaved] = useState(false);
  return (
    <>
      <PageHeading
        eyebrow="OCCUPANTS & CARE"
        title="Care starts with the person."
        description="Fictional demonstration profiles. Changes live in memory and are discarded on reload."
      />
      <div className="grid two">
        <Card
          title={`${s.profile.name}’s care profile`}
          subtitle="Fictional occupant · Suite 01"
          action={<Badge>DEMO PROFILE</Badge>}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              s.dispatch({ type: 'profile', profile: draft });
              setSaved(true);
            }}
          >
            <div className="form-grid">
              <label>
                Display name
                <input
                  required
                  maxLength={80}
                  value={draft.name}
                  onChange={(e) => {
                    setSaved(false);
                    setDraft({ ...draft, name: e.target.value });
                  }}
                />
              </label>
              <label>
                Assigned caregiver
                <input
                  required
                  value={draft.caregiver}
                  onChange={(e) => setDraft({ ...draft, caregiver: e.target.value })}
                />
              </label>
              <label>
                Emergency contact label
                <input
                  value={draft.contact}
                  onChange={(e) => setDraft({ ...draft, contact: e.target.value })}
                />
              </label>
              <label>
                Fictional heart-rate baseline
                <input
                  type="number"
                  min={30}
                  max={220}
                  required
                  value={draft.baseline}
                  onChange={(e) => setDraft({ ...draft, baseline: Number(e.target.value) })}
                />
              </label>
              <label>
                Retention preference (days)
                <input
                  type="number"
                  min={1}
                  max={90}
                  required
                  value={draft.retention}
                  onChange={(e) => setDraft({ ...draft, retention: Number(e.target.value) })}
                />
              </label>
            </div>
            {(
              [
                ['consent', 'Consent to simulated monitoring'],
                ['audio', 'Allow simulated microphone state'],
                ['sensitive', 'Show sensitive physiological values'],
                ['accessibility', 'Use larger interface text'],
              ] as const
            ).map(([key, label]) => (
              <label className="check-row" key={key}>
                <input
                  type="checkbox"
                  checked={draft[key]}
                  onChange={(e) => setDraft({ ...draft, [key]: e.target.checked })}
                />
                {label}
              </label>
            ))}
            <button>Save fictional profile</button>
            {saved && <p role="status">Preferences saved for this demo session.</p>}
          </form>
        </Card>
        <div className="stack">
          <Card title="Privacy & dignity">
            <p>
              No cameras, identifiable images, microphone capture or external AI connections are
              used.
            </p>
            <p>
              Consent and retention settings demonstrate the future workflow. Backend enforcement,
              deletion jobs and verified authorization are planned.
            </p>
            <p>
              Turning off sensitive visibility hides physiological values in the dashboard,
              measurement page and exports.
            </p>
          </Card>
          <Card title="Care history">
            {s.incidents.map((i) => (
              <div className="list-row" key={i.id}>
                <span>
                  {i.id} · {i.reason}
                </span>
                <Badge>{i.state}</Badge>
              </div>
            ))}
          </Card>
        </div>
      </div>
    </>
  );
}
