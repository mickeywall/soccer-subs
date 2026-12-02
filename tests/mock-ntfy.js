// A small stand-in for ntfy.sh used only for testing. It follows ntfy's documented API:
//   POST /<topic>                         publish (body = message)
//   GET  /<topic>/sse?since=...           Server-Sent Events feed, replaying cached messages first
//   GET  /<topic>/json?poll=1&since=...   cached messages as one JSON object per line
//   since = all | latest | <message id> | (none = only new)
// Test hooks: POST /__mode/<up|down|limit> and GET /__dump/<topic>.
const http = require('http');
const { URL } = require('url');
const topics = new Map();
let nextId = 1, mode = 'up';
const T = n => { if (!topics.has(n)) topics.set(n, { msgs: [], subs: new Set() }); return topics.get(n); };
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS' };
const pick = (msgs, since) => {
  if (!since) return [];
  if (since === 'all') return msgs;
  if (since === 'latest') return msgs.slice(-1);
  const i = msgs.findIndex(m => m.id === since);
  return i >= 0 ? msgs.slice(i + 1) : msgs;
};
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'), parts = u.pathname.split('/').filter(Boolean);
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS); return res.end(); }
  if (parts[0] === '__mode') { mode = parts[1]; res.writeHead(200, CORS); return res.end(mode); }
  if (parts[0] === '__dump') { res.writeHead(200, { ...CORS, 'Content-Type': 'application/json' }); return res.end(JSON.stringify(T(parts[1]).msgs)); }
  if (mode === 'down') { req.socket.destroy(); return; }
  const name = parts[0];
  if (req.method === 'POST' || req.method === 'PUT') {
    if (mode === 'limit') { res.writeHead(429, { ...CORS, 'Retry-After': '1800' }); return res.end('{"error":"limit"}'); }
    let body = ''; req.on('data', d => { body += d; });
    req.on('end', () => {
      if (Buffer.byteLength(body) > 4096) { res.writeHead(413, CORS); return res.end('{"error":"too large"}'); }
      const msg = { id: 'm' + nextId++, time: Math.floor(Date.now() / 1000), event: 'message', topic: name, message: body };
      const t = T(name); t.msgs.push(msg);
      t.subs.forEach(s => s.write('event: message\ndata: ' + JSON.stringify(msg) + '\n\n'));
      res.writeHead(200, { ...CORS, 'Content-Type': 'application/json' }); res.end(JSON.stringify(msg));
    });
    return;
  }
  if (parts[1] === 'sse') {
    res.writeHead(200, { ...CORS, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
    res.write('event: open\ndata: ' + JSON.stringify({ id: 'o' + nextId++, time: Math.floor(Date.now() / 1000), event: 'open', topic: name }) + '\n\n');
    const t = T(name);
    pick(t.msgs, u.searchParams.get('since')).forEach(m => res.write('event: message\ndata: ' + JSON.stringify(m) + '\n\n'));
    t.subs.add(res); req.on('close', () => t.subs.delete(res));
    return;
  }
  if (parts[1] === 'json') {
    res.writeHead(200, { ...CORS, 'Content-Type': 'application/x-ndjson' });
    return res.end(pick(T(name).msgs, u.searchParams.get('since')).map(m => JSON.stringify(m)).join('\n'));
  }
  res.writeHead(404, CORS); res.end('not found');
}).listen(8124, () => console.log('mock ntfy on 8124'));
