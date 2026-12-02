const { chromium } = require('playwright');
const OUT = process.argv[2];
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const names = ['Liam', 'Noah', 'Mason', 'Ethan', 'Lucas', 'Jack', 'Owen', 'Eli', 'Max', 'Sam'];
const sheet = (page, text) => page.locator('.sheet [data-act=sheet]', { hasText: text }).first().click();
const rgb = async (page, sel) => page.$eval(sel, e => getComputedStyle(e).color.match(/\d+/g).slice(0, 3).map(Number));

(async () => {
  const browser = await chromium.launch();
  for (const scheme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, colorScheme: scheme });
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', e => errs.push(e.message));
    await page.clock.install({ time: new Date('2026-11-08T10:00:00') });
    await page.goto('http://localhost:8123/index.html');
    await page.evaluate(nm => { S.roster = nm.map(x => ({ id: x, name: x, here: true, tot: 0 })); S.cfg.subsPerHalf = 1; save(); render(); }, names);
    await page.click('[data-act=start]');
    await page.click('[data-act=clock]');
    await page.clock.runFor(4 * 60000);

    // queue one sub by tapping: Owen (ST) comes off, bench kid goes on
    await page.click('.disc[data-id=Owen]');
    await page.locator('.sheet [data-act=sheet]', { hasText: 'Sub off…' }).first().click();
    await page.locator('.sheet [data-act=sheet]').first().click();
    const q = await page.evaluate(() => S.game.queue[0]);
    ok(q.off === 'Owen', '[' + scheme + '] Owen is the one coming off');

    // dock row: red down arrow by Owen first, green up arrow by the incoming kid
    const row = await page.$eval('.dock .qn', e => ({ text: e.textContent, kids: [...e.querySelectorAll('.sw')].map(x => ({ arrow: x.querySelector('.aoff,.aon').className, name: x.querySelector('b').textContent })) }));
    ok(row.kids.length === 2 && row.kids[0].arrow === 'aoff' && row.kids[0].name === 'Owen' && row.kids[1].arrow === 'aon' && row.kids[1].name === q.on, '[' + scheme + '] dock row: ▼ Owen (off) then ▲ ' + q.on + ' (on): "' + row.text + '"');
    ok(!/→/.test(row.text), 'no ambiguous arrow in the dock row');
    const red = await rgb(page, '.dock .aoff'), green = await rgb(page, '.dock .aon');
    ok(red[0] > 180 && red[0] > red[1] + 60 && red[0] > red[2] + 60, '[' + scheme + '] down arrow is red: rgb(' + red + ')');
    ok(green[1] > 120 && green[1] > green[0] + 40 && green[1] > green[2] + 20, '[' + scheme + '] up arrow is green: rgb(' + green + ')');

    // pitch disc
    const disc = await page.$eval('.disc[data-id=Owen]', e => ({ pos: e.querySelector('.dpos').textContent, off: !!e.querySelector('.dpos .aoff'), dq: e.querySelector('.dq').textContent.trim(), on: !!e.querySelector('.dq .aon') }));
    ok(disc.off && disc.on && disc.dq === '▲ ' + q.on, '[' + scheme + '] pitch: red ▼ on Owen and "' + disc.dq + '" under his name');
    ok(!!(await page.$('.pl.bench .tag.in')) && (await page.$eval('.pl.bench .tag.in', e => e.textContent)).startsWith('▲'), 'bench chip of the waiting kid starts with ▲');
    if (scheme === 'light') await page.screenshot({ path: OUT + '/a-dock.png' });

    // notification text
    const body = await page.evaluate(() => queueText(S.game));
    ok(body === '▼ Owen   ▲ ' + q.on, 'notification text: "' + body + '"');

    // suggestions panel
    await page.click('[data-act=clearq]');
    await page.clock.runFor(70000);
    const sug = await page.$$eval('#sugg .qrow .qn', e => e.map(x => [...x.querySelectorAll('.sw')].map(s => s.querySelector('.aoff,.aon').className).join(',')));
    ok(sug.length > 0 && sug.every(x => x === 'aoff,aon'), '[' + scheme + '] "Who is due" rows are ▼ off then ▲ on (' + sug.length + ' rows)');

    // do the sub, then goals and cards, and read the log
    await page.click('.disc[data-id=Owen]');
    await page.locator('.sheet [data-act=sheet]', { hasText: 'Sub off…' }).first().click();
    await page.locator('.sheet [data-act=sheet]').first().click();
    await page.clock.runFor(20000);
    await page.click('[data-act=on][data-i="0"]');
    await page.clock.runFor(30000);
    await page.click('[data-act=ourgoal]'); await sheet(page, 'Liam');
    await page.clock.runFor(60000);
    await page.click('.disc[data-id=Noah]'); await sheet(page, 'Yellow card');
    await page.clock.runFor(30000);
    await page.click('[data-act=oppgoal]');
    await page.clock.runFor(30000);
    await page.click('.disc[data-id=Mason]'); await sheet(page, 'Red card'); await sheet(page, 'Yes, show the red card');
    const log = await page.$$eval('.log li', e => e.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
    console.log('   log (newest first):'); log.forEach(l => console.log('     ' + l));
    ok(log.length === 5, '[' + scheme + '] log has 5 rows: 1 sub, 2 goals, 2 cards');
    ok(/🟥 Mason red card, sent off/.test(log[0]), 'newest row is the red card');
    ok(/⚽ Them scored 1–1/.test(log[1]), 'opponent goal shows the score after it');
    ok(/🟨 Noah yellow card/.test(log[2]), 'yellow card is in the log');
    ok(/⚽ Liam scored 1–0/.test(log[3]), 'our goal is in the log with the score');
    ok(/^\d+′ ▼ Owen ▲ \w+$/.test(log[4]), 'the sub reads "▼ Owen ▲ <kid>": ' + log[4]);
    const subRow = await page.$eval('.log li:last-child', e => [...e.querySelectorAll('.sw .aoff, .sw .aon')].map(x => x.className));
    ok(subRow.join() === 'aoff,aon', 'log row has the red arrow before the green one');
    if (scheme === 'light') await page.screenshot({ path: OUT + '/a-log.png', fullPage: true });

    // undo goal removes its row
    await page.click('[data-act=undogoal]');
    ok((await page.$$eval('.log li', e => e.length)) === 4 && !(await page.$$eval('.log li', e => e.some(x => x.textContent.includes('Them scored')))), 'Undo last goal removes the opponent goal row');

    // halftime sub and full time show the same log
    await page.clock.runFor(18 * 60000);
    await page.click('[data-act=endhalf]'); await page.click('[data-act=endhalf]');
    const ht = await page.$$eval('.log li', e => e.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
    ok(ht.some(l => l.startsWith('HT ') && l.includes('▼') && l.includes('▲')), '[' + scheme + '] halftime subs are logged as HT with arrows');
    await page.click('[data-act=clock]'); await page.clock.runFor(22 * 60000);
    await page.click('[data-act=endhalf]'); await page.click('[data-act=endhalf]');
    const sum = await page.$$eval('.log li', e => e.length);
    ok(sum >= 5, '[' + scheme + '] full-time screen shows the game log (' + sum + ' rows)');
    ok(errs.length === 0, '[' + scheme + '] no JS errors ' + errs.join('|'));
    await ctx.close();
  }
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
