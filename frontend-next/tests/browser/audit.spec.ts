import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { writeFile } from 'node:fs/promises';
const routes = {
  care: [
    'overview',
    'monitor',
    'physiology',
    'emergencies',
    'profiles',
    'reports',
    'fusion',
    'forensics',
    'conversation',
  ],
  admin: [
    'overview',
    'devices',
    'gateway',
    'configuration',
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
  ],
};
for (const role of ['care', 'admin'] as const) {
  test(`${role}: every route accessibility and mobile layout audit`, async ({ page }) => {
    test.setTimeout(180000);
    const violations: unknown[] = [];
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await page
      .getByRole('button', {
        name: role === 'care' ? 'Healthcare & caregiver' : 'System administrator',
      })
      .click();
    for (const route of routes[role]) {
      await page.goto(`/#/${role}/${route}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const result = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze();
      violations.push(
        ...result.violations.map((v) => ({
          route,
          id: v.id,
          nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })),
        })),
      );
      await page.screenshot({
        path: `test-results/audit-${role}-${route.replace('/', '-')}-desktop.png`,
      });
      await page.setViewportSize({ width: 390, height: 844 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        route,
      ).toBe(true);
      await page.screenshot({
        path: `test-results/audit-${role}-${route.replace('/', '-')}-mobile.png`,
      });
      await page.setViewportSize({ width: 1440, height: 1050 });
    }
    await writeFile(`test-results/${role}-accessibility.json`, JSON.stringify(violations, null, 2));
    expect(errors).toEqual([]);
    expect(
      violations.map((v) => {
        const x = v as { route: string; id: string };
        return `${x.route}: ${x.id}`;
      }),
    ).toEqual([]);
  });
}
test('caregiver and administrator share the complete active emergency lifecycle', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Healthcare & caregiver' }).click();
  await page.goto('/#/care/conversation');
  await page.getByLabel('Conversation scenario').selectOption('Request help');
  await page.getByRole('button', { name: 'Run text script' }).click();
  await page.getByRole('button', { name: /Switch demo role/ }).click();
  await page.getByRole('button', { name: 'System administrator' }).click();
  await page.goto('/#/admin/forensics');
  await page.getByRole('button', { name: 'Acknowledge', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm acknowledge' }).click();
  await page.getByRole('button', { name: 'Record assistance', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm record assistance' }).click();
  await page.getByRole('button', { name: /Switch demo role/ }).click();
  await page.getByRole('button', { name: 'Healthcare & caregiver' }).click();
  await page.goto('/#/care/emergencies');
  await page.getByRole('button', { name: 'Resolve incident', exact: true }).click();
  await page
    .getByLabel('Confirmed resolution (10+ characters)')
    .fill('Fictional caregiver confirmed recovery');
  await page.getByRole('button', { name: 'Confirm resolve incident' }).click();
  await expect(page.getByText('1 open simulated incident')).toHaveCount(0);
});
