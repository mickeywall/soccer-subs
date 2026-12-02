// Runs every test against the app in this repo.
// Usage (from the repo root):  npm install --no-save playwright && node tests/run-all.js [name ...]
// It serves the repo on http://localhost:8123, starts the fake relay on :8124, then runs each tests/*.js in turn.
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const root = path.join(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const f = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(8123, () => {
  const relay = spawn(process.execPath, [path.join(__dirname, 'mock-ntfy.js')], { stdio: 'ignore' });
  const all = ['teams', 'practice', 'lineup', 'notify', 'enable', 'events', 'endbtn', 'arrows', 'redcard', 'endgame', 'voice', 'livetest', 'flow'];
  const names = process.argv.slice(2).length ? process.argv.slice(2) : all;
  let bad = 0;
  const run = n => new Promise(resolve => {
    const c = spawn(process.execPath, [path.join(__dirname, n + '.js')], { cwd: __dirname });
    let out = ''; c.stdout.on('data', d => out += d); c.stderr.on('data', d => out += d);
    const t = setTimeout(() => c.kill(), 300000);
    c.on('close', code => { clearTimeout(t); resolve({ code, out }); });
  });
  setTimeout(async () => {
    for (const n of names) {
      process.stdout.write(n.padEnd(10));
      const r = await run(n);
      const ok = r.code === 0 && !/^FAIL/m.test(r.out);
      if (!ok) { bad++; console.log('FAILED'); console.log(r.out.split('\n').filter(l => /FAIL|Error/.test(l)).slice(0, 8).join('\n')); } else console.log('ok');
    }
    relay.kill(); server.close(); console.log(bad ? bad + ' suite(s) failed' : 'All suites passed'); process.exit(bad ? 1 : 0);
  }, 500);
});
