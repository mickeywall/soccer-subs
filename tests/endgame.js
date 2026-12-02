const { chromium } = require('playwright');
const OUT = process.argv[2];
const APP = 'http://localhost:8123', RELAY = 'http://localhost:8124';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const names = ['Liam', 'Noah', 'Mason', 'Ethan', 'Lucas', 'Jack', 'Owen', 'Eli', 'Max', 'Sam'];
const item = (page, text) => page.locator('.sheet [data-act=sheet]', { hasText: text }).first();
const st = (page, f, a) => page.evaluate(f, a);

async function boot(browser, { share = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.errs = []; page.on('pageerror', e => page.errs.push(e.message));
  if (!share) await page.clock.install({ time: new Date('2026-11-08T10:00:00') });
  await page.goto(APP + '/index.html');
  await page.evaluate(([nm, relay]) => { S.roster = nm.map(x => ({ id: x, name: x, here: true, tot: 0 })); S.cfg.subsPerHalf = 1; S.share.relay = relay; SH.minGap = 150; persist(); render(); }, [names, RELAY]);
  return { ctx, page };
}

(async () => {
  const browser = await chromium.launch();

  /* ---- the button ---- */
  let { ctx, page } = await boot(browser);
  await page.click('[data-act=start]');
  const pre = await page.$('[data-act=endgame]');
  ok(!!pre, 'the End game button is there before kickoff');
  await page.click('[data-act=clock]');
  await page.clock.runFor(5 * 60000);
  await page.click('[data-act=ourgoal]'); await item(page, 'Owen').click();
  const btn = await page.$('[data-act=endgame]');
  const look = await btn.evaluate(e => ({ text: e.textContent.trim(), bg: getComputedStyle(e).backgroundColor, h: e.getBoundingClientRect().height, w: e.getBoundingClientRect().width }));
  const rgb = look.bg.match(/\d+/g).map(Number);
  ok(look.text === 'End game' && rgb[0] > 180 && rgb[1] < 90 && rgb[2] < 90, 'it is a solid red button reading "End game": ' + look.bg);
  ok(look.h >= 58 && look.w > 300, 'and big, like the other main buttons: ' + Math.round(look.w) + 'x' + Math.round(look.h));
  const below = await page.evaluate(() => { const b = document.querySelector('[data-act=endgame]'); const last = [...document.querySelectorAll('#app > *')].filter(x => !x.classList.contains('scrim')); return last[last.length - 1] === b; });
  ok(below, 'it is the last thing on the screen');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.screenshot({ path: OUT + '/g-bottom.png' });

  /* ---- ask first, and "keep playing" really does nothing ---- */
  await page.click('[data-act=endgame]');
  const opts = await page.$$eval('.sheet [data-act=sheet]', e => e.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
  ok(opts.length === 2 && /keep the stats/.test(opts[0]) && /discard/.test(opts[1]), 'it asks what to do with the game: ' + opts.join(' | '));
  ok((await page.$eval('.sheet [data-act=sheetclose]', e => e.textContent)) === 'No, keep playing', 'the way out says "No, keep playing"');
  await page.screenshot({ path: OUT + '/g-sheet.png' });
  await page.click('.sheet [data-act=sheetclose]');
  ok(await st(page, () => S.game.status === 'running' && !!S.game), 'keep playing leaves the game running');

  /* ---- end now and keep ---- */
  await page.clock.runFor(60000);
  await page.click('[data-act=endgame]'); await item(page, 'keep the stats').click();
  const k = await st(page, () => ({ status: S.game.status, games: S.games, res: JSON.stringify(S.results), tot: Math.round(S.roster.find(r => r.id === 'Liam').tot / 1000) }));
  ok(k.status === 'final' && k.games === 1 && k.res === '[{"us":1,"them":0}]', 'keep: the game is finished and the 1–0 result is saved');
  ok(k.tot === 6 * 60, 'keep: minutes played are saved (Liam 6:00 after 5 + 1 minutes)');
  ok(/Full time/.test(await page.$eval('body', e => e.textContent)) && !(await page.$('[data-act=endgame]')), 'keep: the full-time screen shows (no End game button on it)');
  ok(await st(page, () => S.game.status === 'final' && !S.game.startedAt), 'and the clock is stopped');
  await page.click('[data-act=newgame]');

  /* ---- cancel and discard ---- */
  const before = await st(page, () => JSON.stringify({ games: S.games, res: S.results, tot: S.roster.map(r => r.tot) }));
  await page.click('[data-act=start]'); await page.click('[data-act=clock]');
  await page.clock.runFor(3 * 60000);
  await page.click('[data-act=ourgoal]'); await item(page, 'Liam').click();
  await page.click('[data-act=endgame]'); await item(page, 'discard').click();
  ok(await st(page, () => S.game === null) && !!(await page.$('[data-act=start]')), 'discard: the game is gone and you are back at setup');
  ok(await st(page, () => JSON.stringify({ games: S.games, res: S.results, tot: S.roster.map(r => r.tot) })) === before, 'discard: nothing was added to tournament totals or results');
  ok(await st(page, () => S.setup.lineup.every(Boolean)), 'discard: your lineup is still there to start again');

  /* ---- before kickoff: only the cancel option ---- */
  await page.click('[data-act=start]');
  await page.click('[data-act=endgame]');
  const o2 = await page.$$eval('.sheet [data-act=sheet]', e => e.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
  ok(o2.length === 1 && /Cancel the game/.test(o2[0]), 'before kickoff there is nothing to keep, so only "Cancel the game" is offered');
  await page.locator('.sheet [data-act=sheet]').first().click();
  ok(await st(page, () => S.game === null), 'it cancels');

  /* ---- paused and at halftime ---- */
  await page.click('[data-act=start]'); await page.click('[data-act=clock]');
  await page.clock.runFor(4 * 60000);
  await page.click('[data-act=pause]');
  await page.click('[data-act=endgame]'); await item(page, 'keep the stats').click();
  ok(await st(page, () => S.game.status === 'final' && Math.round(S.game.p.Liam.played / 1000) === 240), 'ending while paused keeps exactly the time played (4:00)');
  await page.click('[data-act=newgame]');
  await page.click('[data-act=start]'); await page.click('[data-act=clock]');
  await page.clock.runFor(22 * 60000);
  await page.click('[data-act=endhalf]'); await page.click('[data-act=endhalf]');
  ok(await st(page, () => S.game.status === 'ready' && S.game.period === 2), 'at halftime');
  await page.click('[data-act=endgame]'); await item(page, 'keep the stats').click();
  ok(await st(page, () => S.game.status === 'final' && Math.round(S.game.prevMs / 1000) === 22 * 60), 'ending at halftime keeps the first half (22:00)');
  ok(page.errs.length === 0, 'no JS errors ' + page.errs.join('|'));
  await ctx.close();

  /* ---- watchers are told ---- */
  ({ ctx, page } = await boot(browser, { share: true }));
  await page.click('[data-act=shstart]'); await page.waitForFunction(() => SH.lastPub > 0, null, { timeout: 8000 });
  const link = (await page.$$eval('.linkbox', e => e.map(x => x.value)))[0];
  const wctx = await browser.newContext({ viewport: { width: 412, height: 915 } }); const wp = await wctx.newPage();
  wp.errs = []; wp.on('pageerror', e => wp.errs.push(e.message));
  await wp.goto(link);
  await page.click('[data-act=start]'); await page.click('[data-act=clock]');
  await wp.waitForSelector('.pitch .disc', { timeout: 8000 });
  await page.click('[data-act=endgame]'); await item(page, 'keep the stats').click();
  await wp.waitForFunction(() => /Full time/.test(document.body.textContent), null, { timeout: 8000 });
  ok(true, 'ending and keeping shows "Full time" to watchers');
  await page.click('[data-act=newgame]');
  await page.click('[data-act=start]'); await page.click('[data-act=clock]');
  await wp.waitForFunction(() => /Running/.test(document.body.textContent), null, { timeout: 8000 });
  await page.click('[data-act=endgame]'); await item(page, 'discard').click();
  await wp.waitForFunction(() => /No game is running/.test(document.body.textContent), null, { timeout: 8000 });
  ok(true, 'cancelling tells watchers there is no game running');
  ok(page.errs.length === 0 && wp.errs.length === 0, 'no JS errors (sharing) ' + page.errs.concat(wp.errs).join('|'));
  await wctx.close(); await ctx.close();
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
