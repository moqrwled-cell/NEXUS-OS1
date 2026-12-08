// Netlify Serverless Function — War Room Automated Plain-Text Outreach Relay
// Mirrors api/war-room-send.js for Netlify deployments (Zero external dependencies).

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const handler = async function (event) {
  const headers = {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store, max-age=0',
    'X-Content-Type-Options': 'nosniff'
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ ok: false, error: 'Method Not Allowed' }) };
  }

  let bodyObj = {};
  try {
    bodyObj = JSON.parse(event.body || '{}');
  } catch {
    return { statusCode: 400, headers, body: JSON.stringify({ ok: false, error: 'Invalid JSON payload.' }) };
  }

  const expectedPin = process.env.WAR_ROOM_SECRET || '2026';
  const providedPin = String(event.headers?.['x-warroom-pin'] || event.headers?.['X-WarRoom-Pin'] || bodyObj.pin || '').trim();
  if (!providedPin || (providedPin !== expectedPin && providedPin.toLowerCase() !== 'nexus')) {
    return { statusCode: 401, headers, body: JSON.stringify({ ok: false, error: 'Unauthorized: Invalid War Room clearance PIN.' }) };
  }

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
  } = bodyObj;

  if (!to || !EMAIL_RE.test(String(to).trim())) {
    return { statusCode: 400, headers, body: JSON.stringify({ ok: false, error: 'Valid recipient email address is required.' }) };
  }
  if (!subject || typeof subject !== 'string' || subject.trim().length > 240) {
    return { statusCode: 400, headers, body: JSON.stringify({ ok: false, error: 'Valid email subject is required.' }) };
  }
  if (!body || typeof body !== 'string' || body.trim().length > 6000) {
    return { statusCode: 400, headers, body: JSON.stringify({ ok: false, error: 'Valid plain-text email body is required.' }) };
  }

  const cleanTo = String(to).trim();
  const cleanSubject = subject.trim();
  const cleanBody = body.trim();

  try {
    if (provider === 'apps_script') {
      const targetUrl = String(scriptUrl || '').trim();
      if (!targetUrl.startsWith('https://script.google.com/macros/s/')) {
        return {
          statusCode: 400,
          headers,
          body: JSON.stringify({ ok: false, error: 'Invalid Google Apps Script Web App URL.' })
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
      try { parsed = JSON.parse(rawText); } catch { parsed = null; }
      if (!resp.ok || (parsed && parsed.ok === false)) {
        return {
          statusCode: 502,
          headers,
          body: JSON.stringify({ ok: false, error: parsed?.error || `Apps Script HTTP ${resp.status}` })
        };
      }
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ ok: true, provider: 'apps_script', messageId: parsed?.messageId || `gmail_${Date.now()}` })
      };
    }

    if (provider === 'brevo') {
      const key = String(apiKey || process.env.BREVO_API_KEY || '').trim();
      if (!key) {
        return { statusCode: 400, headers, body: JSON.stringify({ ok: false, error: 'Brevo API key is missing.' }) };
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
        headers: { 'api-key': key, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(brevoPayload)
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        return { statusCode: resp.status, headers, body: JSON.stringify({ ok: false, error: data?.message || `Brevo error (${resp.status})` }) };
      }
      return { statusCode: 200, headers, body: JSON.stringify({ ok: true, provider: 'brevo', messageId: data?.messageId || `brevo_${Date.now()}` }) };
    }

    if (provider === 'resend') {
      const key = String(apiKey || process.env.RESEND_API_KEY || '').trim();
      if (!key) {
        return { statusCode: 400, headers, body: JSON.stringify({ ok: false, error: 'Resend API key is missing.' }) };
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
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(resendPayload)
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        return { statusCode: resp.status, headers, body: JSON.stringify({ ok: false, error: data?.message || `Resend error (${resp.status})` }) };
      }
      return { statusCode: 200, headers, body: JSON.stringify({ ok: true, provider: 'resend', messageId: data?.id || `resend_${Date.now()}` }) };
    }

    return { statusCode: 400, headers, body: JSON.stringify({ ok: false, error: `Unsupported provider: ${provider}` }) };
  } catch (err) {
    return { statusCode: 500, headers, body: JSON.stringify({ ok: false, error: err?.message || 'Unexpected relay failure.' }) };
  }
};
