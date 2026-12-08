import type {
  Evidence,
  IncidentState,
  Prediction,
  Quality,
  Reading,
  Scenario,
  Telemetry,
} from '../domain';
export const EPOCH = Date.parse('2026-12-07T03:30:00.000Z');
export const stamp = (tick: number) => new Date(EPOCH + tick * 1000).toISOString();
export const round = (n: number) => Math.round(n * 10) / 10;
export const modelNames = [
  'Balance analysis',
  'Human activity analysis',
  'Environmental anomaly',
  'PPG quality',
  'Physiological baseline',
  'Speech recognition',
  'Conversational intelligence',
  'Speech generation',
  'Speech emotion recognition',
  'Acoustic event recognition',
  'Voice activity detection',
  'Emergency intent recognition',
  'Posture classification',
  'Thermal activity',
  'Water anomaly',
  'Routine anomaly',
  'Multimodal fusion',
];
const inputs = [
  ['HX711'],
  ['C4001'],
  ['DHT11', 'MQ135', 'MQ3'],
  ['MAX3010x'],
  ['MAX3010x', 'profile'],
  ['INMP441'],
  ['transcript', 'sensor context'],
  ['AI response text'],
  ['INMP441 acoustic features'],
  ['INMP441 acoustic features'],
  ['INMP441 PCM'],
  ['explicit speech and sensor evidence'],
  ['VL53L1X × 3'],
  ['AMG8833'],
  ['flow', 'DS18B20'],
  ['occupancy sessions'],
  ['all available evidence'],
];
export function generateFrame(scenario: Scenario, tick: number, location = 'Suite 01'): Telemetry {
  const disconnected = scenario === 'Gateway disconnection' || location === 'Suite 02';
  const broken = scenario === 'Sensor failure';
  const q: Quality = disconnected ? 'offline' : 'valid';
  const mq: Quality = disconnected ? 'offline' : broken ? 'invalid' : 'valid';
  const empty =
    scenario === 'Empty bathroom' ||
    scenario === 'Unattended water flow' ||
    (scenario === 'Entry and exit' && (tick < 5 || tick >= 35));
  const fall =
    (scenario === 'Possible fall' ||
      scenario === 'Emergency recovery' ||
      scenario === 'GSM failure') &&
    tick >= 10 &&
    !(scenario === 'Emergency recovery' && tick >= 50);
  const help = scenario === 'Emergency help request' && tick >= 5;
  const hot = scenario === 'High water temperature' && tick >= 5;
  const still = fall || scenario === 'Prolonged inactivity';
  const imbalance = scenario === 'Weight imbalance' || fall;
  const env = scenario === 'Environmental anomaly';
  const measuring = scenario === 'Voluntary measurement';
  const routinePosture =
    scenario === 'Normal activity' && tick % 45 >= 10 && tick % 45 < 20
      ? 'bending'
      : scenario === 'Normal activity' && tick % 45 >= 20 && tick % 45 < 28
        ? 'crouching'
        : 'standing';
  const posture =
    mq !== 'valid' || empty ? 'unknown' : fall ? 'possible floor-level' : routinePosture;
  const waterSeconds =
    scenario === 'Empty bathroom'
      ? 0
      : scenario === 'Entry and exit'
        ? Math.max(0, Math.min(35, tick) - 5)
        : hot
          ? Math.min(tick, 5)
          : tick;
  const r = (value: number, unit: string, source: string, quality: Quality = q): Reading => ({
    value: quality === 'valid' ? round(value) : null,
    unit,
    quality,
    timestamp: stamp(disconnected ? 0 : tick),
    source,
    simulated: true,
  });
  const corners = (
    empty
      ? [0, 0, 0, 0]
      : imbalance
        ? [5, 8, 13, 42]
        : [
            17 + Math.sin(tick / 4),
            18 - Math.sin(tick / 4),
            16 + Math.cos(tick / 4),
            17 - Math.cos(tick / 4),
          ]
  ).map((n, i) => r(n, 'kg', `HX711-${i + 1}`, mq));
  const total = corners.reduce((sum, c) => sum + (c.value ?? 0), 0);
  const values = corners.map((c) => c.value ?? 0);
  const cop =
    total && mq === 'valid'
      ? { x: (values[1] + values[3]) / total, y: (values[2] + values[3]) / total }
      : null;
  const thermal = Array.from({ length: 64 }, (_, i) => {
    const x = i % 8,
      y = Math.floor(i / 8);
    const cx = fall ? 5 : 3 + Math.sin(tick / 8) * 0.6,
      cy = fall ? 6 : 3.5;
    return r(
      23 + (empty ? 0 : 11 * Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / 4)),
      '°C',
      'AMG8833',
    );
  });
  let score = empty ? 3 : 12;
  if (imbalance) score = 43;
  if (env) score = 46;
  if (scenario === 'Prolonged inactivity') score = 58;
  if (scenario === 'Unattended water flow') score = 48;
  if (hot) score = 74;
  if (fall) score = tick < 18 ? 72 : 94;
  if (help) score = 96;
  const level =
    disconnected || broken
      ? 'unknown'
      : score >= 85
        ? 'emergency'
        : score >= 60
          ? 'high-risk'
          : score >= 30
            ? 'caution'
            : 'normal';
  const evidence: Evidence[] = [
    {
      id: 'balance',
      module: 1,
      kind: 'observation',
      text:
        mq !== 'valid'
          ? 'Load readings unavailable'
          : imbalance
            ? 'Weight shifted toward rear-right corner'
            : 'Supported load is distributed across four corners',
      relation: mq !== 'valid' ? 'missing' : imbalance ? 'supporting' : 'contradictory',
      timestamp: stamp(tick),
    },
    {
      id: 'movement',
      module: 2,
      kind: 'observation',
      text: disconnected
        ? 'Presence data unavailable'
        : still
          ? 'Reduced motion observed'
          : 'Movement is consistent with the selected activity',
      relation: disconnected ? 'missing' : still ? 'supporting' : 'contradictory',
      timestamp: stamp(tick),
    },
    {
      id: 'posture',
      module: 5,
      kind: 'inference',
      text: disconnected
        ? 'Posture unknown'
        : fall
          ? 'Three distances suggest a possible floor-level state'
          : 'No floor-level pattern inferred',
      relation: disconnected ? 'missing' : fall ? 'supporting' : 'contradictory',
      timestamp: stamp(tick),
    },
    {
      id: 'audio',
      module: 4,
      kind: 'observation',
      text: fall
        ? 'Impact-like acoustic pattern'
        : help
          ? 'Simulated occupant asks for help'
          : 'No distress pattern in the scenario',
      relation: fall || help ? 'supporting' : 'contradictory',
      timestamp: stamp(tick),
    },
    {
      id: 'water',
      module: 5,
      kind: 'observation',
      text: hot
        ? 'Water temperature exceeds demonstration threshold of 43 °C'
        : 'Water temperature below demonstration threshold',
      relation: hot ? 'supporting' : 'contradictory',
      timestamp: stamp(tick),
    },
  ];
  if (broken) {
    const e = evidence.find((e) => e.id === 'posture')!;
    e.relation = 'missing';
    e.text = 'ToF measurements invalid — posture cannot be confirmed';
  }
  if (disconnected)
    evidence.forEach((e) => {
      e.relation = 'missing';
      e.text = 'Gateway unavailable — evidence cannot be confirmed';
    });
  const results = [
    broken ? 'unavailable' : imbalance ? 'rear-right imbalance' : 'distributed load',
    empty ? 'no presence' : still ? 'reduced movement' : 'routine movement',
    env ? 'environmental anomaly' : 'relative baseline',
    measuring && tick >= 8 ? 'valid contact' : 'no valid contact',
    measuring && tick >= 8 ? 'within fictional baseline' : 'insufficient measurement',
    help ? 'help phrase' : fall && tick >= 18 ? 'no meaningful response' : 'no emergency phrase',
    help ? 'request assistance' : fall ? 'verification dialogue' : 'available for guidance',
    'no generated speech · simulated',
    'unknown · not inferred in simulation',
    'unknown · not classified in simulation',
    'inactive · simulated',
    help ? 'explicit simulated help request' : 'no explicit request',
    posture,
    empty ? 'no warm region' : fall ? 'low-level warm region' : 'warm region moving',
    hot
      ? 'unsafe temperature'
      : scenario === 'Unattended water flow'
        ? 'unattended flow'
        : 'routine usage',
    scenario === 'Prolonged inactivity' ? 'unusual stillness' : 'insufficient long-term history',
    level,
  ];
  const predictions: Prediction[] = modelNames.map((name, i) => ({
    id: `model-${i + 1}`,
    name,
    purpose: `Planned ${name.toLowerCase()} component`,
    sources: inputs[i],
    features: [
      'quality',
      'timestamp',
      i === 12 ? 'three independent distances' : 'bounded temporal features',
    ],
    outputs:
      i === 12
        ? ['standing', 'bending', 'crouching', 'possible floor-level', 'unknown']
        : i === 5
          ? ['recognized words', 'unknown', 'unavailable']
          : i === 6
            ? ['contextual response', 'assistance question', 'unavailable']
            : i === 7
              ? ['streaming speech audio', 'cancelled', 'unavailable']
              : i === 8
                ? ['unknown', 'insufficient speech', 'poor signal', 'model unavailable']
                : i === 9
                  ? [
                      'speech',
                      'running water',
                      'background noise',
                      'impact',
                      'possible screaming',
                      'silence',
                      'unknown',
                    ]
                  : i === 10
                    ? ['speech active', 'inactive', 'uncertain']
                    : i === 11
                      ? ['explicit help request', 'verification response', 'no request', 'unknown']
                      : ['nominal', 'anomaly', 'unknown'],
    prediction: disconnected ? 'unavailable' : results[i],
    confidence: null,
    latencyMs: disconnected ? 0 : 4 + i * 3,
    version: 'demo-rule-1.0',
    training: 'not trained',
    deployment: disconnected ? 'unavailable' : 'planned',
    evaluation: 'Not evaluated',
    dataset: 'Awaiting representative, consented data',
    limitations:
      'Scripted demonstration output; no trained accuracy or calibrated probability. Requires real-data evaluation.',
  }));
  return {
    sequence: tick,
    timestamp: stamp(tick),
    elapsed: tick,
    location,
    scenario,
    quality: q,
    occupancy: disconnected ? null : !empty,
    activity: disconnected
      ? 'Unknown'
      : empty
        ? 'Room unoccupied'
        : fall
          ? 'Possible floor-level state'
          : measuring
            ? 'Voluntary fingertip measurement'
            : still
              ? 'Prolonged stillness'
              : `${routinePosture.charAt(0).toUpperCase() + routinePosture.slice(1)} · routine activity`,
    corners,
    cop,
    motion: r(empty || still ? 0 : 35 + 15 * Math.sin(tick / 5), 'relative', 'C4001'),
    stillness: still ? Math.max(0, tick - (fall ? 10 : 0)) : 0,
    tof: (fall
      ? [1600, 1400, 240]
      : routinePosture === 'bending'
        ? [1200, 570, 610]
        : routinePosture === 'crouching'
          ? [1500, 1100, 430]
          : [620, 580, 610]
    ).map((v, i) => r(v + Math.sin(tick / 5) * 10, 'mm', `VL53L1X-${i + 1}`, mq)),
    posture,
    thermal,
    temperature: r(env ? 35 : 24.2 + Math.sin(tick / 20), '°C', 'DHT11'),
    humidity: r(env ? 86 : 58 + Math.sin(tick / 20) * 2, '% RH', 'DHT11'),
    gas: [r(env ? 760 : 220, 'relative ADC', 'MQ135'), r(env ? 650 : 140, 'relative ADC', 'MQ3')],
    optical: [132, 168, 151],
    heart: r(
      72 + Math.sin(tick / 4) * 3,
      'bpm',
      'MAX3010x',
      measuring && tick >= 8 ? q : 'invalid',
    ),
    spo2: r(
      97 + Math.sin(tick / 6),
      '% estimated',
      'MAX3010x',
      measuring && tick >= 8 ? q : 'invalid',
    ),
    ppg:
      !measuring || disconnected
        ? []
        : Array.from({ length: 100 }, (_, i) =>
            measuring ? Math.sin(i * 0.3 + tick) * 0.2 + Math.exp(-(((i % 20) - 5) ** 2) / 2) : 0,
          ),
    acoustic: disconnected
      ? 'unknown'
      : fall && tick < 14
        ? 'impact-like'
        : help
          ? 'help intent'
          : 'background water',
    waveform: disconnected
      ? []
      : Array.from(
          { length: 80 },
          (_, i) => Math.sin(i * 1.8 + tick) * Math.sin(i * 0.3) * (fall ? 0.9 : 0.3),
        ),
    spectrogram: disconnected
      ? []
      : Array.from({ length: 128 }, (_, i) => (Math.sin(i * 0.7 + tick) + 1) / 2),
    waterTemperature: r(hot ? 49 : 37.4, '°C', 'DS18B20'),
    flow: r(empty && scenario !== 'Unattended water flow' ? 0 : hot ? 0 : 5.6, 'L/min', 'flow'),
    consumption: round((5.6 * waterSeconds) / 60),
    relay: disconnected ? 'unknown' : hot ? 'closed' : 'open',
    risk: {
      score: disconnected || broken ? null : score,
      level,
      contributions: [
        imbalance ? 27 : 3,
        still ? 22 : 2,
        env ? 25 : 2,
        fall || help ? 23 : 1,
        hot ? 40 : fall ? 22 : 4,
      ],
      evidence,
      uncertainty:
        'Scenario rule score, not a calibrated probability. Missing evidence increases uncertainty.',
      rule:
        disconnected || broken
          ? 'Do not infer safety from missing evidence'
          : help
            ? 'Explicit help request'
            : hot
              ? 'Simulated temperature interlock'
              : fall && tick >= 18
                ? 'Possible collapse + no meaningful response'
                : fall
                  ? 'Possible collapse evidence requires verification'
                  : 'Observe and combine available evidence',
    },
    gateway: {
      quality: q,
      cpu: round(26 + Math.sin(tick / 10) * 4),
      ram: 48,
      storage: 32,
      temperature: 46,
      uptime: 86400 + tick,
      rtc: disconnected ? 'unknown' : 'DS3231 simulated synchronized',
      synchronized: !disconnected,
      networkKbps: disconnected ? 0 : 18,
      services: ['HTTP ingestion', 'Database', 'Inference worker', 'Event manager'].map((name) => ({
        name,
        state: disconnected ? 'unavailable' : 'simulated available',
      })),
    },
    gsm: scenario !== 'GSM failure' && !disconnected,
    predictions,
  };
}
export const transitions: Record<IncidentState, IncidentState[]> = {
  suspected: ['evidence'],
  evidence: ['verifying'],
  verifying: ['active'],
  active: ['acknowledged'],
  acknowledged: ['assisting'],
  assisting: ['resolved'],
  resolved: ['closed'],
  closed: [],
};
export const replaySequence = [
  [0, 'Occupant enters bathroom', 'observation'],
  [3, 'Presence detected', 'observation'],
  [7, 'Weight distribution changes', 'observation'],
  [9, 'Thermal movement observed', 'observation'],
  [10, 'Impact-like acoustic event', 'observation'],
  [12, 'Possible posture change inferred', 'inference'],
  [14, 'Reduced movement observed', 'observation'],
  [16, 'Assistant initiates verification', 'action'],
  [18, 'No meaningful response in scripted scenario', 'observation'],
  [20, 'Emergency activated', 'action'],
  [22, 'Caregiver notification attempted', 'action'],
  [32, 'Caregiver acknowledges', 'action'],
  [42, 'Assistance recorded', 'action'],
  [58, 'Caregiver explicitly resolves scenario', 'action'],
] as const;
