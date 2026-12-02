const { chromium } = require('playwright');
const OUT = process.argv[2];
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const names = ['Liam', 'Noah', 'Mason', 'Ethan', 'Lucas', 'Jack', 'Owen', 'Eli', 'Max', 'Sam'];
const item = (page, text) => page.locator('.sheet [data-act=sheet]', { hasText: text }).first();
async function boot(browser, pool = []) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.errs = []; page.on('pageerror', e => page.errs.push(e.message));
  await page.clock.install({ time: new Date('2026-11-08T10:00:00') });
  await page.goto('http://localhost:8123/index.html');
  await page.evaluate(([nm, pool]) => { S.roster = nm.map(x => ({ id: x, name: x, here: true, tot: 0 })); S.cfg.subsPerHalf = 1; S.setup.gks = pool; S.setup.edited = false; save(); render(); }, [names, pool]);
  await page.click('[data-act=start]');
  await page.click('[data-act=clock]');
  return { ctx, page };
}
const st = (page, f, a) => page.evaluate(f, a);
const holes = page => st(page, () => S.game.field.filter(x => !x).length);
const sentOff = async (page, id) => { await page.click('.disc[data-id="' + id + '"]'); await item(page, 'Red card').click(); await item(page, 'Yes, show the red card').click(); };

(async () => {
  const browser = await chromium.launch();

  /* ---- A. a field player gets a red card ---- */
  let { ctx, page } = await boot(browser);
  await page.clock.runFor(5 * 60000);
  const slot = await st(page, () => S.game.field.indexOf('Mason'));
  await page.click('.disc[data-id=Mason]');
  await item(page, 'Red card').click();
  ok((await page.$eval('.sheet h3', e => e.textContent)) === 'Red card for Mason?', 'red card asks for confirmation first');
  await page.click('.sheet button:has-text("Cancel")');
  ok(await st(page, () => S.game.field.includes('Mason') && !S.game.events.length), 'cancelling does nothing');
  await sentOff(page, 'Mason');
  const a = await st(page, () => ({ f: S.game.field.filter(Boolean).length, holes: S.game.field.filter(x => !x).length, bench: S.game.bench.includes('Mason'), out: S.game.p.Mason.out, played: Math.round(S.game.p.Mason.played / 1000), on: S.game.p.Mason.onSince, slot: S.game.field[0] }));
  ok(a.f === 6 && a.holes === 1 && a.bench && a.out && a.on === null, 'Mason is forced off at once: 6 on the field, 1 position empty, Mason out');
  ok(a.played === 300, 'his play time stops at the card (5:00)');
  ok((await st(page, s => S.game.field[s] === '', slot)), 'his position (' + slot + ') is the empty one');
  const hole = await page.$eval('.disc.down', e => e.textContent.replace(/\s+/g, ' ').trim());
  ok(/Man down/.test(hole) && /🟥 Mason/.test(hole), 'pitch shows the empty position: "' + hole + '"');
  ok((await page.$eval('.clock .tag.out', e => e.textContent)) === '1 DOWN', 'clock bar says 1 DOWN');
  await page.screenshot({ path: OUT + '/r-down.png' });
  await page.clock.runFor(60000);
  ok(await st(page, () => Math.round(playedMs('Mason') / 1000) === 300 && Math.round(playedMs('Liam') / 1000) === 360), 'a minute later Mason is still on 5:00 and the others are on 6:00');
  const logTop = await page.$eval('.log li', e => e.textContent.replace(/\s+/g, ' ').trim());
  ok(/🟥 Mason red card, sent off/.test(logTop), 'log: ' + logTop);

  // the empty position can not be filled from the bench
  await page.click('.disc[data-id=Ethan]');
  await item(page, 'Sub off…').click();
  const options = await page.$$eval('.sheet [data-act=sheet] span', e => e.map(x => x.textContent));
  ok(!options.some(t => t.includes('Mason')), 'Mason is not offered as a replacement');
  await page.locator('.sheet [data-act=sheet]').first().click();
  await page.click('[data-act=on][data-i="0"]');
  ok((await holes(page)) === 1 && (await st(page, () => S.game.field.filter(Boolean).length)) === 6, 'a normal 1-for-1 sub keeps you at 6 players: the bench can not refill the empty spot');
  ok(!(await st(page, () => rankLists(S.game).ons.includes('Mason'))), 'Mason is never suggested to come on');
  // bench sheet for the sent-off kid
  await page.click('.pl[data-id=Mason]');
  const mItems = await page.$$eval('.sheet [data-act=sheet]', e => e.map(x => x.textContent));
  ok(!mItems.some(t => t.includes('Available again')) && mItems.some(t => t.includes('Remove 🟥')), 'sent-off kid cannot be marked available, only the card removed');
  await page.click('.sheet button:has-text("Cancel")');

  // suggestions at the sub window never use the empty spot
  await page.clock.runFor(5 * 60000 - 5000);
  const q = await st(page, () => ({ n: S.game.queue.length, offOk: S.game.queue.every(x => x.off && S.game.field.includes(x.off)), onNoMason: S.game.queue.every(x => x.on !== 'Mason') }));
  ok(q.n >= 1 && q.offOk && q.onNoMason, 'sub-window suggestions (' + q.n + ') only swap real players');
  await page.click('[data-act=onall]').catch(() => page.click('[data-act=on][data-i="0"]'));
  ok((await holes(page)) === 1, 'still a man down after the sub window');

  // cover the hole by moving a player across
  const target = await st(page, () => S.game.field.indexOf(''));
  await page.click('.disc.down');
  ok((await page.$eval('.sheet h3', e => e.textContent)).startsWith('Cover '), 'tapping the empty spot offers to move a player there');
  const mover = await st(page, () => S.game.field.find((id, i) => id && i !== 0));
  const from = await st(page, m => S.game.field.indexOf(m), mover);
  await item(page, mover).click();
  const m2 = await st(page, ([m, t, f]) => ({ at: S.game.field.indexOf(m), oldEmpty: S.game.field[f] === '', holes: S.game.field.filter(x => !x).length }), [mover, target, from]);
  ok(m2.at === target && m2.oldEmpty && m2.holes === 1, mover + ' moved across; his old spot is now the empty one (still 1 down)');

  // reload keeps it; halftime and full time work
  await page.reload();
  ok((await holes(page)) === 1 && !!(await page.$('.disc.down')), 'man down survives a reload');
  await page.clock.runFor(22 * 60000);
  await page.click('[data-act=endhalf]'); await page.click('[data-act=endhalf]');
  ok((await holes(page)) === 1 && (await st(page, () => S.game.period)) === 2, 'still a man down at halftime');
  await page.click('[data-act=clock]');
  await page.clock.runFor(22 * 60000);
  await page.click('[data-act=endhalf]'); await page.click('[data-act=endhalf]');
  const fin = await st(page, () => ({ status: S.game.status, mason: Math.round(S.game.p.Mason.played / 1000) }));
  ok(fin.status === 'final' && fin.mason === 300, 'full time works and Mason finishes on 5:00 (' + fin.mason + ' s)');
  const body = await page.$eval('body', e => e.textContent);
  ok(/Full time/.test(body) && /Mason red card, sent off/.test(body) && /Mason\s*05:00/.test(body), 'full-time screen shows the red card in the log and Mason on 05:00');
  ok(page.errs.length === 0, 'no JS errors (A) ' + page.errs.join('|'));
  await ctx.close();

  /* ---- B. the goalie is sent off ---- */
  ({ ctx, page } = await boot(browser, ['Liam', 'Noah']));
  await page.clock.runFor(3 * 60000);
  await sentOff(page, 'Liam');
  const b = await st(page, () => ({ f0: S.game.field[0], gk: S.game.gk, holes: S.game.field.filter(x => !x).length }));
  ok(b.f0 === '' && b.gk === '' && b.holes === 1, 'goalie sent off: the GK spot is empty and nobody is protected as keeper');
  ok(/GK/.test(await page.$eval('.disc.down .dpos', e => e.textContent)), 'the empty spot is the GK position');
  await page.click('.disc.down');
  const noahOn = await st(page, () => S.game.field.includes('Noah'));
  await item(page, noahOn ? 'Noah' : (await st(page, () => S.game.field.find(Boolean)))).click();
  const b2 = await st(page, () => ({ f0: S.game.field[0], gk: S.game.gk, holes: S.game.field.filter(x => !x).length }));
  ok(b2.f0 && b2.gk === b2.f0 && b2.holes === 1, 'a field player goes in goal (' + b2.f0 + '), is tracked as keeper, one position now empty');
  ok(page.errs.length === 0, 'no JS errors (B) ' + page.errs.join('|'));
  await ctx.close();

  /* ---- C. card taken back ---- */
  ({ ctx, page } = await boot(browser));
  await page.clock.runFor(4 * 60000);
  const sl = await st(page, () => S.game.field.indexOf('Lucas'));
  await sentOff(page, 'Lucas');
  await page.clock.runFor(60000);
  await page.click('.pl[data-id=Lucas]');
  await item(page, 'Remove 🟥').click();
  const c = await st(page, s => ({ at: S.game.field.indexOf('Lucas'), holes: S.game.field.filter(x => !x).length, out: S.game.p.Lucas.out, ev: S.game.events.length, bench: S.game.bench.includes('Lucas') }), sl);
  ok(c.at === sl && c.holes === 0 && !c.out && c.ev === 0 && !c.bench, 'removing the card puts Lucas back in his old position and ends the man down');
  ok(!(await page.$('.clock .tag.out')), 'the DOWN tag is gone');
  await ctx.close();

  /* ---- D. undo of an earlier sub does not bring a sent-off kid back ---- */
  ({ ctx, page } = await boot(browser));
  await page.clock.runFor(3 * 60000);
  await page.click('.disc[data-id=Jack]'); await item(page, 'Sub off…').click(); await page.locator('.sheet [data-act=sheet]').first().click();
  await page.click('[data-act=on][data-i="0"]');
  await page.clock.runFor(60000);
  await sentOff(page, 'Lucas');
  await page.clock.runFor(30000);
  await page.click('[data-act=undo]');
  const d = await st(page, () => ({ jack: S.game.field.includes('Jack'), lucasOn: S.game.field.includes('Lucas'), dup: new Set([...S.game.field.filter(Boolean), ...S.game.bench]).size, total: S.game.field.filter(Boolean).length + S.game.bench.length, holes: S.game.field.filter(x => !x).length, lucas: Math.round(S.game.p.Lucas.played / 1000), out: S.game.p.Lucas.out }));
  ok(d.jack && !d.lucasOn && d.holes === 1 && d.out, 'undo reverted the sub (Jack back) but Lucas is still off and out');
  ok(d.dup === 10 && d.total === 10, 'nobody is duplicated or lost (' + d.dup + ' of 10)');
  ok(d.lucas === 240, 'Lucas play time stays frozen at the card (4:00, got ' + d.lucas + ' s)');
  ok(page.errs.length === 0, 'no JS errors (D) ' + page.errs.join('|'));
  await ctx.close();

  /* ---- E. red card to a kid on the bench ---- */
  ({ ctx, page } = await boot(browser));
  await page.clock.runFor(60000);
  await page.click('.pl[data-id=Max]'); await item(page, 'Red card').click(); await item(page, 'Yes, show the red card').click();
  const e = await st(page, () => ({ holes: S.game.field.filter(x => !x).length, out: S.game.p.Max.out, f: S.game.field.filter(Boolean).length }));
  ok(e.holes === 0 && e.out && e.f === 7, 'a card for a kid on the bench: out for the game, no man down');
  ok(page.errs.length === 0, 'no JS errors (E) ' + page.errs.join('|'));
  await ctx.close();

  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
