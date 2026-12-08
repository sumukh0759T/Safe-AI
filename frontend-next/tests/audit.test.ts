import { describe, it, expect } from 'vitest';
import { MockDataProvider } from '../src/simulation/provider';
import { frameAt } from '../src/replay';
import { visibleIncident } from '../src/privacy';
import { deviceQuality } from '../src/deviceStatus';
const run = (p: MockDataProvider, n: number) => {
  p.dispatch({ type: 'running', value: true });
  for (let i = 0; i < n; i++) p.tick();
};
describe('independent audit regressions', () => {
  it('verification advances across scenario reset and a location change without regression', () => {
    const p = new MockDataProvider();
    p.dispatch({ type: 'scenario', scenario: 'Possible fall' });
    run(p, 14);
    expect(p.getSnapshot().incidents[0].state).toBe('verifying');
    p.dispatch({ type: 'reset' });
    p.dispatch({ type: 'location', value: 'Suite 02' });
    run(p, 4);
    expect(p.getSnapshot().incidents[0].state).toBe('active');
    expect(p.getSnapshot().incidents[0].events.at(-1)?.at).toBe(18);
  });
  it('manual verification cannot regress to evidence on the next tick', () => {
    const p = new MockDataProvider();
    p.dispatch({ type: 'scenario', scenario: 'Possible fall' });
    run(p, 10);
    const id = p.getSnapshot().incidents[0].id;
    p.dispatch({ type: 'incident', id, state: 'evidence', note: '', assignee: 'Alex' });
    p.dispatch({ type: 'incident', id, state: 'verifying', note: '', assignee: 'Alex' });
    run(p, 1);
    expect(p.getSnapshot().incidents[0].state).toBe('verifying');
  });
  it('retains failure evidence after the device is reenabled', () => {
    const p = new MockDataProvider();
    p.dispatch({ type: 'conversation', scenario: 'Request help' });
    const device = p.getSnapshot().devices[0];
    p.dispatch({ type: 'device', device: { ...device, enabled: false } });
    run(p, 1);
    p.dispatch({ type: 'device', device: { ...device, enabled: true } });
    run(p, 1);
    const incident = p.getSnapshot().incidents[0];
    expect(frameAt(incident, 1).corners[0].quality).toBe('offline');
    expect(frameAt(incident, 2).corners[0].quality).toBe('valid');
    expect(frameAt(incident, 99).risk.level).toBe('unknown');
  });
  it('keeps resolution event time monotonic after resetting playback', () => {
    const p = new MockDataProvider();
    p.dispatch({ type: 'scenario', scenario: 'Possible fall' });
    run(p, 20);
    p.dispatch({ type: 'reset' });
    const id = p.getSnapshot().incidents[0].id;
    for (const state of ['acknowledged', 'assisting', 'resolved'] as const)
      p.dispatch({
        type: 'incident',
        id,
        state,
        note: 'Fictional recovery confirmed',
        assignee: 'Alex',
      });
    const events = p.getSnapshot().incidents[0].events;
    expect(events.at(-1)?.at).toBe(20);
    expect(events.every((e, i) => !i || e.at >= events[i - 1].at)).toBe(true);
  });
  it('routes notification attempts using incident location rather than selected room', () => {
    const p = new MockDataProvider();
    p.dispatch({ type: 'conversation', scenario: 'Request help' });
    const id = p.getSnapshot().incidents[0].id;
    p.dispatch({ type: 'location', value: 'Suite 02' });
    p.dispatch({ type: 'notify', id, channel: 'call' });
    expect(p.getSnapshot().incidents[0].notifications.at(-1)?.status).toBe('simulated delivered');
  });
  it('does not leak retained physiological frames in redacted exports', () => {
    const p = new MockDataProvider();
    p.dispatch({ type: 'scenario', scenario: 'Voluntary measurement' });
    run(p, 10);
    p.dispatch({ type: 'conversation', scenario: 'Request help' });
    const i = p.getSnapshot().incidents[0];
    expect(i.frames.at(-1)?.heart.value).not.toBeNull();
    expect(
      visibleIncident(i, false).frames.every((f) => f.heart.value === null && f.ppg.length === 0),
    ).toBe(true);
  });
  it('keeps calibration versions increasing beyond retained history', () => {
    const p = new MockDataProvider();
    for (let i = 0; i < 102; i++)
      p.dispatch({
        type: 'calibrate',
        calibration: { module: 1, target: 'tare', reference: 10, offset: 0 },
      });
    expect(p.getSnapshot().calibrations).toHaveLength(100);
    expect(p.getSnapshot().calibrations[0].version).toBe(102);
  });
  it('rejects non-finite profile values and unconsented audio state', () => {
    const p = new MockDataProvider();
    p.dispatch({ type: 'profile', profile: { ...p.getSnapshot().profile, baseline: NaN } });
    expect(p.getSnapshot().error).toBeTruthy();
    p.dispatch({ type: 'mute' });
    expect(p.getSnapshot().muted).toBe(true);
  });
  it('does not infer online status for devices assigned to an offline location', () => {
    const p = new MockDataProvider();
    expect(
      deviceQuality({ ...p.getSnapshot().devices[0], location: 'Suite 02' }, 'Normal activity'),
    ).toBe('offline');
    expect(deviceQuality(p.getSnapshot().devices[0], 'Sensor failure')).toBe('invalid');
  });
});
