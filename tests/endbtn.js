const { chromium } = require('playwright');
const OUT = process.argv[2];
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const names = ['Liam', 'Noah', 'Mason', 'Ethan', 'Lucas', 'Jack', 'Owen', 'Eli', 'Max', 'Sam'];
(async () => {
  const browser = await chromium.launch();
  for (const width of [412, 360]) {
    const ctx = await browser.newContext({ viewport: { width, height: 800 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', e => errs.push(e.message));
    await page.clock.install({ time: new Date('2026-11-08T10:00:00') });
    await page.goto('http://localhost:8123/index.html');
    await page.evaluate(nm => { S.roster = nm.map(x => ({ id: x, name: x, here: true, tot: 0 })); save(); render(); }, names);
    await page.click('[data-act=start]');
    ok(!(await page.$('[data-act=endhalf]')), '[' + width + '] before kickoff there is no End button, just Kick off');
    await page.click('[data-act=clock]');
    await page.clock.runFor(60000);
    const box = async sel => (await (await page.$(sel)).boundingBox());
    const pause = await box('.cbtns [data-act=pause]'), end = await box('.cbtns [data-act=endhalf]'), card = await box('.clock');
    ok(!!pause && !!end, '[' + width + '] Pause and End half are both in the clock bar from the start of the half');
    ok(Math.abs(pause.height - end.height) < 1 && end.height >= 58, '[' + width + '] End half is the same size as Pause: ' + Math.round(end.width) + 'x' + Math.round(end.height) + ' vs ' + Math.round(pause.width) + 'x' + Math.round(pause.height));
    ok(end.x + end.width <= card.x + card.width - 8 && pause.x > card.x, '[' + width + '] both fit inside the bar');
    const timeBox = await box('#clk');
    ok(timeBox.x + timeBox.width <= pause.x, '[' + width + '] the clock does not collide with the buttons');
    ok((await page.$eval('[data-act=endhalf]', e => e.textContent)) === 'End half', 'label says End half');
    ok(!(await page.$eval('[data-act=endhalf]', e => e.classList.contains('primary'))), 'End half is the quiet button during play (Pause is the green one)');
    if (width === 412) await page.screenshot({ path: OUT + '/b-play.png', clip: { x: 0, y: 0, width, height: 260 } });

    // end-half needs a second tap
    await page.click('[data-act=endhalf]');
    ok((await page.$eval('[data-act=endhalf]', e => e.textContent)) === 'Tap again', '[' + width + '] first tap asks to confirm');
    ok((await page.evaluate(() => S.game.period)) === 1, 'still the 1st half after one tap');
    await page.clock.runFor(4000);
    ok((await page.$eval('[data-act=endhalf]', e => e.textContent)) === 'End half', 'the confirm times out');

    // paused: both still there
    await page.click('[data-act=pause]');
    ok(!!(await page.$('[data-act=endhalf]')) && (await page.$eval('.cbtns [data-act=clock]', e => e.textContent)) === 'Resume', '[' + width + '] while paused you can Resume or End half');
    await page.click('[data-act=clock]');

    // 22:00 and beyond: clock keeps running, End half turns green, Pause still works
    await page.clock.runFor(21 * 60000);                      // now 22:00
    ok(await page.evaluate(() => S.game.halfAlerted), 'at 22:00 the end-of-half alert fires');
    ok(await page.evaluate(() => S.game.status === 'running'), 'the clock keeps running after 22:00');
    await page.clock.runFor(45000);
    const clk = await page.$eval('#clk', e => e.textContent), over = parseInt(clk.slice(3)) - 0;
    ok(/^22:\d\d$/.test(clk) && over > 0, 'clock shows stoppage time running: ' + clk);
    ok((await page.$eval('#next', e => e.textContent)).startsWith('+0:' + clk.slice(3) + ' over 22 minutes'), 'status line: "' + (await page.$eval('#next', e => e.textContent)).slice(0, 70) + '…"');
    ok(await page.$eval('[data-act=endhalf]', e => e.classList.contains('primary')), 'End half is now the green button');
    ok(!!(await page.$('[data-act=pause]')), 'Pause is still available during stoppage');
    if (width === 412) await page.screenshot({ path: OUT + '/b-over.png', clip: { x: 0, y: 0, width, height: 260 } });

    // played time includes the stoppage
    const playedBefore = await page.evaluate(() => Math.round(playedMs(S.game.field[0]) / 1000));
    const secs = 22 * 60 + parseInt(clk.slice(3));
    ok(playedBefore === secs, 'a player on the field has ' + clk + ' played (stoppage counts)');
    await page.click('[data-act=endhalf]'); await page.click('[data-act=endhalf]');
    const st = await page.evaluate(() => ({ period: S.game.period, status: S.game.status, prev: Math.round(S.game.prevMs / 1000), played: Math.round(playedMs(S.game.field[0]) / 1000) }));
    ok(st.period === 2 && st.status === 'ready' && st.prev === secs, 'half ends at the real time: ' + JSON.stringify(st));
    ok(!(await page.$('[data-act=endhalf]')), 'no End button at halftime, just Start 2nd half');
    await page.click('[data-act=clock]');
    await page.clock.runFor(22 * 60000 + 5000);
    ok((await page.$eval('[data-act=endhalf]', e => e.textContent)) === 'End game', '2nd half button reads End game');
    ok(errs.length === 0, '[' + width + '] no JS errors');
    await ctx.close();
  }
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
