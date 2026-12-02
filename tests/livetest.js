const { chromium } = require('playwright');
const OUT = process.argv[2];
const APP = 'http://localhost:8123', RELAY = 'http://localhost:8124';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const names = ['Liam', 'Noah', 'Mason', 'Ethan', 'Lucas', 'Jack', 'Owen', 'Eli', 'Max', 'Sam'];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const item = (page, text) => page.locator('.sheet [data-act=sheet]', { hasText: text }).first();
const dump = async topic => (await fetch(RELAY + '/__dump/' + topic)).json();
const mode = m => fetch(RELAY + '/__mode/' + m, { method: 'POST' });

(async () => {
  const browser = await chromium.launch();
  const errs = [];
  const open = async (url, wait = 'load') => {
    const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    page.on('pageerror', e => errs.push(url.slice(0, 40) + ' ' + e.message));
    await page.goto(url, { waitUntil: wait });
    return { ctx, page };
  };

  /* ---------- the coach starts sharing ---------- */
  const coach = await open(APP + '/index.html'); const cp = coach.page;
  await cp.evaluate(([nm, relay]) => { S.roster = nm.map(x => ({ id: x, name: x, here: true, tot: 0 })); S.share.relay = relay; SH.minGap = 150; S.share.team = 'Tigers'; S.share.opp = 'Hawks'; persist(); render(); }, [names, RELAY]);
  ok((await cp.$$('[data-act=shstart]')).length === 1, 'setup shows a Live sharing card with Start sharing');
  await cp.click('[data-act=shstart]');
  await cp.waitForFunction(() => SH.lastPub > 0, null, { timeout: 8000 });
  const links = await cp.$$eval('.linkbox', e => e.map(x => x.value));
  ok(links.length === 2 && /watch\.html#w=[\w.-]+&r=/.test(links[0]) && /watch\.html#s=[\w.-]+&r=/.test(links[1]), 'two links are made: watch and scorer');
  ok(links[1].includes(links[0].split('#w=')[1].split('&r=')[0]) && links[1].length > links[0].length, 'the scorer link is the watch link plus the scorer key');
  const sid = await cp.evaluate(() => S.share.id);
  let msgs = await dump('sl-' + sid + '-s');
  ok(msgs.length >= 1 && msgs[0].message.startsWith('ss1'), 'the relay holds an encrypted state message (' + msgs.length + ')');
  ok(!/Liam|Tigers|Hawks/.test(JSON.stringify(msgs)), 'the relay copy contains no names or team names');
  ok(msgs[0].message.length < 4000, 'message size ' + msgs[0].message.length + ' bytes is within the relay limit');
  await cp.screenshot({ path: OUT + '/s-setup.png', fullPage: true });

  /* ---------- a parent watches ---------- */
  const w1 = await open(links[0]); const wp = w1.page;
  await wp.waitForSelector('.empty-msg');
  ok((await wp.$eval('.empty-msg', e => e.textContent)).includes('No game is running'), 'watcher sees "no game yet" before kickoff');
  await cp.click('[data-act=start]');
  await cp.click('[data-act=clock]');
  await wp.waitForSelector('.pitch .disc', { timeout: 8000 });
  const coachField = await cp.evaluate(() => S.game.field.map(id => nm(id)));
  const viewField = await wp.$$eval('.disc .dn', e => e.map(x => x.textContent));
  ok(JSON.stringify(coachField) === JSON.stringify(viewField), 'watcher sees the same 7 players in the same positions: ' + viewField.join(', '));
  ok((await wp.$$eval('.disc .dpos', e => e.map(x => x.textContent))).join(' ') === 'GK LB RB LM CM RM ST', 'with the position labels');
  ok(/Tigers/.test(await wp.$eval('.board', e => e.textContent)) && /Hawks/.test(await wp.$eval('.board', e => e.textContent)), 'and the team names');
  const bodyText = await wp.$eval('body', e => e.textContent);
  ok(!/played|\d\d:\d\d\s*played/i.test(bodyText), 'no minutes-played anywhere on the watch page');
  ok(!(await wp.$('[data-act=we]')) && !(await wp.$('button:not([data-act])')), 'the watch page has no score or edit buttons');
  await sleep(2500);
  const clk = await wp.$eval('#clk', e => e.textContent);
  ok(/^00:0[2-9]|^00:1\d$/.test(clk), 'the watcher clock is running on its own: ' + clk);
  await wp.screenshot({ path: OUT + '/s-watch.png', fullPage: true });

  /* ---------- score, sub, card appear for the watcher ---------- */
  await cp.click('[data-act=ourgoal]'); await item(cp, 'Owen').click();
  await wp.waitForFunction(() => document.querySelector('.board .num').textContent === '1', null, { timeout: 8000 });
  ok(/Owen scored/.test(await wp.$eval('.log', e => e.textContent)), 'goal shows on the watch page with the scorer');
  await cp.click('.disc[data-id=Owen]'); await item(cp, 'Sub off…').click(); await cp.locator('.sheet [data-act=sheet]').first().click();
  await cp.click('[data-act=on][data-i="0"]');
  await wp.waitForFunction(n => ![...document.querySelectorAll('.disc .dn')].some(x => x.textContent === n), 'Owen', { timeout: 8000 });
  const cf2 = await cp.evaluate(() => S.game.field.map(id => nm(id)));
  ok(JSON.stringify(cf2) === JSON.stringify(await wp.$$eval('.disc .dn', e => e.map(x => x.textContent))), 'a sub updates the watcher pitch: ' + cf2.join(', '));
  const subRow = await wp.waitForFunction(() => [...document.querySelectorAll('.log li')].find(li => li.textContent.includes('▼') && li.textContent.includes('▲')) && [...document.querySelectorAll('.log li')].find(li => li.textContent.includes('▼') && li.textContent.includes('▲')).textContent.replace(/\s+/g, ' ').trim(), null, { timeout: 8000 }).then(h => h.jsonValue()).catch(() => '');
  ok(/▼ Owen ▲ Eli/.test(subRow), 'the sub shows in the watcher log with a red down arrow and a green up arrow: "' + subRow + '"');
  const arrows = await wp.$eval('.log .aoff', e => getComputedStyle(e).color) + ' ' + await wp.$eval('.log .aon', e => getComputedStyle(e).color);
  ok(/rgb\(2\d\d|rgb\(1[5-9]\d|rgb\(2/.test(arrows.split(' rgb')[0]) && !(await wp.$('[data-act=we]')), 'arrows are coloured (' + arrows + ') and the page still has no sub or score buttons');
  const hasMinutes = /played/i.test(await wp.$eval('body', e => e.textContent));
  ok(!hasMinutes, 'still no minutes-played on the watch page');
  await cp.click('.disc[data-id=Mason]'); await item(cp, 'Red card').click(); await item(cp, 'Yes, show the red card').click();
  await wp.waitForSelector('.disc.empty', { timeout: 8000 });
  ok((await wp.$eval('.board', e => e.textContent)).includes('1 DOWN') && (await wp.$$eval('.log li', e => e.some(x => x.textContent.includes('Mason red card')))), 'a red card shows as a man down plus a log line');

  /* ---------- an attacker with the watch link tries to forge things ---------- */
  const seqBefore = await wp.evaluate(() => lastSeq);
  await wp.evaluate(async () => {
    const att = await Share.newSession();                                    // the attacker's own keys
    const fake = await Share.sealState({ kv: link.kv, priv: att.priv }, { v: 1, t: Date.now(), seq: 999999, team: 'HACKED', opp: 'X', half: 22, game: null });
    await Share.Relay.publish(link.relay, T.state, fake);
    await Share.Relay.publish(link.relay, T.state, 'ss1z.AAAA.BBBB.CCCC');   // garbage
    await Share.Relay.publish(link.relay, T.state, JSON.stringify({ seq: 5000000, team: 'HACKED' }));
  });
  await sleep(1500);
  ok((await wp.evaluate(() => lastSeq)) === seqBefore && !/HACKED/.test(await wp.$eval('body', e => e.textContent)), 'forged, garbled and unsigned state messages are ignored by the watcher');
  await wp.evaluate(async () => {
    const wrongKs = Share.b64.enc(crypto.getRandomValues(new Uint8Array(32)));
    await Share.Relay.publish(link.relay, T.inbox, await Share.sealNote({ kv: link.kv, ks: wrongKs }, { cid: 'forged1', kind: 'goal', who: 'Liam', half: 1, c: 5000, from: 'Hacker' }));
  });
  await sleep(1500);
  ok((await cp.evaluate(() => (S.game.inbox || []).length)) === 0 && (await cp.$$('.inbox')).length === 0, 'a score suggestion made without the scorer key never reaches the coach');

  /* ---------- the scorer ---------- */
  const sc = await open(links[1]); const sp = sc.page;       // opened right after the attacker posted junk as the newest message
  await sp.waitForSelector('.disc', { timeout: 8000 });
  ok(true, 'a viewer joining after junk was posted still finds the last genuine update');
  ok(!!(await sp.$('[data-act=we]')), 'the scorer link has the score buttons');
  await sp.fill('#nm', 'Sam\'s dad');
  await sp.click('[data-act=we]');
  await sp.locator('.sheet [data-act=pick]', { hasText: 'Liam' }).click();
  await cp.waitForSelector('.inbox', { timeout: 8000 });
  const sug = await cp.$eval('.inbox', e => e.textContent.replace(/\s+/g, ' '));
  ok(/Sam's dad/.test(sug) && /Liam/.test(sug) && /scored/.test(sug), 'the coach sees the suggestion: "' + sug.slice(0, 70) + '…"');
  ok((await cp.evaluate(() => scoreOf(S.game).us)) === 1, 'the score has NOT changed yet');
  await cp.screenshot({ path: OUT + '/s-inbox.png' });
  const noteText = (await dump('sl-' + sid + '-i')).slice(-1)[0].message;
  await cp.click('[data-act=inaccept][data-i="0"]');
  ok((await cp.evaluate(() => scoreOf(S.game).us)) === 2 && !(await cp.$('.inbox')), 'Accept adds the goal (2–0) and clears the suggestion');
  const ev = await cp.evaluate(() => S.game.events.filter(e => e.type === 'goal').slice(-1)[0]);
  ok(ev.id === 'Liam' && ev.c > 0, 'the goal is credited to Liam at the minute the scorer saw (' + Math.round(ev.c / 1000) + ' s)');
  await wp.waitForFunction(() => document.querySelector('.board .num').textContent === '2', null, { timeout: 8000 });
  ok(true, 'and the watcher sees 2–0');
  await sp.waitForFunction(() => /Sent/.test(document.querySelector('[role=status]').textContent), null, { timeout: 3000 });
  await sleep(1600);
  await sp.click('[data-act=they]');
  await cp.waitForSelector('.inbox', { timeout: 8000 });
  await cp.click('[data-act=inreject][data-i="0"]');
  ok((await cp.evaluate(() => scoreOf(S.game).them)) === 0 && !(await cp.$('.inbox')), 'Reject leaves the score alone');
  await sp.evaluate(async noteText2 => { await Share.Relay.publish(link.relay, T.inbox, noteText2); }, noteText);   // replay an old accepted note
  await sleep(1500);
  ok(!(await cp.$('.inbox')) && (await cp.evaluate(() => scoreOf(S.game).us)) === 2, 'replaying an old suggestion does nothing');

  /* ---------- late viewer, relay trouble, size ---------- */
  const w2 = await open(links[0]);
  await w2.page.waitForSelector('.pitch .disc', { timeout: 5000 });
  ok((await w2.page.$eval('.board .num', e => e.textContent)) === '2', 'a viewer who opens the link late gets the current game straight away');
  await w2.ctx.close();

  await mode('down');
  await cp.click('[data-act=oppgoal]');
  ok((await cp.evaluate(() => scoreOf(S.game).them)) === 1, 'with the relay down the coach can still score');
  await cp.waitForFunction(() => SH.err === 'offline', null, { timeout: 8000 });
  ok(/No connection/.test(await cp.evaluate(() => shareStatusText())), 'the app says the relay is unreachable and keeps working');
  await mode('limit');
  await cp.evaluate(() => { SH.force = true; shareFlush(); });
  await mode('up');
  await cp.evaluate(() => { SH.force = true; shareFlush(); });
  await wp.waitForFunction(() => document.querySelectorAll('.board .num')[1].textContent === '1', null, { timeout: 8000 });
  ok(await cp.evaluate(() => SH.err === ''), 'when the relay is back the watcher catches up (they have 1)');
  await mode('limit');
  await cp.click('[data-act=oppgoal]');
  await cp.waitForFunction(() => SH.err === 'limit', null, { timeout: 8000 });
  ok(/limiting/.test(await cp.evaluate(() => shareStatusText())), 'a 429 from the relay is reported as a limit, not a crash');
  await mode('up');
  await cp.evaluate(() => { SH.force = true; shareFlush(); });
  await cp.waitForFunction(() => SH.err === '', null, { timeout: 8000 });

  const big = await cp.evaluate(async () => {
    const g = S.game; const keep = g.events.slice();
    for (let i = 0; i < 40; i++) g.events.push({ type: i % 3 ? 'goal' : 'yellow', id: ['Noah', 'Mason', 'Ethan', 'Lucas'][i % 4], half: i < 20 ? 1 : 2, c: 1000 * 60 * (i % 22), n: 900 + i });
    const t = await Share.sealState(S.share, shareSnapshot()); g.events = keep; return t.length;
  });
  ok(big < 3800, 'even with 40+ goals and cards the message is ' + big + ' bytes (limit about 4000)');

  /* ---------- stop sharing, new links ---------- */
  await cp.evaluate(async () => { await shareStop(); render(); });
  await wp.waitForFunction(() => /stopped sharing/.test(document.body.textContent), null, { timeout: 8000 });
  ok(true, 'stopping tells watchers the coach has stopped sharing');
  ok(!(await cp.evaluate(() => shareOn())), 'and the coach app is no longer publishing');
  ok(errs.length === 0, 'no JS errors on any page ' + errs.join(' | '));
  await Promise.all([coach.ctx.close(), w1.ctx.close(), sc.ctx.close()]);

  /* ---------- new links through the real buttons (setup screen) ---------- */
  const c2 = await open(APP + '/index.html'); const p2 = c2.page;
  await p2.evaluate(([nm, relay]) => { S.roster = nm.map(x => ({ id: x, name: x, here: true, tot: 0 })); S.share.relay = relay; SH.minGap = 150; persist(); render(); }, [names, RELAY]);
  await p2.click('[data-act=shstart]'); await p2.waitForFunction(() => SH.lastPub > 0, null, { timeout: 8000 });
  const old = (await p2.$$eval('.linkbox', e => e.map(x => x.value)))[0];
  const oldView = await open(old); await oldView.page.waitForSelector('.empty-msg');
  await p2.click('[data-act=shnew]');
  ok((await p2.$eval('[data-act=shnew]', e => e.textContent)).startsWith('Tap again'), 'Make new links asks for a second tap');
  await p2.click('[data-act=shnew]');
  await p2.waitForFunction(o => { const l = document.querySelector('.linkbox'); return l && l.value !== o; }, old, { timeout: 8000 });
  const fresh = (await p2.$$eval('.linkbox', e => e.map(x => x.value)))[0];
  ok(fresh !== old, 'new links are different');
  await oldView.page.waitForFunction(() => /stopped sharing/.test(document.body.textContent), null, { timeout: 8000 });
  ok(true, 'the old watch page is told sharing stopped');
  await p2.waitForFunction(() => SH.lastPub > 0 && SH.err === '', null, { timeout: 8000 });
  const newView = await open(fresh); await newView.page.waitForSelector('.empty-msg', { timeout: 8000 });
  ok(!/stopped/.test(await newView.page.$eval('.empty-msg', e => e.textContent)), 'the new link works');
  ok(errs.length === 0, 'no JS errors (second run) ' + errs.join(' | '));
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
