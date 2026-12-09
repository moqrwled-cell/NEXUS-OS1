import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Play,
  Pause,
  Square,
  Settings,
  CheckCircle2,
  AlertCircle,
  Clock,
  Send,
  ChevronDown,
  ChevronUp,
  Loader2,
  Trash2,
  ShieldCheck,
  Mail,
  ExternalLink
} from 'lucide-react';

export const AUTO_SEND_STORAGE_KEY = 'nexus_war_room_smtp_cfg_v3';
export const SENT_LEDGER_STORAGE_KEY = 'nexus_war_room_sent_ledger_v3';
const AUTO_SEND_LOG_KEY = 'nexus_war_room_send_log_v3';

export const DEFAULT_AUTO_SEND_CONFIG = {
  preset: 'gmail', // 'gmail' | 'outlook' | 'zoho' | 'namecheap' | 'custom'
  smtpEmail: '',
  smtpPassword: '',
  smtpHost: '',
  smtpPort: '587',
  fromName: 'Mohammed Qaraman',
  replyTo: '',
  batchSize: 20,
  dailyCap: 25,
  onePerDomain: true,
  delayPreset: 'safe', // 'fast' (25-40s) | 'safe' (45-75s) | 'ultra' (75-110s)
  verifiedEmail: '',
  pin: '2026'
};

const DELAY_PRESETS = {
  fast: { label: 'Fast · 25-40 sec gap', minSec: 25, maxSec: 40 },
  safe: { label: 'Safe · 45-75 sec gap (Recommended)', minSec: 45, maxSec: 75 },
  ultra: { label: 'Ultra-Safe · 75-110 sec gap', minSec: 75, maxSec: 110 }
};

const PUBLIC_DOMAINS = new Set([
  'gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'live.com',
  'yahoo.com', 'icloud.com', 'me.com', 'aol.com', 'proton.me', 'protonmail.com'
]);

export function loadAutoSendConfig() {
  try {
    const raw = localStorage.getItem(AUTO_SEND_STORAGE_KEY);
    if (!raw) return DEFAULT_AUTO_SEND_CONFIG;
    return { ...DEFAULT_AUTO_SEND_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_AUTO_SEND_CONFIG;
  }
}

export function loadSentLedger() {
  try {
    const raw = localStorage.getItem(SENT_LEDGER_STORAGE_KEY);
    if (!raw) return { emails: {}, domains: {} };
    const parsed = JSON.parse(raw);
    return {
      emails: parsed.emails || {},
      domains: parsed.domains || {}
    };
  } catch {
    return { emails: {}, domains: {} };
  }
}

export function saveSentLedger(ledgerObj) {
  try {
    localStorage.setItem(SENT_LEDGER_STORAGE_KEY, JSON.stringify(ledgerObj));
  } catch {
    // ignore storage quota errors
  }
}

export function isAutoSendConfigured(cfg) {
  if (!cfg) return false;
  return Boolean(
    cfg.smtpEmail &&
    cfg.smtpEmail.includes('@') &&
    cfg.smtpPassword &&
    cfg.smtpPassword.replace(/\s+/g, '').length >= 4
  );
}

function normalizeEmail(raw) {
  return String(raw || '').trim().toLowerCase();
}

function getDomainFromEmail(email) {
  const parts = normalizeEmail(email).split('@');
  return parts.length === 2 ? parts[1] : '';
}

/**
 * Sends a single email directly via the site's built-in serverless SMTP function
 * (tries Vercel /api/war-room-send first, then Netlify /.netlify/functions/war-room-send).
 */
export async function sendEmailViaRelay(config, { action = 'send', to = '', toName = '', subject = '', body = '' }) {
  const payload = {
    action,
    preset: config.preset || 'gmail',
    smtpEmail: config.smtpEmail,
    smtpPassword: config.smtpPassword,
    smtpHost: config.smtpHost,
    smtpPort: config.smtpPort,
    fromName: config.fromName || 'Mohammed Qaraman',
    replyTo: config.replyTo || '',
    to,
    toName,
    subject,
    body,
    pin: config.pin || '2026'
  };

  const endpoints = ['/api/war-room-send', '/.netlify/functions/war-room-send'];
  let lastError = 'Email server endpoint did not respond. Make sure you are on the live website.';

  for (const endpoint of endpoints) {
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-WarRoom-Pin': config.pin || '2026'
        },
        body: JSON.stringify(payload)
      });

      const ct = resp.headers.get('content-type') || '';
      if (resp.status === 404 || !ct.includes('application/json')) continue;

      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data.ok) {
        return { ok: true, messageId: data.messageId, sender: data.sender || config.smtpEmail };
      }
      return {
        ok: false,
        rateLimited: Boolean(data.rateLimited),
        error: data.error || `Server returned HTTP ${resp.status}`
      };
    } catch (err) {
      lastError = err?.message || 'Network error reaching email relay.';
    }
  }

  return { ok: false, error: lastError };
}

export default function WarRoomAutoSender({
  filteredLeads = [],
  activeTab = 'attorneys',
  selectedAngle = 'wifioff',
  contactedMap = {},
  contactedEmailSet = new Set(),
  sentLedger = { emails: {}, domains: {} },
  todayCount = 0,
  generateEmailData,
  onRecordSentEmail,
  onShowToast,
  config,
  onConfigChange
}) {
  const configured = isAutoSendConfigured(config);
  const [showSetup, setShowSetup] = useState(() => !configured);
  const [isTesting, setIsTesting] = useState(false);
  const [testFeedback, setTestFeedback] = useState(null);

  // Live Drip Queue State
  const [runState, setRunState] = useState('idle'); // 'idle' | 'running' | 'paused'
  const [countdownSec, setCountdownSec] = useState(0);
  const [currentTarget, setCurrentTarget] = useState(null);
  const [sessionSent, setSessionSent] = useState(0);
  const [sessionSkipped, setSessionSkipped] = useState(0);
  const [sessionFailed, setSessionFailed] = useState(0);
  const [sessionTotal, setSessionTotal] = useState(0);
  const [logs, setLogs] = useState(() => {
    try {
      const saved = localStorage.getItem(AUTO_SEND_LOG_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const stopRef = useRef(false);
  const pauseRef = useRef(false);
  const inflightEmailsRef = useRef(new Set());

  const dailyCap = Math.max(5, Math.min(50, Number(config.dailyCap) || 25));
  const remainingToday = Math.max(0, dailyCap - todayCount);

  // Strictly deduplicated list of unsent leads from current filter
  const eligibleLeads = useMemo(() => {
    const seenEmail = new Set();
    const seenDomain = new Set(Object.keys(sentLedger.domains || {}));
    const out = [];

    for (const item of filteredLeads) {
      const em = normalizeEmail(item?.email);
      if (!em || !em.includes('@')) continue;
      if (seenEmail.has(em)) continue;
      if (contactedMap[item.id]) continue;
      if (contactedEmailSet.has(em)) continue;
      if (sentLedger.emails?.[em]) continue;
      if (activeTab === 'creators' && item.wave === 'skip_paid') continue;

      const dom = getDomainFromEmail(em);
      if (config.onePerDomain !== false && dom && !PUBLIC_DOMAINS.has(dom) && seenDomain.has(dom)) {
        continue;
      }

      seenEmail.add(em);
      if (dom && !PUBLIC_DOMAINS.has(dom)) seenDomain.add(dom);
      out.push(item);
    }

    return out;
  }, [filteredLeads, contactedMap, contactedEmailSet, sentLedger, activeTab, config.onePerDomain]);

  const effectiveBatchCount = Math.min(
    eligibleLeads.length,
    Math.max(1, Number(config.batchSize) || 20),
    remainingToday
  );

  useEffect(() => {
    try {
      localStorage.setItem(AUTO_SEND_LOG_KEY, JSON.stringify(logs.slice(0, 60)));
    } catch {
      // ignore
    }
  }, [logs]);

  useEffect(() => {
    return () => {
      stopRef.current = true;
    };
  }, []);

  const appendLog = (entry) => {
    setLogs((prev) => [
      { id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, time: new Date().toLocaleTimeString(), ...entry },
      ...prev
    ].slice(0, 60));
  };

  const updateCfg = (patch) => onConfigChange({ ...config, ...patch });

  const handleTestConnection = async () => {
    if (!configured) {
      setTestFeedback({ ok: false, msg: 'Enter your Email Address and App Password first.' });
      return;
    }
    setIsTesting(true);
    setTestFeedback(null);

    const res = await sendEmailViaRelay(config, {
      action: 'test',
      to: config.smtpEmail.trim(),
      toName: config.fromName
    });

    setIsTesting(false);
    if (res.ok) {
      updateCfg({ verifiedEmail: config.smtpEmail.trim() });
      setTestFeedback({ ok: true, msg: `Connected! Test email delivered to ${config.smtpEmail.trim()}. Check your inbox.` });
      appendLog({ status: 'TEST_OK', name: 'Self-Test', email: config.smtpEmail.trim(), detail: 'SMTP login & delivery verified' });
      onShowToast?.('Email connected & test message delivered!');
    } else {
      setTestFeedback({ ok: false, msg: res.error || 'Could not connect to SMTP.' });
      appendLog({ status: 'FAILED', name: 'Self-Test', email: config.smtpEmail.trim(), detail: res.error || 'Error' });
    }
  };

  const waitWithControls = async (seconds) => {
    for (let s = seconds; s > 0; s--) {
      if (stopRef.current) return false;
      while (pauseRef.current && !stopRef.current) {
        await new Promise((r) => setTimeout(r, 400));
      }
      if (stopRef.current) return false;
      setCountdownSec(s);
      await new Promise((r) => setTimeout(r, 1000));
    }
    setCountdownSec(0);
    return !stopRef.current;
  };

  const handleStartAutoSend = async () => {
    if (!configured) {
      setShowSetup(true);
      onShowToast?.('Enter your email and App Password first.');
      return;
    }
    if (remainingToday <= 0) {
      onShowToast?.(`Daily safety limit (${dailyCap} emails/day) reached to protect your inbox from spam bans.`);
      return;
    }
    if (effectiveBatchCount <= 0) {
      onShowToast?.('No new unsent emails in the current filter (all duplicates already protected).');
      return;
    }

    const queue = eligibleLeads.slice(0, effectiveBatchCount);
    stopRef.current = false;
    pauseRef.current = false;
    setRunState('running');
    setSessionSent(0);
    setSessionSkipped(0);
    setSessionFailed(0);
    setSessionTotal(queue.length);

    const preset = DELAY_PRESETS[config.delayPreset] || DELAY_PRESETS.safe;
    let sent = 0;
    let skipped = 0;
    let failed = 0;

    onShowToast?.(`Auto-Send started: ${queue.length} unique emails queued with anti-spam spacing.`);

    for (let i = 0; i < queue.length; i++) {
      if (stopRef.current) break;
      while (pauseRef.current && !stopRef.current) {
        await new Promise((r) => setTimeout(r, 400));
      }
      if (stopRef.current) break;

      const lead = queue[i];
      const mail = generateEmailData(lead, activeTab, selectedAngle);
      const cleanEmail = normalizeEmail(mail.email);
      const dom = getDomainFromEmail(cleanEmail);

      // Final real-time duplicate lock check right before sending!
      const freshLedger = loadSentLedger();
      if (
        inflightEmailsRef.current.has(cleanEmail) ||
        freshLedger.emails[cleanEmail] ||
        (config.onePerDomain !== false && dom && !PUBLIC_DOMAINS.has(dom) && freshLedger.domains[dom])
      ) {
        skipped += 1;
        setSessionSkipped(skipped);
        appendLog({ status: 'SKIPPED', name: mail.name, email: cleanEmail, detail: 'Duplicate blocked automatically' });
        continue;
      }

      inflightEmailsRef.current.add(cleanEmail);
      setCurrentTarget({ name: mail.name, email: cleanEmail, index: i + 1 });

      const res = await sendEmailViaRelay(config, {
        action: 'send',
        to: cleanEmail,
        toName: mail.name,
        subject: mail.subject,
        body: mail.body
      });

      inflightEmailsRef.current.delete(cleanEmail);

      if (res.ok) {
        sent += 1;
        setSessionSent(sent);
        onRecordSentEmail?.(lead.id, cleanEmail, mail.subject);
        appendLog({ status: 'SENT', name: mail.name, email: cleanEmail, detail: mail.subject });
      } else {
        failed += 1;
        setSessionFailed(failed);
        appendLog({ status: 'FAILED', name: mail.name, email: cleanEmail, detail: res.error || 'Delivery error' });

        if (res.rateLimited) {
          onShowToast?.('Auto-stopped immediately: mail server signaled rate limit (inbox protected).');
          break;
        }
        if (failed >= 3 && sent === 0) {
          onShowToast?.('Auto-stopped after 3 errors. Check your Email & App Password.');
          break;
        }
      }

      // Randomized human wait before next email
      if (i < queue.length - 1 && !stopRef.current) {
        const waitSec = Math.floor(Math.random() * (preset.maxSec - preset.minSec + 1)) + preset.minSec;
        const keepGoing = await waitWithControls(waitSec);
        if (!keepGoing) break;
      }
    }

    setRunState('idle');
    setCurrentTarget(null);
    setCountdownSec(0);
    onShowToast?.(`Finished: ${sent} sent, ${skipped} duplicates skipped, ${failed} failed.`);
  };

  const handleTogglePause = () => {
    if (runState === 'running') {
      pauseRef.current = true;
      setRunState('paused');
    } else if (runState === 'paused') {
      pauseRef.current = false;
      setRunState('running');
    }
  };

  const handleStop = () => {
    stopRef.current = true;
    pauseRef.current = false;
    setRunState('idle');
    setCurrentTarget(null);
    setCountdownSec(0);
    onShowToast?.('Auto-Send stopped.');
  };

  const totalUniqueSent = Object.keys(sentLedger.emails || {}).length;

  return (
    <div className="rounded-2xl bg-[#071120] border border-emerald-500/35 shadow-xl overflow-hidden">
      {/* Top Bar */}
      <div className="px-5 py-4 bg-[#0A1629] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${
            runState === 'running'
              ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300 animate-pulse'
              : configured
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
          }`}>
            <Mail className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-white tracking-tight">
                Built-In Auto-Sender
              </h3>
              <span className={`text-[10px] font-mono px-2.5 py-0.5 rounded-full border ${
                runState === 'running'
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                  : configured
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
              }`}>
                {runState === 'running'
                  ? `SENDING ${sessionSent}/${sessionTotal}`
                  : runState === 'paused'
                  ? 'PAUSED'
                  : configured
                  ? `READY · ${config.smtpEmail}`
                  : 'CONNECT YOUR EMAIL'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Works directly inside this page using your own email (Gmail / Outlook) — no external apps, safe random delays, and permanent duplicate protection.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSetup((prev) => !prev)}
            className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-200 font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-emerald-400" />
            <span>{showSetup ? 'Hide Email Setup' : 'Email Settings'}</span>
            {showSetup ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {runState === 'idle' ? (
            <button
              type="button"
              onClick={handleStartAutoSend}
              disabled={!configured || effectiveBatchCount === 0}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-md shadow-emerald-500/20"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Start Auto-Send ({effectiveBatchCount} Emails)</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleTogglePause}
                className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                {runState === 'paused' ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
                <span>{runState === 'paused' ? 'Resume' : 'Pause'}</span>
              </button>
              <button
                type="button"
                onClick={handleStop}
                className="px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>Stop</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Live Sending Progress Bar */}
      {runState !== 'idle' && (
        <div className="px-5 py-3.5 bg-emerald-950/35 border-b border-emerald-500/25 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <div className="flex items-center gap-2 text-emerald-300">
              <Loader2 className={`w-4 h-4 ${runState === 'running' ? 'animate-spin' : ''}`} />
              <span>
                {countdownSec > 0
                  ? `Safe anti-spam pause: next email sends in ${countdownSec}s...`
                  : currentTarget
                  ? `Sending (${currentTarget.index}/${sessionTotal}): ${currentTarget.name} <${currentTarget.email}>`
                  : 'Preparing next email...'}
              </span>
            </div>
            <div className="flex items-center gap-3 text-[11px]">
              <span className="text-emerald-400">Sent: {sessionSent}/{sessionTotal}</span>
              {sessionSkipped > 0 && <span className="text-amber-300">Duplicates Blocked: {sessionSkipped}</span>}
              {sessionFailed > 0 && <span className="text-rose-400">Failed: {sessionFailed}</span>}
            </div>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-emerald-400 transition-all duration-300"
              style={{ width: `${sessionTotal > 0 ? Math.min(100, ((sessionSent + sessionSkipped + sessionFailed) / sessionTotal) * 100) : 0}%` }}
            />
          </div>
        </div>
      )}

      {/* 4 Crystal-Clear Sending Options */}
      <div className="px-5 py-3.5 bg-[#050C18] border-b border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="p-2.5 rounded-xl bg-[#0B1526] border border-white/10 space-y-1">
          <label className="block text-[10px] font-mono uppercase text-emerald-400 font-semibold">
            1. Emails Per Batch
          </label>
          <select
            value={config.batchSize}
            disabled={runState !== 'idle'}
            onChange={(e) => updateCfg({ batchSize: Number(e.target.value) })}
            className="w-full bg-[#030712] border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-400"
          >
            {[5, 10, 15, 20, 25, 30].map((n) => (
              <option key={n} value={n} className="bg-slate-900">
                Send {n} emails now
              </option>
            ))}
          </select>
          <p className="text-[10px] text-slate-400">
            Daily limit: {todayCount}/{dailyCap} sent today ({remainingToday} left)
          </p>
        </div>

        <div className="p-2.5 rounded-xl bg-[#0B1526] border border-white/10 space-y-1">
          <label className="block text-[10px] font-mono uppercase text-emerald-400 font-semibold">
            2. Anti-Spam Wait Time
          </label>
          <select
            value={config.delayPreset}
            disabled={runState !== 'idle'}
            onChange={(e) => updateCfg({ delayPreset: e.target.value })}
            className="w-full bg-[#030712] border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-400"
          >
            {Object.entries(DELAY_PRESETS).map(([k, v]) => (
              <option key={k} value={k} className="bg-slate-900">
                {v.label}
              </option>
            ))}
          </select>
          <p className="text-[10px] text-slate-400">
            Random human pause between every email
          </p>
        </div>

        <div className="p-2.5 rounded-xl bg-[#0B1526] border border-white/10 space-y-1 flex flex-col justify-between">
          <label className="block text-[10px] font-mono uppercase text-emerald-400 font-semibold">
            3. One Email Per Law Firm
          </label>
          <button
            type="button"
            disabled={runState !== 'idle'}
            onClick={() => updateCfg({ onePerDomain: !config.onePerDomain })}
            className={`w-full px-2.5 py-1.5 rounded-lg border font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              config.onePerDomain !== false
                ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                : 'bg-white/5 border-white/15 text-slate-400 hover:text-white'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{config.onePerDomain !== false ? 'ON (Protected)' : 'OFF'}</span>
          </button>
          <p className="text-[10px] text-slate-400">
            Prevents emailing 2 lawyers at the same firm
          </p>
        </div>

        <div className="p-2.5 rounded-xl bg-[#0B1526] border border-white/10 space-y-1 flex flex-col justify-between">
          <span className="block text-[10px] font-mono uppercase text-emerald-400 font-semibold">
            4. Duplicate Shield Status
          </span>
          <div className="text-sm font-mono font-bold text-white py-1">
            {eligibleLeads.length} New <span className="text-slate-500">·</span>{' '}
            <span className="text-emerald-400">{totalUniqueSent} Locked</span>
          </div>
          <p className="text-[10px] text-slate-400">
            Never sends twice to the same email address
          </p>
        </div>
      </div>

      {/* Simple 1-Inbox Email Setup Box */}
      {showSetup && (
        <div className="p-5 bg-[#060E1B] border-b border-white/10 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold text-white">
                Connect Your Email Account (One-Time Setup)
              </h4>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Saved only in your browser. For Gmail, turn on 2-Step Verification and generate a free 16-letter App Password.
              </p>
            </div>
            <a
              href="https://myaccount.google.com/apppasswords"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-mono text-emerald-300 flex items-center gap-1.5"
            >
              <span>Get Gmail App Password</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                Email Type
              </label>
              <select
                value={config.preset}
                onChange={(e) => updateCfg({ preset: e.target.value })}
                className="w-full bg-[#030712] border border-white/15 focus:border-emerald-400 rounded-lg px-3 py-2 text-xs text-white focus:outline-none"
              >
                <option value="gmail" className="bg-slate-900">Gmail (Recommended)</option>
                <option value="outlook" className="bg-slate-900">Outlook / Hotmail</option>
                <option value="zoho" className="bg-slate-900">Zoho Mail</option>
                <option value="namecheap" className="bg-slate-900">Namecheap Private Email</option>
                <option value="custom" className="bg-slate-900">Custom SMTP Server</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                Your Email Address
              </label>
              <input
                type="email"
                value={config.smtpEmail}
                onChange={(e) => updateCfg({ smtpEmail: e.target.value })}
                placeholder="you@gmail.com"
                className="w-full bg-[#030712] border border-white/15 focus:border-emerald-400 rounded-lg px-3 py-2 text-xs font-mono text-white placeholder:text-slate-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                App Password (16 letters)
              </label>
              <input
                type="password"
                value={config.smtpPassword}
                onChange={(e) => updateCfg({ smtpPassword: e.target.value })}
                placeholder="xxxx xxxx xxxx xxxx"
                className="w-full bg-[#030712] border border-white/15 focus:border-emerald-400 rounded-lg px-3 py-2 text-xs font-mono text-white placeholder:text-slate-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                Your Name + Daily Cap
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={config.fromName}
                  onChange={(e) => updateCfg({ fromName: e.target.value })}
                  placeholder="Mohammed Qaraman"
                  className="flex-1 min-w-0 bg-[#030712] border border-white/15 focus:border-emerald-400 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none"
                />
                <select
                  value={config.dailyCap}
                  onChange={(e) => updateCfg({ dailyCap: Number(e.target.value) })}
                  className="w-20 bg-[#030712] border border-white/15 rounded-lg px-1.5 py-2 text-xs font-mono text-emerald-300 focus:outline-none"
                  title="Max emails per day"
                >
                  {[15, 20, 25, 30, 40, 50].map((n) => (
                    <option key={n} value={n} className="bg-slate-900">{n}/d</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {config.preset === 'custom' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={config.smtpHost}
                onChange={(e) => updateCfg({ smtpHost: e.target.value })}
                placeholder="SMTP Host (e.g. smtp.yourdomain.com)"
                className="bg-[#030712] border border-white/15 rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none"
              />
              <input
                type="number"
                value={config.smtpPort}
                onChange={(e) => updateCfg({ smtpPort: e.target.value })}
                placeholder="Port (465 or 587)"
                className="bg-[#030712] border border-white/15 rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Keep this tab open while a batch sends (20 emails take ~18 min, ~0% CPU).</span>
            </span>

            <button
              type="button"
              onClick={handleTestConnection}
              disabled={isTesting || !configured}
              className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              {isTesting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>{isTesting ? 'Sending Test...' : 'Verify & Send Test to Myself'}</span>
            </button>
          </div>

          {testFeedback && (
            <div className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
              testFeedback.ok
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
            }`}>
              {testFeedback.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
              <span>{testFeedback.msg}</span>
            </div>
          )}
        </div>
      )}

      {/* Live Delivery & Duplicate-Shield Log */}
      {logs.length > 0 && (
        <div className="px-5 py-3 bg-[#040914] space-y-2">
          <div className="flex items-center justify-between text-[10px] font-mono uppercase text-slate-500">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3 h-3 text-emerald-400" />
              Delivery Activity Log ({logs.length})
            </span>
            <button
              type="button"
              onClick={() => setLogs([])}
              className="text-slate-500 hover:text-rose-400 flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear Log</span>
            </button>
          </div>
          <div className="max-h-32 overflow-y-auto space-y-1 pr-1">
            {logs.slice(0, 15).map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-2 text-[11px] font-mono py-1 px-2.5 rounded bg-white/[0.02] border border-white/[0.04]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0 ${
                    entry.status === 'SENT' || entry.status === 'TEST_OK'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : entry.status === 'SKIPPED'
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'bg-rose-500/20 text-rose-300'
                  }`}>
                    {entry.status}
                  </span>
                  <span className="text-slate-200 truncate">{entry.name}</span>
                  <span className="text-slate-500 truncate hidden sm:inline">&lt;{entry.email}&gt;</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-slate-400 truncate max-w-[200px] hidden md:inline">{entry.detail}</span>
                  <span className="text-slate-600">{entry.time}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
