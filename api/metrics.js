'use strict';
const { projects, limited, command, configured } = require('../server/storage');
const allowed = {
  event: ['page_view', 'case_view', 'telegram_click', 'vk_click', 'brief_open', 'brief_sent'],
  project: ['home', ...Object.keys(projects)],
  language: ['ru', 'en'],
  source: ['telegram', 'vk', 'instagram', 'behance', 'google', 'yandex', 'direct', ''],
  medium: ['social', 'referral', 'organic', 'cpc', 'email', 'qr', ''],
  campaign: ['portfolio', 'winter', 'launch', 'ozon', 'safety', ''],
};
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  if (!configured || process.env.SEKRET_ANALYTICS !== '1') return res.status(204).end();
  if (
    !req.headers['content-type']?.startsWith('application/json') ||
    req.headers.origin !== 'https://' + req.headers.host
  )
    return res.status(403).end();
  const data = req.body;
  if (
    !data ||
    typeof data !== 'object' ||
    Object.keys(data).some((k) => !Object.hasOwn(allowed, k))
  )
    return res.status(400).end();
  const fields = [];
  for (const [key, values] of Object.entries(allowed)) {
    const value = data[key] ?? '';
    if (!values.includes(value)) return res.status(400).end();
    fields.push(value);
  }
  if (await limited(req, 'events')) return res.status(429).end();
  try {
    await command(
      'HINCRBY',
      'sekret:daily:' + new Date().toISOString().slice(0, 10),
      fields.join('|'),
      1,
    );
    res.status(204).end();
  } catch {
    res.status(503).end();
  }
};
