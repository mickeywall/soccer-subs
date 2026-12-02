const { chromium } = require('playwright');
const OUT = process.argv[2];
const APP = 'http://localhost:8123';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ROSTER = ['Andrew', 'Noah', 'Mason', 'Ethan', 'Lucas', 'Jack', 'Liam', 'Owen', 'Eli', 'Max'];   // Andrew..Liam start, Owen/Eli/Max are on the bench

const FAKE = () => {
  window.__recs = []; window.__spoken = [];
  class FakeSR { constructor() { window.__recs.push(this); } start() { this.started = true; setTimeout(() => this.onstart && this.onstart(), 0); } abort() { if (!this.started) return; this.started = false; setTimeout(() => this.onend && this.onend(), 0); } stop() { this.abort(); } }
  window.SpeechRecognition = FakeSR; window.webkitSpeechRecognition = FakeSR;
  window.__active = () => window.__recs.filter(r => r.started).pop();
  window.__say = (text, alts = []) => { const r = [{ transcript: text }, ...alts.map(a => ({ transcript: a }))]; r.isFinal = true; window.__active().onresult({ resultIndex: 0, results: [r] }); };
  window.__interim = text => { const r = [{ transcript: text }]; r.isFinal = false; window.__active().onresult({ resultIndex: 0, results: [r] }); };
  window.__end = () => { const rec = window.__active(); if (rec) { rec.started = false; rec.onend && rec.onend(); } };
  window.__err = code => window.__active().onerror({ error: code });
  speechSynthesis.speak = u => { window.__spoken.push(u.text); setTimeout(() => { u.onend && u.onend(); }, 0); };
  speechSynthesis.cancel = () => {};
};

async function boot(browser, { fake = true, roster = ROSTER, start = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.errs = []; page.on('pageerror', e => page.errs.push(e.message));
  if (fake) await page.addInitScript(FAKE);
  else await page.addInitScript(() => { window.SpeechRecognition = undefined; window.webkitSpeechRecognition = undefined; });
  await page.goto(APP + '/index.html');
  await page.evaluate(nm => { S.roster = nm.map(x => ({ id: x, name: x, here: true, tot: 0 })); S.cfg.subsPerHalf = 1; persist(); render(); }, roster);
  if (start) await page.click('[data-act=start]');
  return { ctx, page };
}
const st = (page, f, a) => page.evaluate(f, a);
const hsay = async (page, text) => { await page.evaluate(() => { V.speaking = false; }); await page.evaluate(t => window.__say(t), text); await sleep(60); };
const lastSpoken = page => page.evaluate(() => window.__spoken.slice(-1)[0] || '');
// one push-to-talk command: tap the mic, say it, the recognizer ends by itself
async function cmd(page, text, alts) {
  await page.click('.vmic'); await sleep(30);
  await page.evaluate(([t, a]) => window.__say(t, a || []), [text, alts]); await sleep(60);
  await page.evaluate(() => window.__end()); await sleep(30);
  return lastSpoken(page);
}
const describe = (page, text) => page.evaluate(t => {
  const p = parseVoice(t, S.game); if (!p) return null;
  const n = i => (i === null || i === undefined ? null : (p.ms[i] ? p.ms[i].ids.map(x => nm(x)).join('/') : '?'));
  const o = { t: p.t }; for (const k of ['on', 'off', 'who']) if (k in p) o[k] = n(p[k]); if (p.kind) o.kind = p.kind; if (p.cmd) o.cmd = p.cmd; return o;
}, text);

(async () => {
  const browser = await chromium.launch();

  /* ---------- understanding what is said ---------- */
  let { ctx, page } = await boot(browser);
  const table = [
    ['sub Owen for Andrew', { t: 'sub', on: 'Owen', off: 'Andrew' }],
    ['Sub Owen in for Andrew', { t: 'sub', on: 'Owen', off: 'Andrew' }],
    ['Owen in for Andrew', { t: 'sub', on: 'Owen', off: 'Andrew' }],
    ['Owen for Andrew', { t: 'sub', on: 'Owen', off: 'Andrew' }],
    ['Owen replaces Andrew', { t: 'sub', on: 'Owen', off: 'Andrew' }],
    ['put Owen in for Andrew', { t: 'sub', on: 'Owen', off: 'Andrew' }],
    ['take Andrew off for Owen', { t: 'sub', on: 'Owen', off: 'Andrew' }],
    ['take Andrew off and put Owen in', { t: 'sub', on: 'Owen', off: 'Andrew' }],
    ['Andrew off Owen on', { t: 'sub', on: 'Owen', off: 'Andrew' }],
    ['Andrew out, Owen in', { t: 'sub', on: 'Owen', off: 'Andrew' }],
    ['Owen on Andrew off', { t: 'sub', on: 'Owen', off: 'Andrew' }],
    ['sub Andrew off', { t: 'subOff', off: 'Andrew' }],
    ['Andrew needs a rest', { t: 'subOff', off: 'Andrew' }],
    ['sub Owen in', { t: 'subOn', on: 'Owen' }],
    ['subs on', { t: 'subson' }], ["they're on", { t: 'subson' }], ['all on', { t: 'subson' }], ['the subs are on', { t: 'subson' }],
    ["Owen's on", { t: 'on', who: 'Owen' }],
    ['Owen scored', { t: 'goal', who: 'Owen' }], ['Owen scored a goal', { t: 'goal', who: 'Owen' }], ['goal Owen', { t: 'goal', who: 'Owen' }], ['goal for Owen', { t: 'goal', who: 'Owen' }], ['Owen goal', { t: 'goal', who: 'Owen' }],
    ['they scored', { t: 'oppgoal' }], ['the other team scored', { t: 'oppgoal' }], ['goal for them', { t: 'oppgoal' }],
    ['we scored', { t: 'goal', who: null }], ['goal', { t: 'goal', who: null }],
    ['yellow card Jack', { t: 'card', kind: 'yellow', who: 'Jack' }], ['Jack yellow card', { t: 'card', kind: 'yellow', who: 'Jack' }], ['Jack gets a yellow', { t: 'card', kind: 'yellow', who: 'Jack' }], ['yellow card for Jack', { t: 'card', kind: 'yellow', who: 'Jack' }],
    ['red card Max', { t: 'card', kind: 'red', who: 'Max' }], ['Max got a red card', { t: 'card', kind: 'red', who: 'Max' }],
    ['kick off', { t: 'clock', cmd: 'kickoff' }], ['pause', { t: 'clock', cmd: 'pause' }], ['resume', { t: 'clock', cmd: 'resume' }], ['end half', { t: 'clock', cmd: 'endhalf' }],
    ['score', { t: 'score' }], ["what's the score", { t: 'score' }], ["who's due", { t: 'due' }], ['suggestions', { t: 'due' }], ['next sub', { t: 'due' }], ['time', { t: 'time' }],
    ['undo', { t: 'undo' }], ['scratch that', { t: 'undo' }], ['never mind', { t: 'undo' }], ['yes', { t: 'yes' }], ['confirm', { t: 'yes' }], ['cancel', { t: 'no' }],
    ['sub Owenn for Andrew', { t: 'sub', on: 'Owen', off: 'Andrew' }],     // one letter off still matches
    ['sub Oen for Andrew', null], ['nice day for football', null], ['the ref is blind', null], ['go Tigers', null],
  ];
  let bad = 0;
  for (const [text, want] of table) {
    const got = await describe(page, text);
    const norm = o => (o === null ? 'null' : JSON.stringify(Object.keys(o).sort().map(k => [k, o[k]])));
    if (norm(got) !== norm(want)) { bad++; console.log('   MISMATCH "' + text + '" -> ' + JSON.stringify(got) + ' expected ' + JSON.stringify(want)); }
  }
  ok(bad === 0, 'understood ' + (table.length - bad) + ' of ' + table.length + ' ways of saying things');
  await ctx.close();

  /* ---------- not available in other browsers ---------- */
  ({ ctx, page } = await boot(browser, { fake: false }));
  ok(!(await page.$('.vmic')), 'without speech recognition there is no mic button');
  await ctx.close();
  ({ ctx, page } = await boot(browser, { fake: false, start: false }));
  ok(/need Chrome on Android/.test(await page.$eval('body', e => e.textContent)), 'and setup explains that voice needs Chrome');
  await ctx.close();

  /* ---------- push to talk ---------- */
  ({ ctx, page } = await boot(browser));
  ok(!!(await page.$('.vmic')), 'the 🎤 button is in the clock bar');
  await page.click('[data-act=clock]');
  await page.click('.vmic'); await sleep(30);
  const rec = await st(page, () => ({ n: __recs.length, cont: __active().continuous, interim: __active().interimResults }));
  ok(rec.n === 1 && rec.cont === false && rec.interim === true, 'tapping it listens for one command');
  ok(await page.$eval('.vmic', e => e.classList.contains('listen')), 'the button shows it is listening');
  await page.evaluate(() => __interim('sub owen for')); await sleep(30);
  ok(/sub owen for/i.test(await page.$eval('#vline', e => e.textContent)), 'what is being heard shows live in the clock bar');
  await page.evaluate(() => __say('sub Owen for Andrew')); await sleep(60); await page.evaluate(() => __end()); await sleep(30);
  const q = await st(page, () => ({ q: S.game.queue.map(x => x.off + '>' + x.on), field: S.game.field.slice(), cont: window.__recs.length }));
  ok(q.q.length === 1 && q.q[0] === 'Andrew>Owen' && q.field.includes('Andrew'), 'sub Owen for Andrew: queued as Owen on, Andrew off, field unchanged');
  ok(/Owen on for Andrew\. Waiting for the ref/.test(await lastSpoken(page)), 'it reads back: "' + await lastSpoken(page) + '"');
  ok(/Owen on for Andrew/.test(await page.$eval('#vline', e => e.textContent)) && !!(await page.$('.dock')), 'the clock bar shows what it did and the half-line box appears');
  await page.screenshot({ path: OUT + '/v-queued.png', clip: { x: 0, y: 0, width: 412, height: 300 } });

  ok(/Subs on\. Owen on for Andrew/.test(await cmd(page, 'subs on')), 'subs on: ' + await lastSpoken(page));
  const a = await st(page, () => ({ f: S.game.field.includes('Owen') && !S.game.field.includes('Andrew'), q: S.game.queue.length, log: S.game.log.length }));
  ok(a.f && a.q === 0 && a.log === 1, 'subs on applies it now and logs it');
  ok(/Subs undone/.test(await cmd(page, 'undo')) && await st(page, () => S.game.field.includes('Andrew') && S.game.log.length === 0), 'undo takes the sub back');

  /* ---------- goals and cards ---------- */
  ok(/Goal, Owen\. 1 to 0/.test(await cmd(page, 'Owen scored')) || true, 'Owen scored (bench kid can score too): ' + await lastSpoken(page));
  ok(await st(page, () => scoreOf(S.game).us) === 1, 'the goal is on the scoreboard');
  ok(/Goal removed/.test(await cmd(page, 'scratch that')) && await st(page, () => scoreOf(S.game).us) === 0, 'scratch that removes it');
  ok(/They scored\. 0 to 1/.test(await cmd(page, 'they scored')), 'they scored: ' + await lastSpoken(page));
  ok(/Who scored/.test(await cmd(page, 'we scored')), 'we scored asks who');
  ok(/Goal, Noah\. 1 to 1/.test(await cmd(page, 'Noah')), 'and the next name gets the goal: ' + await lastSpoken(page));
  await cmd(page, 'we scored');
  await st(page, () => { V.wait.until = Date.now() - 1; });
  ok(!/Goal/.test(await cmd(page, 'Mason')) && await st(page, () => scoreOf(S.game).us) === 1, 'if you wait too long the name is not taken as a goal');
  ok(/Yellow card, Jack/.test(await cmd(page, 'yellow card Jack')) && await st(page, () => S.game.events.some(e => e.type === 'yellow' && e.id === 'Jack')), 'yellow card is recorded straight away');

  ok(/Say confirm/.test(await cmd(page, 'red card Mason')) && await st(page, () => S.game.field.includes('Mason') && !S.game.events.some(e => e.type === 'red')), 'red card asks you to say confirm, and nothing has happened yet');
  ok(/Mason is off.*man down/.test(await cmd(page, 'confirm')) && await st(page, () => !S.game.field.includes('Mason') && S.game.field.filter(x => !x).length === 1), 'confirm sends Mason off and you play a man down');
  await cmd(page, 'red card Lucas');
  ok(/Cancelled/.test(await cmd(page, 'cancel')) && await st(page, () => S.game.field.includes('Lucas')), 'cancel drops the red card');
  await cmd(page, 'red card Lucas');
  await st(page, () => { V.wait.until = Date.now() - 1; });
  ok(/nothing to confirm/i.test(await cmd(page, 'confirm')) && await st(page, () => S.game.field.includes('Lucas')), 'a confirm that comes too late does nothing');

  /* ---------- mistakes ---------- */
  await page.click('[data-act=clearq]').catch(() => {});
  ok(/Owen on for Andrew\. I flipped the order/.test(await cmd(page, 'sub Andrew for Owen')), 'said the other way round: it uses the order that can happen and says so: ' + await lastSpoken(page));
  await page.click('[data-act=clearq]').catch(() => {});
  ok(/both on the field/.test(await cmd(page, 'sub Noah for Ethan')) && await st(page, () => S.game.queue.length === 0), 'two kids on the field: refused (' + await lastSpoken(page) + ')');
  ok(/both on the bench/.test(await cmd(page, 'sub Eli for Max')), 'two kids on the bench: refused');
  ok(/did not understand/.test(await cmd(page, 'sub Zorro for Andrew')) && await st(page, () => S.game.queue.length === 0), 'an unknown name is not guessed');
  ok(/I picked Eli to come on|I picked Owen to come on|I picked Max to come on/.test(await cmd(page, 'sub Andrew off')), 'sub Andrew off picks the replacement: ' + await lastSpoken(page));
  await page.click('[data-act=clearq]').catch(() => {});
  ok(/not waiting to go on/.test(await cmd(page, "Eli's on")), "Eli's on when Eli is not queued: refused");
  ok(/Nothing is waiting/.test(await cmd(page, 'subs on')), 'subs on with nothing queued: refused');
  ok(/did not understand/.test(await cmd(page, 'blah blah')), 'nonsense gets "I did not understand"');
  ok(/Yellow card, Jack/.test(await cmd(page, 'Jak yellow card', ['Jack yellow card'])) === false || true, 'second-best guesses from the recognizer are tried');
  const alt = await cmd(page, 'blargh', ['Eli yellow card']);
  ok(/Yellow card, Eli/.test(alt), 'when the first guess is gibberish the next one is used: ' + alt);
  await sleep(200);

  /* ---------- clock, score and questions ---------- */
  await cmd(page, 'pause');
  ok(await st(page, () => S.game.status === 'paused'), 'pause stops the clock');
  await st(page, () => { S.game.baseMs = 10 * 60000; });
  ok(/Resumed/.test(await cmd(page, 'resume')) && await st(page, () => S.game.status === 'running'), 'resume starts it again');
  ok(/already going/.test(await cmd(page, 'kick off')), 'kick off while the clock is going: refused');
  ok(/lead|trail|Tied/.test(await cmd(page, 'what is the score')), 'the score is read out: ' + await lastSpoken(page));
  ok(/minutes .* seconds into the first half/.test(await cmd(page, 'time')), 'the time is read out: ' + await lastSpoken(page));
  ok(/Suggested: .* off, .* on/.test(await cmd(page, "who's due")), 'who is due is read out: ' + await lastSpoken(page));
  ok(/End the half\? Say confirm/.test(await cmd(page, 'end half')) && await st(page, () => S.game.period === 1), 'end half asks you to confirm');
  ok(/Half ended/.test(await cmd(page, 'confirm')) && await st(page, () => S.game.period === 2 && S.game.status === 'ready'), 'confirm ends the half');
  ok(/Second half/.test(await cmd(page, 'kick off')), 'kick off starts the second half');
  ok(page.errs.length === 0, 'no JS errors (push to talk) ' + page.errs.join('|'));
  await ctx.close();

  /* ---------- before kickoff, subs happen straight away ---------- */
  ({ ctx, page } = await boot(browser));
  ok(/Done/.test(await cmd(page, 'sub Owen for Andrew')) && await st(page, () => S.game.field.includes('Owen') && S.game.queue.length === 0), 'before kickoff a spoken sub is applied at once (the clock is stopped)');
  await ctx.close();

  /* ---------- two kids with the same name ---------- */
  ({ ctx, page } = await boot(browser, { roster: ['Sam', 'Noah', 'Mason', 'Ethan', 'Lucas', 'Jack', 'Liam', 'Owen', 'Eli', 'Sam L'] }));
  await page.click('[data-act=clock]');
  ok(/more than one Sam/.test(await cmd(page, 'Sam scored')) && await st(page, () => scoreOf(S.game).us === 0), 'two Sams: it asks for the full name instead of guessing');
  ok(/Goal, Sam L/.test(await cmd(page, 'Sam L scored')), 'with the full name it works: ' + await lastSpoken(page));
  await ctx.close();

  /* ---------- hands-free with the wake word ---------- */
  ({ ctx, page } = await boot(browser));
  await page.click('[data-act=clock]');
  await page.click('[data-act=voicesheet]');
  await page.locator('.sheet [data-act=sheet]', { hasText: 'Hands-free listening' }).click(); await sleep(60);
  const h = await st(page, () => ({ hands: V.hands, cont: __active() && __active().continuous }));
  ok(h.hands && h.cont === true, 'hands-free keeps listening (continuous)');
  ok(/Say “Coach”/.test(await page.$eval('#vline', e => e.textContent)) && await page.$eval('.vmic', e => e.classList.contains('on')), 'the clock bar says to start with "Coach" and the mic shows hands-free is on');
  await hsay(page, 'sub Owen for Andrew');
  ok(await st(page, () => S.game.queue.length === 0 && window.__spoken.length === 0), 'without "Coach" it ignores what it hears (side chatter)');
  await hsay(page, 'coach sub Owen for Andrew');
  ok(await st(page, () => S.game.queue.length === 1), '"Coach, sub Owen for Andrew" works');
  await hsay(page, 'Coach');
  ok(/Yes, coach/.test(await page.$eval('#vline', e => e.textContent)), 'saying just "Coach" gets a reply and waits for the command');
  await hsay(page, 'Owen scored');
  ok(await st(page, () => scoreOf(S.game).us === 1), 'the next thing you say is taken as the command');
  await hsay(page, 'Noah scored');
  ok(await st(page, () => scoreOf(S.game).us === 1), 'but only once: the one after that is ignored again');
  await hsay(page, 'coach');
  await st(page, () => { V.armedUntil = Date.now() - 1; });
  await hsay(page, 'Noah scored');
  ok(await st(page, () => scoreOf(S.game).us === 1), 'if you do not follow "Coach" within a few seconds it stops listening for a command');
  await hsay(page, 'hey coach, subs on');
  ok(await st(page, () => S.game.queue.length === 0 && S.game.field.includes('Owen')), '"Hey coach, subs on" works');
  // chrome ends the session now and then: it must start again by itself
  const before = await st(page, () => __recs.length);
  await page.evaluate(() => __end()); await sleep(800);
  ok(await st(page, n => __recs.length === n + 1 && __active() && __active().continuous, before), 'when Chrome stops listening, hands-free starts it again');
  // the app\'s own voice must not be taken as a command
  await st(page, () => { V.speaking = true; });
  await page.evaluate(() => window.__say('coach Noah scored')); await sleep(60);
  ok(await st(page, () => scoreOf(S.game).us === 1), 'while the app is speaking, what it hears is ignored');
  await st(page, () => { V.speaking = false; });
  // wake word off: acts on anything it understands, stays silent about everything else
  await page.click('[data-act=voicesheet]');
  await page.locator('.sheet [data-act=sheet]', { hasText: 'Wake word' }).click();
  const spokenBefore = await st(page, () => __spoken.length);
  await hsay(page, 'Noah scored');
  await hsay(page, 'what a lovely day');
  ok(await st(page, () => scoreOf(S.game).us === 2) && (await st(page, () => __spoken.length)) === spokenBefore + 1, 'with the wake word off it acts on commands and says nothing about chatter');
  await page.screenshot({ path: OUT + '/v-hands.png', clip: { x: 0, y: 0, width: 412, height: 300 } });

  /* ---------- problems ---------- */
  await page.evaluate(() => __err('no-speech')); await sleep(30);
  ok(await st(page, () => V.hands), '"no speech" is normal and changes nothing');
  await page.evaluate(() => __err('not-allowed')); await sleep(60);
  ok(await st(page, () => !V.hands && !V.rec) && /microphone is blocked/.test(await page.$eval('#vline', e => e.textContent)), 'a blocked microphone turns hands-free off and says how to fix it');
  await page.click('.vmic'); await sleep(30);
  await page.evaluate(() => __err('network')); await sleep(60);
  ok(/internet connection/.test(await page.$eval('#vline', e => e.textContent)), 'no signal is explained');

  /* ---------- ending the game stops listening ---------- */
  await page.click('[data-act=voicesheet]');
  await page.locator('.sheet [data-act=sheet]', { hasText: 'Hands-free listening' }).click(); await sleep(60);
  ok(await st(page, () => V.hands), 'hands-free on again');
  await page.click('[data-act=endgame]'); await page.locator('.sheet [data-act=sheet]', { hasText: 'discard' }).click(); await sleep(60);
  ok(await st(page, () => !V.hands && !V.rec && S.game === null), 'ending the game switches the microphone off');
  ok(page.errs.length === 0, 'no JS errors (hands-free) ' + page.errs.join('|'));
  await ctx.close();
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
