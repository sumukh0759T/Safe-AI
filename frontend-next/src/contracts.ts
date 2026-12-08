import { z } from 'zod';
import { deviceSchema, readingSchema } from './domain';
const time = z.string().datetime();
const quality = z.enum(['valid', 'invalid', 'stale', 'offline']);
const moduleId = z.number().int().min(1).max(5);
const riskLevel = z.enum(['normal', 'caution', 'high-risk', 'emergency', 'unknown']);
export const heartbeatSchema = z.object({
  deviceId: z.string(),
  observedAt: time,
  receivedAt: time,
  sequence: z.number().int().nonnegative(),
  quality,
});
export const calibrationSchema = z.object({
  id: z.string(),
  module: moduleId,
  target: z.string(),
  reference: z.number().positive(),
  offset: z.number().finite(),
  version: z.number().int().positive(),
  timestamp: time,
  simulated: z.boolean(),
});
export const evidenceSchema = z.object({
  id: z.string(),
  module: moduleId,
  kind: z.enum(['observation', 'inference', 'action']),
  text: z.string(),
  relation: z.enum(['supporting', 'contradictory', 'missing']),
  timestamp: time,
});
export const riskSchema = z
  .object({
    score: z.number().min(0).max(100).nullable(),
    level: riskLevel,
    contributions: z.array(z.number().finite()).length(5),
    evidence: z.array(evidenceSchema),
    uncertainty: z.string(),
    rule: z.string(),
  })
  .refine(
    (r) => r.level !== 'unknown' || r.score === null,
    'Unknown risk must not contain a score',
  );
export const predictionSchema = z.object({
  id: z.string(),
  name: z.string(),
  purpose: z.string(),
  sources: z.array(z.string()),
  features: z.array(z.string()),
  outputs: z.array(z.string()),
  prediction: z.string(),
  confidence: z.number().min(0).max(1).nullable(),
  latencyMs: z.number().nonnegative(),
  version: z.string(),
  training: z.enum(['not trained', 'training', 'evaluated']),
  deployment: z.enum(['planned', 'deployed', 'unavailable']),
  evaluation: z.string(),
  dataset: z.string(),
  limitations: z.string(),
});
export const eventSchema = z.object({
  id: z.string(),
  at: z.number().nonnegative(),
  timestamp: time,
  kind: z.enum(['observation', 'inference', 'action']),
  text: z.string(),
  modelVersion: z.string(),
  configVersion: z.number().int().positive(),
  source: z.string(),
});
export const notificationSchema = z.object({
  id: z.string(),
  channel: z.enum(['dashboard', 'SMS', 'call']),
  status: z.enum(['simulated delivered', 'simulated failed', 'queued']),
  timestamp: time,
  attempt: z.number().int().positive(),
});
export const incidentSchema = z.object({
  frames: z
    .array(z.lazy(() => telemetrySchema))
    .min(1)
    .max(120),
  id: z.string(),
  location: z.string(),
  scenario: z.string(),
  severity: riskLevel,
  state: z.enum([
    'suspected',
    'evidence',
    'verifying',
    'active',
    'acknowledged',
    'assisting',
    'resolved',
    'closed',
  ]),
  createdAt: time,
  detectedTick: z.number().nonnegative(),
  assignedTo: z.string(),
  reason: z.string(),
  resolution: z.string(),
  notes: z.array(z.string()),
  events: z.array(eventSchema),
  notifications: z.array(notificationSchema),
});
export const profileSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1),
  caregiver: z.string().trim().min(1),
  contact: z.string(),
  consent: z.boolean(),
  audio: z.boolean(),
  sensitive: z.boolean(),
  retention: z.number().int().min(1).max(90),
  accessibility: z.boolean(),
  baseline: z.number().min(30).max(220),
  notes: z.string(),
});
export const auditSchema = z.object({
  id: z.string(),
  timestamp: time,
  actor: z.string(),
  action: z.string(),
});
export const conversationSchema = z.object({
  id: z.string(),
  scenario: z.string(),
  status: z.enum(['idle', 'listening', 'processing', 'speaking', 'muted', 'offline fallback']),
  intent: z.string(),
  latencyMs: z.number().nonnegative(),
  turns: z.array(
    z.object({ speaker: z.enum(['occupant', 'assistant']), text: z.string(), timestamp: time }),
  ),
  context: z.array(z.string()),
});
export const gatewaySchema = z.object({
  quality,
  cpu: z.number().min(0).max(100),
  ram: z.number().min(0).max(100),
  storage: z.number().min(0).max(100),
  temperature: z.number().finite(),
  uptime: z.number().nonnegative(),
  rtc: z.string(),
  synchronized: z.boolean(),
  networkKbps: z.number().nonnegative(),
  services: z.array(z.object({ name: z.string(), state: z.string() })),
});
export const moduleSchema = z.object({
  id: moduleId,
  name: z.string(),
  purpose: z.string(),
  sensors: z.array(z.string()),
  models: z.array(z.string()),
});
export const telemetrySchema = z.object({
  sequence: z.number().int().nonnegative(),
  timestamp: time,
  elapsed: z.number().nonnegative(),
  location: z.string(),
  scenario: z.string(),
  quality,
  occupancy: z.boolean().nullable(),
  activity: z.string(),
  corners: z.array(readingSchema).length(4),
  cop: z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }).nullable(),
  motion: readingSchema,
  stillness: z.number().nonnegative(),
  tof: z.array(readingSchema).length(3),
  posture: z.string(),
  thermal: z.array(readingSchema).length(64),
  temperature: readingSchema,
  humidity: readingSchema,
  gas: z.array(readingSchema).length(2),
  optical: z.array(z.number()).length(3),
  heart: readingSchema,
  spo2: readingSchema,
  ppg: z.array(z.number().finite()).max(100),
  acoustic: z.string(),
  waveform: z.array(z.number().finite()).max(80),
  spectrogram: z.array(z.number().finite()).max(128),
  waterTemperature: readingSchema,
  flow: readingSchema,
  consumption: z.number().nonnegative(),
  relay: z.enum(['open', 'closed', 'unknown']),
  risk: riskSchema,
  gateway: gatewaySchema,
  gsm: z.boolean(),
  predictions: z.array(predictionSchema).length(17),
});
export const contractSchemas = {
  device: deviceSchema,
  reading: readingSchema,
  heartbeat: heartbeatSchema,
  calibration: calibrationSchema,
  evidence: evidenceSchema,
  risk: riskSchema,
  prediction: predictionSchema,
  event: eventSchema,
  notification: notificationSchema,
  incident: incidentSchema,
  profile: profileSchema,
  audit: auditSchema,
  conversation: conversationSchema,
  gateway: gatewaySchema,
  module: moduleSchema,
  telemetry: telemetrySchema,
};
