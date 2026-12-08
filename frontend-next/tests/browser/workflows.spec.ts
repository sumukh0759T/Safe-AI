import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
const login = async (page: Page, role = 'care') => {
  await page.goto('/');
  await page
    .getByRole('button', {
      name: role === 'care' ? 'Healthcare & caregiver' : 'System administrator',
    })
    .click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
};
test('care routes, themes, offline state and screenshots', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await login(page);
  await page.screenshot({ path: 'test-results/care-overview.png', fullPage: true });
  for (const route of [
    'monitor',
    'physiology',
    'emergencies',
    'profiles',
    'reports',
    'fusion',
    'forensics',
    'conversation',
  ]) {
    await page.goto(`/#/care/${route}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
  await page.goto('/#/care/overview');
  await page.getByLabel('Switch to dark theme').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.screenshot({ path: 'test-results/care-dark.png', fullPage: true });
  await page.getByLabel('Monitoring location').selectOption('Suite 02');
  await expect(page.getByRole('heading', { name: 'Visibility is limited.' })).toBeVisible();
  await expect(page.getByText('Occupancy unknown')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Module 4 live console requires credentials and explicit audio consent', async ({ page }) => {
  await login(page, 'admin');
  await page.goto('/#/admin/modules/4');
  await expect(page.getByRole('heading', { name: 'Microphone & voice workspace' })).toBeVisible();
  await page.getByRole('button', { name: 'Connect', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Enter the gateway diagnostic token');
  await page.getByLabel('Gateway diagnostic token').fill('test-token');
  await expect(page.getByRole('button', { name: 'Start AI conversation' })).toBeDisabled();
  await expect(page.getByText(/Half-duplex development mode/)).toBeVisible();
  await expect(
    page.getByLabel(/separately consent to acoustic feature and emotion processing/),
  ).toBeVisible();
  await page.getByLabel(/I consent to this temporary AI audio test/).check();
  await expect(page.getByRole('button', { name: 'Start AI conversation' })).toBeDisabled();
});
test('device registration, editing, calibration and all administrator routes', async ({ page }) => {
  await login(page, 'admin');
  await page.goto('/#/admin/devices');
  await page.getByRole('button', { name: 'Register device', exact: true }).click();
  await page.getByLabel('Device ID', { exact: true }).fill('test-node');
  await page.getByLabel('Device name', { exact: true }).fill('Test floor node');
  await page.getByRole('button', { name: 'Save simulated device' }).click();
  const row = page.getByRole('row').filter({ hasText: 'Test floor node' });
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Disable', exact: true }).click();
  await expect(row.getByText('Disabled', { exact: true })).toBeVisible();
  await row.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByLabel('Device name', { exact: true }).fill('Renamed node');
  await page.getByRole('button', { name: 'Save simulated device' }).click();
  await page.getByLabel('Search devices').fill('Renamed');
  await expect(page.getByRole('row').filter({ hasText: 'Renamed node' })).toBeVisible();
  await page.goto('/#/admin/configuration');
  await page.getByRole('button', { name: 'Save simulation configuration' }).click();
  await expect(page.getByText('v1 · Load cells · tare / zero')).toBeVisible();
  for (const route of [
    'overview',
    'gateway',
    'access',
    'intelligence',
    'modules/1',
    'modules/2',
    'modules/3',
    'modules/4',
    'modules/5',
    'fusion',
    'forensics',
    'conversation',
  ]) {
    await page.goto(`/#/admin/${route}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
  await page.goto('/#/admin/intelligence');
  await page.screenshot({ path: 'test-results/intelligence.png', fullPage: true });
  await page.goto('/#/admin/modules/5');
  await page.screenshot({ path: 'test-results/module-five.png', fullPage: true });
});
test('emergency acknowledgement cannot resolve; explicit assistance and resolution', async ({
  page,
}) => {
  await login(page);
  await page.goto('/#/care/conversation');
  await page.getByLabel('Conversation scenario').selectOption('Request help');
  await page.getByRole('button', { name: 'Run text script' }).click();
  await page.goto('/#/care/emergencies');
  await page.getByRole('button', { name: 'Acknowledge', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm acknowledge' }).click();
  await expect(page.getByRole('button', { name: 'Record assistance', exact: true })).toBeVisible();
  await expect(page.getByText('1 open simulated incident')).toBeVisible();
  await page.getByRole('button', { name: 'Record assistance', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm record assistance' }).click();
  await page.getByRole('button', { name: 'Resolve incident', exact: true }).click();
  await page
    .getByLabel('Confirmed resolution (10+ characters)')
    .fill('Fictional caregiver confirmed safe recovery.');
  await page.getByRole('button', { name: 'Confirm resolve incident' }).click();
  await expect(page.getByText('1 open simulated incident')).toHaveCount(0);
  await page.getByLabel('Incident status filter').selectOption('resolved');
  await page.getByRole('button', { name: 'Close incident', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm close incident' }).click();
});
test('replay synchronizes sensors, filters and exports', async ({ page }) => {
  await login(page);
  await page.goto('/#/care/forensics');
  await page.getByLabel('Replay timestamp').fill('20');
  await expect(page.getByTestId('replay-time')).toHaveText('20s / 60s');
  await expect(page.getByTestId('replay-activity')).toHaveText('Possible floor-level state');
  await expect(page.getByText('Emergency activated', { exact: false }).first()).toBeVisible();
  await page.screenshot({ path: 'test-results/forensic-replay.png', fullPage: true });
  const exported = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export incident' }).click();
  expect((await exported).suggestedFilename()).toBe('DEMO-001-report.json');
  await page.getByLabel('Replay timestamp').fill('58');
  await expect(page.getByTestId('replay-activity')).toHaveText('Standing · routine activity');
  await page.goto('/#/care/reports');
  await page.getByLabel('From', { exact: true }).fill('2026-12-08');
  await expect(page.getByText('No data for these filters')).toBeVisible();
});
test('mobile layouts and role guards', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page);
  await expect(page.getByLabel('Open navigation')).toBeVisible();
  await page.getByLabel('Open navigation').click();
  await page.getByRole('link', { name: 'Live monitoring', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'One room. A complete picture.' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.screenshot({ path: 'test-results/mobile-monitor.png', fullPage: true });
  await page.goto('/#/admin/devices');
  await expect(page).toHaveURL(/care\/overview/);
});
test('simulation controls, invalid input and physiological privacy are connected', async ({
  page,
}) => {
  await page.clock.install();
  await login(page);
  await page.getByLabel('Simulation scenario').selectOption('Voluntary measurement');
  await page.getByLabel('Start simulation').click();
  await page.clock.runFor(10000);
  await page.getByLabel('Pause simulation').click();
  await page.goto('/#/care/physiology');
  await expect(page.getByText('valid', { exact: true }).first()).toBeVisible();
  await page.goto('/#/care/profiles');
  await page.getByLabel('Show sensitive physiological values').uncheck();
  await page.getByRole('button', { name: 'Save fictional profile' }).click();
  await page.goto('/#/care/physiology');
  await expect(page.getByText('Hidden', { exact: true }).first()).toBeVisible();
  await page.getByLabel('Simulation scenario').selectOption('Sensor failure');
  await page.goto('/#/care/monitor');
  await expect(page.getByText('unknown', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Interpolate display' }).click();
  await expect(page.getByRole('button', { name: 'Show raw 8×8' })).toBeVisible();
});
test('registration rejects duplicate IDs, dialogs close with Escape and users persist', async ({
  page,
}) => {
  await login(page, 'admin');
  await page.goto('/#/admin/devices');
  await page.getByRole('button', { name: 'Register device', exact: true }).click();
  await page.getByLabel('Device ID', { exact: true }).fill('demo-node-1');
  await page.getByLabel('Device name', { exact: true }).fill('Duplicate');
  await page.getByRole('button', { name: 'Save simulated device' }).click();
  await expect(page.getByText('Device ID already exists')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Register device', exact: true })).toBeFocused();
  await page.goto('/#/admin/access');
  await page.getByRole('button', { name: 'Add demo user' }).click();
  await page.getByLabel('Fictional name').fill('Taylor Demo');
  await page.getByRole('button', { name: 'Create demo user' }).click();
  await page.goto('/#/admin/overview');
  await page.goto('/#/admin/access');
  await expect(page.getByText('Taylor Demo', { exact: true })).toBeVisible();
});
test('all remaining views render without overflow or external service requests', async ({
  page,
}) => {
  const external: string[] = [];
  const errors: string[] = [];
  page.on('request', (r) => {
    // This Windows host injects antivirus scripts; exclude those host-owned requests,
    // without changing the antivirus or allowing application-origin external traffic.
    if (new URL(r.url()).hostname.endsWith('.kaspersky-labs.com')) return;
    if (!r.url().startsWith('http://127.0.0.1:5187') && !r.url().startsWith('data:'))
      external.push(new URL(r.url()).origin);
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await login(page);
  for (const route of [
    'profiles',
    'reports',
    'physiology',
    'emergencies',
    'conversation',
    'fusion',
  ]) {
    await page.goto(`/#/care/${route}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.screenshot({ path: `test-results/care-${route}.png`, fullPage: true });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  }
  await page.getByRole('button', { name: /Switch demo role/ }).click();
  await page.getByRole('button', { name: 'System administrator' }).click();
  for (const route of ['gateway', 'configuration', 'access', 'devices']) {
    await page.goto(`/#/admin/${route}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.screenshot({ path: `test-results/admin-${route}.png`, fullPage: true });
  }
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});
