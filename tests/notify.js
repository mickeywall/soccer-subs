const { chromium } = require('playwright');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const stub = mode => () => {
  Object.defineProperty(Notification, 'permission', { get: () => 'granted' });
  window.__shown = [];
  ServiceWorkerRegistration.prototype.showNotification = async function (title, o) {
    if (window.__mode === 'throw') throw new TypeError('simulated Android refusal');
    window.__shown.push({ title, ...o });
  };
  ServiceWorkerRegistration.prototype.getNotifications = async function () { return window.__mode === 'dropped' ? [] : window.__shown.slice(-1); };
};
async function boot(browser, mode, clock) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.errs = []; page.on('pageerror', e => page.errs.push(e.message));
  await page.addInitScript(stub(mode)); await page.addInitScript(m => { window.__mode = m; }, mode);
  if (clock) await page.clock.install({ time: new Date('2026-11-08T10:00:00') });
  await page.goto('http://localhost:8123/index.html');
  await page.evaluate(() => navigator.serviceWorker.ready);
  return { ctx, page };
}
const status = page => page.$eval('[role=status]', e => e.textContent);
(async () => {
  const browser = await chromium.launch();
  // not allowed yet / blocked (real headless default)
  let ctx = await browser.newContext({ viewport: { width: 412, height: 915 } });
  let page = await ctx.newPage();
  await page.goto('http://localhost:8123/index.html');
  await page.click('[data-act=test]'); await page.waitForFunction(() => ui.alertMsg);
  ok(/block|not allowed/i.test(await status(page)), 'no permission: the app says so instead of staying silent');
  await ctx.close();

  // success
  let r = await boot(browser, 'ok'); page = r.page;
  await page.click('[data-act=test]'); await page.waitForFunction(() => ui.alertMsg);
  let m = await status(page);
  ok(m.startsWith('Sent to Android') && m.includes('notification shade'), 'success path: ' + m.slice(0, 55) + '…');
  const shown = await page.evaluate(() => window.__shown);
  ok(shown.length === 1 && shown[0].title.startsWith('TEST') && shown[0].actions[0].title === 'Got it' && shown[0].tag === 'test', 'posted once with title, tag and action button');
  ok(shown[0].requireInteraction === true && shown[0].vibrate.length === 5, 'stays until dismissed and carries the vibration pattern');
  await r.ctx.close();

  // Chrome accepted but Android dropped it
  r = await boot(browser, 'dropped'); page = r.page;
  await page.click('[data-act=test]'); await page.waitForFunction(() => ui.alertMsg);
  m = await status(page);
  ok(m.includes('did not keep it') && m.includes('Settings'), 'dropped path points at Android notification settings');
  await r.ctx.close();

  // showNotification throws
  r = await boot(browser, 'throw'); page = r.page;
  await page.click('[data-act=test]'); await page.waitForFunction(() => ui.alertMsg);
  m = await status(page);
  ok(m.includes('simulated Android refusal'), 'error path quotes the real error: ' + m.slice(0, 70));
  await r.ctx.close();

  // delayed test
  r = await boot(browser, 'ok', true); page = r.page;
  await page.click('[data-act=testlater]');
  ok((await status(page)).includes('15 seconds') && (await status(page)).includes('lock'), 'delayed test tells you to lock the phone');
  await page.clock.runFor(14000);
  ok((await page.evaluate(() => window.__shown.length)) === 0, 'nothing fires before 15 seconds');
  await page.clock.runFor(2500); await page.waitForFunction(() => window.__shown.length === 1);
  ok(true, 'fires after 15 seconds');
  await page.waitForFunction(() => ui.alertMsg.startsWith('Sent to Android'));

  // LB / RB
  await page.evaluate(nm => { S.roster = nm.map(x => ({ id: x, name: x, here: true, tot: 0 })); save(); render(); }, ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);
  const labels = await page.$$eval('[data-act=slot] .dpos', e => e.map(x => x.textContent));
  ok(labels.join(' ') === 'GK LB RB LM CM RM ST', 'setup pitch: ' + labels.join(' '));
  await page.click('[data-act=start]');
  const gl = await page.$$eval('.disc .dpos', e => e.map(x => x.textContent));
  ok(gl.join(' ') === 'GK LB RB LM CM RM ST', 'game pitch: ' + gl.join(' '));
  for (const f of ['2-3-1', '3-2-1', '2-2-2', '1-3-2']) {
    const lab = await page.evaluate(f => FORMATIONS[f].map(x => x[0]).join(' '), f);
    ok(!/\b(LD|RD)\b/.test(lab), f + ': ' + lab);
  }
  ok(page.errs.length === 0, 'no JS errors ' + page.errs.join('|'));
  await r.ctx.close(); await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
