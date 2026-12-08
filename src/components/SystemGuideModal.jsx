import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  ShieldCheck,
  FileCheck,
  Search,
  Sparkles,
  EyeOff,
  Layers,
  BookOpen,
  Database,
  ArrowRight,
  CheckCircle2,
  Scale,
  Lock,
  AlertTriangle,
  Play,
  RotateCcw
} from 'lucide-react';

const GUIDE_MODULES = [
  { id: 'analyzer', label: 'Audit & Diff', short: '4 Engines', icon: ShieldCheck },
  { id: 'liability', label: 'Liability Matrix', short: '7 Vectors', icon: Scale },
  { id: 'redact', label: 'PII Redactor', short: 'Rule 5.2', icon: EyeOff },
  { id: 'bates', label: 'Bates Stamping', short: 'Discovery', icon: Layers },
  { id: 'templates', label: 'Templates & Vault', short: '12 Models', icon: BookOpen }
];

const STATE_RIDER_PREVIEWS = {
  CA: {
    title: 'California Statutory Rider',
    citation: 'Cal. Civ. Code § 1671 · Cal. Bus. & Prof. § 16600',
    clause: 'R.1 Liquidated Damages & Non-Compete Savings. Liquidated damages comply with Cal. Civ. Code § 1671; any post-employment restraint void under § 16600 is severed automatically.'
  },
  DE: {
    title: 'Delaware Corporate Standard',
    citation: '6 Del. C. § 18-101 · DGCL · Court of Chancery',
    clause: 'Exclusive forum lies in the Delaware Court of Chancery; indemnification carve-outs supersede aggregate liability ceilings.'
  },
  NY: {
    title: 'New York Commercial Rider',
    citation: 'N.Y. Gen. Oblig. Law § 5-1401 · § 5-701',
    clause: 'Enforceable New York choice-of-law for commercial transactions exceeding $250,000 without conflict-of-laws reference.'
  },
  TX: {
    title: 'Texas Statutory Addendum',
    citation: 'Tex. Bus. & Com. Code § 15.50 · § 26.01',
    clause: 'Includes Texas statutory property notice, express negligence rule compliance, and mutual jury waiver.'
  }
};

export default function SystemGuideModal({
  isOpen,
  onClose,
  activeTab = 'analyzer',
  onSelectTab,
  onLaunchTool
}) {
  const [localTab, setLocalTab] = useState(activeTab === 'history' ? 'templates' : activeTab);
  // Interactive mini-sandbox states
  const [auditSimulated, setAuditSimulated] = useState(false);
  const [liabilityFixed, setLiabilityFixed] = useState(false);
  const [maskStyle, setMaskStyle] = useState('block'); // 'block' | 'label' | 'asterisk'
  const [batesPrefix, setBatesPrefix] = useState('EX-');
  const [batesStart, setBatesStart] = useState('0001');
  const [previewStateCode, setPreviewStateCode] = useState('CA');

  useEffect(() => {
    if (isOpen && activeTab) {
      setLocalTab(activeTab === 'history' ? 'templates' : activeTab);
    }
  }, [isOpen, activeTab]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const selectModule = (id) => {
    setLocalTab(id);
    if (onSelectTab) {
      onSelectTab(id === 'liability' ? 'analyzer' : id);
    }
  };

  const launchCurrent = () => {
    if (!onLaunchTool) {
      onClose();
      return;
    }
    if (localTab === 'liability') {
      onLaunchTool('analyzer', 'liability');
    } else if (localTab === 'analyzer') {
      onLaunchTool('analyzer', 'single');
    } else {
      onLaunchTool(localTab);
    }
  };

  const maskedSsn = maskStyle === 'block' ? '███████████' : maskStyle === 'label' ? '[REDACTED-SSN]' : '***-**-6789';
  const maskedAcct = maskStyle === 'block' ? '██████████████' : maskStyle === 'label' ? '[REDACTED-BANK]' : '****-****-5502';
  const maskedEmail = maskStyle === 'block' ? '██████████████████████' : maskStyle === 'label' ? '[REDACTED-EMAIL]' : 'j***@vancestrustee.com';
  const stateRider = STATE_RIDER_PREVIEWS[previewStateCode];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/82 backdrop-blur-md overflow-y-auto">
        <div className="fixed inset-0" onClick={onClose} />

        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: 10 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className="relative w-full max-w-4xl max-h-[90vh] bg-[#09090B] border border-white/[0.1] rounded-2xl shadow-[0_28px_90px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden z-10 font-sans text-zinc-200"
        >
          <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-emerald-500/70 to-transparent shrink-0" />

          {/* Header */}
          <div className="px-6 py-4 bg-[#111115] border-b border-white/[0.06] flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400 shrink-0">
                <Sparkles size={18} />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-serif font-normal text-white tracking-tight">
                    Interactive Workstation Guide
                  </h3>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/25">
                    Live Mini-Sandbox
                  </span>
                </div>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Click through interactive simulations below to master every ContractGuard workflow in 60 seconds
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] border border-transparent hover:border-white/[0.08] flex items-center justify-center transition-colors cursor-pointer"
              title="Close guide (Esc)"
            >
              <X size={16} />
            </button>
          </div>

          {/* Interactive Module Stepper */}
          <div className="px-4 sm:px-6 py-3 bg-[#0C0C0F] border-b border-white/[0.06] shrink-0">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
              {GUIDE_MODULES.map((mod, idx) => {
                const Icon = mod.icon;
                const isActive = localTab === mod.id;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => selectModule(mod.id)}
                    className={`px-3 py-2 rounded-lg border text-left transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#15151A] border-emerald-500/45 text-white'
                        : 'bg-[#111115] border-white/[0.06] hover:border-white/[0.14] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className={`font-mono text-[10px] tabular-nums ${isActive ? 'text-emerald-400' : 'text-zinc-600'}`}>
                        0{idx + 1}
                      </span>
                      <Icon size={12} className={isActive ? 'text-emerald-400' : 'text-zinc-500'} />
                    </div>
                    <div className="text-[11.5px] font-medium truncate">{mod.label}</div>
                    <div className="text-[10px] font-mono text-zinc-500 truncate">{mod.short}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interactive Body */}
          <div className="p-5 sm:p-6 overflow-y-auto custom-scrollbar flex-1 space-y-5 bg-[#09090B]">
            {/* MODULE 1: AUDIT & REDLINE DIFF */}
            {localTab === 'analyzer' && (
              <div className="space-y-4">
                {/* 3-Step Visual Workflow */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
                  <div className="p-3.5 rounded-xl bg-[#111115] border border-white/[0.08]">
                    <span className="font-mono text-[10px] text-emerald-400">STEP 01</span>
                    <div className="font-semibold text-zinc-100 mt-1">Drop Word or PDF Draft</div>
                    <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">
                      Upload any <span className="font-mono text-zinc-300">.docx</span>, <span className="font-mono text-zinc-300">.pdf</span>, or paste text directly into local RAM.
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#111115] border border-white/[0.08]">
                    <span className="font-mono text-[10px] text-emerald-400">STEP 02</span>
                    <div className="font-semibold text-zinc-100 mt-1">Run Deterministic AST Audit</div>
                    <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">
                      Catches broken section links, missing exhibits, undefined terms, and UCC § 3-114 dollar typos.
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#111115] border border-white/[0.08]">
                    <span className="font-mono text-[10px] text-emerald-400">STEP 03</span>
                    <div className="font-semibold text-zinc-100 mt-1">Export Rider or Compare Diff</div>
                    <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">
                      Export a Word (.docx) Amendment Rider or switch to Redline Diff to catch unmarked counterparty edits.
                    </p>
                  </div>
                </div>

                {/* Live Interactive Audit Simulation */}
                <div className="rounded-xl bg-[#111115] border border-white/[0.1] overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#15151A] border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-zinc-300 flex items-center gap-2">
                      <FileCheck size={13} className="text-emerald-400" />
                      Interactive Try-It: Sample Clause Inspection
                    </span>
                    <button
                      type="button"
                      onClick={() => setAuditSimulated((prev) => !prev)}
                      className={`px-3 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                        auditSimulated
                          ? 'bg-[#1D1F27] text-zinc-200 border border-white/[0.1]'
                          : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      }`}
                    >
                      {auditSimulated ? <RotateCcw size={11} /> : <Play size={11} className="fill-current" />}
                      <span>{auditSimulated ? 'Reset Clause' : 'Simulate AST Scan'}</span>
                    </button>
                  </div>

                  <div className="p-4 space-y-3 bg-[#09090B]">
                    <p className="text-[13px] font-legal text-zinc-200 leading-relaxed p-3.5 rounded-lg bg-[#111115] border border-white/[0.06]">
                      “4.1 Purchase Price. Buyer shall pay{' '}
                      <span className={auditSimulated ? 'bg-amber-500/20 text-amber-200 border-b border-amber-400 px-1 rounded-sm font-medium' : ''}>
                        Two Hundred Fifty Thousand Dollars ($205,000)
                      </span>{' '}
                      at Closing pursuant to{' '}
                      <span className={auditSimulated ? 'bg-rose-500/20 text-rose-300 border-b border-rose-400 px-1 rounded-sm font-medium' : ''}>
                        Section 14.8
                      </span>{' '}
                      and deliver the schedules listed in{' '}
                      <span className={auditSimulated ? 'bg-rose-500/20 text-rose-300 border-b border-rose-400 px-1 rounded-sm font-medium' : ''}>
                        Exhibit C
                      </span>.”
                    </p>

                    {auditSimulated ? (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
                        <div className="p-3 rounded-lg bg-amber-500/[0.06] border border-amber-500/25">
                          <div className="font-mono text-amber-400 font-semibold">UCC § 3-114 MISMATCH</div>
                          <div className="text-zinc-300 mt-1">$45,000 discrepancy: words ($250k) govern over figures ($205k).</div>
                        </div>
                        <div className="p-3 rounded-lg bg-rose-500/[0.06] border border-rose-500/25">
                          <div className="font-mono text-rose-400 font-semibold">BROKEN CROSS-REF</div>
                          <div className="text-zinc-300 mt-1">Section 14.8 does not exist in this agreement tree.</div>
                        </div>
                        <div className="p-3 rounded-lg bg-rose-500/[0.06] border border-rose-500/25">
                          <div className="font-mono text-rose-400 font-semibold">MISSING EXHIBIT</div>
                          <div className="text-zinc-300 mt-1">Exhibit C is incorporated by reference but omitted.</div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-[11px] font-mono text-zinc-500 flex items-center gap-2">
                        <Search size={12} className="text-emerald-400" />
                        <span>Click &ldquo;Simulate AST Scan&rdquo; above to see all 3 hidden defects flag deterministically.</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Quick Launch Cards for the 4 Analyzer Sub-Modes */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  {[
                    { mode: 'single', title: 'Single Draft Audit', desc: 'AST + UCC + Exhibits' },
                    { mode: 'comparative', title: 'Redline Diff', desc: 'Myers Word-by-Word' },
                    { mode: 'harmonizer', title: 'Deed Proofreader', desc: '100% Anchor Lock' },
                    { mode: 'liability', title: 'Liability Matrix', desc: '7 Interlock Vectors' }
                  ].map((item) => (
                    <button
                      key={item.mode}
                      type="button"
                      onClick={() => onLaunchTool && onLaunchTool('analyzer', item.mode)}
                      className="p-3 rounded-lg bg-[#111115] hover:bg-[#15151A] border border-white/[0.08] hover:border-emerald-500/35 text-left transition-colors cursor-pointer"
                    >
                      <div className="font-semibold text-zinc-100 text-[11.5px]">{item.title}</div>
                      <div className="text-[10px] font-mono text-zinc-500 mt-0.5">{item.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* MODULE 2: LIABILITY & INDEMNITY MATRIX */}
            {localTab === 'liability' && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#111115] border border-white/[0.08] border-l-2 border-l-emerald-500">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-400">
                    Interlocking Risk Reconciler (7 Commercial Vectors)
                  </div>
                  <p className="text-xs text-zinc-300 mt-1 leading-relaxed">
                    Cross-examines your Indemnification, Aggregate Liability Cap, Consequential Damages Waiver, Sole Remedy, and Insurance Minimums to catch silent conflicts—then drafts a Delaware carve-out rider in one click.
                  </p>
                </div>

                <div className="rounded-xl bg-[#111115] border border-white/[0.1] overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#15151A] border-b border-white/[0.06] flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-zinc-300">
                      Interactive Try-It: Cap vs. Indemnity Interlock
                    </span>
                    <button
                      type="button"
                      onClick={() => setLiabilityFixed((prev) => !prev)}
                      className={`px-3 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                        liabilityFixed
                          ? 'bg-[#1D1F27] text-zinc-200 border border-white/[0.1]'
                          : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      }`}
                    >
                      {liabilityFixed ? <RotateCcw size={11} /> : <Sparkles size={11} />}
                      <span>{liabilityFixed ? 'Show Gutted Trap' : 'Insert Carve-Out Rider'}</span>
                    </button>
                  </div>

                  <div className="p-4 bg-[#09090B] space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="p-3.5 rounded-lg bg-[#111115] border border-white/[0.06]">
                        <div className="text-[10px] font-mono text-zinc-500 mb-1">SECTION 8 · IP INDEMNITY</div>
                        <p className="font-legal text-zinc-200 text-[12.5px]">
                          “Vendor shall indemnify and defend Client up to <span className="text-emerald-400 font-semibold">$5,000,000</span> for third-party IP claims.”
                        </p>
                      </div>
                      <div className={`p-3.5 rounded-lg border transition-colors ${
                        liabilityFixed ? 'bg-emerald-500/[0.05] border-emerald-500/30' : 'bg-rose-500/[0.05] border-rose-500/25'
                      }`}>
                        <div className="text-[10px] font-mono text-zinc-400 mb-1">SECTION 12 · AGGREGATE CAP</div>
                        <p className="font-legal text-zinc-200 text-[12.5px]">
                          {liabilityFixed ? (
                            <>“<span className="text-emerald-300 font-medium">Except for indemnification under Section 8</span>, aggregate liability shall not exceed $50,000.”</>
                          ) : (
                            <>“In no event shall Vendor&apos;s total aggregate liability under this Agreement exceed <span className="text-rose-400 font-semibold">$50,000</span>.”</>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className={`p-3 rounded-lg border flex items-center justify-between gap-3 text-xs font-mono ${
                      liabilityFixed
                        ? 'bg-emerald-500/[0.06] border-emerald-500/30 text-emerald-300'
                        : 'bg-rose-500/[0.06] border-rose-500/30 text-rose-300'
                    }`}>
                      <span className="flex items-center gap-2">
                        {liabilityFixed ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
                        <span>
                          {liabilityFixed
                            ? 'AIRTIGHT (100/100) · Full $5,000,000 IP indemnity preserved.'
                            : 'CRITICAL LEAK (18/100) · Blank $50k cap silently guts $4.95M of indemnity.'}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* MODULE 3: SMART PII REDACTOR */}
            {localTab === 'redact' && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#111115] border border-white/[0.08] border-l-2 border-l-emerald-500">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-400">
                    Fed. R. Civ. P. 5.2 Client-Side Redaction
                  </div>
                  <p className="text-xs text-zinc-300 mt-1 leading-relaxed">
                    Scrubs SSNs, EINs, bank routing numbers, credit cards, IPs, emails, and custom client codenames directly in RAM and outputs a flattened, black-ink redacted PDF with zero hidden text layers.
                  </p>
                </div>

                {/* Interactive Masking Style Playground */}
                <div className="rounded-xl bg-[#111115] border border-white/[0.1] overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#15151A] border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-zinc-300">
                      Interactive Try-It: Switch Masking Style Live
                    </span>
                    <div className="flex items-center gap-1.5">
                      {[
                        { id: 'block', label: 'Judicial Block' },
                        { id: 'label', label: 'Semantic Tag' },
                        { id: 'asterisk', label: 'Partial Mask' }
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setMaskStyle(opt.id)}
                          className={`px-2.5 py-1 rounded text-[11px] font-mono transition-colors cursor-pointer ${
                            maskStyle === opt.id
                              ? 'bg-emerald-600 text-white font-semibold'
                              : 'bg-[#09090B] text-zinc-400 hover:text-zinc-200 border border-white/[0.08]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 bg-[#09090B] grid grid-cols-1 md:grid-cols-2 gap-3 text-[11.5px] font-mono">
                    <div className="p-3.5 rounded-lg bg-[#111115] border border-white/[0.06] space-y-1.5">
                      <div className="text-[10px] text-zinc-500 uppercase">Raw Discovery Exhibit</div>
                      <p className="text-zinc-300 leading-relaxed">
                        Escrow Account: <span className="text-rose-300">4421-9981-5502</span><br />
                        Signatory SSN: <span className="text-rose-300">000-45-6789</span><br />
                        Wire Contact: <span className="text-rose-300">jvance@vancestrustee.com</span>
                      </p>
                    </div>
                    <div className="p-3.5 rounded-lg bg-[#111115] border border-emerald-500/25 space-y-1.5">
                      <div className="text-[10px] text-emerald-400 uppercase">Sanitized In-RAM Output</div>
                      <p className="text-zinc-200 leading-relaxed">
                        Escrow Account: <span className="text-emerald-300 font-semibold">{maskedAcct}</span><br />
                        Signatory SSN: <span className="text-emerald-300 font-semibold">{maskedSsn}</span><br />
                        Wire Contact: <span className="text-emerald-300 font-semibold">{maskedEmail}</span>
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* MODULE 4: BATES STAMPING */}
            {localTab === 'bates' && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#111115] border border-white/[0.08] border-l-2 border-l-emerald-500">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-400">
                    Multi-PDF Discovery Binder &amp; Sequential Bates Engine
                  </div>
                  <p className="text-xs text-zinc-300 mt-1 leading-relaxed">
                    Merge and Bates-number multiple evidentiary PDFs inside browser memory using pdf-lib—complete with opaque white contrast backing pills and an exportable production manifest.
                  </p>
                </div>

                {/* Interactive Bates Preview */}
                <div className="rounded-xl bg-[#111115] border border-white/[0.1] p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                  <div className="md:col-span-6 space-y-3 text-xs">
                    <div>
                      <div className="text-[10px] font-mono uppercase text-zinc-500 mb-1.5">1. Pick Docket Prefix</div>
                      <div className="flex flex-wrap gap-1.5">
                        {['EX-', 'PLTF-', 'DEF-', 'CONF-'].map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => setBatesPrefix(p)}
                            className={`px-2.5 py-1 rounded font-mono text-[11px] cursor-pointer transition-colors ${
                              batesPrefix === p
                                ? 'bg-emerald-600 text-white font-semibold'
                                : 'bg-[#09090B] text-zinc-400 border border-white/[0.08] hover:text-zinc-200'
                            }`}
                          >
                            {p}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="text-[10px] font-mono uppercase text-zinc-500 mb-1.5">2. Starting Sequence</div>
                      <div className="flex flex-wrap gap-1.5">
                        {['0001', '0042', '000100'].map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => setBatesStart(s)}
                            className={`px-2.5 py-1 rounded font-mono text-[11px] cursor-pointer transition-colors ${
                              batesStart === s
                                ? 'bg-emerald-600 text-white font-semibold'
                                : 'bg-[#09090B] text-zinc-400 border border-white/[0.08] hover:text-zinc-200'
                            }`}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Mini Paper Stamp Visual */}
                  <div className="md:col-span-6">
                    <div className="rounded-lg bg-[#FAF9F5] text-stone-900 p-4 border border-stone-300 shadow-lg relative min-h-[135px] flex flex-col justify-between font-legal">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-stone-600 border-b border-stone-300 pb-1">
                          TRIAL EXHIBIT A — FINANCIAL LEDGER
                        </div>
                        <div className="mt-2 space-y-1.5">
                          <div className="h-1.5 bg-stone-300 rounded w-5/6" />
                          <div className="h-1.5 bg-stone-300 rounded w-4/6" />
                          <div className="h-1.5 bg-stone-200 rounded w-3/4" />
                        </div>
                      </div>
                      <div className="flex justify-end pt-3">
                        <span className="px-2 py-0.5 bg-white border border-stone-900 font-mono text-[11px] font-bold tracking-wider text-black shadow-sm">
                          {batesPrefix}{batesStart}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* MODULE 5: 12 TEMPLATES & LOCAL AUDIT VAULT */}
            {localTab === 'templates' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-4 rounded-xl bg-[#111115] border border-white/[0.08] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-zinc-100">12 Official U.S. Templates</span>
                      <span className="text-[10px] font-mono text-emerald-400">DOCX + PDF</span>
                    </div>
                    <p className="text-[11.5px] text-zinc-400 leading-relaxed">
                      Land PSA, NNN Lease, Delaware APA &amp; LLC Operating Agreement, MSA, Mutual NDA (DTSA + AI Zero-Training), Executive Employment (409A + OWBPA), Promissory Note (UCC Art. 9), and Settlement Release.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#111115] border border-white/[0.08] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-zinc-100 flex items-center gap-1.5">
                        <Database size={13} className="text-emerald-400" />
                        <span>Local IndexedDB Audit Vault</span>
                      </span>
                      <span className="text-[10px] font-mono text-zinc-400">1-Click Purge</span>
                    </div>
                    <p className="text-[11.5px] text-zinc-400 leading-relaxed">
                      Every audit saves locally on your own computer for instant reopening, and clears permanently in one click when a matter closes.
                    </p>
                  </div>
                </div>

                {/* Interactive State Rider Selector */}
                <div className="rounded-xl bg-[#111115] border border-white/[0.1] overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#15151A] border-b border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-zinc-300">
                      Interactive Try-It: Append State Statutory Rider
                    </span>
                    <div className="flex items-center gap-1.5">
                      {Object.keys(STATE_RIDER_PREVIEWS).map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => setPreviewStateCode(code)}
                          className={`px-2.5 py-1 rounded font-mono text-[11px] cursor-pointer transition-colors ${
                            previewStateCode === code
                              ? 'bg-emerald-600 text-white font-semibold'
                              : 'bg-[#09090B] text-zinc-400 border border-white/[0.08] hover:text-zinc-200'
                          }`}
                        >
                          {code}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="p-4 bg-[#09090B] space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                      <span className="text-emerald-400 font-semibold">{stateRider.title}</span>
                      <span className="text-zinc-500">{stateRider.citation}</span>
                    </div>
                    <p className="text-[12.5px] font-legal text-zinc-200 leading-relaxed">
                      “{stateRider.clause}”
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer Action */}
          <div className="px-6 py-3.5 border-t border-white/[0.06] bg-[#0C0C0F] flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-500">
              <Lock size={12} className="text-emerald-500" />
              <span>100% Local RAM Sandbox · Zero Cloud Transmission</span>
            </div>

            <button
              type="button"
              onClick={launchCurrent}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Launch {GUIDE_MODULES.find((m) => m.id === localTab)?.label || 'Workspace'}</span>
              <ArrowRight size={13} />
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
