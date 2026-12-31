import { test, expect } from '@playwright/test';
import controller from '../../src/locales/controller.js';
import reports from '../../src/locales/reports.js';
import { solveRadio } from './panels.js';

test.use({ locale: 'es-MX' });

test('TV and phones can change language independently without leaving a room', async ({ page: host, context }) => {
  await host.goto('/tv');
  await expect(host.locator('html')).toHaveAttribute('lang', 'es');
  await expect(host.getByRole('button', { name: 'Crear una operación' })).toBeVisible();
  await host.locator('.language-picker').selectOption('de');
  await expect(host).toHaveTitle(/Widerstandsoperationen/);
  await host.getByLabel('Schnelltest').check();
  await host.getByRole('button', { name: 'Einsatz starten' }).click();
  await expect(host.locator('.room-code')).toHaveText(/^[A-Z]{4}$/);
  const code = await host.locator('.room-code').innerText();
  await expect(host.locator('.mission-teaser')).toContainText('Die Stadtgarnison');

  const phone = await context.newPage();
  await phone.setViewportSize({ width: 320, height: 640 });
  await phone.goto('/play?room=ZZZZ');
  await expect(phone.locator('html')).toHaveAttribute('lang', 'es');
  await phone.getByLabel('TU NOMBRE EN CLAVE').fill('Iskra');
  await phone.getByRole('button', { name: 'Únete a la resistencia' }).click();
  await expect(phone.getByRole('alert')).toContainText('No hay ninguna operación con ese código.');
  await phone.locator('.language-picker').selectOption('bs');
  await expect(phone.getByRole('alert')).toContainText('Nema operacije s tim kodom.');
  await phone.goto(`/play?room=${code}`);
  await expect(phone.locator('html')).toHaveAttribute('lang', 'bs');
  await phone.getByLabel('TVOJE KODNO IME').fill('Iskra');
  await phone.getByRole('button', { name: 'Pridruži se otporu' }).click();
  await expect(phone.getByRole('heading', { name: controller.bs['You’re in.'] })).toBeVisible();
  await phone.getByRole('button', { name: controller.bs['I’m ready'] }).click();
  await expect(host.locator('.occupied')).toContainText('Iskra');
  await expect(host.locator('.occupied')).toContainText('BEREIT');
  expect(await phone.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  await host.reload();
  await expect(host.locator('html')).toHaveAttribute('lang', 'de');
  await expect(host.locator('.room-code')).toHaveText(code);
  const phones = [phone];
  for (const name of ['Sokol', 'Vuk', 'Mila']) {
    const teammate = await context.newPage();
    phones.push(teammate);
    await teammate.goto(`/play?room=${code}`);
    await teammate.getByLabel('TVOJE KODNO IME').fill(name);
    await teammate.getByRole('button', { name: 'Pridruži se otporu' }).click();
    await teammate.getByRole('button', { name: controller.bs['I’m ready'] }).click();
  }
  await host.getByRole('button', { name: 'Spielanleitung anzeigen' }).click();
  await expect(host.getByRole('heading', { name: reports.de['How to play'] })).toBeVisible();
  await phone.locator('.language-picker').selectOption('en');
  await expect(phone.getByRole('heading', { name: 'Look at the shared screen.' })).toBeVisible();
  await expect(host.locator('html')).toHaveAttribute('lang', 'de');
  await phone.locator('.language-picker').selectOption('es');

  await host.getByRole('button', { name: reports.de['Practice radio'] }).click();
  await expect(host.locator('.live-event')).toContainText('FUNKÜBUNG');
  const instructions = await Promise.all(phones.map(p => p.locator('.assignment-instruction p').innerText()));
  // The decimal separator for Bosnian varies across ICU versions.
  const frequency = instructions.join(' ').match(/\b(\d{2}(?:[,.]\d)?) MHz/)?.[1];
  expect(frequency, instructions.join(' / ')).toBeDefined();
  const hasDial = await Promise.all(phones.map(p => p.locator('#frequency').count()));
  expect(hasDial.filter(Boolean)).toEqual([1]);
  const operator = phones[hasDial.indexOf(1)];
  const operatorLocale = await operator.locator('html').getAttribute('lang');
  await operator.locator('#frequency').evaluate((input, value) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, String(value));
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, Math.round(Number(frequency.replace(',', '.')) * 10));
  await operator.getByRole('button', { name: controller[operatorLocale]['Transmit identification'] }).click();
  await expect(host.locator('.overview-actions')).toContainText(reports.de['Radio contact established. The next one counts.']);

  await host.getByRole('button', { name: reports.de['Start mission briefing'] }).click();
  for (const [i, teammate] of phones.entries()) {
    await expect(teammate.locator('html')).toHaveAttribute('lang', i === 0 ? 'es' : 'bs');
    await teammate.locator('.route-options button').nth(i === 0 ? 2 : 1).click();
    await teammate.locator('.gear-options button').nth(i).click();
    await teammate.locator('.phone-confirm .sticky-action').click();
  }
  await expect(host.locator('.live-event')).toContainText('FUNKMELDUNG DER PATROUILLE');
  await expect(host.locator('.sp-scope')).toContainText('Antenne ausrichten');
  await expect(phone.locator('.sp-status')).toContainText('Orienta la antena');
  await expect(phones[1].locator('[data-panel-confirm]')).toHaveText('Potvrdi prijenos');
  await solveRadio(phones);
  await expect(host.locator('.field-log')).toContainText('ERFOLG · FUNKMELDUNG DER PATROUILLE');
  await expect(host.locator('.alert-heading strong')).toHaveText('0%');
});
