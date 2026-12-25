import { test, expect } from '@playwright/test';

const portrait = index => `svg.portrait[data-portrait="${index}"]`;

test('a chosen portrait appears on the field pass and TV and survives rejoining', async ({ page: host, context }) => {
  await host.goto('/tv');
  await host.getByRole('button', { name: 'Establish an operation' }).click();
  await expect(host.locator('.room-code')).toHaveText(/^[A-Z]{4}$/);
  const code = await host.locator('.room-code').innerText();

  const phone = await context.newPage();
  await phone.setViewportSize({ width: 320, height: 640 });
  await phone.goto(`/play?room=${code}`);
  const picker = phone.getByRole('group', { name: 'CHOOSE YOUR PORTRAIT (OPTIONAL)' });
  await expect(picker.getByRole('radio')).toHaveCount(6);
  await phone.getByLabel('YOUR CODENAME').fill('Sokol');
  await picker.getByRole('radio', { name: 'Portrait 4' }).check();
  await picker.getByRole('radio', { name: 'Portrait 4' }).press('ArrowRight');
  await expect(picker.getByRole('radio', { name: 'Portrait 5' })).toBeChecked();
  await expect(picker.getByRole('radio', { name: 'Portrait 4' })).not.toBeChecked();
  expect(await phone.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  await phone.getByRole('button', { name: 'Join the resistance' }).click();
  const pass = phone.locator('.pass-photo').locator(portrait(4));
  await expect(pass).toBeVisible();
  await expect(host.locator('.roster-slot').filter({ hasText: 'Sokol' }).locator(portrait(4))).toBeVisible();
  await phone.reload();
  await expect(pass).toBeVisible();
});
