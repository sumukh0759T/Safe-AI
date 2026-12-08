import { z } from 'zod';
export type Role = 'care' | 'admin';
export type ModuleId = 1 | 2 | 3 | 4 | 5;
export type Quality = 'valid' | 'invalid' | 'stale' | 'offline';
export type RiskLevel = 'normal' | 'caution' | 'high-risk' | 'emergency' | 'unknown';
export const scenarios = [
  'Normal activity',
  'Empty bathroom',
  'Entry and exit',
  'Weight imbalance',
  'Possible fall',
  'Prolonged inactivity',
  'Emergency help request',
  'High water temperature',
  'Unattended water flow',
  'Environmental anomaly',
  'Voluntary measurement',
  'Sensor failure',
  'Gateway disconnection',
  'GSM failure',
  'Emergency recovery',
] as const;
export type Scenario = (typeof scenarios)[number];
export const readingSchema = z.object({
  value: z.number().finite().nullable(),
  unit: z.string(),
  quality: z.enum(['valid', 'invalid', 'stale', 'offline']),
  timestamp: z.string().datetime(),
  source: z.string(),
  simulated: z.boolean(),
});
export type Reading = z.infer<typeof readingSchema>;
export const deviceSchema = z.object({
  id: z.string().regex(/^[a-zA-Z0-9-]{3,32}$/),
  name: z.string().trim().min(3).max(60),
  module: z.number().int().min(1).max(5),
  hardware: z.string().min(2),
  ip: z.string(),
  firmware: z.string(),
  enabled: z.boolean(),
  location: z.string(),
});
export type Device = z.infer<typeof deviceSchema>;
export interface Heartbeat {
  deviceId: string;
  observedAt: string;
  receivedAt: string;
  sequence: number;
  quality: Quality;
}
export interface Calibration {
  id: string;
  module: ModuleId;
  target: string;
  reference: number;
  offset: number;
  version: number;
  timestamp: string;
  simulated: true;
}
export interface SensorModule {
  id: ModuleId;
  name: string;
  purpose: string;
  sensors: string[];
  models: string[];
}
export interface Prediction {
  id: string;
  name: string;
  purpose: string;
  sources: string[];
  features: string[];
  outputs: string[];
  prediction: string;
  confidence: number | null;
  latencyMs: number;
  version: string;
  training: 'not trained' | 'training' | 'evaluated';
  deployment: 'planned' | 'deployed' | 'unavailable';
  evaluation: string;
  dataset: string;
  limitations: string;
}
export interface Evidence {
  id: string;
  module: ModuleId;
  kind: 'observation' | 'inference' | 'action';
  text: string;
  relation: 'supporting' | 'contradictory' | 'missing';
  timestamp: string;
}
export interface RiskAssessment {
  score: number | null;
  level: RiskLevel;
  contributions: number[];
  evidence: Evidence[];
  uncertainty: string;
  rule: string;
}
export type IncidentState =
  | 'suspected'
  | 'evidence'
  | 'verifying'
  | 'active'
  | 'acknowledged'
  | 'assisting'
  | 'resolved'
  | 'closed';
export interface ForensicEvent {
  id: string;
  at: number;
  timestamp: string;
  kind: Evidence['kind'];
  text: string;
  modelVersion: string;
  configVersion: number;
  source: string;
}
export interface Notification {
  id: string;
  channel: 'dashboard' | 'SMS' | 'call';
  status: 'simulated delivered' | 'simulated failed' | 'queued';
  timestamp: string;
  attempt: number;
}
export interface Incident {
  frames: Telemetry[];
  id: string;
  location: string;
  scenario: Scenario;
  severity: RiskLevel;
  state: IncidentState;
  createdAt: string;
  detectedTick: number;
  assignedTo: string;
  reason: string;
  resolution: string;
  notes: string[];
  events: ForensicEvent[];
  notifications: Notification[];
}
export interface ConversationSession {
  id: string;
  scenario: string;
  status: 'idle' | 'listening' | 'processing' | 'speaking' | 'muted' | 'offline fallback';
  intent: string;
  latencyMs: number;
  turns: { speaker: 'occupant' | 'assistant'; text: string; timestamp: string }[];
  context: string[];
}
export interface OccupantProfile {
  id: string;
  name: string;
  caregiver: string;
  contact: string;
  consent: boolean;
  audio: boolean;
  sensitive: boolean;
  retention: number;
  accessibility: boolean;
  baseline: number;
  notes: string;
}
export interface GatewayMetrics {
  quality: Quality;
  cpu: number;
  ram: number;
  storage: number;
  temperature: number;
  uptime: number;
  rtc: string;
  synchronized: boolean;
  networkKbps: number;
  services: { name: string; state: string }[];
}
export interface AuditEvent {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
}
export interface Telemetry {
  sequence: number;
  timestamp: string;
  elapsed: number;
  location: string;
  scenario: Scenario;
  quality: Quality;
  occupancy: boolean | null;
  activity: string;
  corners: Reading[];
  cop: { x: number; y: number } | null;
  motion: Reading;
  stillness: number;
  tof: Reading[];
  posture: string;
  thermal: Reading[];
  temperature: Reading;
  humidity: Reading;
  gas: Reading[];
  optical: number[];
  heart: Reading;
  spo2: Reading;
  ppg: number[];
  acoustic: string;
  waveform: number[];
  spectrogram: number[];
  waterTemperature: Reading;
  flow: Reading;
  consumption: number;
  relay: 'open' | 'closed' | 'unknown';
  risk: RiskAssessment;
  gateway: GatewayMetrics;
  gsm: boolean;
  predictions: Prediction[];
}
export interface DemoUser {
  id: number;
  name: string;
  role: Role;
  active: boolean;
}
export interface Snapshot {
  users: DemoUser[];
  scenario: Scenario;
  tick: number;
  speed: number;
  running: boolean;
  frame: Telemetry;
  history: Telemetry[];
  devices: Device[];
  incidents: Incident[];
  audit: AuditEvent[];
  calibrations: Calibration[];
  profile: OccupantProfile;
  conversation: ConversationSession;
  muted: boolean;
  location: string;
  error: string | null;
}
export type Command =
  | { type: 'user'; user: DemoUser }
  | { type: 'scenario'; scenario: Scenario }
  | { type: 'running'; value: boolean }
  | { type: 'speed'; value: number }
  | { type: 'reset' }
  | { type: 'location'; value: string }
  | { type: 'device'; device: Device }
  | { type: 'incident'; id: string; state: IncidentState; note: string; assignee: string }
  | { type: 'notify'; id: string; channel: 'SMS' | 'call' }
  | {
      type: 'calibrate';
      calibration: Omit<Calibration, 'id' | 'version' | 'timestamp' | 'simulated'>;
    }
  | { type: 'profile'; profile: OccupantProfile }
  | { type: 'conversation'; scenario: string }
  | { type: 'interrupt' }
  | { type: 'mute' }
  | { type: 'note'; note: string }
  | { type: 'audit'; action: string };
export interface DataProvider {
  getSnapshot: () => Snapshot;
  subscribe: (listener: () => void) => () => void;
  dispatch: (command: Command) => void;
  start: () => () => void;
}
export const modules: SensorModule[] = [
  {
    id: 1,
    name: 'Balance & floor',
    purpose: 'Supported weight, weight transfer and estimated stability.',
    sensors: ['4 × load cells / HX711', 'PIR presence', 'Optional wet-floor probe'],
    models: ['Balance analysis'],
  },
  {
    id: 2,
    name: 'Presence & response',
    purpose: 'Presence, stillness and emergency communication.',
    sensors: ['C4001 radar', 'IR doorway sensor', 'SIM800L GSM'],
    models: ['Human activity analysis'],
  },
  {
    id: 3,
    name: 'Environment & vitals',
    purpose: 'Ambient conditions and voluntary fingertip measurements.',
    sensors: ['DHT11', 'MQ135 / MQ3', 'TCS3200 + SG90 reference', 'MAX30102 / MAX30100'],
    models: ['Environmental anomaly', 'PPG quality', 'Physiological baseline'],
  },
  {
    id: 4,
    name: 'Voice & acoustics',
    purpose: 'Sensor-aware assistance and emergency verification.',
    sensors: [
      'INMP441 I2S microphone · SD GPIO33 / SCK GPIO32 / WS GPIO25',
      'Browser audio output · laptop speaker',
    ],
    models: [
      'Speech recognition',
      'Conversational intelligence',
      'Speech generation',
      'Speech emotion recognition',
      'Acoustic event recognition',
      'Voice activity detection',
      'Emergency intent recognition',
    ],
  },
  {
    id: 5,
    name: 'Posture & water',
    purpose: 'Independent distances, low-resolution thermal activity and water safety.',
    sensors: [
      '3 × VL53L1X',
      'AMG8833 8×8',
      'DS18B20',
      'Water flow sensor',
      'Relay / DFPlayer Mini',
    ],
    models: ['Posture classification', 'Thermal activity', 'Water anomaly'],
  },
];
