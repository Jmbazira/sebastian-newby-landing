/**
 * POST /api/lead — the only route from the site into GoHighLevel.
 *
 * The site is static, so it cannot hold a secret. This function does: the GHL
 * inbound webhook URL lives in the GHL_WEBHOOK_URL environment variable, set in
 * Vercel, and is never sent to the browser.
 *
 * Configure in Vercel → Project → Settings → Environment Variables:
 *   GHL_WEBHOOK_URL   the inbound webhook URL from the GHL workflow trigger
 *   ALLOWED_ORIGIN    optional; defaults to the production domain
 *
 * With no GHL_WEBHOOK_URL set the function validates and maps as normal but
 * returns 503 without delivering, so a missing config is visible in testing
 * rather than silently swallowing leads.
 */

import { validate, toGhlPayload } from '../lib/ghl/mapping.js';

const DEFAULT_ORIGIN = 'https://sebastian-newby-landing.vercel.app';

export default async function handler(req, res) {
  /* --- method --- */
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'method_not_allowed' });
  }

  /* --- origin ---
     The endpoint is necessarily public, so this is a speed bump against casual
     junk rather than real authentication. Anything stronger needs a signed
     token minted per session, which is worth doing only if abuse appears. */
  const allowed = process.env.ALLOWED_ORIGIN || DEFAULT_ORIGIN;
  const origin = req.headers.origin || '';
  const referer = req.headers.referer || '';

  /* A page posting to the /api/lead on its own deployment is same-origin by
     definition, whatever the hostname happens to be. Checking that directly
     is what lets staging and preview builds work without pinning
     ALLOWED_ORIGIN to a hostname that changes on every deploy. */
  let originHost = '';
  try { originHost = origin ? new URL(origin).host : ''; } catch { originHost = ''; }
  const selfHost = req.headers.host || '';

  const sameSite =
    !origin ||                                   // same-origin fetches may omit it
    origin === allowed ||
    (originHost && originHost === selfHost) ||   // staging / preview deployments
    origin.startsWith('http://127.0.0.1') ||     // local development
    origin.startsWith('http://localhost') ||
    referer.startsWith(allowed);

  if (!sameSite) {
    return res.status(403).json({ ok: false, error: 'forbidden_origin' });
  }

  /* --- body --- */
  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = null; }
  }
  if (!body || typeof body !== 'object') {
    return res.status(400).json({ ok: false, error: 'bad_json' });
  }

  /* --- validate before mapping ---
     Matches the required fields on the GHL webhook trigger, so a payload that
     would fail there fails here instead, where the reason is legible. */
  const check = validate(body);
  if (!check.ok) {
    return res.status(422).json({ ok: false, error: 'missing_fields', missing: check.missing });
  }

  const payload = toGhlPayload(body);

  /* --- deliver --- */
  const url = process.env.GHL_WEBHOOK_URL;
  if (!url) {
    console.error('[NPF] GHL_WEBHOOK_URL is not set — lead validated but NOT delivered.');
    return res.status(503).json({
      ok: false,
      error: 'webhook_not_configured',
      hint: 'Set GHL_WEBHOOK_URL in the Vercel project environment variables.',
      wouldHaveSent: payload            // safe: no secret, and it aids setup
    });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);

    const ghl = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    clearTimeout(timer);

    if (!ghl.ok) {
      /* Log the status, never the URL — it is a credential in effect. */
      console.error('[NPF] GHL rejected the lead:', ghl.status);
      return res.status(502).json({ ok: false, error: 'ghl_rejected', status: ghl.status });
    }

    return res.status(200).json({ ok: true, fields: Object.keys(payload).length });
  } catch (err) {
    const aborted = err && err.name === 'AbortError';
    console.error('[NPF] GHL delivery failed:', aborted ? 'timeout' : err && err.message);
    return res.status(504).json({ ok: false, error: aborted ? 'timeout' : 'delivery_failed' });
  }
}
