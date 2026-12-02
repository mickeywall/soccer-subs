const { chromium } = require('playwright');
const OUT = process.argv[2];
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const names = ['Liam', 'Noah', 'Mason', 'Ethan', 'Lucas', 'Jack', 'Owen', 'Eli', 'Max', 'Sam', 'Leo', 'Ben'];
const clickSheet = async (page, label) => {
  const btn = page.locator('.sheet [data-act=sheet]', { hasText: label }).first();
  await btn.click();
};
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.clock.install({ time: new Date('2026-11-08T10:00:00') });
  await page.goto('http://localhost:8123/index.html');
  await page.evaluate(nm => { S.roster = nm.map(x => ({ id: x, name: x, here: true, tot: 0 })); save(); render(); }, names.slice(0, 10));

  // the pitch is in setup, 7 spots in the chosen formation
  const labels = await page.$$eval('[data-act=slot] .dpos', e => e.map(x => x.textContent));
  ok(JSON.stringify(labels) === JSON.stringify(['GK', 'LB', 'RB', 'LM', 'CM', 'RM', 'ST']), 'setup shows the formation pitch: ' + labels.join(' '));
  ok((await page.$$('[data-act=slot]:not(.empty)')).length === 7, 'auto-fill puts 7 kids on the pitch');
  ok((await page.$$('[data-act=bsel]')).length === 3, 'the other 3 are listed as not starting');
  await page.screenshot({ path: OUT + '/l-setup.png', fullPage: true });

  // tap a spot, choose a kid who is not starting
  const before = await page.evaluate(() => [...S.setup.lineup]);
  await page.click('[data-act=slot][data-i="6"]');                       // ST
  const title = await page.$eval('.sheet h3', e => e.textContent);
  ok(title.startsWith('ST'), 'tapping a spot opens a picker titled with the position (' + title + ')');
  await page.screenshot({ path: OUT + '/l-slot-sheet.png' });
  await clickSheet(page, 'Sam');
  let L = await page.evaluate(() => [...S.setup.lineup]);
  ok(L[6] === 'Sam' && !L.includes(before[6]) && new Set(L).size === 7, 'Sam now starts at ST and the old striker is out (' + before[6] + ')');
  ok(await page.evaluate(() => S.setup.edited === true), 'manual lineup is remembered');

  // switch two starters
  await page.click('[data-act=slot][data-i="1"]');
  await clickSheet(page, L[2]);                                          // switch with whoever is in slot 2
  const L2 = await page.evaluate(() => [...S.setup.lineup]);
  ok(L2[1] === L[2] && L2[2] === L[1], 'switching two starters swaps their positions');

  // a bench kid can be given a spot
  const bench = await page.$$eval('[data-act=bsel]', e => e.map(x => x.dataset.id));
  await page.click('[data-act=bsel][data-id="' + bench[0] + '"]');
  await clickSheet(page, 'CM');
  const L3 = await page.evaluate(() => [...S.setup.lineup]);
  ok(L3[4] === bench[0] && new Set(L3).size === 7, bench[0] + ' goes to CM from the not-starting list');

  // empty a spot -> cannot start
  await page.click('[data-act=slot][data-i="3"]');
  await clickSheet(page, 'Take');
  ok(await page.$eval('[data-act=start]', e => e.disabled), 'game cannot start with an empty spot');
  ok((await page.$eval('.hint.warn', e => e.textContent)).includes('6 of 7'), 'it says how many spots are filled');
  await page.screenshot({ path: OUT + '/l-empty.png', fullPage: false });
  await page.click('[data-act=slot][data-i="3"]');
  await page.locator('.sheet [data-act=sheet]').first().click();
  ok(!(await page.$eval('[data-act=start]', e => e.disabled)), 'filling it again enables Go to game screen');

  // roster changes keep the hand-made lineup
  const keep = await page.evaluate(() => [...S.setup.lineup]);
  const absent = await page.evaluate(() => S.roster.map(r => r.id).find(id => !S.setup.lineup.includes(id)));
  await page.click('[data-act=here][data-id="' + absent + '"]');
  ok(JSON.stringify(await page.evaluate(() => S.setup.lineup)) === JSON.stringify(keep), 'unticking a kid who is not starting keeps the lineup');
  const starter = keep[5];
  await page.click('[data-act=here][data-id="' + starter + '"]');
  const L4 = await page.evaluate(() => [...S.setup.lineup]);
  ok(L4[5] === '' && L4.filter((x, i) => i !== 5).every((x, i) => x === keep[i < 5 ? i : i + 1]), 'unticking a starter empties only that spot');
  await page.click('[data-act=here][data-id="' + starter + '"]');
  await page.click('[data-act=here][data-id="' + absent + '"]');

  // auto-fill resets
  await page.click('[data-act=auto]');
  ok(await page.evaluate(() => !S.setup.edited && S.setup.lineup.every(Boolean)), 'auto-fill refills every spot');

  // goalies: first goalie goes to GK; rotation starts with whoever is on the GK spot
  await page.click('[data-act=gk][data-id="Mason"]');
  await page.click('[data-act=gk][data-id="Eli"]');
  ok((await page.evaluate(() => S.setup.lineup[0])) === 'Mason', 'with goalies picked, the first goalie is auto-placed in the GK spot');
  await page.click('[data-act=slot][data-i="0"]');
  await clickSheet(page, 'Eli');                                         // Eli is already in the lineup? use switch or not-starting
  const gkNow = await page.evaluate(() => S.setup.lineup[0]);
  console.log('   GK spot now:', gkNow);
  const hint = await page.evaluate(() => [...document.querySelectorAll('.hint')].map(x => x.textContent).find(t => t.includes('starts in goal, then')) || '');
  ok(hint.includes(gkNow + ' starts in goal'), 'rotation text starts with the kid on the GK spot: "' + hint + '"');
  await page.screenshot({ path: OUT + '/l-goalies.png', fullPage: true });

  // start game: lineup order = pitch order; keeper protected
  await page.click('[data-act=start]');
  const g = await page.evaluate(() => ({ field: S.game.field, gk: S.game.gk, pool: S.game.gkPool, lineup: S.setup.lineup }));
  ok(JSON.stringify(g.field) === JSON.stringify(g.lineup), 'game starts with exactly the lineup you built, slot for slot');
  ok(g.gk === g.field[0] && g.pool[0] === g.field[0], 'GK-spot kid starts in goal and leads the rotation (' + g.pool.join('>') + ')');

  // no goalies picked -> positions only, no protection
  await page.click('[data-act=back]');
  await page.click('[data-act=gk][data-id="' + g.pool[0] + '"]');
  for (const id of g.pool.slice(1)) await page.click('[data-act=gk][data-id="' + id + '"]');
  await page.click('[data-act=start]');
  ok(await page.evaluate(() => S.game.gk === '' && S.game.gkPool.length === 0), 'no goalies picked: slot 0 is still labelled GK but nobody is protected');
  ok(errs.length === 0, 'no JS errors ' + errs.join('|'));
  await ctx.close();
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
