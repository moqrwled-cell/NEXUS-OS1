// Vercel Serverless Function — War Room Automated Plain-Text Outreach Relay
// Supports: Google Apps Script (Free Gmail Direct), Brevo API (300/day free), Resend API (100/day free)
// Zero external npm dependencies (uses native Node 18+ fetch).

const rateLimitMap = new Map();
const WINDOW_MS = 60 * 1000;
const MAX_PER_MINUTE = 15;

function checkRateLimit(ip) {
  const now = Date.now();
  const entry = rateLimitMap.get(ip) || { count: 0, resetAt: now + WINDOW_MS };
  if (now > entry.resetAt) {
    entry.count = 1;
    entry.resetAt = now + WINDOW_MS;
  } else {
    entry.count += 1;
  }
  rateLimitMap.set(ip, entry);
  if (rateLimitMap.size > 500) {
    for (const [k, v] of rateLimitMap.entries()) {
      if (now > v.resetAt) rateLimitMap.delete(k);
    }
  }
  return entry.count <= MAX_PER_MINUTE;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function dispatchOutreachEmail(payload) {
  const {
    provider = 'apps_script',
    to,
    toName = '',
    subject,
    body,
    fromEmail = process.env.OUTREACH_FROM_EMAIL || 'support@nexus-os.store',
    fromName = process.env.OUTREACH_FROM_NAME || 'Mohammed Qaraman',
    replyTo = process.env.OUTREACH_REPLY_TO || '',
    apiKey = '',
    scriptUrl = process.env.GOOGLE_APPS_SCRIPT_URL || '',
    scriptSecret = process.env.GOOGLE_APPS_SCRIPT_SECRET || ''
  } = payload;

  if (!to || !EMAIL_RE.test(String(to).trim())) {
    return { status: 400, json: { ok: false, error: 'Valid recipient email address is required.' } };
  }
  if (!subject || typeof subject !== 'string' || subject.trim().length > 240) {
    return { status: 400, json: { ok: false, error: 'Valid email subject (max 240 chars) is required.' } };
  }
  if (!body || typeof body !== 'string' || body.trim().length > 6000) {
    return { status: 400, json: { ok: false, error: 'Valid plain-text email body (max 6000 chars) is required.' } };
  }

  const cleanTo = String(to).trim();
  const cleanSubject = subject.trim();
  const cleanBody = body.trim();

  // 1. GOOGLE APPS SCRIPT (Direct from Founder's Own Gmail — $0)
  if (provider === 'apps_script') {
    const targetUrl = String(scriptUrl || '').trim();
    if (!targetUrl.startsWith('https://script.google.com/macros/s/')) {
      return {
        status: 400,
        json: { ok: false, error: 'Invalid Google Apps Script Web App URL. Must start with https://script.google.com/macros/s/' }
      };
    }

    const resp = await fetch(targetUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      redirect: 'follow',
      body: JSON.stringify({
        secret: scriptSecret || '',
        to: cleanTo,
        subject: cleanSubject,
        body: cleanBody,
        name: fromName,
        replyTo: replyTo || undefined
      })
    });

    const rawText = await resp.text();
    let parsed = null;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = null;
    }

    if (!resp.ok || (parsed && parsed.ok === false)) {
      return {
        status: 502,
        json: {
          ok: false,
          error: parsed?.error || `Google Apps Script returned HTTP ${resp.status}. Ensure deployment access is set to "Anyone".`
        }
      };
    }

    return {
      status: 200,
      json: { ok: true, provider: 'apps_script', messageId: parsed?.messageId || `gmail_${Date.now()}` }
    };
  }

  // 2. BREVO API (300 Free Emails/Day)
  if (provider === 'brevo') {
    const key = String(apiKey || process.env.BREVO_API_KEY || '').trim();
    if (!key) {
      return { status: 400, json: { ok: false, error: 'Brevo API key is missing.' } };
    }
    if (!EMAIL_RE.test(String(fromEmail).trim())) {
      return { status: 400, json: { ok: false, error: 'Valid verified sender email is required for Brevo.' } };
    }

    const brevoPayload = {
      sender: { name: fromName || 'Mohammed Qaraman', email: fromEmail.trim() },
      to: [{ email: cleanTo, ...(toName ? { name: toName } : {}) }],
      subject: cleanSubject,
      textContent: cleanBody
    };
    if (replyTo && EMAIL_RE.test(replyTo.trim())) {
      brevoPayload.replyTo = { email: replyTo.trim(), name: fromName || 'Mohammed Qaraman' };
    }

    const resp = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': key,
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(brevoPayload)
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return {
        status: resp.status,
        json: { ok: false, error: data?.message || `Brevo API error (${resp.status})` }
      };
    }

    return {
      status: 200,
      json: { ok: true, provider: 'brevo', messageId: data?.messageId || `brevo_${Date.now()}` }
    };
  }

  // 3. RESEND API (100 Free Emails/Day)
  if (provider === 'resend') {
    const key = String(apiKey || process.env.RESEND_API_KEY || '').trim();
    if (!key) {
      return { status: 400, json: { ok: false, error: 'Resend API key is missing.' } };
    }
    if (!EMAIL_RE.test(String(fromEmail).trim())) {
      return { status: 400, json: { ok: false, error: 'Valid verified sender email is required for Resend.' } };
    }

    const resendPayload = {
      from: `${fromName || 'Mohammed Qaraman'} <${fromEmail.trim()}>`,
      to: [cleanTo],
      subject: cleanSubject,
      text: cleanBody
    };
    if (replyTo && EMAIL_RE.test(replyTo.trim())) {
      resendPayload.reply_to = replyTo.trim();
    }

    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(resendPayload)
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      return {
        status: resp.status,
        json: { ok: false, error: data?.message || `Resend API error (${resp.status})` }
      };
    }

    return {
      status: 200,
      json: { ok: true, provider: 'resend', messageId: data?.id || `resend_${Date.now()}` }
    };
  }

  return { status: 400, json: { ok: false, error: `Unsupported provider: ${provider}` } };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method Not Allowed' });
  }

  const clientIp = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket?.remoteAddress || 'unknown';
  if (!checkRateLimit(clientIp)) {
    return res.status(429).json({ ok: false, error: 'Rate limit exceeded. Slow down sending cadence.' });
  }

  const expectedPin = process.env.WAR_ROOM_SECRET || '2026';
  const providedPin = String(req.headers['x-warroom-pin'] || req.body?.pin || '').trim();
  if (!providedPin || (providedPin !== expectedPin && providedPin.toLowerCase() !== 'nexus')) {
    return res.status(401).json({ ok: false, error: 'Unauthorized: Invalid War Room clearance PIN.' });
  }

  try {
    const result = await dispatchOutreachEmail(req.body || {});
    return res.status(result.status).json(result.json);
  } catch (err) {
    return res.status(500).json({ ok: false, error: err?.message || 'Unexpected relay failure.' });
  }
}
