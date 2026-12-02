const { chromium } = require('playwright');
const APP = 'http://localhost:8123';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, acceptDownloads: true });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  page.on('dialog', d => d.accept('20'));
  await page.clock.install({ time: new Date('2026-12-02T10:00:00') });
  await page.goto(APP + '/practice.html');
  await page.evaluate(() => localStorage.clear()); await page.reload();
  ok(await page.evaluate(() => S.drills.length) >= 20, 'starter drill library is loaded');
  ok(await page.evaluate(() => CATS.every(c => S.drills.some(d => d.cat === c))), 'every drill type has at least one starter drill');
  // game page links to practice
  await page.goto(APP + '/index.html');
  ok(await page.locator('a[href="./practice.html"]').count() === 1, 'the games page links to the planner');
  await page.goto(APP + '/practice.html');
  ok(await page.locator('[data-act=newsession]').count() === 1, 'no session yet: offers to start one');
  await page.click('[data-act=newsession]');
  await page.fill('#sName', 'Tuesday training');
  // target stepper
  await page.click('[data-act=target][data-d="5"]');
  ok(await page.evaluate(() => cur().target) === 80, 'length goes up by 5');
  await page.click('[data-act=target][data-d="-5"]');
  // add drills
  await page.click('[data-act=pick]');
  await page.click('.chips .btn:has-text("Warm-up")');
  ok(await page.locator('#list .drill').count() >= 3, 'filter shows warm-up drills');
  await page.fill('#search', 'sharks');
  ok(await page.locator('#list .drill').count() === 1, 'search narrows to one drill');
  await page.click('#list [data-act=add]');
  await page.fill('#search', '');
  await page.click('.chips .btn:has-text("Small-sided")');
  await page.locator('#list [data-act=add]').first().click();
  await page.click('[data-act=view][data-v=plan]');
  ok(await page.locator('.item').count() === 2, 'two drills in the plan');
  ok((await page.locator('.item .t').allTextContents()).join() === "0',10'", "start times add up (0' then 10')");
  // minutes
  await page.click('.item >> nth=0 >> [data-act=mins][data-d="5"]');
  ok(await page.evaluate(() => cur().items[0].min) === 15, 'plus adds five minutes');
  ok((await page.locator('.item .t').allTextContents()).join() === "0',15'", 'start times follow');
  await page.click('.item >> nth=0 >> [data-act=minedit]');
  ok(await page.evaluate(() => cur().items[0].min) === 20, 'tap the number to type minutes');
  // expand + note
  await page.click('.item >> nth=1 >> [data-act=toggle]');
  await page.fill('input[data-f=note]', 'small goals');
  ok(await page.evaluate(() => cur().items[1].note) === 'small goals', 'note saves');
  await page.click('[data-act=up]');
  ok(await page.evaluate(() => cur().items[0].note) === 'small goals', 'move up reorders');
  await page.click('[data-act=addbreak]');
  ok(await page.evaluate(() => cur().items.length) === 3, 'water break added');
  const meter = await page.locator('.meter + p').innerText();
  ok(/\d+ of 75 min planned/.test(meter), 'planned vs length shown: ' + meter);
  // over
  await page.evaluate(() => { cur().items[0].min = 80; render(); });
  ok(/over/.test(await page.locator('.meter + p').innerText()), 'warns when over the length');
  // suggest
  await page.evaluate(() => { cur().items = []; render(); });
  await page.click('[data-act=suggest]');
  ok(await page.evaluate(() => cur().items.length) >= 5, 'suggest fills the plan');
  ok(await page.evaluate(() => total(cur())) === 75, 'suggested plan matches the length exactly');
  ok(await page.evaluate(() => cur().items[0].cat === 'Warm-up' && cur().items[cur().items.length - 1].cat === 'Cool-down'), 'starts with a warm-up and ends with a cool-down');
  await page.click('[data-act=suggest]');
  ok(await page.locator('[data-act=suggest]').innerText().then(t => /again/.test(t)), 'replacing an existing plan asks twice');
  // copy
  const txt = await page.evaluate(() => outline(cur(), true));
  ok(/Tuesday training/.test(txt) && /Set up:/.test(txt) && /Coaching points:/.test(txt), 'full text plan includes setup and coaching points');
  // custom drill
  await page.click('[data-act=view][data-v=drills]');
  await page.click('[data-act=newdrill]');
  ok(await page.locator('[data-act=saveedit]').isDisabled(), 'cannot save a drill with no name');
  await page.fill('#e-name', 'Cone chaos'); await page.selectOption('#e-cat', 'Dribbling');
  await page.fill('#e-how', 'Everyone dribbles.');
  await page.click('[data-act=estep][data-k=min][data-d="5"]');
  await page.click('[data-act=saveedit]');
  ok(await page.evaluate(() => S.drills.some(d => d.name === 'Cone chaos' && d.min === 15 && d.how === 'Everyone dribbles.')), 'custom drill saved');
  // ---- diagrams ----
  ok(await page.evaluate(() => SEEDS.every(d => diaOf(d) && diaOf(d).items.length > 3)), 'every starter drill has a diagram');
  ok(await page.evaluate(() => SEEDS.every(d => diaOf(d).items.every(i => ['p','c','g','b','goal','z','t','pitch','a'].includes(i.k) && (i.k !== 'a' || i.pts.length >= 2)))), 'diagram items are all valid');
  ok(await page.evaluate(() => SEEDS.every(d => diaOf(d).items.every(i => (i.x === undefined || (i.x >= 0 && i.x <= 100 && i.y >= 0 && i.y <= 70)) && (i.pts || []).every(q => q[0] >= 0 && q[0] <= 100 && q[1] >= 0 && q[1] <= 70)))), 'everything is drawn inside the pitch');
  await page.fill('#search', 'rondo'); await page.click('#list [data-act=toggle]');
  ok(await page.locator('#list svg.dsvg').count() === 1 && await page.locator('#list .legend .lg').count() >= 2, 'library detail shows the diagram with a legend');
  await page.fill('#search', '');
  await page.click('[data-act=view][data-v=plan]');
  await page.evaluate(() => { const s = cur(); s.items = []; addDrill(s, drillOf('seed-gkhands')); save(); render(); });
  await page.click('.item [data-act=toggle]');
  ok(await page.locator('.item svg.dsvg').count() === 1, 'plan item detail shows the diagram');
  await page.click('[data-act=view][data-v=drills]');
  // ---- animation ----
  ok(await page.evaluate(() => SEEDS.filter(d => diaOf(d).items.some(i => i.k === 'a')).every(d => { const t = diaTimeline(diaOf(d)); return t && t.total > 1 && t.groups.length >= 1; })), 'every starter drill with arrows has an animation timeline');
  ok(await page.evaluate(() => SEEDS.filter(d => !diaOf(d).items.some(i => i.k === 'a')).map(d => d.id).join()) === 'seed-stretch,seed-juggle', 'only the stretch and juggling diagrams have nothing to animate');
  ok(await page.evaluate(() => { const t = diaTimeline(diaOf(drillOf('seed-shootlines'))); return t.groups.length === 3 && t.ents.some(e => e.k === 'p' && e.segs.length) && t.ents.some(e => e.k === 'b' && e.segs.length >= 3); }), 'shooting drill: 3 steps, a player runs and the one ball travels through all three');
  ok(await page.evaluate(() => { const t = diaTimeline(diaOf(drillOf('seed-turnshoot'))); const b = t.ents.find(e => e.k === 'b' && e.segs.length); return t.groups.length === 3 && b.segs.length === 3 && !t.ents.some(e => e.tmp); }), 'dribble-turn-shoot: the same ball is dribbled, dribbled and shot (no stray balls)');
  await page.clock.runFor(5000);                                              // let earlier two-tap confirmations time out
  await page.fill('#search', 'shoot'); await page.click('#list [data-act=toggle]');
  ok(await page.locator('#list [data-act=diaplay]').count() >= 1, 'drills with movement have a Play button');
  await page.locator('#list [data-act=diaplay]').first().click();
  ok((await page.locator('#list [data-act=diaplay]').first().innerText()).includes('Pause'), 'Play turns into Pause');
  await page.clock.runFor(1500);
  const moved = await page.evaluate(() => [...document.querySelectorAll('#list [data-e]')].filter(g => g.getAttribute('transform') && g.getAttribute('transform') !== 'translate(0.00 0.00)').length);
  ok(moved >= 1, 'players and balls move while it plays (' + moved + ' moving)');
  ok(/Step 1 of 3/.test(await page.locator('#list .dstep').first().innerText()), 'step text shows: ' + await page.locator('#list .dstep').first().innerText());
  await page.locator('#list [data-act=diaplay]').first().click();           // pause
  const tf1 = await page.evaluate(() => [...document.querySelectorAll('#list [data-e]')].map(g => g.getAttribute('transform')).join('|'));
  await page.clock.runFor(1500);
  const tf2 = await page.evaluate(() => [...document.querySelectorAll('#list [data-e]')].map(g => g.getAttribute('transform')).join('|'));
  ok(tf1 === tf2, 'pause freezes the movement' + (tf1 === tf2 ? '' : ' :: ' + tf1 + ' vs ' + tf2));
  await page.locator('#list [data-act=diaplay]').first().click();           // resume
  await page.clock.runFor(1200);
  const tf3 = await page.evaluate(() => [...document.querySelectorAll('#list [data-e]')].map(g => g.getAttribute('transform')).join('|'));
  ok(tf3 !== tf2, 'resume carries on');
  await page.locator('#list [data-act=diaslow]').first().click();
  ok((await page.locator('#list [data-act=diaslow]').first().innerText()).includes('on'), 'slow mode toggles');
  await page.locator('#list [data-act=diaslow]').first().click();
  await page.clock.runFor(30000);
  ok(await page.evaluate(() => ANIM.raf > 0), 'it keeps looping');
  await page.fill('#search', '');
  // custom diagram editor
  await page.click('[data-act=newdrill]');
  await page.fill('#e-name', 'My drill');
  const svg = page.locator('svg[data-dia]'); const box = await svg.boundingBox();
  const tap = (x, y) => svg.click({ position: { x: x / 100 * box.width, y: y / 70 * box.height } });
  await tap(30, 30);                                   // blue player (default tool)
  await page.click('[data-act=tool][data-t=pb]'); await tap(60, 30);
  await page.click('[data-act=tool][data-t=ball]'); await tap(33, 32);
  await page.click('[data-act=tool][data-t=cone]'); await tap(50, 50);
  await page.click('[data-act=tool][data-t=goal]'); await tap(50, 6);
  await page.click('[data-act=tool][data-t=pass]'); await tap(30, 30); await ok(await page.evaluate(() => !!ui.pend), 'first tap of an arrow waits for the end'); await tap(60, 30);
  await page.click('[data-act=tool][data-t=shot]'); await tap(60, 30); await tap(50, 2);
  const e = await page.evaluate(() => ui.edit.dia.items.map(i => i.k + (i.s ? ':' + i.s + ':' + i.n : '') + (i.dir ? ':' + i.dir : '')));
  ok(e.join() === 'p,p,b,c,goal:u,a:pass:1,a:shot:2', 'editor placed player, player, ball, cone, goal on the top edge, and two numbered arrows: ' + e.join());
  await page.click('[data-act=diaundo]');
  ok(await page.evaluate(() => ui.edit.dia.items.length) === 6, 'undo removes the last item');
  await page.click('[data-act=tool][data-t=erase]'); await tap(50, 50);
  ok(await page.evaluate(() => !ui.edit.dia.items.some(i => i.k === 'c')), 'erase removes the cone you tap');
  await page.click('[data-act=tool][data-t=label]'); await tap(30, 30);
  ok(await page.evaluate(() => ui.edit.dia.items[0].n) === '20', 'label a player (prompt answered 20)');
  await page.fill('#e-cap', 'Blue passes to red');
  await page.click('[data-act=saveedit]');
  ok(await page.evaluate(() => { const d = S.drills.find(x => x.name === 'My drill'); return d.dia.items.length === 5 && d.dia.cap === 'Blue passes to red'; }), 'custom diagram is saved with the drill');
  await page.fill('#search', 'My drill'); await page.click('#list [data-act=toggle]');
  ok(await page.locator('#list svg.dsvg').count() === 1, 'custom diagram is shown in the library');
  // editing a starter drill starts from its diagram; clearing hides it
  await page.fill('#search', 'juggling'); await page.click('#list [data-act=toggle]'); await page.click('#list [data-act=edit]');
  ok(await page.evaluate(() => ui.edit.dia.items.length) > 3, 'editing a starter drill starts from its built-in diagram');
  await page.click('[data-act=diaclear]'); await page.click('[data-act=diaclear]'); await page.click('[data-act=saveedit]');
  ok(await page.evaluate(() => diaOf(drillOf('seed-juggle'))) === null, 'a cleared diagram is no longer shown');
  await page.fill('#search', '');
  // edit starter + delete + restore
  await page.fill('#search', 'chaos'); 
  await page.click('#list [data-act=toggle]'); await page.click('#list [data-act=deldrill]'); await page.click('#list [data-act=deldrill]');
  ok(await page.evaluate(() => !S.drills.some(d => d.name === 'Cone chaos')), 'drill deleted after two taps');
  await page.fill('#search', 'stretch'); await page.click('#list [data-act=toggle]'); await page.click('#list [data-act=deldrill]'); await page.click('#list [data-act=deldrill]');
  const n1 = await page.evaluate(() => S.drills.length);
  await page.fill('#search', ''); await page.click('[data-act=restoreseeds]');
  ok(await page.evaluate(() => S.drills.length) === n1 + 1, 'deleted starter drill can be brought back');
  // backup + restore
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=export]')]);
  const path = await dl.path(); const body = require('fs').readFileSync(path, 'utf8');
  ok(JSON.parse(body).sessions.length === 1, 'backup file has the session');
  await page.evaluate(() => { S.sessions = []; S.cur = ''; save(); });
  await page.setInputFiles('#imp', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(body) });
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => S.sessions.length) === 1, 'restore brings the session back');
  await page.setInputFiles('#imp', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"nope":1}') });
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => S.sessions.length) === 1, 'a wrong file is ignored');
  // sessions list + duplicate
  await page.click('[data-act=view][data-v=sessions]');
  await page.click('[data-act=dupid]');
  ok(await page.evaluate(() => S.sessions.length) === 2 && await page.evaluate(() => /copy/.test(cur().name)), 'duplicate makes a copy and opens it');
  // run mode
  await page.evaluate(() => { cur().items = [{ id: 'a', drillId: '', name: 'One', cat: 'Break', min: 2, note: '' }, { id: 'b', drillId: '', name: 'Two', cat: 'Break', min: 1, note: 'hi' }]; save(); });
  await page.click('[data-act=view][data-v=plan]');
  await page.click('[data-act=run]');
  ok(await page.locator('#runClock').innerText() === '2:00', 'run starts at the first drill time');

  await page.clock.runFor(30000);
  ok(await page.locator('#runClock').innerText() === '1:30', 'counts down');
  await page.click('[data-act=runpause]');
  await page.clock.runFor(60000);
  ok(await page.locator('#runClock').innerText() === '1:30', 'paused clock holds');
  await page.click('[data-act=runpause]');
  await page.click('[data-act=runplus][data-d="60000"]');
  ok(await page.locator('#runClock').innerText() === '2:30', '+1 min extends the drill');
  await page.clock.runFor(150000 + 1000);
  ok(/Two/.test(await page.locator('#app').innerText()) && /Drill 2 of 2/i.test(await page.locator('#app').innerText()), 'moves to the next drill by itself');
  await page.click('[data-act=runprev]');
  ok(/Drill 1 of 2/i.test(await page.locator('#app').innerText()), 'previous drill works');
  await page.click('[data-act=runnext]'); await page.click('[data-act=runnext]');
  ok(/Session complete/i.test(await page.locator('#app').innerText()), 'finishing the last drill ends the session');
  await page.click('[data-act=runend]');
  ok(await page.locator('[data-act=run]').count() === 1, 'back on the plan');
  // get the latest version button keeps your data
  await page.evaluate(() => { S.sessions[0].name = 'keep me'; save(); });
  ok(/version \d+/i.test(await page.locator('#app').innerText()), 'the version number is shown');
  await Promise.all([page.waitForNavigation(), page.click('[data-act=refreshapp]')]);
  await page.waitForTimeout(300);
  ok(/\?v=\d+/.test(page.url()) && await page.evaluate(() => S.sessions.some(x => x.name === 'keep me') && S.drills.length > 20), 'get-the-latest reloads with a fresh address and keeps your drills and sessions');
  // persistence
  await page.reload();
  ok(await page.evaluate(() => S.sessions.length === 2 && cur() && cur().items.length === 2), 'everything survives a reload');
  ok(errs.length === 0, 'no page errors ' + errs.join('|'));
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
})();
