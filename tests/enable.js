const { chromium } = require('playwright');
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
// simulate Chrome's permission state machine
const stub = ([start, answer]) => {
  let state = start; window.__asked = 0;
  Object.defineProperty(Notification, 'permission', { get: () => state });
  Notification.requestPermission = async () => { window.__asked++; if (state === 'default') state = answer; return state; };
};
(async () => {
  const browser = await chromium.launch();
  for (const [start, answer, expectMsg, label] of [
    ['default', 'granted', /^Allowed\./, 'not asked yet, user taps Allow'],
    ['default', 'denied', /^You chose Block\./, 'not asked yet, user taps Block'],
    ['default', 'default', /did not get an answer/, 'prompt dismissed'],
    ['granted', 'granted', /already allowed/, 'already allowed'],
    ['denied', 'denied', /^Chrome is blocking/, 'already blocked'],
  ]) {
    const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', e => errs.push(e.message));
    await page.addInitScript(stub, [start, answer]);
    await page.goto('http://localhost:8123/index.html');
    ok(!!(await page.$('[data-act=alerts]')), '[' + label + '] Enable notifications button is visible');
    await page.click('[data-act=alerts]');
    await page.waitForFunction(() => ui.alertMsg);
    const msg = await page.$eval('[role=status]', e => e.textContent);
    ok(expectMsg.test(msg), '[' + label + '] shows: ' + msg.slice(0, 70) + '…');
    ok((await page.evaluate(() => window.__asked)) === 1, '[' + label + '] asks Chrome exactly once');
    ok((await page.$('[data-act=alerts]')) !== null, '[' + label + '] button is still there afterwards');
    ok(errs.length === 0, '[' + label + '] no JS errors');
    await ctx.close();
  }
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
})();
