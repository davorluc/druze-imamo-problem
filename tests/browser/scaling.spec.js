import { test, expect } from '@playwright/test';
import { solveRadio, solveWire } from './panels.js';

test('six phones relay radio and wire clues and see an unanswered intercept expire',async({browser,page:host})=>{
  const contexts=[];const phones=[];const errors=[];
  await host.setViewportSize({width:1366,height:768});
  await host.goto('/tv');await host.getByLabel('Quick drill').check();
  await host.getByRole('button',{name:'Establish an operation'}).click();
  const code=await host.locator('.room-code').innerText();
  for(let i=0;i<6;i++) {
    const context=await browser.newContext({viewport:{width:360,height:640},isMobile:true,hasTouch:true});contexts.push(context);
    const phone=await context.newPage();phones.push(phone);phone.on('pageerror',e=>errors.push(e.message));
    await phone.goto(`/play?room=${code}`);await phone.getByLabel('YOUR CODENAME').fill(`Comrade ${i+1}`);
    await phone.getByRole('button',{name:'Join the resistance'}).click();await phone.getByRole('button',{name:'I’m ready'}).click();
  }
  await host.getByRole('button',{name:'Show how to play'}).click();
  await host.getByRole('button',{name:'Start mission briefing'}).click();
  await expect(phones[0].locator('.intel-card')).toHaveCount(2);
  const gear=['Satchel charge','Captured radio','Sniper rifle','Wire cutters','Flare gun','Medkit'];
  for(let i=0;i<6;i++) {
    await phones[i].locator('.route-options button').nth(i===0?2:1).click();
    await phones[i].locator('.gear-options').getByRole('button',{name:gear[i]}).click();
    await phones[i].getByRole('button',{name:'Lock route & gear'}).click();
  }
  await expect(host.locator('.live-event')).toContainText('PATROL CHECK-IN');
  await expect(host.locator('.sp-roster strong')).toHaveCount(6);
  await expect(host.locator('.sp-roster')).toContainText('Bearing scout');
  await expect(host.locator('.sp-roster')).toContainText('Callsign relay');
  await expect(phones[1].locator('[data-panel-role="operator"] h1')).toBeInViewport({ratio:1});
  await Promise.all(phones.map(async phone=>{
    await expect(phone.locator('[data-panel-role]')).toBeVisible();
    expect(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  }));
  const op=await solveRadio(phones);
  await expect(host.locator('.live-event')).toBeHidden();
  for(const screen of [host,op]) {
    const result=screen.locator('.encounter-result.cleared');
    await expect(result).toContainText('PATROL CHECK-IN');
    await expect(result).toBeInViewport({ratio:1});
  }
  await expect(host.locator('.field-log')).toContainText('SUCCESS · PATROL CHECK-IN');
  await expect(host.locator('.alert-heading strong')).toHaveText('0%');
  for(const p of phones) await expect(p.getByRole('alert')).toHaveCount(0);
  await expect(host.locator('.field-strip .squad-status')).toBeInViewport({ratio:1});
  await expect(host.locator('.live-event')).toContainText('COURTYARD ALARM');
  await expect(host.locator('.field-strip .squad-status')).toBeInViewport({ratio:1});
  await expect(host.locator('.sp-roster')).toContainText('Symbol key');
  await expect(host.locator('.sp-roster')).toContainText('Color key');
  await solveWire(phones);
  await expect(host.locator('.field-log')).toContainText('SUCCESS · COURTYARD ALARM');
  await expect(host.locator('.live-event')).toContainText('INTERCEPTED ORDERS');
  await expect(host.locator('.puzzle-progress span')).toHaveCount(6);
  // Let the 40-second window expire (8 seconds in quick drill, plus field conditions).
  for(const screen of [host,op]) {
    const result=screen.locator('.encounter-result.failed');
    await expect(result).toContainText('INTERCEPTED ORDERS',{timeout:15000});
    await expect(result).toContainText('Time ran out.');
    await expect(result).toBeInViewport({ratio:1});
  }
  expect(errors).toEqual([]);
  for(const c of contexts)await c.close();
});
