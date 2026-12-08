import { retimeFrame } from '../replay';
import { profileSchema } from '../contracts';
import { applyAvailability } from './availability';
import { deviceSchema, modules } from '../domain';
import type { Command, DataProvider, ForensicEvent, Incident, Snapshot } from '../domain';
import { generateFrame, replaySequence, stamp, transitions } from './engine';
export const replayEvents: ForensicEvent[] = replaySequence.map(([at, text, kind], i) => ({
  id: `replay-${i}`,
  at,
  timestamp: stamp(at),
  text,
  kind,
  modelVersion: 'demo-rule-1.0',
  configVersion: 1,
  source: 'deterministic scenario',
}));
export function initialSnapshot(): Snapshot {
  const frame = generateFrame('Normal activity', 0);
  return {
    users: [
      { id: 1, name: 'Alex Morgan', role: 'care', active: true },
      { id: 2, name: 'Demo Administrator', role: 'admin', active: true },
    ],
    scenario: 'Normal activity',
    tick: 0,
    speed: 1,
    running: false,
    frame,
    history: [frame],
    devices: modules.map((m) => ({
      id: `demo-node-${m.id}`,
      name: m.name,
      module: m.id,
      hardware: m.id === 1 ? 'Acquisition TBD' : 'ESP32 (planned)',
      ip: 'Not assigned',
      firmware: 'Historical / not connected',
      enabled: true,
      location: 'Suite 01',
    })),
    incidents: [
      {
        id: 'DEMO-001',
        frames: Array.from({ length: 61 }, (_, at) => generateFrame('Emergency recovery', at)),
        location: 'Suite 01',
        scenario: 'Emergency recovery',
        severity: 'emergency',
        state: 'closed',
        createdAt: stamp(0),
        detectedTick: 10,
        assignedTo: 'Alex Morgan',
        reason: 'Simulated possible fall with no response',
        resolution: 'Fictional caregiver confirmed assistance and safety',
        notes: ['Prebuilt replay fixture; not a real incident.'],
        events: replayEvents,
        notifications: [
          {
            id: 'notif-demo',
            channel: 'SMS',
            status: 'simulated delivered',
            timestamp: stamp(22),
            attempt: 1,
          },
        ],
      },
    ],
    audit: [],
    calibrations: [],
    profile: {
      id: 'demo-profile',
      name: 'Robin Ellis',
      caregiver: 'Alex Morgan',
      contact: 'Fictional contact · no destination',
      consent: true,
      audio: false,
      sensitive: true,
      retention: 7,
      accessibility: false,
      baseline: 72,
      notes: '',
    },
    conversation: {
      id: 'conversation-demo',
      scenario: 'Normal assistance',
      status: 'idle',
      intent: 'none',
      latencyMs: 0,
      turns: [],
      context: [],
    },
    muted: true,
    location: 'Suite 01',
    error: null,
  };
}
const scripts: Record<string, [string, string, string]> = {
  'Normal assistance': [
    'Can you help me?',
    'I can guide you through this demonstration. Your simulated session is being monitored.',
    'assistance',
  ],
  'Request help': [
    'I need help.',
    'I have activated the simulated emergency workflow. A caregiver notification is queued in this demo.',
    'emergency help',
  ],
  'Safety check': [
    'I am okay.',
    'Thank you. This reply is recorded; an open incident still requires explicit caregiver resolution.',
    'safety check',
  ],
  'Fall verification': [
    '[No meaningful response]',
    'Are you okay? The scripted verification window expired. A simulated emergency is activated.',
    'no response',
  ],
  'Water warning': [
    'The water feels hot.',
    'The demonstration temperature rule closes the simulated relay. Please avoid the water.',
    'water warning',
  ],
  'Measurement guidance': [
    'How do I take a reading?',
    'For this simulated voluntary measurement, rest a fingertip on the planned sensor and wait for valid signal quality.',
    'measurement guidance',
  ],
  'No-response escalation': [
    '[Silence in scripted session]',
    'No meaningful response was detected in the script. Escalating the simulated incident.',
    'no response',
  ],
};
export const conversationScenarios = Object.keys(scripts);
export class MockDataProvider implements DataProvider {
  private state = initialSnapshot();
  private listeners = new Set<() => void>();
  private count = 0;
  private elapsed = 0;
  private incidentStarts = new Map<string, number>();
  private configVersion = 0;
  private run = 0;
  private triggered = new Set<string>();
  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private publish() {
    this.state = {
      ...this.state,
      frame: applyAvailability(
        generateFrame(this.state.scenario, this.state.tick, this.state.location),
        this.state.devices,
      ),
    };
    this.state = { ...this.state, history: [...this.state.history.slice(0, -1), this.state.frame] };
    this.listeners.forEach((fn) => fn());
  }
  private audit(action: string) {
    this.state = {
      ...this.state,
      audit: [
        {
          id: `audit-${++this.count}`,
          timestamp: stamp(this.state.tick),
          actor: 'Demo session',
          action,
        },
        ...this.state.audit,
      ].slice(0, 200),
    };
  }
  private incidentTime(incident: Incident) {
    return (
      incident.detectedTick + this.elapsed - (this.incidentStarts.get(incident.id) ?? this.elapsed)
    );
  }
  private event(text: string, incident?: Incident): ForensicEvent {
    const at = incident ? this.incidentTime(incident) : this.state.tick;
    return {
      id: `event-${++this.count}`,
      at,
      timestamp: stamp(at),
      kind: 'action',
      text,
      modelVersion: 'demo-rule-1.0',
      configVersion: Math.max(1, this.configVersion),
      source: 'simulation provider',
    };
  }
  private createIncident(reason: string, state: Incident['state'] = 'suspected') {
    const key = `${this.run}:${this.state.location}`;
    const existing = this.state.incidents.find(
      (i) => i.location === this.state.location && !['closed', 'resolved'].includes(i.state),
    );
    if (existing) {
      if (state === 'active' && ['suspected', 'evidence', 'verifying'].includes(existing.state)) {
        this.state = {
          ...this.state,
          incidents: this.state.incidents.map((i) =>
            i.id === existing.id
              ? {
                  ...i,
                  state: 'active',
                  severity: 'emergency',
                  reason,
                  events: [
                    ...i.events,
                    this.event('Explicit scripted help bypasses verification delay', i),
                  ],
                  notifications: [
                    ...i.notifications,
                    {
                      id: `manual-${++this.count}`,
                      channel: 'dashboard',
                      status: 'simulated delivered',
                      timestamp: stamp(this.state.tick),
                      attempt: 1,
                    },
                  ],
                }
              : i,
          ),
        };
        this.audit(`Explicit scripted help activated ${existing.id}`);
      }
      return;
    }
    if (state !== 'active' && this.triggered.has(key)) return;
    this.triggered.add(key);
    const incident: Incident = {
      frames: [...this.state.history.slice(-30)],
      id: `SIM-${++this.count}`,
      location: this.state.location,
      scenario: this.state.scenario,
      severity: state === 'active' ? 'emergency' : this.state.frame.risk.level,
      state,
      createdAt: stamp(this.state.tick),
      detectedTick: this.state.tick,
      assignedTo: this.state.profile.caregiver,
      reason,
      resolution: '',
      notes: [],
      events: [this.event(reason)],
      notifications:
        state === 'active'
          ? [
              {
                id: `notification-${this.count}`,
                channel: 'dashboard',
                status: 'simulated delivered',
                timestamp: stamp(this.state.tick),
                attempt: 1,
              },
            ]
          : [],
    };
    this.incidentStarts.set(incident.id, this.elapsed);
    this.state = { ...this.state, incidents: [incident, ...this.state.incidents].slice(0, 100) };
    this.audit(`Incident ${incident.id}: ${state}`);
  }
  tick = () => {
    if (!this.state.running) return;
    for (let step = 0; step < this.state.speed; step++) {
      this.elapsed++;
      const tick = this.state.tick + 1;
      const frame = applyAvailability(
        generateFrame(this.state.scenario, tick, this.state.location),
        this.state.devices,
      );
      this.state = {
        ...this.state,
        tick,
        frame,
        history: [...this.state.history, frame].slice(-120),
      };
      if (frame.risk.score !== null && frame.risk.score >= 60) this.createIncident(frame.risk.rule);
      this.state = {
        ...this.state,
        incidents: this.state.incidents.map((i) => {
          if (['closed', 'resolved'].includes(i.state)) return i;
          const at = this.incidentTime(i);
          const captured = retimeFrame(
            applyAvailability(
              generateFrame(this.state.scenario, tick, i.location),
              this.state.devices,
            ),
            at,
          );
          i = { ...i, frames: [...i.frames.filter((f) => f.elapsed !== at), captured].slice(-120) };
          if (!['suspected', 'evidence', 'verifying'].includes(i.state)) return i;
          const age = this.elapsed - (this.incidentStarts.get(i.id) ?? this.elapsed);
          const state =
            age >= 8 ? 'active' : age >= 4 ? 'verifying' : age >= 2 ? 'evidence' : i.state;
          if (state === i.state || transitions[state].includes(i.state)) return i;
          return {
            ...i,
            state,
            severity: state === 'active' ? 'emergency' : i.severity,
            events: [
              ...i.events,
              this.event(
                state === 'active'
                  ? 'Scripted verification expired; emergency activated'
                  : `Workflow: ${state}`,
                i,
              ),
            ],
            notifications:
              state === 'active'
                ? [
                    {
                      id: `notification-${i.id}`,
                      channel: 'SMS',
                      status: captured.gsm ? 'simulated delivered' : 'simulated failed',
                      timestamp: stamp(at),
                      attempt: 1,
                    },
                  ]
                : i.notifications,
          };
        }),
      };
    }
    this.publish();
  };
  start = () => {
    const timer = setInterval(this.tick, 1000);
    return () => clearInterval(timer);
  };
  dispatch = (command: Command) => {
    this.state = { ...this.state, error: null };
    try {
      switch (command.type) {
        case 'user':
          if (command.user.name.trim().length < 3)
            throw Error('Name must have at least 3 characters');
          this.state = {
            ...this.state,
            users: this.state.users.some((u) => u.id === command.user.id)
              ? this.state.users.map((u) => (u.id === command.user.id ? command.user : u))
              : [...this.state.users, command.user],
          };
          this.audit(
            `Updated demo user ${command.user.name}: ${command.user.role}, ${command.user.active ? 'active' : 'revoked'}`,
          );
          break;
        case 'running':
          this.state = { ...this.state, running: command.value };
          break;
        case 'speed':
          if (![1, 2, 4].includes(command.value)) throw Error('Unsupported playback speed');
          this.state = { ...this.state, speed: command.value };
          break;
        case 'scenario': {
          this.run++;
          this.triggered.clear();
          const frame = generateFrame(command.scenario, 0, this.state.location);
          this.state = {
            ...this.state,
            scenario: command.scenario,
            tick: 0,
            frame,
            history: [frame],
            running: false,
          };
          this.audit(`Selected scenario: ${command.scenario}. Existing incidents retained.`);
          break;
        }
        case 'reset': {
          this.run++;
          const frame = generateFrame(this.state.scenario, 0, this.state.location);
          this.state = { ...this.state, tick: 0, running: false, frame, history: [frame] };
          this.audit('Playback reset; incident records retained');
          break;
        }
        case 'location': {
          const frame = generateFrame(this.state.scenario, this.state.tick, command.value);
          this.state = { ...this.state, location: command.value, frame, history: [frame] };
          break;
        }
        case 'device': {
          const result = deviceSchema.safeParse(command.device);
          if (!result.success)
            throw Error(
              'Device ID must be 3–32 letters, digits or hyphens; name at least 3 characters.',
            );
          const existing = this.state.devices.find((d) => d.id === command.device.id);
          this.state = {
            ...this.state,
            devices: existing
              ? this.state.devices.map((d) => (d.id === existing.id ? command.device : d))
              : [...this.state.devices, command.device],
          };
          this.audit(`Saved simulated device ${command.device.id}`);
          break;
        }
        case 'incident': {
          const incident = this.state.incidents.find((i) => i.id === command.id);
          if (!incident || !transitions[incident.state].includes(command.state))
            throw Error('Invalid incident transition');
          if (!command.assignee.trim()) throw Error('Assign a caregiver');
          if (command.state === 'resolved' && command.note.trim().length < 10)
            throw Error('Describe the confirmed resolution in at least 10 characters');
          this.state = {
            ...this.state,
            incidents: this.state.incidents.map((i) =>
              i.id !== command.id
                ? i
                : {
                    ...i,
                    state: command.state,
                    assignedTo: command.assignee,
                    resolution: command.state === 'resolved' ? command.note : i.resolution,
                    notes: command.note ? [...i.notes, command.note] : i.notes,
                    events: [
                      ...i.events,
                      this.event(
                        `${command.state} by ${command.assignee}${command.note ? `: ${command.note}` : ''}`,
                        i,
                      ),
                    ],
                  },
            ),
          };
          this.audit(`${command.id}: ${command.state}`);
          break;
        }
        case 'notify': {
          const incident = this.state.incidents.find((i) => i.id === command.id);
          if (!incident || !['active', 'acknowledged', 'assisting'].includes(incident.state))
            throw Error('Notification attempts require an active incident');
          const attempt =
            incident.notifications.filter((n) => n.channel === command.channel).length + 1;
          const locationFrame = applyAvailability(
            generateFrame(this.state.scenario, this.state.tick, incident.location),
            this.state.devices,
          );
          const status = locationFrame.gsm ? 'simulated delivered' : 'simulated failed';
          this.state = {
            ...this.state,
            incidents: this.state.incidents.map((i) =>
              i.id === incident.id
                ? {
                    ...i,
                    notifications: [
                      ...i.notifications,
                      {
                        id: `notification-${++this.count}`,
                        channel: command.channel,
                        status,
                        timestamp: stamp(this.state.tick),
                        attempt,
                      },
                    ],
                    events: [
                      ...i.events,
                      this.event(`${command.channel} attempt ${attempt}: ${status}`, i),
                    ],
                  }
                : i,
            ),
          };
          this.audit(`Simulated ${command.channel} attempt for ${incident.id}`);
          break;
        }
        case 'calibrate': {
          const c = command.calibration;
          if (!Number.isFinite(c.reference) || !Number.isFinite(c.offset) || c.reference <= 0)
            throw Error('Reference must be positive and offset finite');
          this.state = {
            ...this.state,
            calibrations: [
              {
                ...c,
                id: `config-${++this.count}`,
                version: ++this.configVersion,
                timestamp: stamp(this.state.tick),
                simulated: true as const,
              },
              ...this.state.calibrations,
            ].slice(0, 100),
          };
          this.audit(`Saved simulated calibration: ${c.target}`);
          break;
        }
        case 'profile':
          if (!profileSchema.safeParse(command.profile).success)
            throw Error('Invalid profile preferences');
          if (
            !command.profile.name.trim() ||
            !command.profile.caregiver.trim() ||
            command.profile.retention < 1 ||
            command.profile.retention > 90 ||
            command.profile.baseline < 30 ||
            command.profile.baseline > 220
          )
            throw Error('Check profile name, caregiver, retention and baseline');
          this.state = {
            ...this.state,
            profile: command.profile,
            muted: !command.profile.audio || !command.profile.consent,
          };
          this.audit('Updated fictional profile and privacy preferences');
          break;
        case 'interrupt':
          this.state = {
            ...this.state,
            conversation: { ...this.state.conversation, status: 'idle' },
          };
          this.audit('Interrupted text demonstration; safety workflows unchanged');
          break;
        case 'mute':
          if (!this.state.profile.audio || !this.state.profile.consent)
            throw Error('Audio consent is required for an unmuted demo state');
          this.state = { ...this.state, muted: !this.state.muted };
          this.audit('Changed simulated microphone privacy state');
          break;
        case 'conversation': {
          const script = scripts[command.scenario];
          if (!script) throw Error('Unknown conversation scenario');
          const emergency = [
            'Request help',
            'Fall verification',
            'No-response escalation',
          ].includes(command.scenario);
          if (emergency) this.createIncident(`Scripted ${script[2]}`, 'active');
          this.state = {
            ...this.state,
            conversation: {
              id: `conversation-${++this.count}`,
              scenario: command.scenario,
              status:
                this.state.frame.quality === 'offline'
                  ? 'offline fallback'
                  : this.state.muted
                    ? 'muted'
                    : 'speaking',
              intent: script[2],
              latencyMs: 420,
              turns: [
                { speaker: 'occupant', text: script[0], timestamp: stamp(this.state.tick) },
                {
                  speaker: 'assistant',
                  text:
                    command.scenario === 'Water warning' && this.state.frame.relay !== 'closed'
                      ? 'The current scenario has not triggered the temperature interlock. Select High water temperature to inspect the deterministic warning and simulated relay closure.'
                      : script[1],
                  timestamp: stamp(this.state.tick),
                },
              ],
              context: [
                this.state.frame.activity,
                this.state.frame.risk.rule,
                `Water: ${this.state.frame.waterTemperature.value ?? 'unknown'} °C`,
              ],
            },
          };
          this.audit(`Played text-only script: ${command.scenario}`);
          break;
        }
        case 'note':
          if (!command.note.trim()) throw Error('Enter a note');
          this.state = {
            ...this.state,
            profile: {
              ...this.state.profile,
              notes: [this.state.profile.notes, command.note.trim()].filter(Boolean).join('\n'),
            },
          };
          this.audit('Added fictional caregiver observation');
          break;
        case 'audit':
          this.audit(command.action);
          break;
      }
    } catch (error) {
      this.state = {
        ...this.state,
        error: error instanceof Error ? error.message : 'Simulation action failed',
      };
    }
    this.publish();
  };
}
/** Future transports must implement this interface; no network adapter is activated in Phase 1. */
export interface FutureTransport {
  kind: 'REST' | 'SSE' | 'WebSocket';
  connect(signal: AbortSignal): Promise<void>;
  close(): void;
}
