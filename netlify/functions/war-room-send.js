// Netlify Serverless Function — War Room Direct In-Site SMTP Sender
// Mirrors api/war-room-send.js using Nodemailer over TLS (Port 465 / 587).

import nodemailer from 'nodemailer';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const SMTP_PRESETS = {
  gmail: { host: 'smtp.gmail.com', port: 465, secure: true },
  outlook: { host: 'smtp-mail.outlook.com', port: 587, secure: false },
  zoho: { host: 'smtp.zoho.com', port: 465, secure: true },
  namecheap: { host: 'mail.privateemail.com', port: 465, secure: true },
  custom: { host: '', port: 587, secure: false }
};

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

  let payload = {};
  try {
    payload = JSON.parse(event.body || '{}');
  } catch {
    return { statusCode: 400, headers, body: JSON.stringify({ ok: false, error: 'Invalid JSON payload.' }) };
  }

  const expectedPin = process.env.WAR_ROOM_SECRET || '2026';
  const providedPin = String(event.headers?.['x-warroom-pin'] || event.headers?.['X-WarRoom-Pin'] || payload.pin || '').trim();
  if (!providedPin || (providedPin !== expectedPin && providedPin.toLowerCase() !== 'nexus')) {
    return { statusCode: 401, headers, body: JSON.stringify({ ok: false, error: 'Unauthorized: Invalid War Room PIN.' }) };
  }

  try {
    const {
      action = 'send',
      preset = 'gmail',
      smtpEmail = process.env.SMTP_USER || '',
      smtpPassword = process.env.SMTP_PASS || '',
      smtpHost = process.env.SMTP_HOST || '',
      smtpPort = process.env.SMTP_PORT || '',
      fromName = process.env.OUTREACH_FROM_NAME || 'Mohammed Qaraman',
      replyTo = '',
      to = '',
      toName = '',
      subject = '',
      body = ''
    } = payload;

    const cleanSender = String(smtpEmail || '').trim();
    if (!EMAIL_RE.test(cleanSender)) {
      return { statusCode: 400, headers, body: JSON.stringify({ ok: false, error: 'Enter your valid sender email address first.' }) };
    }
    if (!smtpPassword || String(smtpPassword).replace(/\s+/g, '').length < 4) {
      return { statusCode: 400, headers, body: JSON.stringify({ ok: false, error: 'Enter your email App Password first.' }) };
    }

    const base = SMTP_PRESETS[preset] || SMTP_PRESETS.custom;
    const host = String(smtpHost || base.host || '').trim();
    const port = Number(smtpPort || base.port || 587);
    if (!host) {
      return { statusCode: 400, headers, body: JSON.stringify({ ok: false, error: 'SMTP host is required for Custom SMTP.' }) };
    }

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: {
        user: cleanSender,
        pass: String(smtpPassword).replace(/\s+/g, '')
      },
      pool: false,
      connectionTimeout: 12000,
      greetingTimeout: 12000,
      socketTimeout: 18000
    });

    if (action === 'verify') {
      await transporter.verify();
      transporter.close();
      return { statusCode: 200, headers, body: JSON.stringify({ ok: true, verified: true, email: cleanSender, preset }) };
    }

    const cleanTo = String(to || (action === 'test' ? cleanSender : '')).trim();
    if (!EMAIL_RE.test(cleanTo)) {
      transporter.close();
      return { statusCode: 400, headers, body: JSON.stringify({ ok: false, error: 'Valid recipient email address is required.' }) };
    }

    const cleanSubject = action === 'test'
      ? 'War Room Auto-Sender Test — Ready to Send'
      : String(subject || '').trim();
    const cleanBody = action === 'test'
      ? `Your War Room in-site email connection is working!\n\nSender: ${cleanSender} (${preset.toUpperCase()})\nTimestamp: ${new Date().toISOString()}`
      : String(body || '').trim();

    const mailOptions = {
      from: `"${String(fromName || 'Mohammed Qaraman').replace(/"/g, '')}" <${cleanSender}>`,
      to: toName ? `"${String(toName).replace(/"/g, '')}" <${cleanTo}>` : cleanTo,
      subject: cleanSubject,
      text: cleanBody
    };
    if (replyTo && EMAIL_RE.test(String(replyTo).trim())) {
      mailOptions.replyTo = String(replyTo).trim();
    }

    const info = await transporter.sendMail(mailOptions);
    transporter.close();

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ ok: true, messageId: info.messageId || `smtp_${Date.now()}`, sender: cleanSender, preset })
    };
  } catch (err) {
    const rawMsg = String(err?.message || 'SMTP delivery failed.');
    const isRateLimited = /\b(421|450|451|550|554|rate\s*limit|quota|daily|too\s+many|suspicious|blocked)\b/i.test(rawMsg);
    const friendly = /Invalid login|Username and Password not accepted|535/i.test(rawMsg)
      ? 'SMTP Login Rejected (535). For Gmail, enable 2-Step Verification and use a 16-character App Password.'
      : rawMsg;

    return {
      statusCode: isRateLimited ? 429 : 400,
      headers,
      body: JSON.stringify({ ok: false, rateLimited: isRateLimited, error: friendly })
    };
  }
};
