import { describe, expect, it } from 'vitest';
import { generateFrame, transitions } from '../src/simulation/engine';
import { MockDataProvider } from '../src/simulation/provider';
import { readingSchema, scenarios } from '../src/domain';
import {
  telemetrySchema,
  incidentSchema,
  profileSchema,
  conversationSchema,
} from '../src/contracts';
import { visibleTelemetry } from '../src/privacy';
describe('correlated deterministic simulation', () => {
  it('demonstrates bending and crouching through independent ToF beams', () => {
    expect(generateFrame('Normal activity', 15).posture).toBe('bending');
    expect(generateFrame('Normal activity', 25).posture).toBe('crouching');
    expect(generateFrame('Normal activity', 30).posture).toBe('standing');
  });
  it('accumulates unattended water despite empty occupancy', () => {
    const f = generateFrame('Unattended water flow', 60);
    expect(f.occupancy).toBe(false);
    expect(f.flow.value).toBe(5.6);
    expect(f.consumption).toBe(5.6);
  });
  it.each(scenarios)('%s produces deterministic timestamped frames', (scenario) => {
    const a = generateFrame(scenario, 20),
      b = generateFrame(scenario, 20);
    expect(a).toEqual(b);
    expect(a.thermal).toHaveLength(64);
    expect(a.tof).toHaveLength(3);
    expect(a.corners).toHaveLength(4);
    a.corners.forEach((r) => expect(readingSchema.safeParse(r).success).toBe(true));
  });
  it('correlates fall evidence across modules', () => {
    const f = generateFrame('Possible fall', 20);
    expect(f.posture).toBe('possible floor-level');
    expect(f.motion.value).toBe(0);
    expect(f.corners[3].value).toBeGreaterThan(f.corners[0].value!);
    expect(f.risk.level).toBe('emergency');
  });
  it('never confirms safety with offline or invalid inputs', () => {
    for (const scenario of ['Sensor failure', 'Gateway disconnection'] as const) {
      const f = generateFrame(scenario, 10);
      expect(f.risk.level).toBe('unknown');
      expect(f.risk.score).toBeNull();
      expect(f.corners[0].value).toBeNull();
    }
    expect(generateFrame('Normal activity', 2, 'Suite 02').occupancy).toBeNull();
  });
  it('requires contact settling for voluntary physiology', () => {
    expect(generateFrame('Normal activity', 30).heart.value).toBeNull();
    expect(generateFrame('Voluntary measurement', 4).heart.quality).toBe('invalid');
    expect(generateFrame('Voluntary measurement', 10).heart.quality).toBe('valid');
  });
  it('models temperature interlock without external commands', () => {
    const f = generateFrame('High water temperature', 10);
    expect(f.waterTemperature.value).toBe(49);
    expect(f.relay).toBe('closed');
    expect(f.flow.value).toBe(0);
  });
  it('shows entry and exit rather than a directional count', () => {
    expect(generateFrame('Entry and exit', 0).occupancy).toBe(false);
    expect(generateFrame('Entry and exit', 10).occupancy).toBe(true);
    expect(generateFrame('Entry and exit', 40).occupancy).toBe(false);
  });
});
describe('provider lifecycle and validation', () => {
  it('records SMS and call attempts without external delivery', () => {
    const p = new MockDataProvider();
    p.dispatch({ type: 'conversation', scenario: 'Request help' });
    const id = p.getSnapshot().incidents[0].id;
    p.dispatch({ type: 'notify', id, channel: 'call' });
    expect(p.getSnapshot().incidents[0].notifications.at(-1)?.status).toBe('simulated delivered');
    p.dispatch({ type: 'scenario', scenario: 'GSM failure' });
    p.dispatch({ type: 'notify', id, channel: 'SMS' });
    expect(p.getSnapshot().incidents[0].notifications.at(-1)?.status).toBe('simulated failed');
  });
  const fallProvider = () => {
    const p = new MockDataProvider();
    p.dispatch({ type: 'scenario', scenario: 'Possible fall' });
    p.dispatch({ type: 'running', value: true });
    for (let i = 0; i < 22; i++) p.tick();
    return p;
  };
  it('does not auto-resolve or drop active incidents when risk falls or playback resets', () => {
    const p = fallProvider();
    const id = p.getSnapshot().incidents[0].id;
    p.dispatch({ type: 'scenario', scenario: 'Normal activity' });
    p.dispatch({ type: 'reset' });
    expect(p.getSnapshot().incidents.find((i) => i.id === id)?.state).toBe('active');
    p.dispatch({ type: 'incident', id, state: 'acknowledged', note: 'Seen', assignee: 'Alex' });
    expect(p.getSnapshot().incidents[0].state).toBe('acknowledged');
    p.dispatch({
      type: 'incident',
      id,
      state: 'resolved',
      note: 'Everything confirmed',
      assignee: 'Alex',
    });
    expect(p.getSnapshot().error).toBe('Invalid incident transition');
    expect(p.getSnapshot().incidents[0].state).toBe('acknowledged');
  });
  it('requires assistance and an explicit resolution, then closure', () => {
    const p = fallProvider(),
      id = p.getSnapshot().incidents[0].id;
    for (const state of ['acknowledged', 'assisting'] as const)
      p.dispatch({ type: 'incident', id, state, note: '', assignee: 'Alex' });
    p.dispatch({ type: 'incident', id, state: 'resolved', note: 'fine', assignee: 'Alex' });
    expect(p.getSnapshot().incidents[0].state).toBe('assisting');
    p.dispatch({
      type: 'incident',
      id,
      state: 'resolved',
      note: 'Fictional caregiver confirmed safe recovery',
      assignee: 'Alex',
    });
    p.dispatch({
      type: 'incident',
      id,
      state: 'closed',
      note: 'Review completed',
      assignee: 'Alex',
    });
    expect(p.getSnapshot().incidents[0].state).toBe('closed');
    expect(transitions.closed).toEqual([]);
  });
  it('bounds histories, honours pause and resets deterministically', () => {
    const p = new MockDataProvider();
    p.tick();
    expect(p.getSnapshot().tick).toBe(0);
    p.dispatch({ type: 'running', value: true });
    for (let i = 0; i < 200; i++) p.tick();
    expect(p.getSnapshot().history).toHaveLength(120);
    p.dispatch({ type: 'running', value: false });
    p.tick();
    expect(p.getSnapshot().tick).toBe(200);
    p.dispatch({ type: 'reset' });
    expect(p.getSnapshot().frame).toEqual(generateFrame('Normal activity', 0));
  });
  it('replays each intermediate step at faster playback speeds', () => {
    const p = new MockDataProvider();
    p.dispatch({ type: 'scenario', scenario: 'Possible fall' });
    p.dispatch({ type: 'speed', value: 4 });
    p.dispatch({ type: 'running', value: true });
    for (let i = 0; i < 5; i++) p.tick();
    expect(p.getSnapshot().tick).toBe(20);
    expect(p.getSnapshot().incidents[0].state).toBe('active');
  });
  it('rejects invalid devices and calibrations', () => {
    const p = new MockDataProvider();
    p.dispatch({
      type: 'device',
      device: {
        id: '!',
        name: 'x',
        module: 8,
        hardware: '',
        ip: '',
        firmware: '',
        enabled: true,
        location: 'Suite 01',
      },
    });
    expect(p.getSnapshot().devices).toHaveLength(5);
    expect(p.getSnapshot().error).toBeTruthy();
    p.dispatch({
      type: 'calibrate',
      calibration: { module: 1, target: 'tare', reference: -1, offset: 0 },
    });
    expect(p.getSnapshot().calibrations).toHaveLength(0);
  });
  it('reports GSM failures and prevents scripted safety replies resolving incidents', () => {
    const p = new MockDataProvider();
    p.dispatch({ type: 'scenario', scenario: 'GSM failure' });
    p.dispatch({ type: 'running', value: true });
    for (let i = 0; i < 20; i++) p.tick();
    expect(p.getSnapshot().incidents[0].notifications[0].status).toBe('simulated failed');
    p.dispatch({ type: 'conversation', scenario: 'Safety check' });
    expect(p.getSnapshot().incidents[0].state).toBe('active');
  });
  it('manual help remains usable with microphone muted', () => {
    const p = new MockDataProvider();
    p.dispatch({ type: 'conversation', scenario: 'Request help' });
    expect(p.getSnapshot().muted).toBe(true);
    expect(p.getSnapshot().incidents[0].state).toBe('active');
  });
  it('does not recreate a resolved incident during the same scenario run', () => {
    const p = fallProvider(),
      id = p.getSnapshot().incidents[0].id;
    for (const state of ['acknowledged', 'assisting', 'resolved', 'closed'] as const)
      p.dispatch({
        type: 'incident',
        id,
        state,
        note: 'Fictional caregiver confirmed recovery',
        assignee: 'Alex',
      });
    for (let i = 0; i < 8; i++) p.tick();
    expect(p.getSnapshot().incidents).toHaveLength(2);
    expect(p.getSnapshot().incidents[0].state).toBe('closed');
  });
  it('immediately masks disabled-module evidence while paused and restores it on enable', () => {
    const p = new MockDataProvider(),
      device = p.getSnapshot().devices[0];
    p.dispatch({ type: 'device', device: { ...device, enabled: false } });
    expect(p.getSnapshot().frame.corners[0].value).toBeNull();
    expect(p.getSnapshot().frame.risk.level).toBe('unknown');
    expect(p.getSnapshot().frame.predictions[0].deployment).toBe('unavailable');
    p.dispatch({ type: 'device', device: { ...device, enabled: true } });
    expect(p.getSnapshot().frame.corners[0].value).toBe(17);
  });
  it('keeps independent algorithms specific to their own evidence', () => {
    const f = generateFrame('High water temperature', 20);
    expect(f.predictions[14].prediction).toBe('unsafe temperature');
    expect(f.predictions[0].prediction).toBe('distributed load');
    expect(f.predictions[8].prediction).toBe('unknown · not inferred in simulation');
    expect(f.predictions[9].prediction).toBe('unknown · not classified in simulation');
  });
  it('redacts physiological values from export without changing original data', () => {
    const f = generateFrame('Voluntary measurement', 12),
      redacted = visibleTelemetry(f, false);
    expect(redacted.heart.value).toBeNull();
    expect(redacted.spo2.value).toBeNull();
    expect(redacted.ppg).toEqual([]);
    expect(f.heart.value).not.toBeNull();
  });
  it('interrupts conversation state without changing safety lifecycle', () => {
    const p = new MockDataProvider();
    p.dispatch({ type: 'conversation', scenario: 'Request help' });
    p.dispatch({ type: 'interrupt' });
    expect(p.getSnapshot().conversation.status).toBe('idle');
    expect(p.getSnapshot().incidents[0].state).toBe('active');
  });
  it('validates all scenario frames and seed records against integration schemas', () => {
    const p = new MockDataProvider(),
      s = p.getSnapshot();
    for (const scenario of scenarios)
      for (const tick of [0, 10, 20, 58])
        expect(
          telemetrySchema.safeParse(generateFrame(scenario, tick)).success,
          `${scenario} at ${tick}`,
        ).toBe(true);
    expect(incidentSchema.safeParse(s.incidents[0]).success).toBe(true);
    expect(profileSchema.safeParse(s.profile).success).toBe(true);
    expect(conversationSchema.safeParse(s.conversation).success).toBe(true);
    expect(telemetrySchema.safeParse({ ...s.frame, thermal: [] }).success).toBe(false);
  });
});
