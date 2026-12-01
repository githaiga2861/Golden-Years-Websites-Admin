// Vercel Serverless Function — /api/push-notify
// Sends a phone push notification to every device that turned on alerts in
// the Golden Years Admin app.
//
// Who calls it: database triggers in the Supabase projects of the websites
// (new job application, enquiry, lead, review, subscriber, chat). They post
// { secret, site, title, body, tab, tag }.
//
// This file holds no secrets. The shared secret arrives with each request and
// is checked by the main Supabase project, which also keeps the push keys and
// the list of subscribed devices (tables gy_push_config / gy_push_subs).

const webpush = require('web-push');

const HUB = {
  url: 'https://uldywugntkykeftuzxys.supabase.co',
  key: 'sb_publishable_kCCHxG8VAO_APnGWxCgLDg_Wj6Vxjj7'
};

async function rpc(fn, args) {
  const r = await fetch(`${HUB.url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: {
      apikey: HUB.key,
      Authorization: `Bearer ${HUB.key}`,
      'content-type': 'application/json'
    },
    body: JSON.stringify(args)
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`${fn} ${r.status}: ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

const clip = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  b = b || {};
  if (!b.secret) return res.status(401).json({ error: 'Missing secret' });

  let targets;
  try {
    targets = await rpc('gy_push_targets', { p_secret: String(b.secret) });
  } catch (e) {
    return res.status(401).json({ error: 'Not allowed' });
  }
  if (!targets || !targets.vapid || !targets.vapid.public || !targets.vapid.private) {
    return res.status(500).json({ error: 'Push keys not set up' });
  }

  webpush.setVapidDetails(
    targets.vapid.subject || 'mailto:admin@goldenyearshomehealthllc.com',
    targets.vapid.public,
    targets.vapid.private
  );

  const site = b.site === 'hcwa' ? 'hcwa' : (b.site === 'main' ? 'main' : '');
  const tab = clip(b.tab, 30).replace(/[^a-z-]/g, '');
  const payload = JSON.stringify({
    title: clip(b.title, 90) || 'Golden Years',
    body: clip(b.body, 240),
    url: site ? `/?open=${site}${tab ? '&tab=' + tab : ''}` : '/',
    tag: clip(b.tag, 80) || ('gy-' + Date.now()),
    site
  });

  const subs = Array.isArray(targets.subs) ? targets.subs : [];
  let sent = 0, removed = 0, failed = 0;
  await Promise.all(subs.map(async (s) => {
    const sub = { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } };
    try {
      await webpush.sendNotification(sub, payload, { TTL: 60 * 60 * 24 * 2, urgency: 'high' });
      sent++;
    } catch (e) {
      if (e && (e.statusCode === 404 || e.statusCode === 410)) {
        // The phone uninstalled the app or turned alerts off — forget it.
        removed++;
        try { await rpc('gy_push_forget', { p_secret: String(b.secret), p_endpoint: s.endpoint }); } catch (_) {}
      } else {
        failed++;
        console.error('Push failed:', e && e.statusCode, e && e.body);
      }
    }
  }));

  return res.status(200).json({ ok: true, devices: subs.length, sent, removed, failed });
};
