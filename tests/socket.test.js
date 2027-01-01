import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { io } from 'socket.io-client';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Real transport coverage, separate from deterministic engine tests.
async function socketServer(t, env = {}) {
  const probe=createServer();
  await new Promise(resolve=>probe.listen(0,'127.0.0.1',resolve));
  const port=probe.address().port;
  await new Promise(resolve=>probe.close(resolve));
  const directory=await mkdtemp(join(tmpdir(),'druze-socket-'));
  const process=spawn('node',['server/index.js'],{env:{...globalThis.process.env,LAB:'',...env,PORT:String(port),PLAYTEST_DIR:directory},stdio:['ignore','pipe','pipe']});
  const clients=[];
  async function stop() {
    if(process.exitCode!==null) return;
    const exited=new Promise(resolve=>process.once('exit',resolve));
    process.kill('SIGTERM'); await exited;
  }
  t.after(async()=>{clients.forEach(c=>c.disconnect());await stop();await rm(directory,{recursive:true,force:true});});
  await new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(new Error('Server did not start within 5 seconds')),5000);
    process.once('error',error=>{clearTimeout(timeout);reject(error);});
    process.stdout.on('data',data=>{if(data.toString().includes('DRUŽE')) {clearTimeout(timeout);resolve();}});
    process.once('exit',code=>{clearTimeout(timeout);reject(new Error(`Server exited: ${code}`));});
  });
  async function client(extraHeaders) {
    const s=io(`http://127.0.0.1:${port}`,{transports:['websocket'],autoConnect:false,reconnection:false,extraHeaders});
    clients.push(s);s.on('state',state=>{s.state=state;});
    await new Promise((resolve,reject)=>{s.once('connect',resolve);s.once('connect_error',reject);s.connect();});
    return s;
  }
  const send=(s,event,data={})=>s.timeout(3000).emitWithAck(event,data);
  async function until(s, matches) {
    const signal=AbortSignal.timeout(3000);
    while (!matches(s.state)) await once(s,'state',{signal});
  }
  return { client, send, until, stop, directory };
}

test('Socket.io validates host authority, roster capacity, private snapshots and token rejoin', { timeout: 15000 }, async t => {
  const { client, send, until, stop, directory } = await socketServer(t);
  const host=await client();
  assert.equal((await send(host,'lab:create')).ok,false);
  const room=await send(host,'create',{fast:true});
  assert.equal(host.state.lab,undefined);
  assert.equal(room.ok,true);assert.match(room.code,/^[A-Z]{4}$/);
  const stranger=await client();
  const invalidPortrait={ok:false,error:'Choose a valid portrait.'};
  assert.deepEqual(await send(stranger,'join',{code:room.code,name:'Invalid',portrait:'5'}),invalidPortrait);
  assert.deepEqual(await send(stranger,'join',{code:'?',portrait:6}),invalidPortrait);
  assert.deepEqual(await send(stranger,'join',{code:room.code,token:'stale',portrait:null}),invalidPortrait);
  const phones=[];const credentials=[];
  for(let i=0;i<6;i++) {
    const phone=await client();phones.push(phone);
    const response=await send(phone,'join',{code:room.code,name:`Phone ${i+1}`,...(i<2?{portrait:5}:{})});
    assert.equal(response.ok,true);credentials.push(response);
    assert.equal((await send(phone,'ready',{ready:true})).ok,true);
  }
  await until(host,state=>state?.players.length===6);
  assert.deepEqual(host.state.players.map(p=>p.portrait),[5,5,2,3,4,5]);
  assert.equal(phones[0].state.me.portrait,5);
  assert.deepEqual(await send(phones[0],'join',{code:room.code,token:credentials[0].token,portrait:null}),invalidPortrait);
  assert.equal(phones[0].state.me.connected,true);
  assert.match((await send(stranger,'join',{code:room.code,name:'Seventh'})).error,/full/);
  assert.match((await send(stranger,'resumeHost',{code:room.code,token:'wrong'})).error,/expired/);
  assert.match((await send(phones[0],'overview')).error,/Only the host/);
  assert.equal((await send(host,'overview')).ok,true);
  assert.equal(host.state.phase,'OVERVIEW');
  await until(phones[0],state=>state?.phase==='OVERVIEW');
  assert.equal(phones[0].state.deadline,null);
  assert.match((await send(phones[0],'start')).error,/Only the host/);
  assert.match((await send(phones[0],'backToLobby')).error,/Only the host/);
  assert.equal((await send(host,'start')).ok,true);
  assert.equal(host.state.phase,'BRIEFING');assert.equal(host.state.me,null);
  assert.ok(host.state.players.every(p=>!p.token&&!p.clues));
  await until(phones[0],state=>state?.phase==='BRIEFING');
  assert.equal(phones[0].state.me.clues.length,2);
  assert.equal(host.state.conditions.intel,undefined);
  const intel=phones[0].state.conditions.intel;
  assert.equal(intel.length,1);
  assert.equal(phones[0].state.mission.clues,undefined);
  assert.equal(phones[0].state.playtestStorage,undefined);
  assert.match((await send(phones[0],'exportPlaytest')).error,/Only the host/);
  assert.match((await send(phones[0],'playtestNote',{text:'Unauthorized'})).error,/Only the host/);
  assert.match((await send(host,'playtestNote',{text:' '})).error,/1–500/);
  assert.equal((await send(host,'playtestNote',{text:'Players understood the briefing'})).ok,true);
  assert.match((await send(stranger,'join',{code:room.code,name:'Latecomer'})).error,/already started/);
  const returning=await client();
  assert.equal((await send(returning,'join',{code:room.code,token:credentials[0].token,portrait:0})).ok,true);
  assert.equal(returning.state.me.id,credentials[0].playerId);
  assert.equal(returning.state.me.portrait,5);
  assert.deepEqual(returning.state.conditions.intel,intel);
  assert.equal(returning.state.players.length,6);
  assert.match((await send(phones[0],'ready',{ready:true})).error,/Room not found/);
  const newHost=await client();
  assert.equal((await send(newHost,'resumeHost',{code:room.code,token:room.token})).ok,true);
  assert.equal(newHost.state.phase,'BRIEFING');assert.equal(newHost.state.me,null);
  assert.match((await send(host,'start')).error,/Room not found/);
  const before=(await send(newHost,'exportPlaytest')).report;
  await Promise.all(Array.from({length:60},()=>send(phones[1],'ready',{ready:true})));
  const report=(await send(newHost,'exportPlaytest')).report;
  assert.ok(report.summary.rejectedCommands-before.summary.rejectedCommands<=35);
  assert.equal(report.notes[0].text,'Players understood the briefing');
  assert.equal(report.summary.players,6);
  assert.ok(!JSON.stringify(report).includes(room.token));
  assert.equal(report.events.filter(e=>e.type==='command_rejected').every(e=>e.eventId===null),true);
  await stop();
  const persisted=JSON.parse(await readFile(join(directory,`${report.sessionId}.json`),'utf8'));
  const lines=(await readFile(join(directory,`${report.sessionId}.jsonl`),'utf8')).trim().split('\n').map(JSON.parse);
  assert.equal(persisted.status,'interrupted');
  assert.equal(persisted.events.length,lines.length);
  assert.equal(lines.at(-1).type,'session_closed');
});

test('production refuses lab rooms even with opt-in', async t => {
  const { client, send } = await socketServer(t, { LAB: '1', NODE_ENV: 'production' });
  const host = await client();
  assert.equal((await send(host, 'lab:create')).ok, false);
  assert.equal((await send(host, 'create')).ok, true);
  assert.equal((await send(host, 'lab:action', { type: 'inspect' })).ok, false);
});

const dev = { LAB: '1', NODE_ENV: 'development' };
test('lab rooms require a local connection and current lab host authority', async t => {
  const { client, send } = await socketServer(t, dev);
  const host = await client({ 'x-forwarded-for': '::1' });
  const room = await send(host, 'lab:create');
  assert.equal(room.ok, true);
  assert.ok(room.token);
  const remote = await client({ 'x-forwarded-for': '127.0.0.1, 192.168.1.4' });
  assert.equal((await send(remote, 'lab:create')).ok, false);
  assert.equal((await send(remote, 'join', { code: room.code, name: 'Remote' })).ok, false);
  assert.equal((await send(remote, 'resumeHost', room)).ok, false);
  assert.equal((await send(remote, 'create')).ok, true);
  const phone = await client();
  assert.equal((await send(phone, 'join', { code: room.code, name: 'Local' })).ok, true);
  assert.deepEqual(phone.state.lab, { speed: 1, frozen: false, now: phone.state.realNow });
  assert.match((await send(phone, 'lab:action', { type: 'inspect' })).error, /Only the host/);
  const replacement = await client();
  const freeze = { type: 'freeze', frozen: true };
  assert.equal((await send(replacement, 'create')).ok, true);
  assert.equal((await send(replacement, 'lab:action', freeze)).ok, false);
  assert.equal((await send(replacement, 'resumeHost', room)).ok, true);
  assert.equal((await send(host, 'lab:action', freeze)).ok, false);
  assert.equal((await send(replacement, 'lab:action', freeze)).ok, true);
});

test('lab clock is per-room and independent of host pause and the resume countdown', async t => {
  const { client, send, until } = await socketServer(t, dev);
  const host = await client();
  const { code } = await send(host, 'lab:create');
  const action = data => send(host, 'lab:action', data);
  for (const data of [{ type: 'freeze', frozen: 'false' }, { type: 'speed', speed: 0 }, { type: 'unknown' }]) {
    assert.equal((await action(data)).ok, false);
  }
  const other = await client();
  await send(other, 'lab:create');
  assert.equal((await action({ type: 'freeze', frozen: true })).ok, true);
  const frozenAt = host.state.lab.now;
  const otherStart = other.state.lab.now;
  for (let i = 0; i < 4; i++) {
    const phone = await client();
    await send(phone, 'join', { code, name: `Phone ${i}` });
    await send(phone, 'ready', { ready: true });
  }
  await send(host, 'overview');
  await send(host, 'start');
  assert.equal(host.state.paused, false);
  assert.equal((await send(host, 'pause')).ok, true);
  assert.equal((await action({ type: 'speed', speed: 8 })).ok, true);
  assert.equal((await send(host, 'resume')).ok, true);
  await until(other, state => state.lab.now > otherStart);
  assert.equal(other.state.lab.speed, 1);
  assert.deepEqual(host.state.lab, { speed: 8, frozen: true, now: frozenAt });
  assert.equal(host.state.resumeAt, frozenAt + 3000);
  assert.equal(host.state.paused, true);
  assert.equal((await action({ type: 'freeze', frozen: false })).ok, true);
  await until(host, state => !state.paused);
  assert.ok(host.state.lab.now >= frozenAt + 3000);
  assert.equal(host.state.speed, 1);
});

test('lab scenario answers stay in host acknowledgments and reset keeps the clock', async t => {
  const { client, send, until } = await socketServer(t, dev);
  const host = await client();
  const { code } = await send(host, 'lab:create');
  const phones = await Promise.all(Array.from({ length: 4 }, () => client()));
  for (const [i, phone] of phones.entries()) await send(phone, 'join', { code, name: `Phone ${i}` });
  const action = data => send(host, 'lab:action', data);
  await action({ type: 'freeze', frozen: true });
  const clock = host.state.lab;
  const jump = await action({ type: 'jump', scenario: 'radio' });
  assert.ok(jump.solution);
  assert.deepEqual(await action({ type: 'inspect' }), jump);
  await until(phones[0], state => state.event?.id === host.state.event.id);
  assert.equal(phones[0].state.solution, undefined);
  assert.equal(host.state.solution, undefined);
  const playerId = host.state.players[0].id;
  assert.equal((await action({ type: 'condition', alert: 75, wounded: true, playerId })).ok, true);
  assert.equal(host.state.alert, 75);
  assert.equal(host.state.players[0].wounded, true);
  for (const type of ['failure', 'retry', 'reroll', 'success']) assert.equal((await action({ type })).ok, true);
  assert.equal((await action({ type: 'jump', scenario: 'victory' })).ok, true);
  assert.equal((await send(host, 'rematch')).ok, true);
  assert.equal(host.state.phase, 'LOBBY');
  assert.deepEqual(host.state.lab, clock);
  assert.equal((await action({ type: 'freeze', frozen: false })).ok, true);
});
