import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Zap,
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
  Laptop,
  Plus,
  RefreshCw,
  ShieldCheck
} from 'lucide-react';

export const AUTO_SEND_STORAGE_KEY = 'nexus_war_room_autosend_cfg_v2';
export const LOCAL_DAEMON_URL = 'http://127.0.0.1:4789';

export const DEFAULT_AUTO_SEND_CONFIG = {
  mode: 'local_pc', // 'local_pc' (Primary, Zero SaaS) | 'cloud_relay'
  daemonUrl: LOCAL_DAEMON_URL,
  pin: '2026',
  batchSize: 20,
  onePerDomain: true,
  delayPreset: 'safe', // 'fast' (25-45s) | 'safe' (45-85s) | 'ultra' (85-130s)
  // Optional cloud fallback fields
  provider: 'apps_script',
  scriptUrl: '',
  scriptSecret: 'nexus2026',
  apiKey: '',
  fromEmail: 'support@nexus-os.store',
  fromName: 'Mohammed Qaraman',
  replyTo: ''
};

const DELAY_PRESETS = {
  fast: { label: '25-45s (Moderate)', minSec: 25, maxSec: 45 },
  safe: { label: '45-85s (Recommended · Anti-Spam)', minSec: 45, maxSec: 85 },
  ultra: { label: '85-130s (Ultra-Safe)', minSec: 85, maxSec: 130 }
};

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
  if (cfg.mode === 'local_pc') return true;
  if (cfg.provider === 'apps_script') {
    return Boolean(cfg.scriptUrl && cfg.scriptUrl.trim().startsWith('https://script.google.com/macros/s/'));
  }
  return Boolean(cfg.apiKey && cfg.apiKey.trim().length >= 8 && cfg.fromEmail && cfg.fromEmail.includes('@'));
}

/**
 * Unified single-email dispatch helper used by both Auto-Sender and individual War Room rows.
 * In `local_pc` mode it hits http://127.0.0.1:4789/send-one with permanent disk deduplication.
 */
export async function sendEmailViaRelay(config, { leadId, to, toName, subject, body }) {
  const baseUrl = (config.daemonUrl || LOCAL_DAEMON_URL).replace(/\/+$/, '');

  if (config.mode === 'local_pc') {
    try {
      const resp = await fetch(`${baseUrl}/send-one`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-WarRoom-Pin': config.pin || '2026'
        },
        body: JSON.stringify({
          leadId: leadId || '',
          to,
          toName: toName || '',
          subject,
          body,
          onePerDomain: config.onePerDomain !== false
        })
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data.ok) {
        return { ok: true, messageId: data.messageId, provider: `Local PC (${data.accountEmail})` };
      }
      return {
        ok: false,
        duplicate: Boolean(data.duplicate),
        error: data.reason || data.error || `Local PC Daemon returned HTTP ${resp.status}`
      };
    } catch {
      return {
        ok: false,
        error: 'Local PC Mailer is not running. Double-click local-mailer/Start_WarRoom_Local_Mailer.bat first.'
      };
    }
  }

  // Fallback cloud relay
  const endpoints = ['/api/war-room-send', '/.netlify/functions/war-room-send'];
  for (const endpoint of endpoints) {
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-WarRoom-Pin': config.pin || '2026'
        },
        body: JSON.stringify({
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
        })
      });
      const ct = resp.headers.get('content-type') || '';
      if (resp.status === 404 || !ct.includes('application/json')) continue;
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data.ok) return { ok: true, messageId: data.messageId, provider: data.provider };
      return { ok: false, error: data.error || `Relay error (${resp.status})` };
    } catch {
      // continue
    }
  }
  return { ok: false, error: 'Relay unreachable.' };
}

export default function WarRoomAutoSender({
  filteredLeads = [],
  activeTab = 'attorneys',
  selectedAngle = 'wifioff',
  contactedMap = {},
  contactedEmailSet = new Set(),
  generateEmailData,
  onSyncDaemonSentEmails,
  onShowToast,
  config,
  onConfigChange
}) {
  const [daemonOnline, setDaemonOnline] = useState(false);
  const [daemonStatus, setDaemonStatus] = useState(null);
  const [isChecking, setIsChecking] = useState(false);
  const [showAccountsDrawer, setShowAccountsDrawer] = useState(false);

  // Add Account Form State
  const [newAcc, setNewAcc] = useState({
    preset: 'gmail',
    email: '',
    password: '',
    fromName: 'Mohammed Qaraman',
    replyTo: '',
    host: '',
    port: '587',
    dailyCap: 25
  });
  const [isAddingAcc, setIsAddingAcc] = useState(false);
  const [accMessage, setAccMessage] = useState(null);

  // Live Self-Test
  const [testEmail, setTestEmail] = useState('');
  const [isTesting, setIsTesting] = useState(false);
  const [testFeedback, setTestFeedback] = useState(null);

  const syncedCountRef = useRef(0);
  const baseUrl = (config.daemonUrl || LOCAL_DAEMON_URL).replace(/\/+$/, '');

  const fetchDaemonStatus = useCallback(async (quiet = true) => {
    if (!quiet) setIsChecking(true);
    try {
      const resp = await fetch(`${baseUrl}/status`, {
        method: 'GET',
        headers: { 'X-WarRoom-Pin': config.pin || '2026' }
      });
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      const data = await resp.json();
      if (data.ok) {
        setDaemonOnline(true);
        setDaemonStatus(data);
        const sentList = data.ledger?.sentEmailsList || [];
        if (sentList.length !== syncedCountRef.current) {
          syncedCountRef.current = sentList.length;
          onSyncDaemonSentEmails?.(sentList);
        }
      }
    } catch {
      setDaemonOnline(false);
    } finally {
      if (!quiet) setIsChecking(false);
    }
  }, [baseUrl, config.pin, onSyncDaemonSentEmails]);

  // Poll local PC daemon cleanly (every 3s while running, every 8s when idle — near-zero CPU!)
  useEffect(() => {
    fetchDaemonStatus(true);
    const intervalMs = daemonStatus?.queue?.status === 'running' ? 2500 : 8000;
    const timer = setInterval(() => fetchDaemonStatus(true), intervalMs);
    return () => clearInterval(timer);
  }, [fetchDaemonStatus, daemonStatus?.queue?.status]);

  const daemonSentSet = useMemo(() => {
    const set = new Set();
    (daemonStatus?.ledger?.sentEmailsList || []).forEach((e) => set.add(String(e).toLowerCase().trim()));
    return set;
  }, [daemonStatus?.ledger?.sentEmailsList]);

  // Build strict email-deduplicated eligible queue from currently filtered leads
  const eligibleLeads = useMemo(() => {
    const seenEmail = new Set();
    const out = [];
    for (const item of filteredLeads) {
      const em = String(item?.email || '').trim().toLowerCase();
      if (!em || !em.includes('@')) continue;
      if (seenEmail.has(em)) continue;
      if (contactedMap[item.id]) continue;
      if (contactedEmailSet.has(em)) continue;
      if (daemonSentSet.has(em)) continue;
      if (activeTab === 'creators' && item.wave === 'skip_paid') continue;
      seenEmail.add(em);
      out.push(item);
    }
    return out;
  }, [filteredLeads, contactedMap, contactedEmailSet, daemonSentSet, activeTab]);

  const accounts = daemonStatus?.accounts || [];
  const totalCapToday = daemonStatus?.ledger?.totalCapacityToday || 0;
  const sentToday = daemonStatus?.ledger?.sentToday || 0;
  const remainingBudget = Math.max(0, totalCapToday - sentToday);
  const queueInfo = daemonStatus?.queue || { status: 'idle', total: 0, sent: 0, skipped: 0, failed: 0, nextInSec: 0 };
  const effectiveBatchCount = Math.min(eligibleLeads.length, Number(config.batchSize) || 20, remainingBudget || 999);

  const updateCfg = (patch) => onConfigChange({ ...config, ...patch });

  const handleAddAccount = async (e) => {
    e.preventDefault();
    setAccMessage(null);
    setIsAddingAcc(true);
    try {
      const resp = await fetch(`${baseUrl}/accounts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-WarRoom-Pin': config.pin || '2026'
        },
        body: JSON.stringify(newAcc)
      });
      const data = await resp.json();
      if (resp.ok && data.ok) {
        setAccMessage({ ok: true, msg: `Verified & connected ${newAcc.email}!` });
        setNewAcc((prev) => ({ ...prev, email: '', password: '' }));
        onShowToast?.(`Connected sender inbox ${data.account.email}`);
        fetchDaemonStatus(true);
      } else {
        setAccMessage({ ok: false, msg: data.error || 'Failed to verify SMTP login.' });
      }
    } catch {
      setAccMessage({ ok: false, msg: 'Start local-mailer/Start_WarRoom_Local_Mailer.bat first.' });
    } finally {
      setIsAddingAcc(false);
    }
  };

  const handleDeleteAccount = async (id) => {
    try {
      await fetch(`${baseUrl}/accounts/${id}`, {
        method: 'DELETE',
        headers: { 'X-WarRoom-Pin': config.pin || '2026' }
      });
      fetchDaemonStatus(true);
      onShowToast?.('Removed sender inbox.');
    } catch {
      // ignore
    }
  };

  const handleSendTest = async () => {
    if (!testEmail.trim() || !testEmail.includes('@')) {
      setTestFeedback({ ok: false, msg: 'Enter your own email address to receive the test.' });
      return;
    }
    setIsTesting(true);
    setTestFeedback(null);
    try {
      const resp = await fetch(`${baseUrl}/test`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-WarRoom-Pin': config.pin || '2026'
        },
        body: JSON.stringify({ to: testEmail.trim() })
      });
      const data = await resp.json();
      if (resp.ok && data.ok) {
        setTestFeedback({ ok: true, msg: `Delivered from ${data.accountEmail} — check your inbox!` });
        fetchDaemonStatus(true);
      } else {
        setTestFeedback({ ok: false, msg: data.error || 'Test failed.' });
      }
    } catch {
      setTestFeedback({ ok: false, msg: 'Local PC Mailer is offline.' });
    } finally {
      setIsTesting(false);
    }
  };

  const handleStartLocalDrip = async () => {
    if (!daemonOnline) {
      setShowAccountsDrawer(true);
      onShowToast?.('Double-click local-mailer/Start_WarRoom_Local_Mailer.bat on your PC first.');
      return;
    }
    if (accounts.length === 0) {
      setShowAccountsDrawer(true);
      onShowToast?.('Add at least 1 Gmail/Outlook sender account in Local PC Accounts.');
      return;
    }
    if (remainingBudget <= 0) {
      onShowToast?.(`Today's safe inbox capacity (${totalCapToday}/day) reached. Add another inbox or wait until tomorrow.`);
      return;
    }
    const count = Math.min(eligibleLeads.length, Number(config.batchSize) || 20, remainingBudget);
    if (count <= 0) {
      onShowToast?.('No new unsent leads in the current filter (all duplicates protected).');
      return;
    }

    const preset = DELAY_PRESETS[config.delayPreset] || DELAY_PRESETS.safe;
    const payloadItems = eligibleLeads.slice(0, count).map((lead) => {
      const mail = generateEmailData(lead, activeTab, selectedAngle);
      return {
        leadId: lead.id,
        to: mail.email,
        toName: mail.name,
        subject: mail.subject,
        body: mail.body
      };
    });

    try {
      const resp = await fetch(`${baseUrl}/queue/start`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-WarRoom-Pin': config.pin || '2026'
        },
        body: JSON.stringify({
          items: payloadItems,
          onePerDomain: config.onePerDomain !== false,
          minDelaySec: preset.minSec,
          maxDelaySec: preset.maxSec
        })
      });
      const data = await resp.json();
      if (resp.ok && data.ok) {
        onShowToast?.(`Local PC Daemon queued ${data.queued} unique emails in background!`);
        fetchDaemonStatus(true);
      } else {
        onShowToast?.(data.error || 'Could not start local drip queue.');
      }
    } catch {
      onShowToast?.('Could not reach Local PC Daemon on 127.0.0.1:4789.');
    }
  };

  const handleQueueAction = async (action) => {
    try {
      await fetch(`${baseUrl}/queue/${action}`, {
        method: 'POST',
        headers: { 'X-WarRoom-Pin': config.pin || '2026' }
      });
      fetchDaemonStatus(true);
    } catch {
      // ignore
    }
  };

  return (
    <div className="rounded-2xl bg-[#071120] border border-emerald-500/35 shadow-xl overflow-hidden">
      {/* Header Bar */}
      <div className="px-5 py-3.5 bg-[#0A1629] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={`w-9 h-9 rounded-xl border flex items-center justify-center ${
            queueInfo.status === 'running'
              ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300 animate-pulse'
              : daemonOnline
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
          }`}>
            <Laptop className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-white tracking-tight">
                Local PC Auto-Sender Engine
              </h3>
              <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                queueInfo.status === 'running'
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                  : daemonOnline
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
              }`}>
                {queueInfo.status === 'running'
                  ? `DRIPPING · ${daemonStatus?.memoryMB || 25} MB RAM`
                  : daemonOnline
                  ? `ONLINE · ${daemonStatus?.memoryMB || 25} MB RAM · ${accounts.length} INBOX${accounts.length === 1 ? '' : 'ES'}`
                  : 'OFFLINE — START LOCAL DAEMON'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Zero third-party SaaS providers · Multi-inbox rotation on your PC · Permanent disk deduplication (never emails the same address twice).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fetchDaemonStatus(false)}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white cursor-pointer"
            title="Refresh local PC daemon status"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin text-emerald-400' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => setShowAccountsDrawer((prev) => !prev)}
            className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-200 font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-emerald-400" />
            <span>Inboxes ({accounts.length})</span>
            {showAccountsDrawer ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {queueInfo.status === 'idle' ? (
            <button
              type="button"
              onClick={handleStartLocalDrip}
              disabled={!daemonOnline || accounts.length === 0 || effectiveBatchCount === 0}
              className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-md shadow-emerald-500/20"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Start Auto-Send ({effectiveBatchCount})</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleQueueAction(queueInfo.status === 'paused' ? 'resume' : 'pause')}
                className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                {queueInfo.status === 'paused' ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
                <span>{queueInfo.status === 'paused' ? 'Resume' : 'Pause'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleQueueAction('stop')}
                className="px-3.5 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>Stop</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Offline Quick-Start Banner */}
      {!daemonOnline && (
        <div className="px-5 py-3.5 bg-amber-500/[0.07] border-b border-amber-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-start gap-2.5 text-amber-200">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <strong className="text-white">Start Your Local PC Mailer:</strong> Double-click{' '}
              <span className="font-mono text-emerald-300 bg-black/40 px-1.5 py-0.5 rounded">
                local-mailer\Start_WarRoom_Local_Mailer.bat
              </span>{' '}
              on your computer. It runs silently (~25 MB RAM, 0% CPU idle) and connects automatically.
            </div>
          </div>
          <button
            type="button"
            onClick={() => fetchDaemonStatus(false)}
            className="shrink-0 px-3 py-1.5 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-200 font-mono text-[11px] cursor-pointer"
          >
            Re-check Connection
          </button>
        </div>
      )}

      {/* Live Background Drip Progress Bar */}
      {queueInfo.status !== 'idle' && (
        <div className="px-5 py-3 bg-emerald-950/35 border-b border-emerald-500/25 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
          <div className="flex items-center gap-2.5 text-emerald-300">
            <Loader2 className={`w-4 h-4 ${queueInfo.status === 'running' ? 'animate-spin' : ''}`} />
            <span>
              {queueInfo.nextInSec > 0
                ? `Anti-spam random delay: next email in ${queueInfo.nextInSec}s (safe to close browser tab)`
                : queueInfo.currentTarget
                ? `Sending (${queueInfo.currentTarget.index}/${queueInfo.total}): ${queueInfo.currentTarget.name} <${queueInfo.currentTarget.email}>`
                : 'Processing background queue...'}
            </span>
          </div>
          <div className="flex items-center gap-3 text-[11px]">
            <span className="text-emerald-400">Sent: {queueInfo.sent}/{queueInfo.total}</span>
            {queueInfo.skipped > 0 && <span className="text-amber-300">Dedup Skipped: {queueInfo.skipped}</span>}
            {queueInfo.failed > 0 && <span className="text-rose-400">Failed: {queueInfo.failed}</span>}
          </div>
        </div>
      )}

      {/* Safe Controls & Permanent Ledger KPI Strip */}
      <div className="px-5 py-3 bg-[#050C18] border-b border-white/10 grid grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
        <div>
          <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Batch Size</label>
          <select
            value={config.batchSize}
            disabled={queueInfo.status !== 'idle'}
            onChange={(e) => updateCfg({ batchSize: Number(e.target.value) })}
            className="w-full bg-[#0B1526] border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-400"
          >
            {[5, 10, 20, 30, 50, 100].map((n) => (
              <option key={n} value={n} className="bg-slate-900">{n} unique leads</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Random Delay</label>
          <select
            value={config.delayPreset}
            disabled={queueInfo.status !== 'idle'}
            onChange={(e) => updateCfg({ delayPreset: e.target.value })}
            className="w-full bg-[#0B1526] border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-400"
          >
            {Object.entries(DELAY_PRESETS).map(([k, v]) => (
              <option key={k} value={k} className="bg-slate-900">{v.label}</option>
            ))}
          </select>
        </div>

        <div className="flex flex-col justify-center">
          <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">1 Email / Firm Domain</label>
          <button
            type="button"
            disabled={queueInfo.status !== 'idle'}
            onClick={() => updateCfg({ onePerDomain: !config.onePerDomain })}
            className={`px-2.5 py-1.5 rounded-lg border font-mono text-[11px] flex items-center justify-center gap-1.5 cursor-pointer ${
              config.onePerDomain !== false
                ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                : 'bg-white/5 border-white/15 text-slate-400'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{config.onePerDomain !== false ? 'LOCKED ON' : 'OFF'}</span>
          </button>
        </div>

        <div className="bg-[#0B1526] border border-white/10 rounded-lg px-3 py-1.5 font-mono flex flex-col justify-center">
          <span className="text-[10px] text-slate-400 uppercase">Today&apos;s Capacity</span>
          <span className="text-xs font-bold text-emerald-400 mt-0.5">
            {sentToday} / {totalCapToday} sent ({remainingBudget} left)
          </span>
        </div>

        <div className="bg-[#0B1526] border border-white/10 rounded-lg px-3 py-1.5 font-mono flex flex-col justify-center">
          <span className="text-[10px] text-slate-400 uppercase">Permanent Dedup Ledger</span>
          <span className="text-xs font-bold text-white mt-0.5">
            {daemonStatus?.ledger?.totalUniqueEmailsSent || 0} locked · {eligibleLeads.length} unsent
          </span>
        </div>
      </div>

      {/* Multi-Inbox Accounts Manager Drawer */}
      {showAccountsDrawer && (
        <div className="p-5 bg-[#060E1B] border-b border-white/10 space-y-4 text-xs">
          {/* Active Accounts List */}
          {accounts.length > 0 && (
            <div className="space-y-2">
              <div className="text-[10px] font-mono uppercase text-emerald-400">
                Active Rotation Inboxes ({accounts.length}) — Auto-Rotates to Prevent Spam Bans
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {accounts.map((acc) => (
                  <div
                    key={acc.id}
                    className="p-3 rounded-xl bg-[#0B1526] border border-white/10 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-xs text-white truncate flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>{acc.email}</span>
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                        {acc.preset.toUpperCase()} · Today: {acc.sentToday}/{acc.dailyCap}
                        {acc.inCooldown ? ' · COOLDOWN 30m' : ' · HEALTHY'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteAccount(acc.id)}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 cursor-pointer"
                      title="Remove inbox"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Add New Inbox Form */}
          <form onSubmit={handleAddAccount} className="p-4 rounded-xl bg-[#0B1526] border border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-white flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5 text-emerald-400" />
                Add Your Own Email Account (Add 2–5 Inboxes to Scale Safely Without Spam Bans)
              </span>
              <span className="text-[10px] font-mono text-slate-400">Saved ONLY on your local PC disk</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Mailbox Type</label>
                <select
                  value={newAcc.preset}
                  onChange={(e) => setNewAcc({ ...newAcc, preset: e.target.value })}
                  className="w-full bg-[#030712] border border-white/15 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
                >
                  <option value="gmail" className="bg-slate-900">Gmail (App Password)</option>
                  <option value="outlook" className="bg-slate-900">Outlook / Hotmail</option>
                  <option value="zoho" className="bg-slate-900">Zoho Mail</option>
                  <option value="namecheap" className="bg-slate-900">Namecheap Private Email</option>
                  <option value="custom" className="bg-slate-900">Custom SMTP Host</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Your Email Address</label>
                <input
                  type="email"
                  required
                  value={newAcc.email}
                  onChange={(e) => setNewAcc({ ...newAcc, email: e.target.value })}
                  placeholder="you@gmail.com"
                  className="w-full bg-[#030712] border border-white/15 rounded-lg px-2.5 py-2 text-xs font-mono text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-400"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                  App Password (16 chars for Gmail)
                </label>
                <input
                  type="password"
                  required
                  value={newAcc.password}
                  onChange={(e) => setNewAcc({ ...newAcc, password: e.target.value })}
                  placeholder="xxxx xxxx xxxx xxxx"
                  className="w-full bg-[#030712] border border-white/15 rounded-lg px-2.5 py-2 text-xs font-mono text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-400"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Safe Daily Cap / Inbox</label>
                <input
                  type="number"
                  min={5}
                  max={100}
                  value={newAcc.dailyCap}
                  onChange={(e) => setNewAcc({ ...newAcc, dailyCap: Number(e.target.value) })}
                  className="w-full bg-[#030712] border border-white/15 rounded-lg px-2.5 py-2 text-xs font-mono text-white focus:outline-none focus:border-emerald-400"
                />
              </div>
            </div>

            {newAcc.preset === 'custom' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={newAcc.host}
                  onChange={(e) => setNewAcc({ ...newAcc, host: e.target.value })}
                  placeholder="SMTP Host (e.g. smtp.yourdomain.com)"
                  className="bg-[#030712] border border-white/15 rounded-lg px-2.5 py-2 text-xs font-mono text-white focus:outline-none"
                />
                <input
                  type="number"
                  value={newAcc.port}
                  onChange={(e) => setNewAcc({ ...newAcc, port: e.target.value })}
                  placeholder="Port (465 or 587)"
                  className="bg-[#030712] border border-white/15 rounded-lg px-2.5 py-2 text-xs font-mono text-white focus:outline-none"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-slate-400">
                Gmail tip: Google Account → Security → 2-Step Verification → <strong className="text-slate-200">App Passwords</strong>.
              </span>
              <button
                type="submit"
                disabled={isAddingAcc || !daemonOnline}
                className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                {isAddingAcc ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                <span>{isAddingAcc ? 'Verifying SMTP...' : 'Verify & Add Inbox'}</span>
              </button>
            </div>

            {accMessage && (
              <div className={`p-2.5 rounded-lg border text-xs flex items-center gap-2 ${
                accMessage.ok
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
              }`}>
                {accMessage.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                <span>{accMessage.msg}</span>
              </div>
            )}
          </form>

          {/* 1-Click Self-Test */}
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="email"
              value={testEmail}
              onChange={(e) => setTestEmail(e.target.value)}
              placeholder="Send a live self-test to your email before starting..."
              className="flex-1 bg-[#030712] border border-white/15 focus:border-emerald-400 rounded-lg px-3 py-2 text-xs font-mono text-white placeholder:text-slate-600 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleSendTest}
              disabled={isTesting || !daemonOnline || accounts.length === 0}
              className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 disabled:opacity-40 border border-white/15 text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              {isTesting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5 text-emerald-400" />}
              <span>Send Test Email</span>
            </button>
          </div>
          {testFeedback && (
            <div className={`p-2.5 rounded-lg border text-xs ${
              testFeedback.ok ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
            }`}>
              {testFeedback.msg}
            </div>
          )}
        </div>
      )}

      {/* Live Local Daemon Activity Log */}
      {(daemonStatus?.logs || []).length > 0 && (
        <div className="px-5 py-3 bg-[#040914] space-y-2">
          <div className="flex items-center justify-between text-[10px] font-mono uppercase text-slate-500">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3 h-3 text-emerald-400" />
              Local PC Delivery &amp; Deduplication Log ({daemonStatus.logs.length})
            </span>
          </div>
          <div className="max-h-32 overflow-y-auto space-y-1 pr-1">
            {daemonStatus.logs.slice(0, 15).map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-2 text-[11px] font-mono py-1 px-2.5 rounded bg-white/[0.02] border border-white/[0.04]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0 ${
                    entry.status === 'SENT' || entry.status === 'TEST_OK' || entry.status === 'CONNECTED'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : entry.status === 'SKIPPED' || entry.status === 'COOLDOWN'
                      ? 'bg-amber-500/20 text-amber-300'
                      : entry.status === 'FAILED' || entry.status === 'STOPPED'
                      ? 'bg-rose-500/20 text-rose-300'
                      : 'bg-white/10 text-slate-300'
                  }`}>
                    {entry.status}
                  </span>
                  <span className="text-slate-200 truncate">{entry.name}</span>
                  {entry.email && entry.email !== '-' && (
                    <span className="text-slate-500 truncate hidden sm:inline">&lt;{entry.email}&gt;</span>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-slate-400 truncate max-w-[220px] hidden md:inline">{entry.detail}</span>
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
