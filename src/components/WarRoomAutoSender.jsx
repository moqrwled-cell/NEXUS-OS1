import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Zap,
  Play,
  Pause,
  Square,
  Settings,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Clock,
  Send,
  ChevronDown,
  ChevronUp,
  Loader2,
  Trash2
} from 'lucide-react';

export const AUTO_SEND_STORAGE_KEY = 'nexus_war_room_autosend_cfg_v1';
const AUTO_SEND_LOG_KEY = 'nexus_war_room_autosend_log_v1';

export const DEFAULT_AUTO_SEND_CONFIG = {
  provider: 'apps_script', // 'apps_script' | 'brevo' | 'resend'
  scriptUrl: '',
  scriptSecret: 'nexus2026',
  apiKey: '',
  fromEmail: 'support@nexus-os.store',
  fromName: 'Mohammed Qaraman',
  replyTo: '',
  dailyCap: 20,
  batchSize: 15,
  delayPreset: 'safe', // 'fast' (25-45s) | 'safe' (45-75s) | 'ultra' (75-120s)
  pin: '2026'
};

const DELAY_PRESETS = {
  fast: { label: '25-45s (Moderate)', minSec: 25, maxSec: 45 },
  safe: { label: '45-75s (Recommended)', minSec: 45, maxSec: 75 },
  ultra: { label: '75-120s (Ultra-Safe)', minSec: 75, maxSec: 120 }
};

const GOOGLE_APPS_SCRIPT_CODE = `function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var SECRET = 'nexus2026';
    if (SECRET && data.secret !== SECRET) {
      return ContentService.createTextOutput(
        JSON.stringify({ ok: false, error: 'Invalid secret token' })
      ).setMimeType(ContentService.MimeType.JSON);
    }
    var opts = { name: data.name || 'Mohammed Qaraman' };
    if (data.replyTo) opts.replyTo = data.replyTo;
    GmailApp.sendEmail(data.to, data.subject, data.body, opts);
    return ContentService.createTextOutput(
      JSON.stringify({ ok: true, messageId: 'gmail_' + Date.now() })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: err.message })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}`;

export function loadAutoSendConfig() {
  try {
    const raw = localStorage.getItem(AUTO_SEND_STORAGE_KEY);
    if (!raw) return DEFAULT_AUTO_SEND_CONFIG;
    return { ...DEFAULT_AUTO_SEND_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_AUTO_SEND_CONFIG;
  }
}

export function isAutoSendConfigured(cfg) {
  if (!cfg) return false;
  if (cfg.provider === 'apps_script') {
    return Boolean(cfg.scriptUrl && cfg.scriptUrl.trim().startsWith('https://script.google.com/macros/s/'));
  }
  return Boolean(cfg.apiKey && cfg.apiKey.trim().length >= 8 && cfg.fromEmail && cfg.fromEmail.includes('@'));
}

/**
 * Sends a single plain-text outreach email via Vercel (/api/war-room-send) with automatic
 * Netlify (/.netlify/functions/war-room-send) fallback.
 */
export async function sendEmailViaRelay(config, { to, toName, subject, body }) {
  const payload = {
    provider: config.provider,
    to,
    toName: toName || '',
    subject,
    body,
    fromEmail: config.fromEmail,
    fromName: config.fromName,
    replyTo: config.replyTo,
    apiKey: config.apiKey,
    scriptUrl: config.scriptUrl,
    scriptSecret: config.scriptSecret,
    pin: config.pin || '2026'
  };

  const endpoints = ['/api/war-room-send', '/.netlify/functions/war-room-send'];
  let lastError = 'No serverless email relay endpoint responded.';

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

      // If endpoint does not exist (404 / HTML response), try next platform route
      const contentType = resp.headers.get('content-type') || '';
      if (resp.status === 404 || !contentType.includes('application/json')) {
        continue;
      }

      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data.ok) {
        return { ok: true, messageId: data.messageId, provider: data.provider || config.provider };
      }
      return { ok: false, error: data.error || `Relay returned HTTP ${resp.status}` };
    } catch (err) {
      lastError = err?.message || 'Network error reaching relay endpoint.';
    }
  }

  return { ok: false, error: lastError };
}

export default function WarRoomAutoSender({
  filteredLeads = [],
  activeTab = 'attorneys',
  selectedAngle = 'wifioff',
  contactedMap = {},
  todayCount = 0,
  generateEmailData,
  onLeadSent,
  onShowToast,
  config,
  onConfigChange
}) {
  const [showSetup, setShowSetup] = useState(() => !isAutoSendConfigured(config));
  const [copiedScript, setCopiedScript] = useState(false);
  const [testEmailAddr, setTestEmailAddr] = useState('');
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  // Drip Engine State
  const [runState, setRunState] = useState('idle'); // 'idle' | 'running' | 'paused'
  const [countdownSec, setCountdownSec] = useState(0);
  const [currentTarget, setCurrentTarget] = useState(null);
  const [sessionSent, setSessionSent] = useState(0);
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

  const stopFlagRef = useRef(false);
  const pauseFlagRef = useRef(false);

  const configured = isAutoSendConfigured(config);
  const dailyCap = Math.max(1, Math.min(40, Number(config.dailyCap) || 20));
  const remainingDailyBudget = Math.max(0, dailyCap - todayCount);

  // Eligible uncontacted queue from currently filtered leads
  const eligibleLeads = useMemo(() => {
    return filteredLeads.filter((item) => {
      if (!item || !item.email || !item.email.includes('@')) return false;
      if (contactedMap[item.id]) return false;
      if (activeTab === 'creators' && item.wave === 'skip_paid') return false;
      return true;
    });
  }, [filteredLeads, contactedMap, activeTab]);

  const effectiveBatchCount = Math.min(
    eligibleLeads.length,
    Math.max(1, Number(config.batchSize) || 15),
    remainingDailyBudget
  );

  useEffect(() => {
    try {
      localStorage.setItem(AUTO_SEND_LOG_KEY, JSON.stringify(logs.slice(0, 60)));
    } catch {
      // ignore quota errors
    }
  }, [logs]);

  useEffect(() => {
    return () => {
      stopFlagRef.current = true;
    };
  }, []);

  const appendLog = (entry) => {
    setLogs((prev) => [{ id: `${Date.now()}_${Math.random()}`, time: new Date().toLocaleTimeString(), ...entry }, ...prev].slice(0, 60));
  };

  const updateCfg = (patch) => {
    const next = { ...config, ...patch };
    onConfigChange(next);
  };

  const handleCopyScript = () => {
    navigator.clipboard?.writeText(GOOGLE_APPS_SCRIPT_CODE);
    setCopiedScript(true);
    onShowToast?.('Copied 22-line Google Apps Script to clipboard.');
    setTimeout(() => setCopiedScript(false), 2500);
  };

  const handleSendTest = async () => {
    const dest = (testEmailAddr || config.replyTo || config.fromEmail || '').trim();
    if (!dest || !dest.includes('@')) {
      setTestResult({ ok: false, msg: 'Enter your own email address to receive the test email.' });
      return;
    }
    if (!configured) {
      setTestResult({ ok: false, msg: 'Complete your provider URL or API key above first.' });
      return;
    }
    setIsTesting(true);
    setTestResult(null);

    const res = await sendEmailViaRelay(config, {
      to: dest,
      toName: config.fromName || 'Founder',
      subject: 'War Room Auto-Sender Test — Connection Verified',
      body: `This is a live test email from your Nexus ContractGuard War Room Autopilot.\n\nProvider: ${config.provider}\nTimestamp: ${new Date().toISOString()}\n\nYour automated plain-text outreach queue is ready.`
    });

    setIsTesting(false);
    if (res.ok) {
      setTestResult({ ok: true, msg: `Test delivered via ${res.provider} (${res.messageId}). Check your inbox!` });
      appendLog({ status: 'SENT', email: dest, name: 'Test Self-Check', detail: `Verified via ${res.provider}` });
      onShowToast?.(`Test email sent to ${dest}!`);
    } else {
      setTestResult({ ok: false, msg: res.error || 'Failed to send test email.' });
      appendLog({ status: 'FAILED', email: dest, name: 'Test Self-Check', detail: res.error || 'Error' });
    }
  };

  const sleepWithControls = async (seconds) => {
    for (let s = seconds; s > 0; s--) {
      if (stopFlagRef.current) return false;
      while (pauseFlagRef.current && !stopFlagRef.current) {
        await new Promise((r) => setTimeout(r, 400));
      }
      if (stopFlagRef.current) return false;
      setCountdownSec(s);
      await new Promise((r) => setTimeout(r, 1000));
    }
    setCountdownSec(0);
    return !stopFlagRef.current;
  };

  const handleStartBatch = async () => {
    if (!configured) {
      setShowSetup(true);
      onShowToast?.('Configure Gmail Apps Script, Brevo, or Resend first.');
      return;
    }
    if (remainingDailyBudget <= 0) {
      onShowToast?.(`Daily safety cap (${dailyCap}/day) reached. Wait until tomorrow or raise cap carefully.`);
      return;
    }
    if (effectiveBatchCount <= 0) {
      onShowToast?.('No uncontacted eligible leads in the current filter.');
      return;
    }

    const queue = eligibleLeads.slice(0, effectiveBatchCount);
    stopFlagRef.current = false;
    pauseFlagRef.current = false;
    setRunState('running');
    setSessionSent(0);
    setSessionFailed(0);
    setSessionTotal(queue.length);

    const preset = DELAY_PRESETS[config.delayPreset] || DELAY_PRESETS.safe;
    let sentSoFar = 0;
    let failedSoFar = 0;

    onShowToast?.(`Autopilot started: queuing ${queue.length} plain-text emails safely.`);

    for (let i = 0; i < queue.length; i++) {
      if (stopFlagRef.current) break;

      while (pauseFlagRef.current && !stopFlagRef.current) {
        await new Promise((r) => setTimeout(r, 400));
      }
      if (stopFlagRef.current) break;

      const lead = queue[i];
      const mail = generateEmailData(lead, activeTab, selectedAngle);
      setCurrentTarget({ name: mail.name, email: mail.email, index: i + 1 });

      const res = await sendEmailViaRelay(config, {
        to: mail.email,
        toName: mail.name,
        subject: mail.subject,
        body: mail.body
      });

      if (res.ok) {
        sentSoFar += 1;
        setSessionSent(sentSoFar);
        onLeadSent?.(lead.id);
        appendLog({
          status: 'SENT',
          name: mail.name,
          email: mail.email,
          detail: `${mail.subject} (${res.provider})`
        });
      } else {
        failedSoFar += 1;
        setSessionFailed(failedSoFar);
        appendLog({
          status: 'FAILED',
          name: mail.name,
          email: mail.email,
          detail: res.error || 'Delivery error'
        });
        // Auto-stop if 3 consecutive failures happen (e.g., bad API key or quota limit)
        if (failedSoFar >= 3 && sentSoFar === 0) {
          onShowToast?.('Autopilot paused after 3 consecutive errors. Check provider settings.');
          break;
        }
      }

      // Human-like jitter delay before next email (skip delay after final email)
      if (i < queue.length - 1 && !stopFlagRef.current) {
        const delaySec = Math.floor(Math.random() * (preset.maxSec - preset.minSec + 1)) + preset.minSec;
        const shouldContinue = await sleepWithControls(delaySec);
        if (!shouldContinue) break;
      }
    }

    setRunState('idle');
    setCurrentTarget(null);
    setCountdownSec(0);
    onShowToast?.(`Autopilot finished: ${sentSoFar} sent, ${failedSoFar} failed.`);
  };

  const handleTogglePause = () => {
    if (runState === 'running') {
      pauseFlagRef.current = true;
      setRunState('paused');
    } else if (runState === 'paused') {
      pauseFlagRef.current = false;
      setRunState('running');
    }
  };

  const handleStopBatch = () => {
    stopFlagRef.current = true;
    pauseFlagRef.current = false;
    setRunState('idle');
    setCountdownSec(0);
    setCurrentTarget(null);
    onShowToast?.('Autopilot stopped.');
  };

  return (
    <div className="rounded-2xl bg-[#071120] border border-emerald-500/35 shadow-xl overflow-hidden">
      {/* Top Bar */}
      <div className="px-5 py-3.5 bg-[#0A1629] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-xl border flex items-center justify-center ${
            runState === 'running'
              ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300 animate-pulse'
              : configured
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
          }`}>
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-white tracking-tight">
                Autopilot Drip Sender
              </h3>
              <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                runState === 'running'
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                  : configured
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
              }`}>
                {runState === 'running'
                  ? 'DRIPPING LIVE'
                  : runState === 'paused'
                  ? 'PAUSED'
                  : configured
                  ? `CONNECTED · ${config.provider.toUpperCase()}`
                  : 'SETUP REQUIRED (60s)'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Sends plain-text emails automatically from your active filtered list with randomized human delays &amp; daily inbox protection.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSetup((prev) => !prev)}
            className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-200 font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-emerald-400" />
            <span>{showSetup ? 'Hide Setup' : 'Provider Setup'}</span>
            {showSetup ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {runState === 'idle' ? (
            <button
              type="button"
              onClick={handleStartBatch}
              disabled={effectiveBatchCount === 0}
              className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-md shadow-emerald-500/20"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Start Auto-Send ({effectiveBatchCount} Leads)</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleTogglePause}
                className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                {runState === 'paused' ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
                <span>{runState === 'paused' ? 'Resume' : 'Pause'}</span>
              </button>
              <button
                type="button"
                onClick={handleStopBatch}
                className="px-3.5 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>Stop</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Live Drip Status Strip (When Running or Paused) */}
      {runState !== 'idle' && (
        <div className="px-5 py-3 bg-emerald-950/35 border-b border-emerald-500/25 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
          <div className="flex items-center gap-2.5 text-emerald-300">
            <Loader2 className={`w-4 h-4 ${runState === 'running' ? 'animate-spin' : ''}`} />
            <span>
              {countdownSec > 0
                ? `Human-delay safety wait: next email in ${countdownSec}s...`
                : currentTarget
                ? `Dispatching (${currentTarget.index}/${sessionTotal}): ${currentTarget.name} <${currentTarget.email}>`
                : 'Preparing next lead...'}
            </span>
          </div>
          <div className="flex items-center gap-4 text-[11px]">
            <span className="text-emerald-400">Sent: {sessionSent}/{sessionTotal}</span>
            {sessionFailed > 0 && <span className="text-rose-400">Failed: {sessionFailed}</span>}
            <span className="text-slate-400">Keep tab open until batch completes</span>
          </div>
        </div>
      )}

      {/* Quick Safe Drip Parameters Bar */}
      <div className="px-5 py-3 bg-[#050C18] border-b border-white/10 grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
        <div>
          <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
            Batch Size (This Run)
          </label>
          <select
            value={config.batchSize}
            disabled={runState !== 'idle'}
            onChange={(e) => updateCfg({ batchSize: Number(e.target.value) })}
            className="w-full bg-[#0B1526] border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-400"
          >
            {[5, 10, 15, 20, 25].map((n) => (
              <option key={n} value={n} className="bg-slate-900">
                {n} emails
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
            Daily Safety Cap
          </label>
          <select
            value={config.dailyCap}
            disabled={runState !== 'idle'}
            onChange={(e) => updateCfg({ dailyCap: Number(e.target.value) })}
            className="w-full bg-[#0B1526] border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-400"
          >
            {[15, 20, 25, 30, 40].map((n) => (
              <option key={n} value={n} className="bg-slate-900">
                Max {n} / day ({Math.max(0, n - todayCount)} left)
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
            Random Delay (Anti-Spam)
          </label>
          <select
            value={config.delayPreset}
            disabled={runState !== 'idle'}
            onChange={(e) => updateCfg({ delayPreset: e.target.value })}
            className="w-full bg-[#0B1526] border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-400"
          >
            {Object.entries(DELAY_PRESETS).map(([k, v]) => (
              <option key={k} value={k} className="bg-slate-900">
                {v.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col justify-center bg-[#0B1526] border border-white/10 rounded-lg px-3 py-1.5 font-mono">
          <span className="text-[10px] text-slate-400 uppercase">Ready In Active Filter</span>
          <span className="text-xs font-bold text-emerald-400 mt-0.5">
            {eligibleLeads.length} pending · {effectiveBatchCount} queued
          </span>
        </div>
      </div>

      {/* Collapsible Provider Setup Drawer */}
      {showSetup && (
        <div className="p-5 bg-[#060E1B] border-b border-white/10 space-y-4 text-xs">
          {/* Provider Tabs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {[
              { id: 'apps_script', title: 'Gmail Direct (Apps Script)', tag: '$0 Free · Easiest (60s)' },
              { id: 'brevo', title: 'Brevo SMTP API', tag: '300 Free / Day' },
              { id: 'resend', title: 'Resend API', tag: '100 Free / Day' }
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => updateCfg({ provider: p.id })}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  config.provider === p.id
                    ? 'bg-emerald-500/15 border-emerald-400/50 text-white'
                    : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                <div className="font-semibold text-xs">{p.title}</div>
                <div className={`text-[10px] font-mono mt-0.5 ${config.provider === p.id ? 'text-emerald-300' : 'text-slate-500'}`}>
                  {p.tag}
                </div>
              </button>
            ))}
          </div>

          {config.provider === 'apps_script' ? (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-[#0B1526] border border-emerald-500/25 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-emerald-300 font-semibold">
                    60-Second Free Gmail Bridge (Sends directly from your own Gmail inbox)
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyScript}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                  >
                    {copiedScript ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedScript ? 'Copied Script!' : 'Copy 22-Line Script'}</span>
                  </button>
                </div>
                <ol className="list-decimal list-inside text-[11px] text-slate-300 space-y-1">
                  <li>Open <span className="font-mono text-emerald-300">script.google.com</span> → New Project → paste the copied script → Save.</li>
                  <li>Click <strong className="text-white">Deploy → New Deployment → Web app</strong> → Execute as: <strong className="text-white">Me</strong> → Who has access: <strong className="text-white">Anyone</strong> → Authorize Gmail.</li>
                  <li>Copy the generated <span className="font-mono text-emerald-300">https://script.google.com/macros/s/.../exec</span> URL and paste it below.</li>
                </ol>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                    Google Apps Script Web App URL
                  </label>
                  <input
                    type="url"
                    value={config.scriptUrl}
                    onChange={(e) => updateCfg({ scriptUrl: e.target.value })}
                    placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                    className="w-full bg-[#030712] border border-white/15 focus:border-emerald-400 rounded-lg px-3 py-2 text-xs font-mono text-white placeholder:text-slate-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                    Sender Display Name
                  </label>
                  <input
                    type="text"
                    value={config.fromName}
                    onChange={(e) => updateCfg({ fromName: e.target.value })}
                    placeholder="Mohammed Qaraman"
                    className="w-full bg-[#030712] border border-white/15 focus:border-emerald-400 rounded-lg px-3 py-2 text-xs text-white focus:outline-none"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                  {config.provider === 'brevo' ? 'Brevo API Key (xkeysib-...)' : 'Resend API Key (re_...)'}
                </label>
                <input
                  type="password"
                  value={config.apiKey}
                  onChange={(e) => updateCfg({ apiKey: e.target.value })}
                  placeholder={config.provider === 'brevo' ? 'xkeysib-...' : 're_...'}
                  className="w-full bg-[#030712] border border-white/15 focus:border-emerald-400 rounded-lg px-3 py-2 text-xs font-mono text-white placeholder:text-slate-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                  Verified From Email
                </label>
                <input
                  type="email"
                  value={config.fromEmail}
                  onChange={(e) => updateCfg({ fromEmail: e.target.value })}
                  placeholder="support@nexus-os.store"
                  className="w-full bg-[#030712] border border-white/15 focus:border-emerald-400 rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                  Reply-To Email (Optional)
                </label>
                <input
                  type="email"
                  value={config.replyTo}
                  onChange={(e) => updateCfg({ replyTo: e.target.value })}
                  placeholder="your-gmail@gmail.com"
                  className="w-full bg-[#030712] border border-white/15 focus:border-emerald-400 rounded-lg px-3 py-2 text-xs font-mono text-white placeholder:text-slate-600 focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* 1-Click Live Test Row */}
          <div className="pt-2 border-t border-white/10 flex flex-col sm:flex-row sm:items-center gap-2.5">
            <input
              type="email"
              value={testEmailAddr}
              onChange={(e) => setTestEmailAddr(e.target.value)}
              placeholder="Enter YOUR email to send a live test first..."
              className="flex-1 bg-[#030712] border border-white/15 focus:border-emerald-400 rounded-lg px-3 py-2 text-xs font-mono text-white placeholder:text-slate-600 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleSendTest}
              disabled={isTesting}
              className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
            >
              {isTesting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5 text-emerald-400" />}
              <span>{isTesting ? 'Sending Test...' : 'Send Live Test Email'}</span>
            </button>
          </div>

          {testResult && (
            <div className={`p-3 rounded-lg border text-xs flex items-center gap-2 ${
              testResult.ok
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
            }`}>
              {testResult.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
              <span>{testResult.msg}</span>
            </div>
          )}
        </div>
      )}

      {/* Live Delivery Activity Log */}
      {logs.length > 0 && (
        <div className="px-5 py-3 bg-[#040914] space-y-2">
          <div className="flex items-center justify-between text-[10px] font-mono uppercase text-slate-500">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3 h-3 text-emerald-400" />
              Recent Auto-Send Activity Log ({logs.length})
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
                    entry.status === 'SENT'
                      ? 'bg-emerald-500/20 text-emerald-300'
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
