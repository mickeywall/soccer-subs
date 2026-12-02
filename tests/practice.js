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
  // edit starter + delete + restore
  await page.fill('#search', 'chaos'); 
  await page.click('#list [data-act=toggle]'); await page.click('#list [data-act=deldrill]'); await page.click('#list [data-act=deldrill]');
  ok(await page.evaluate(() => !S.drills.some(d => d.name === 'Cone chaos')), 'drill deleted after two taps');
  await page.fill('#search', 'juggling'); await page.click('#list [data-act=toggle]'); await page.click('#list [data-act=deldrill]'); await page.click('#list [data-act=deldrill]');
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
  // persistence
  await page.reload();
  ok(await page.evaluate(() => S.sessions.length === 2 && cur() && cur().items.length === 2), 'everything survives a reload');
  ok(errs.length === 0, 'no page errors ' + errs.join('|'));
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
})();
