import { useState } from 'react';
import { AudioLines, MicOff, Play } from 'lucide-react';
import { useData } from '../store';
import { conversationScenarios } from '../simulation/provider';
import { Acoustic } from '../components/sensors';
import { Badge, Card, Empty, PageHeading, Stat } from '../components/ui';
export default function Conversation() {
  const s = useData();
  const [script, setScript] = useState(conversationScenarios[0]);
  const c = s.conversation;
  return (
    <>
      <PageHeading
        eyebrow="CONVERSATIONAL INTELLIGENCE"
        title="A voice for reassurance."
        description="Text-only scripted conversations demonstrate sensor context, privacy and emergency verification."
        action={
          <button
            className="secondary"
            disabled={!s.profile.audio || !s.profile.consent}
            onClick={() => s.dispatch({ type: 'mute' })}
          >
            {s.muted ? <MicOff size={16} /> : <AudioLines size={16} />}{' '}
            {s.muted ? 'Unmute demo state' : 'Mute demo state'}
          </button>
        }
      />
      <div className="notice">
        No microphone capture, speech API or audio playback. Muting never blocks a caregiver’s
        manual emergency workflow. Enable audio preference in the fictional care profile to preview
        the unmuted state.
      </div>
      <Card title="Voice assistant availability" subtitle="Healthcare view · privacy filtered">
        <div className="stats three">
          <Stat
            label="Live voice service"
            value="Not connected to this care view"
            detail="Availability is not confirmed by this prototype"
          />
          <Stat
            label="Active live conversation"
            value="Unknown"
            detail="No live session state is shared here"
          />
          <Stat
            label="Emotion / distress estimate"
            value="Not available"
            detail="No clinical interpretation"
          />
        </div>
        <p>
          Explicit assistance requests and verified emergencies remain part of the deterministic
          incident workflow. Live audio and continuous transcripts are not shown in this healthcare
          workspace.
        </p>
      </Card>
      <div className="conversation-layout">
        <Card title="Assistant session" subtitle={c.id} action={<Badge>{c.status}</Badge>}>
          <div className={`assistant-visual ${s.muted ? 'muted' : ''}`}>
            <AudioLines size={48} />
            <span>{s.muted ? 'Microphone privacy enabled' : c.status}</span>
          </div>
          <div className="toolbar">
            <select
              aria-label="Conversation scenario"
              value={script}
              onChange={(e) => setScript(e.target.value)}
            >
              {conversationScenarios.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
            <button onClick={() => s.dispatch({ type: 'conversation', scenario: script })}>
              <Play size={15} />
              Run text script
            </button>
          </div>
          <div className="transcript">
            {c.turns.length ? (
              c.turns.map((t, i) => (
                <div key={`${c.id}-${i}`} className={`message ${t.speaker}`}>
                  <span className="eyebrow">{t.speaker} · SIMULATED</span>
                  <p>{t.text}</p>
                  <small>{t.timestamp}</small>
                </div>
              ))
            ) : (
              <Empty title="Ready when you are">
                Choose a scripted interaction to inspect the assistant’s response.
              </Empty>
            )}
          </div>
          <button className="secondary" onClick={() => s.dispatch({ type: 'interrupt' })}>
            Interrupt session
          </button>
        </Card>
        <div className="stack">
          <Card title="Context & tool activity">
            <div className="stats two">
              <Stat label="Detected intent" value={c.intent} />
              <Stat label="Scripted latency" value={c.latencyMs} unit="ms" />
            </div>
            <h3>Sensor context used</h3>
            {c.context.length ? (
              c.context.map((v) => <p key={v}>{v}</p>)
            ) : (
              <p>No script has retrieved context yet.</p>
            )}
            <p>Tool: read simulated sensor snapshot</p>
            <p>
              Emergency verification:{' '}
              {c.intent === 'no response'
                ? 'scripted timeout → incident activated'
                : 'No timeout in current script'}
            </p>
            <p>
              Fallback:{' '}
              {s.frame.quality === 'offline'
                ? 'Offline text fallback; evidence unavailable'
                : 'Local script available'}
            </p>
            <p className="footnote">
              Assistant replies cannot resolve an incident or override deterministic water rules.
            </p>
          </Card>
          <Acoustic frame={s.frame} />
          <Card title="Session history">
            <div
              className="event-list"
              tabIndex={0}
              role="region"
              aria-label="Scrollable event history"
            >
              {s.audit
                .filter((a) => a.action.includes('script') || a.action.includes('Interrupted'))
                .slice(0, 8)
                .map((a) => (
                  <p key={a.id}>
                    {a.action}
                    <small>{a.timestamp}</small>
                  </p>
                ))}
            </div>
            <p>
              Only the latest scripted transcript is retained. Real recording consent and retention
              enforcement are backend dependencies.
            </p>
          </Card>
        </div>
      </div>
    </>
  );
}
