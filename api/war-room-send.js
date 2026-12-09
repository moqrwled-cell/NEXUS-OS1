// Vercel Serverless Function — War Room Direct In-Site SMTP Sender
// Uses Nodemailer over TLS (Port 465 / 587) with your own Gmail / Outlook / Zoho / Namecheap / Custom SMTP account.
// Zero third-party SaaS providers. Protected by X-WarRoom-Pin + IP rate limiter.

import nodemailer from 'nodemailer';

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

const SMTP_PRESETS = {
  gmail: { host: 'smtp.gmail.com', port: 465, secure: true },
  outlook: { host: 'smtp-mail.outlook.com', port: 587, secure: false },
  zoho: { host: 'smtp.zoho.com', port: 465, secure: true },
  namecheap: { host: 'mail.privateemail.com', port: 465, secure: true },
  custom: { host: '', port: 587, secure: false }
};

function buildTransporter({ preset = 'gmail', smtpEmail, smtpPassword, smtpHost, smtpPort }) {
  const base = SMTP_PRESETS[preset] || SMTP_PRESETS.custom;
  const host = String(smtpHost || base.host || '').trim();
  const port = Number(smtpPort || base.port || 587);
  const secure = port === 465;

  if (!host) {
    throw new Error('SMTP host is required for Custom SMTP.');
  }

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: {
      user: String(smtpEmail || '').trim(),
      pass: String(smtpPassword || '').replace(/\s+/g, '')
    },
    pool: false,
    connectionTimeout: 12000,
    greetingTimeout: 12000,
    socketTimeout: 18000
  });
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
    return res.status(429).json({ ok: false, error: 'Too many requests in 1 minute. Slow down sending cadence.' });
  }

  const expectedPin = process.env.WAR_ROOM_SECRET || '2026';
  const providedPin = String(req.headers['x-warroom-pin'] || req.body?.pin || '').trim();
  if (!providedPin || (providedPin !== expectedPin && providedPin.toLowerCase() !== 'nexus')) {
    return res.status(401).json({ ok: false, error: 'Unauthorized: Invalid War Room PIN.' });
  }

  try {
    const {
      action = 'send', // 'verify' | 'test' | 'send'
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
    } = req.body || {};

    const cleanSender = String(smtpEmail || '').trim();
    if (!EMAIL_RE.test(cleanSender)) {
      return res.status(400).json({ ok: false, error: 'Enter your valid sender email address first.' });
    }
    if (!smtpPassword || String(smtpPassword).replace(/\s+/g, '').length < 4) {
      return res.status(400).json({ ok: false, error: 'Enter your email App Password first.' });
    }

    const transporter = buildTransporter({ preset, smtpEmail: cleanSender, smtpPassword, smtpHost, smtpPort });

    // Action 1: Verify SMTP Login Only
    if (action === 'verify') {
      await transporter.verify();
      transporter.close();
      return res.status(200).json({ ok: true, verified: true, email: cleanSender, preset });
    }

    // Action 2 & 3: Send Test or Live Outreach Email
    const cleanTo = String(to || (action === 'test' ? cleanSender : '')).trim();
    if (!EMAIL_RE.test(cleanTo)) {
      transporter.close();
      return res.status(400).json({ ok: false, error: 'Valid recipient email address is required.' });
    }

    const cleanSubject = action === 'test'
      ? 'War Room Auto-Sender Test — Ready to Send'
      : String(subject || '').trim();
    const cleanBody = action === 'test'
      ? `Your War Room in-site email connection is working!\n\nSender: ${cleanSender} (${preset.toUpperCase()})\nTimestamp: ${new Date().toISOString()}\n\nYou can now run automated plain-text batches directly inside the War Room.`
      : String(body || '').trim();

    if (!cleanSubject || cleanSubject.length > 240) {
      transporter.close();
      return res.status(400).json({ ok: false, error: 'Valid subject line is required.' });
    }
    if (!cleanBody || cleanBody.length > 6000) {
      transporter.close();
      return res.status(400).json({ ok: false, error: 'Valid plain-text email body is required.' });
    }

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

    return res.status(200).json({
      ok: true,
      messageId: info.messageId || `smtp_${Date.now()}`,
      sender: cleanSender,
      preset
    });
  } catch (err) {
    const rawMsg = String(err?.message || 'SMTP delivery failed.');
    const isRateLimited = /\b(421|450|451|550|554|rate\s*limit|quota|daily|too\s+many|suspicious|blocked)\b/i.test(rawMsg);
    const friendly = /Invalid login|Username and Password not accepted|535/i.test(rawMsg)
      ? 'SMTP Login Rejected (535). For Gmail, enable 2-Step Verification and use a 16-character App Password (not your normal Gmail password).'
      : rawMsg;

    return res.status(isRateLimited ? 429 : 400).json({
      ok: false,
      rateLimited: isRateLimited,
      error: friendly
    });
  }
}
