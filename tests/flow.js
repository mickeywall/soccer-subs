const { chromium } = require('playwright');
const OUT = process.argv[2] || 'shots';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const names = ['Liam', 'Noah', 'Mason', 'Ethan', 'Lucas', 'Jack', 'Owen', 'Eli', 'Max', 'Sam', 'Leo', 'Ben'];

async function boot(browser, n, { pool = [], subs = 3, perms = [] } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, permissions: perms });
  const page = await ctx.newPage();
  page.errs = [];
  page.on('pageerror', e => page.errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') page.errs.push(m.text()); });
  await page.clock.install({ time: new Date('2026-11-08T10:00:00') });
  await page.goto('http://localhost:8123/index.html');
  await page.evaluate(([nm, pool, subs]) => {
    S.roster = nm.map(x => ({ id: x, name: x, here: true, tot: 0 }));
    S.cfg.subsPerHalf = subs; S.setup.gks = pool; S.setup.edited = false; save(); render();
  }, [names.slice(0, n), pool, subs]);
  return { ctx, page };
}
const st = (page, f, a) => page.evaluate(f, a);
async function pickFirstSheetButton(page) { const b = await page.$$('.sheet [data-act=sheet]'); await b[0].click(); }

(async () => {
  const browser = await chromium.launch();

  /* ---- 1. setup + pitch ---- */
  let { ctx, page } = await boot(browser, 10, { subs: 1 });
  ok((await page.$$('[data-act=formation]')).length === 4, 'four formations offered');
  ok((await page.$eval('[data-act=formation].primary', e => e.dataset.v)) === '2-3-1', '2-3-1 is the default formation');
  await page.screenshot({ path: OUT + '/f-setup.png', fullPage: true });
  await page.click('[data-act=start]');
  const labels = await page.$$eval('.disc .dpos', e => e.map(x => x.textContent));
  ok(JSON.stringify(labels) === JSON.stringify(['GK', 'LB', 'RB', 'LM', 'CM', 'RM', 'ST']), 'pitch shows 7 players in 2-3-1 slots: ' + labels.join(' '));
  const ys = await page.$$eval('.disc', e => e.map(x => parseFloat(x.style.top)));
  ok(ys[0] > ys[1] && ys[1] > ys[3] && ys[3] > ys[6], 'GK at the bottom, defenders, midfield, forward at the top');
  await page.screenshot({ path: OUT + '/f-ready.png', fullPage: true });

  /* ---- 2. before kickoff: swaps are immediate, positions can be switched ---- */
  const before = await st(page, () => ({ slot: S.game.field.indexOf('Lucas'), f: [...S.game.field] }));
  await page.click('.disc[data-id=Lucas]');
  await page.click('.sheet [data-act=sheet]');           // "Sub off…"
  await pickFirstSheetButton(page);                      // top suggestion
  const after = await st(page, () => ({ f: [...S.game.field], b: [...S.game.bench], q: S.game.queue.length }));
  const incoming = after.f[before.slot];
  ok(incoming !== 'Lucas' && after.b.includes('Lucas') && after.q === 0, 'pre-kickoff swap is immediate and the new kid takes the same position (' + incoming + ' for Lucas)');
  await page.click('.disc[data-id=Noah]');
  await page.locator('.sheet [data-act=sheet]', { hasText: 'Switch positions' }).first().click();
  await page.click('.sheet [data-act=sheet]');
  const f2 = await st(page, () => S.game.field);
  ok(f2[1] !== after.f[1] || f2[2] !== after.f[2], 'switch positions swaps two kids on the pitch');

  /* ---- 3. queue a sub, time keeps running until "On" ---- */
  await page.click('[data-act=clock]');
  await page.clock.runFor(5 * 60000);
  const off = await st(page, () => S.game.field[6]);       // the striker
  console.log('   DEBUG', JSON.stringify(await st(page, () => ({field:S.game.field, bench:S.game.bench, out:S.game.bench.map(i=>S.game.p[i].out), q:S.game.queue, status:S.game.status, sheet: !!ui.sheet}))));
  await page.click('.disc[data-id="' + off + '"]');
  await page.click('.sheet [data-act=sheet]');            // Sub off…
  const items = await page.$$eval('.sheet .btn[data-act=sheet] span', e => e.map(x => x.textContent));
  console.log('   bench picker order:', items.slice(0, 4).join(' | '));
  await pickFirstSheetButton(page);
  ok(await st(page, () => S.game.queue.length === 1), 'tapping a bench kid queues the sub');
  ok(!!(await page.$('.dock')), 'queue dock is visible');
  ok((await page.$eval('.disc.qd .dq', e => e.textContent)).startsWith('▲'), 'queued player shows who is waiting on the pitch');
  const inId = await st(page, () => S.game.queue[0].on);
  await page.clock.runFor(25000);                         // 25 s waiting for the ref
  const mid = await st(page, () => ({ off: Math.round(playedMs(S.game.queue[0].off) / 1000), on: Math.round(playedMs(S.game.queue[0].on) / 1000) }));
  ok(mid.off === 325 && mid.on === 0, 'while waiting, old kid keeps playing (5:25 after 25s of waiting) and new kid is still at 0:00');
  await page.screenshot({ path: OUT + '/f-queued.png' });
  await page.click('[data-act=on][data-i="0"]');
  const done = await st(page, ([o, i]) => ({ field: S.game.field.includes(i), offOn: S.game.p[o].onSince, played: Math.round(S.game.p[o].played / 1000), q: S.game.queue.length }), [off, inId]);
  ok(done.field && done.offOn === null && done.played === 325 && done.q === 0, 'tap On: swap happens now, outgoing kid stops at 5:25');
  await page.clock.runFor(60000);
  ok((await st(page, i => Math.round(playedMs(i) / 1000), inId)) === 60, 'incoming kid starts counting from the tap (1:00 after a minute)');

  /* ---- 4. several subs, one at a time and all at once ---- */
  const trio = await st(page, () => S.game.field.filter((_, i) => i >= 4).slice(0, 3));
  console.log('   TRIO', trio, JSON.stringify(await st(page, () => ({field:S.game.field, bench:S.game.bench, q:S.game.queue}))));
  for (const id of trio) {
    await page.click('.disc[data-id="' + id + '"]');
    console.log('   SHEET', id, JSON.stringify(await st(page, () => ({t: ui.sheet && ui.sheet.title, items: ui.sheet && ui.sheet.items.map(i => (i.label||i.head)+(i.disabled?'[x]':'')), q: S.game.queue.length}))));
    await page.click('.sheet [data-act=sheet]'); await pickFirstSheetButton(page);
  }
  ok(await st(page, () => S.game.queue.length === 3), 'queued 3 subs by tapping');
  const gmBefore = await st(page, () => Math.round(clockMs() / 1000));
  await page.click('[data-act=on][data-i="0"]');
  ok(await st(page, () => S.game.queue.length === 2), 'one sub can go on by itself');
  await page.clock.runFor(10000);
  await page.click('[data-act=onall]');
  ok(await st(page, () => S.game.queue.length === 0 && !document.querySelector('.dock')) || !(await page.$('.dock')), 'All on now applies the rest and clears the dock');
  ok((await st(page, () => S.game.field.length)) === 7, 'still 7 on the field');

  /* ---- 5. suggestions + sub window pre-fill ---- */
  await page.clock.runFor(60000);
  ok(!!(await page.$('#sugg')), 'suggestions card present while playing');
  await page.screenshot({ path: OUT + '/f-running.png', fullPage: true });
  await page.clock.runFor(3 * 60000);
  const alertState = await st(page, () => ({ a: S.game.alert, q: S.game.queue.length, auto: S.game.queue.every(x => x.auto) }));
  console.log('   at window:', JSON.stringify(alertState), 'clock', await st(page, () => Math.round(clockMs() / 1000)));
  await page.clock.runFor(4 * 60000);
  const a2 = await st(page, () => ({ a: S.game.alert, q: S.game.queue.length }));
  ok(a2.q >= 1 && (a2.a === 'now' || a2.a === 'soon'), 'sub window pre-fills the queue (' + a2.q + ' suggested) and flags it');
  await page.screenshot({ path: OUT + '/f-subtime.png', fullPage: false });
  // watch action applies the queue at the tap time
  const qBefore = await st(page, () => S.game.queue.map(q => [q.off, q.on]));
  await page.evaluate(() => handleAction('done', Date.now() - 4000));
  ok(await st(page, () => S.game.queue.length === 0), 'watch "Subs on" applies the queue');
  const off0 = qBefore[0][0];
  const stamp = await st(page, o => Math.round((clockMs() - 4000 - 0) / 1000) - Math.round(S.game.p[o].played / 1000), off0);
  console.log('   (outgoing kid stopped ~4s before processing; diff vs now-4s =', stamp, ')');
  // undo
  await page.click('[data-act=undo]');
  ok(await st(page, o => S.game.field.includes(o), off0), 'undo puts the kid back on the field');

  /* ---- 6. hurt kid ---- */
  const hurt = await st(page, () => S.game.field.find(id => id !== S.game.gk));
  await page.click('.disc[data-id="' + hurt + '"]');
  const btns = await page.$$('.sheet [data-act=sheet]');
  await btns[btns.length - 1].click();                    // Hurt or tired out…
  await pickFirstSheetButton(page);
  ok(await st(page, h => S.game.p[h].out && S.game.queue.some(q => q.off === h), hurt), 'hurt kid is marked out and a replacement is queued');
  await page.click('[data-act=onall]').catch(() => {});
  await page.click('[data-act=on][data-i="0"]').catch(() => {});
  ok(await st(page, h => S.game.bench.includes(h), hurt), 'hurt kid leaves when the replacement goes on');
  ok(page.errs.length === 0, 'no JS errors in section 1-6 ' + page.errs.join('|'));
  await ctx.close();

  /* ---- 7. goalie rotation with the queue ---- */
  ({ ctx, page } = await boot(browser, 10, { pool: ['Liam', 'Noah'] }));
  await page.click('[data-act=start]');
  ok((await st(page, () => S.game.field[0])) === 'Liam', 'first goalie in slot 0');
  await page.click('[data-act=clock]');
  await page.clock.runFor(22 * 60000 + 2000);
  await page.click('[data-act=endhalf]'); await page.click('[data-act=endhalf]');
  const ht = await st(page, () => ({ gk: S.game.gk, slot0: S.game.field[0], status: S.game.status, period: S.game.period }));
  ok(ht.gk === 'Noah' && ht.slot0 === 'Noah' && ht.period === 2, 'halftime: Noah takes over in goal and stands in the GK slot');
  await page.screenshot({ path: OUT + '/f-halftime.png', fullPage: true });
  await page.click('[data-act=clock]');
  // manual goalie handoff through the queue: set gkNext to a bench kid
  await page.evaluate(() => { const g = S.game; g.gkNext = g.bench[0]; render(); });
  ok(!!(await page.$('.dock')), 'goalie hand-over shows in the dock');
  await page.evaluate(() => { const g = S.game; queueAdd(g, g.field[3], g.gkNext, false); render(); });
  await page.click('[data-act=on][data-i="0"]');
  const gk2 = await st(page, () => ({ gk: S.game.gk, slot0: S.game.field[0], next: S.game.gkNext }));
  ok(gk2.gk === gk2.slot0 && gk2.next === '' && gk2.gk !== 'Noah', 'bringing the next keeper on hands him the gloves and the GK slot');
  ok(page.errs.length === 0, 'no JS errors in goalie section ' + page.errs.join('|'));
  await ctx.close();

  /* ---- 8. other formation + lock screen ---- */
  ({ ctx, page } = await boot(browser, 11));
  await page.click('[data-act=formation][data-v="3-2-1"]');
  await page.click('[data-act=start]');
  const l3 = await page.$$eval('.disc .dpos', e => e.map(x => x.textContent));
  ok(JSON.stringify(l3) === JSON.stringify(['GK', 'LB', 'CD', 'RB', 'LM', 'RM', 'ST']), '3-2-1 layout: ' + l3.join(' '));
  await page.click('[data-act=clock]');
  await page.clock.runFor(5 * 60000 + 30000);
  await page.click('[data-act=lock]');
  ok((await page.$eval('.lock', e => e.textContent)).includes('▼'), 'lock screen shows the queued subs');
  ok(page.errs.length === 0, 'no JS errors in formation section ' + page.errs.join('|'));
  await ctx.close();

  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
