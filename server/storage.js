'use strict';
const { createHmac, randomBytes } = require('node:crypto');
const projects = {
  runway: 'Адмиралтейская игла',
  safety: 'Женская безопасность',
  ozon: 'Ozon Art & Technic',
  sollar: 'SOLLAR',
  delorean: 'DeLorean',
  noda: 'NODA',
  identity: 'SEKRET Identity',
  adl: 'ADL',
  tee: 'Struggle Tee',
  1: 'Sekret Posters',
  book: 'Фотокнига',
  4: 'Module 25',
  blue: '4noreason',
};
const url = process.env.UPSTASH_REDIS_REST_URL,
  token = process.env.UPSTASH_REDIS_REST_TOKEN;
const configured = Boolean(url?.startsWith('https://') && token);
const secret = process.env.RATE_LIMIT_SECRET || token || randomBytes(32);
async function command(...args) {
  const res = await fetch(url, {
    method: 'POST',
    redirect: 'error',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(2200),
  });
  if (!res.ok) throw Error('Storage unavailable');
  const data = await res.json();
  if (!Number.isInteger(data.result)) throw Error('Counter failed');
  return data.result;
}
const local = new Map();
async function limited(req, kind = 'brief') {
  const address = (
    (process.env.VERCEL && req.headers['x-vercel-forwarded-for']) ||
    req.socket?.remoteAddress ||
    'local'
  )
    .split(',')[0]
    .trim();
  const windowId = Math.floor(Date.now() / 600000);
  const key =
    'sekret:' +
    kind +
    ':' +
    createHmac('sha256', secret)
      .update(address + ':' + windowId)
      .digest('hex');
  const cap = kind === 'brief' ? 8 : 250;
  if (configured) {
    try {
      return (
        (await command(
          'EVAL',
          "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],600) end; return n",
          1,
          key,
        )) > cap
      );
    } catch {
      /* Keep the form available during a storage outage. */
    }
  }
  if (local.size >= 4096) local.delete(local.keys().next().value);
  const count = (local.get(key) || 0) + 1;
  local.set(key, count);
  return count > cap;
}
module.exports = { projects, limited, command, configured };
