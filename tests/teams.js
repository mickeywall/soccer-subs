const { chromium } = require('playwright');
const APP = 'http://localhost:8123';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const item = (page, text) => page.locator('.sheet [data-act=sheet]', { hasText: text }).first();
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  page.on('dialog', d => d.accept(d.type() === 'prompt' ? 'Zed' : undefined));
  await page.goto(APP + '/index.html');
  await page.evaluate(() => { localStorage.clear(); });
  await page.reload();
  const A = ['Liam','Noah','Mason','Ethan','Lucas','Jack','Owen','Eli','Max','Sam'];
  await page.fill('#addText', A.join(',')); await page.click('[data-act=add]');
  ok(await page.locator('.rrow').count() === 10, '10 players added with no teams, as before');
  ok(!(await page.$('.tchips')), 'no team chips until you set up teams');
  // first team keeps everybody
  await page.click('[data-act=teamadd]');
  ok(await page.locator('.tchips .btn').count() === 2, 'one team chip plus + Team');
  ok(await page.locator('.rrow').count() === 10, 'first team has the existing 10');
  await page.fill('#teamName', 'Blue'); 
  ok((await page.evaluate(() => TEAM().name)) === 'Blue', 'rename works');
  // give Blue some minutes
  await page.evaluate(() => { S.roster[0].tot = 600000; S.games = 1; S.results = [{ us: 2, them: 1 }]; persist(); render(); });
  // second team starts empty
  await page.click('[data-act=teamadd]');
  ok(await page.locator('.rrow').count() === 0, 'second team starts empty');
  ok(await page.evaluate(() => S.roster.every(r => !r.here)), 'nobody from Blue is here for the new team');
  ok(await page.evaluate(() => S.games === 0 && S.results.length === 0 && S.roster[0].tot === 0), 'new team has its own totals and results');
  await page.fill('#teamName', 'White');
  await page.fill('#addText', 'Zane, Yuri'); await page.click('[data-act=add]');
  ok(await page.locator('.rrow').count() === 2, 'new kids join White');
  ok(await page.evaluate(() => TEAM().ids.length === 2 && S.roster.length === 12), 'pool has 12, White has 2');
  // borrow Liam
  await page.click('[data-act=borrow]');
  ok(await page.locator('.sheet [data-act=sheet]').count() === 10, 'borrow lists the 10 Blue kids');
  await item(page, 'Liam').click();
  ok(await page.locator('.rrow', { hasText: 'Liam' }).locator('.gtag').count() === 1, 'Liam shows as a guest');
  ok(await page.evaluate(() => !TEAM().ids.includes(S.roster[0].id) && S.roster[0].here), 'guest is here but not on the team');
  // make permanent via name tap
  await page.click('.rrow:has-text("Liam") .rn');
  await item(page, 'White').click();
  ok(await page.locator('.sheet').count() === 1, 'sheet stays open to toggle more teams');
  ok(await page.evaluate(() => TEAM().ids.includes(S.roster[0].id)), 'Liam added to White for good');
  ok(await page.locator('.rrow', { hasText: 'Liam' }).locator('.gtag').count() === 0, 'no guest tag now');
  await page.click('.sheet [data-act=sheetclose]:last-child').catch(()=>{});
  await page.evaluate(() => { ui.sheet = null; render(); });
  // minutes for White
  await page.evaluate(() => { S.roster[0].tot = 120000; S.games = 3; persist(); render(); });
  // switch back to Blue
  await page.click('.tchips .btn:has-text("Blue")');
  ok(await page.locator('.rrow').count() === 10, 'Blue shows its 10 (Zane/Yuri gone)');
  ok(await page.evaluate(() => S.roster[0].tot === 600000 && S.games === 1 && S.results.length === 1), 'Blue totals and results came back');
  ok(await page.evaluate(() => S.roster[0].here && !S.roster[10].here), 'only Blue kids are here');
  await page.click('.tchips .btn:has-text("White")');
  ok(await page.evaluate(() => S.roster[0].tot === 120000 && S.games === 3), 'White totals came back');
  // remove from team keeps pool
  await page.click('.rrow:has-text("Yuri") [data-act=del]');
  ok(await page.evaluate(() => S.roster.length === 12 && TEAM().ids.length === 2), 'removing from a team keeps the player in the pool');
  // goalies per team
  await page.evaluate(() => { S.setup.gks = [S.roster[0].id]; TEAM().gks = [S.roster[0].id]; });
  // persists
  await page.reload();
  ok(await page.evaluate(() => S.teams.length === 2 && S.team === S.teams[1].id), 'teams survive a reload');
  // game works with a guest
  await page.click('.rrow:has-text("Zane") .chk'); // ensure toggles fine
  await page.click('.rrow:has-text("Zane") .chk');
  const needed = await page.evaluate(() => S.cfg.onField);
  await page.fill('#addText', 'A1,A2,A3,A4,A5'); await page.click('[data-act=add]');
  await page.click('[data-act=start]');
  ok(await page.$('[data-act=clock]') !== null, 'game starts for the team');
  // delete team
  await page.click('[data-act=endgame]'); 
  await page.locator('.sheet [data-act=sheet]', { hasText: 'Cancel the game' }).click().catch(()=>{});
  await page.waitForTimeout(200);
  await page.click('[data-act=teamedit]');
  await page.click('[data-act=teamdel]'); await page.click('[data-act=teamdel]');
  ok(await page.evaluate(() => S.teams.length === 1 && S.team === S.teams[0].id && S.roster.length >= 12), 'deleting a team switches to the other and keeps players');
  ok(errs.length === 0, 'no page errors ' + errs.join('|'));
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASS');
})();
