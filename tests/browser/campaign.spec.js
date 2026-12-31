import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

async function setRange(locator, value) {
  await locator.evaluate((input, value) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, String(value));
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
}

test('landing and join pages are responsive and room errors are actionable', async ({ page }, info) => {
  await page.setViewportSize({width:1440,height:1000});
  await page.goto('/');
  await expect(page.getByRole('button',{name:'Establish an operation'})).toBeEnabled();
  await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:info.outputPath('landing.png'),fullPage:true});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:info.outputPath('landing-mobile.png'),fullPage:true});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.goto('/play?room=ZZZZ');
  await page.getByLabel('YOUR CODENAME').fill('Sokol');
  await page.getByRole('button',{name:'Join the resistance'}).click();
  await expect(page.getByRole('alert')).toContainText('No operation with that code');
  await page.getByRole('button',{name:'Dismiss error'}).click();
  await page.screenshot({path:info.outputPath('phone-join.png'),fullPage:true});
});

test('four real phone browsers win both missions via private instructions and live controls', async ({ browser, page: host }, info) => {
  const contexts=[];const phones=[];const errors=[];
  host.on('pageerror',e=>errors.push(e.message));
  await host.addInitScript(() => {
    window.playedCueLengths = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.playedCueLengths.push(Math.round(this.buffer.duration * 100));
      return start.apply(this, args);
    };
  });
  const cueLengths = () => host.evaluate(() => window.playedCueLengths);
  await host.setViewportSize({width:1440,height:1000});
  await host.goto('/tv');
  await host.getByLabel('Quick drill').check();
  await host.getByRole('button',{name:'Establish an operation'}).click();
  await expect(host.locator('.room-code')).toHaveText(/^[A-Z]{4}$/);
  const code=await host.locator('.room-code').innerText();
  for(let i=0;i<4;i++) {
    const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});contexts.push(context);
    const phone=await context.newPage();phones.push(phone);
    phone.on('pageerror',e=>errors.push(e.message));
    await phone.goto(`/play?room=${code}`);
    await phone.getByLabel('YOUR CODENAME').fill(['Sokol','Iskra','Vuk','Mila'][i]);
    await phone.getByRole('button',{name:'Join the resistance'}).click();
    await expect(phone.getByRole('heading',{name:'You’re in.'})).toBeVisible();
    await phone.getByRole('button',{name:'I’m ready'}).click();
  }
  await phones[0].reload();
  await expect(phones[0].getByRole('button',{name:'Ready for orders'})).toBeVisible();
  await host.reload();
  await expect(host.getByRole('button',{name:'Show how to play'})).toBeEnabled();
  await host.screenshot({path:info.outputPath('lobby.png'),fullPage:true});
  await host.locator('.playtest-panel summary').click();
  await host.getByLabel('OBSERVER NOTE').fill('First squad playtest: watching radio controls');
  await host.getByRole('button',{name:'Save timestamped note'}).click();
  await expect(host.getByRole('status')).toContainText('Note saved.');
  await host.locator('.playtest-panel summary').click();
  await host.getByRole('button',{name:'Show how to play'}).click();
  await expect(host.getByRole('heading',{name:'How to play'})).toBeVisible();
  await expect(phones[0].getByRole('heading',{name:'Look at the shared screen.'})).toBeVisible();
  await expect(phones[0].getByRole('button',{name:'Start mission briefing'})).toHaveCount(0);
  await expect(phones[0].getByRole('button',{name:/^(Enable|Mute) sound$/})).toHaveCount(0);
  await host.reload();
  const continueButton=host.getByRole('button',{name:'Start mission briefing'});
  await expect(continueButton).toBeInViewport({ratio:1});
  await expect(host.locator('.clock')).toHaveCount(0);
  await host.screenshot({path:info.outputPath('how-to-play.png'),fullPage:true});
  await host.getByRole('button',{name:'Enable sound'}).click();
  await host.getByRole('button',{name:'Practice radio'}).click();
  await expect(host.locator('.live-event')).toContainText('RADIO DRILL');
  await host.getByRole('button',{name:'Pause operation'}).click();
  await expect(phones[0].getByRole('dialog')).toBeVisible();
  await host.getByRole('button',{name:'Resume operation'}).click();
  await expect(host.getByRole('dialog')).toBeHidden();
  const drill = await Promise.all(phones.map(p=>p.locator('.assignment-instruction p').innerText()));
  const trainee = phones[drill.findIndex(t=>t.includes('is live'))];
  await setRange(trainee.locator('#frequency'),Math.round(Number(drill.join(' ').match(/([\d.]+) MHz/)[1])*10));
  await trainee.getByRole('button',{name:'Transmit identification'}).click();
  await expect(host.locator('.overview-actions')).toContainText('Radio contact established');
  expect(await cueLengths()).toEqual([24, 16]);
  await continueButton.click();
  await expect(host.getByRole('heading',{name:'The Town Garrison'})).toBeVisible();
  expect((await host.locator('.dispatch-art .poster').boundingBox()).height).toBeGreaterThan(300);
  await host.screenshot({path:info.outputPath('dispatch.png')});
  for(let mission=0;mission<2;mission++) {
    await expect(phones[0].getByRole('heading',{name:'Your piece of the puzzle.'})).toBeVisible({timeout:20000});
    if(mission===0) {
      await phones[0].screenshot({path:info.outputPath('phone-intel.png'),fullPage:true});
    }
    const gears=['Satchel charge','Captured radio','Sniper rifle','Wire cutters'];
    for(let i=0;i<4;i++) {
      await phones[i].locator('.route-options').getByRole('button',{name:i===0?'C Riverbed':i===1?'A Main road':'B Forest ridge',exact:false}).click();
      await phones[i].locator('.gear-options').getByRole('button',{name:gears[i],exact:false}).click();
      await expect(phones[i].locator('.phone-confirm')).toHaveCSS('position','sticky');
      await expect(phones[i].locator('.sticky-action')).toBeInViewport({ratio:1});
      await phones[i].getByRole('button',{name:'Lock route & gear'}).click();
    }
    await expect(host.locator('.plan-roster')).toContainText('Riverbed');
    if (mission===0) {
      await expect(host.getByText('NIGHTFALL IN',{exact:true})).toBeVisible();
      await phones[0].getByRole('button',{name:'Unlock route & gear'}).click();
      await expect(host.locator('.plan-roster')).toContainText('Planning…');
      await phones[0].getByRole('button',{name:'Lock route & gear'}).click();
    }
    await host.setViewportSize({width:1920,height:1080});
    const eventIds=new Set();
    // Six encounters per mission. Read only the rendered private instructions, never server internals.
    while(eventIds.size<6) {
      await expect(host.locator('.live-event')).toBeVisible({timeout:10000});
      const title=await host.locator('.live-event h2').innerText();
      if(eventIds.has(title)) { await host.waitForTimeout(80); continue; }
      eventIds.add(title);
      const diversion = mission === 1 && eventIds.size === 1 ? (async () => {
        const volunteers = await Promise.all(phones.map(p => p.locator('.diversion-join').count()));
        const volunteer = phones[volunteers.findIndex(Boolean)];
        await volunteer.locator('.diversion-join').click();
        const code = volunteer.locator('.diversion-code b');
        await expect(code).toHaveCount(6);
        for (const digit of await code.allTextContents()) {
          await volunteer.locator('.diversion-keys button').filter({ hasText: digit }).click();
        }
        await expect(host.locator('.diversion-status')).toContainText('+100 points');
      })() : null;
      const holdIndex=await Promise.all(phones.map(p=>p.locator('.role-hold').count()));
      if(holdIndex.some(Boolean)) {
        const holder=phones[holdIndex.findIndex(Boolean)];
        const button=holder.locator('.hold-button');
        await button.scrollIntoViewIfNeeded();
        const box=await button.boundingBox();await holder.mouse.move(box.x+box.width/2,box.y+box.height/2);await holder.mouse.down();
        await expect(host.locator('.live-event')).toBeHidden();
        await holder.mouse.up();
      } else {
        const roleIndices=await Promise.all(phones.map(p=>p.locator('.role-operator').count()));
        const operator=phones[roleIndices.findIndex(Boolean)];
        const readers=await Promise.all(phones.map(p=>p.locator('.role-reader .assignment-instruction p').allTextContents()));
        const instruction=readers.flat()[0];
        if(title.includes('CHECK-IN')||title.includes('HQ CALLING')) {
          const frequency=Number(instruction.match(/([\d.]+) MHz/)[1]);
          await setRange(operator.locator('#frequency'),Math.round(frequency*10));
          await operator.getByRole('button',{name:'Transmit identification'}).click();
        } else if(title.includes('SENTRY')||title.includes('GUN NEST')) {
          const [,x,y]=instruction.match(/Windage (\d). Elevation (\d)/);
          await setRange(operator.locator('#windage'),Number(x));await setRange(operator.locator('#elevation'),Number(y));
          await operator.getByRole('button',{name:'Take the shot'}).click();
        } else if(title.includes('RAILWAY PAPERS')) {
          const stamps=await Promise.all(phones.map(p=>p.locator('.stamp-target svg').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-label')))));
          expect(stamps.flat()).toHaveLength(1);
          await operator.getByRole('button',{name:stamps.flat()[0],exact:true}).click();
        } else if(title.includes('ORDERS')||title.includes('SIGNAL')) {
          const direction=instruction.match(/(NORTH|EAST|SOUTH|WEST)/)[1];
          await operator.getByRole('button',{name:direction,exact:true}).click();
        } else {
          const color=instruction.match(/(RED|BLUE|YELLOW|GREEN)/)[1].toLowerCase();
          await operator.getByRole('button',{name:`Select ${color} wire`,exact:true}).click();
          await operator.getByRole('button',{name:title.includes('ALARM')?'Disable alarm':'Arm detonator'}).click();
          if(mission===1 && eventIds.size===6) {
            await expect(host.locator('.final-hold')).toContainText('CHARGE ARMED');
            await Promise.all(phones.map(async phone=>{
              const button=phone.locator('.detonation .hold-button');
              await button.scrollIntoViewIfNeeded();
              const box=await button.boundingBox();
              await phone.mouse.move(box.x+box.width/2,box.y+box.height/2);
              await phone.mouse.down();
            }));
            await expect(host.locator('.final-hold')).toContainText('4 / 4 HOLDING');
            await expect(host.locator('.live-event')).toBeHidden();
            await Promise.all(phones.map(phone=>phone.mouse.up()));
            await expect(host.locator('.cinematic .finale.success')).toBeVisible();
          }
        }
        if(eventIds.size===1) {
          await expect(host.locator('.field-strip .squad-status')).toBeInViewport({ratio:1});
          // A full-page screenshot can outlast the entire recovery interval in drill mode.
        }
      }
      await expect(host.locator('.live-event h2').filter({ hasText: title })).toHaveCount(0);
      if (diversion) await diversion;
      if (mission === 1 && eventIds.size === 2) {
        await expect(host.locator('.checkpoint')).toBeVisible();
        await expect(host.locator('.checkpoint-intel')).toHaveCount(0);
        await Promise.all(phones.map(async p => {
          await expect(p.locator('.checkpoint-intel')).toBeVisible();
          await p.getByRole('button', {name: /Take the detour/}).click();
        }));
        await expect(host.locator('.checkpoint-result')).toContainText('Detour taken');
      }
      await expect(host.locator('.alert-heading strong')).toHaveText(mission === 1 && eventIds.size >= 2 ? '5%' : '0%');
      for(const phone of phones) await expect(phone.getByRole('alert')).toHaveCount(0);
    }
    await expect(host.locator('.newspaper h2')).toHaveText(mission===0?'GARRISON RAID A SUCCESS.':'THE LINE IS BROKEN.',{timeout:10000});
    if(mission===1) {
      await expect(host.locator('.cinematic')).toHaveCount(0);
      await host.screenshot({path:info.outputPath('victory.png'),fullPage:true});
      await expect(host.locator('.mvp-line')).toContainText('Campaign score:');
      await expect(phones[0].getByRole('button',{name:'Leave operation'})).toBeVisible();
    }
  }
  await host.locator('.playtest-panel summary').click();
  const dataDownload=host.waitForEvent('download');
  await host.getByRole('button',{name:'Download data (.json)',exact:true}).click();
  const data=await dataDownload;
  const report=JSON.parse(await readFile(await data.path(),'utf8'));
  expect(report.status).toBe('completed');
  expect(report.summary.encounters).toBe(12);
  expect(report.summary.successes).toBe(12);
  expect(report.summary.failures).toBe(0);
  expect(report.summary.score).toBe(3875);
  expect(report.loadouts).toHaveLength(8);
  await expect(host.locator('.commendations article')).toHaveCount(4);
  expect(report.notes[0].text).toContain('watching radio controls');
  expect((await cueLengths()).filter(length => length === 88)).toEqual([88]);
  expect(report.events.some(e=>e.type==='player_rejoined')).toBeTruthy();
  const markdownDownload=host.waitForEvent('download');
  await host.getByRole('button',{name:'Download report (.md)',exact:true}).click();
  const markdown=await markdownDownload;
  expect(await readFile(await markdown.path(),'utf8')).toContain('## Phase timings');
  await host.screenshot({path:info.outputPath('playtest-report.png'),fullPage:true});
  await host.locator('.playtest-panel summary').click();
  await host.getByRole('button',{name:'Play again with this squad'}).click();
  await expect(host.locator('.room-code')).toHaveText(code);
  for(const phone of phones) await expect(phone.getByRole('button',{name:'I’m ready'})).toBeVisible();
  expect(errors).toEqual([]);
  for(const context of contexts) await context.close();
});
