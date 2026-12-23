import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';

const browser = await chromium.launch();
const base = process.argv[2] || 'https://kp-100x-demo.web.app';

async function run(width) {
  const page = await browser.newPage({ viewport: { width, height: 920 } });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (req) => {
    const url = req.url();
    if (url.includes('/api/v1/')) errors.push(url);
  });
  const fit = async () =>
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      true,
      page.url(),
    );

  await page.goto(base, { waitUntil: 'networkidle' });
  await page.locator('h1').filter({ hasText: 'Decide what happens' }).waitFor();
  await fit();

  await page.getByRole('link', { name: /Try demo/i }).first().click();
  await page.waitForURL('**/console');
  await page.getByText('Try a ticket →').waitFor();
  await fit();

  await page.getByRole('link', { name: 'Sample project' }).first().click();
  await page.getByText('Code MVP sandbox', { exact: true }).first().waitFor();
  await fit();

  await page.goto(base + '/projects/MVP/work/wi-mvp-b', { waitUntil: 'networkidle' });
  await page.getByTestId('task-ai-first').click();
  const draft = page.getByLabel('Edit draft');
  await draft.waitFor();
  assert.doesNotMatch(await draft.inputValue(), /jordan.lee|415/);
  await draft.fill('Verify staging session expiry.');
  await page.getByRole('button', { name: 'Approve draft' }).click();
  await page.getByText('Draft approved', { exact: true }).waitFor();
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByText('Verify staging session expiry.', { exact: true }).waitFor();
  await fit();

  await page.goto(base + '/projects/MVP/work/wi-mvp-a', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Reject draft' }).click();
  await page.getByText('Draft rejected', { exact: true }).waitFor();
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByText('Draft rejected', { exact: true }).waitFor();

  await page.goto(base + '/audit', { waitUntil: 'networkidle' });
  const visibleText = (label) =>
    page.locator('[data-testid="audit-table"]').getByText(label, { exact: true }).locator('visible=true').first();
  await visibleText('Draft Approved').waitFor();
  await visibleText('Draft Rejected').waitFor();
  await fit();

  const blocked = await page.evaluate(async () => {
    const connect = await fetch('/api/v1/mcp/connections/jira', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ permissionLevel: 'admin' }),
    });
    const invite = await fetch('/api/v1/invites', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'visitor@example.com' }),
    });
    return { connect: connect.status, invite: invite.status };
  });
  assert.equal(blocked.connect, 403);
  assert.equal(blocked.invite, 403);

  await page.getByRole('button', { name: 'Reset demo' }).click();
  await page.waitForURL('**/console');
  await page.goto(base + '/projects/MVP/work/wi-mvp-b', { waitUntil: 'networkidle' });
  await page.getByTestId('task-ai-first').waitFor();
  assert.deepEqual(errors, []);
  console.log(width, 'passed');
  await page.close();
}

try {
  for (const width of [390, 1440]) await run(width);
} finally {
  await browser.close();
}
