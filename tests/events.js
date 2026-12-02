const { chromium } = require('playwright');
const OUT = process.argv[2];
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const names = ['Liam', 'Noah', 'Mason', 'Ethan', 'Lucas', 'Jack', 'Owen', 'Eli', 'Max', 'Sam'];
const sheet = (page, text) => page.locator('.sheet [data-act=sheet]', { hasText: text }).first().click();
const score = page => page.$eval('.score .sv', e => e.textContent.replace(/[^0-9–]/g, ''));
const txt = (page, sel) => page.$eval(sel, e => e.textContent);

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.clock.install({ time: new Date('2026-11-08T10:00:00') });
  await page.goto('http://localhost:8123/index.html');
  await page.evaluate(nm => { S.roster = nm.map(x => ({ id: x, name: x, here: true, tot: 0 })); S.cfg.subsPerHalf = 1; save(); render(); }, names);
  await page.click('[data-act=start]');
  await page.click('[data-act=clock]');
  ok((await score(page)) === '0–0', 'score starts 0–0');
  ok((await txt(page, '.msc')) === '0–0', 'score also shows in the sticky clock bar');

  // goal via the score bar
  await page.clock.runFor(6 * 60000 + 10000);
  await page.click('[data-act=ourgoal]');
  ok((await page.$eval('.sheet h3', e => e.textContent)) === 'Who scored?', 'We scored opens a scorer list');
  await sheet(page, 'Owen');
  ok((await score(page)) === '1–0', 'score is 1–0');
  const dev = await txt(page, '.disc[data-id=Owen] .dev');
  ok(dev.trim() === '⚽ 7′', 'Owen shows a ball and the minute: "' + dev.trim() + '"');
  await page.screenshot({ path: OUT + '/e-goal.png' });

  // goal via tapping the player
  await page.clock.runFor(5 * 60000);
  await page.click('.disc[data-id=Owen]');
  await sheet(page, 'Scored a goal');
  const dev2 = await txt(page, '.disc[data-id=Owen] .dev');
  ok(dev2.replace(/\s+/g, '') === '⚽7′⚽12′', 'second goal adds to the same player: "' + dev2.trim() + '"');

  // cards
  await page.click('.disc[data-id=Jack]');
  await sheet(page, 'Yellow card');
  await page.click('.disc[data-id=Jack]');
  await sheet(page, 'Yellow card');
  ok((await txt(page, '.disc[data-id=Jack] .dev')).trim() === '🟨🟨', 'two yellows show two yellow cards');
  await page.click('.disc[data-id=Lucas]');
  await sheet(page, 'Red card');
  await sheet(page, 'Yes, show the red card');
  ok(await page.evaluate(() => S.game.p.Lucas.out === true && S.game.bench.includes('Lucas') && !S.game.field.includes('Lucas')), 'red card forces the player off and marks them unavailable');
  ok(!(await page.$('.disc[data-id=Lucas]')) && (await page.$$('.disc.down')).length === 1, 'his position is left empty (a man down)');
  ok(!(await page.evaluate(() => rankLists(S.game).ons.includes('Lucas'))), 'and is never offered as someone to bring on');
  ok((await txt(page, '.pl[data-id=Lucas]')).includes('🟥') && (await txt(page, '.pl[data-id=Lucas]')).includes('OUT'), 'bench shows 🟥 and OUT');
  if (await page.$('[data-act=clearq]')) await page.click('[data-act=clearq]');

  // opponent goal and undo
  await page.click('[data-act=oppgoal]');
  ok((await score(page)) === '2–1', 'Them +1 makes it 2–1');
  await page.click('[data-act=undogoal]');
  ok((await score(page)) === '2–0', 'Undo last goal removes their goal');
  await page.click('[data-act=undogoal]');
  ok((await score(page)) === '1–0', 'Undo again removes our latest goal (the 12′ one)');
  ok((await txt(page, '.disc[data-id=Owen] .dev')).trim() === '⚽ 7′', 'and its ball disappears from Owen');
  // remove via player sheet
  await page.click('.disc[data-id=Owen]');
  await sheet(page, 'Remove ⚽ 7′');
  ok((await score(page)) === '0–0' && !(await page.$('.disc[data-id=Owen] .dev')), 'Remove from the player sheet deletes that goal');
  // put one back for the rest of the test
  await page.click('.disc[data-id=Owen]'); await sheet(page, 'Scored a goal');

  // stoppage time in the 1st half: 22:40 -> 22+1'
  await page.clock.runFor(22 * 60000 + 40000 - (await page.evaluate(() => clockMs())));
  await page.click('[data-act=ourgoal]'); await sheet(page, 'Own goal or not sure');
  const evs = await page.evaluate(() => S.game.events.map(e => e.type + ':' + (e.id || '-') + ':' + e.half + ':' + evMinute(e)));
  console.log('   events so far:', evs.join(' | '));
  ok(evs.includes('goal:-:1:22+1′'), 'stoppage-time goal in the 1st half reads 22+1′');

  // 2nd half minutes: 3:10 into it = 26'
  await page.click('[data-act=endhalf]'); await page.click('[data-act=endhalf]');
  await page.click('[data-act=clock]');
  await page.clock.runFor(3 * 60000 + 10000);
  const who = await page.evaluate(() => S.game.field[3]);
  await page.click('.disc[data-id="' + who + '"]'); await sheet(page, 'Scored a goal');
  ok((await txt(page, '.disc[data-id="' + who + '"] .dev')).trim() === '⚽ 26′', '2nd-half goal by ' + who + ' at 3:10 reads 26′ (22 + 4)');

  // lock screen and reload keep the score
  await page.click('[data-act=lock]');
  ok((await txt(page, '.lscore')) === 'US 3 – 0 THEM', 'lock screen shows the score');
  await page.reload();
  ok((await score(page)) === '3–0', 'score survives a reload');
  ok((await page.$$eval('.dev', e => e.length)) >= 3, 'badges survive a reload');

  // full time
  await page.evaluate(() => { ui.locked = false; render(); });
  await page.click('[data-act=endhalf]'); await page.click('[data-act=endhalf]');
  const sum = await txt(page, 'body');
  ok(/Final score/.test(sum) && /US\s*3\s*–\s*0\s*THEM/.test(sum), 'full time shows the final score');
  ok(sum.includes('Owen') && sum.includes(who) && sum.includes('⚽ 26′'), 'scorers listed with minutes');
  ok(sum.includes('Jack') && sum.includes('🟨') && sum.includes('Lucas') && sum.includes('🟥'), 'cards listed');
  ok((await page.evaluate(() => JSON.stringify(S.results))) === '[{"us":3,"them":0}]', 'result is saved for the tournament');
  await page.screenshot({ path: OUT + '/e-summary.png', fullPage: true });
  ok(errs.length === 0, 'no JS errors ' + errs.join('|'));
  await ctx.close(); await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
