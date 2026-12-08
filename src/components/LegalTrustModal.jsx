import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldCheck,
  Lock,
  Scale,
  X,
  CreditCard,
  Cpu,
  AlertCircle,
  CheckCircle2,
  Copy,
  Check,
  ArrowRight,
  HardDrive,
  FileCheck2
} from 'lucide-react';

const TABS = [
  {
    id: 'privacy',
    label: 'Privacy Policy',
    shortTag: 'Zero-Cloud',
    icon: Lock
  },
  {
    id: 'terms',
    label: 'Terms of Service',
    shortTag: 'Perpetual EULA',
    icon: Scale
  },
  {
    id: 'security',
    label: 'Security Architecture',
    shortTag: 'Local RAM',
    icon: Cpu
  },
  {
    id: 'refund',
    label: 'Refund Policy',
    shortTag: '30-Day Guarantee',
    icon: CreditCard
  }
];

const ETHICS_BRIEF_COPY = `NEXUS CONTRACTGUARD — ZERO-CLOUD CONFIDENTIALITY BRIEF (ABA MODEL RULE 1.6)
• Architecture: 100% client-side execution inside local browser RAM & isolated Web Workers.
• Cloud Egress: 0 bytes of contract text, party names, financial terms, or exhibits transmitted externally.
• AI Training: Zero LLM API calls; zero model training or remote document telemetry.
• Verification: Reproducible offline — open /demo, enable Airplane Mode / Wi-Fi Off, and audit any .docx or .pdf while monitoring Chrome DevTools Network (0 requests).
• Billing: Processed exclusively by PCI-DSS Level 1 Merchant of Record (Whop Inc.).
• Support: support@nexus-os.store | https://nexus-os.store`;

export default function LegalTrustModal({ isOpen, onClose, initialTab = 'privacy', onOpenSupport }) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [copiedBrief, setCopiedBrief] = useState(false);

  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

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

  const handleCopyBrief = () => {
    navigator.clipboard?.writeText(ETHICS_BRIEF_COPY);
    setCopiedBrief(true);
    setTimeout(() => setCopiedBrief(false), 2500);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/82 backdrop-blur-md overflow-y-auto">
        <div className="fixed inset-0" onClick={onClose} />

        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: 10 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className="relative w-full max-w-4xl max-h-[90vh] rounded-2xl border border-white/[0.1] bg-[#09090B] shadow-[0_28px_90px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col font-sans text-zinc-200 z-10"
        >
          {/* Subtle top emerald accent hairline */}
          <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-emerald-500/70 to-transparent shrink-0" />

          {/* Header */}
          <div className="px-6 py-4 bg-[#111115] border-b border-white/[0.06] flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400 shrink-0">
                <ShieldCheck size={19} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-serif font-normal text-white tracking-tight">
                    Legal Governance &amp; Compliance Center
                  </h3>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/25">
                    ABA Model Rule 1.6
                  </span>
                  <span className="hidden sm:inline text-[10px] font-mono text-zinc-500">
                    Updated Dec 2026 · v2.4
                  </span>
                </div>
                <p className="text-xs text-zinc-400 mt-0.5 truncate">
                  Zero-cloud confidentiality commitments, perpetual EULA terms, and local sandbox topology
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyBrief}
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#18181B] hover:bg-zinc-800 border border-white/[0.08] text-[11px] font-mono text-zinc-300 transition-colors cursor-pointer"
                title="Copy 1-page summary for Managing Partner or IT InfoSec"
              >
                {copiedBrief ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} className="text-zinc-400" />}
                <span>{copiedBrief ? 'Copied InfoSec Brief' : 'Copy Ethics Brief'}</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close legal compliance modal"
                className="w-8 h-8 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] border border-transparent hover:border-white/[0.08] flex items-center justify-center transition-colors cursor-pointer"
                title="Close (Esc)"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Segmented Pill Navigation Bar */}
          <div className="px-4 sm:px-6 py-3 bg-[#0C0C0F] border-b border-white/[0.06] shrink-0">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3 py-2 rounded-lg border text-left transition-all flex items-center gap-2.5 cursor-pointer ${
                      isActive
                        ? 'bg-[#15151A] border-emerald-500/40 text-white shadow-sm'
                        : 'bg-[#111115] border-white/[0.06] hover:border-white/[0.14] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Icon size={14} className={isActive ? 'text-emerald-400 shrink-0' : 'text-zinc-500 shrink-0'} />
                    <div className="min-w-0">
                      <div className="text-xs font-medium leading-tight truncate">{tab.label}</div>
                      <div className={`text-[10px] font-mono truncate mt-0.5 ${isActive ? 'text-emerald-400/90' : 'text-zinc-500'}`}>
                        {tab.shortTag}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Modal Body */}
          <div className="p-5 sm:p-6 overflow-y-auto custom-scrollbar flex-1 text-xs leading-relaxed space-y-5 bg-[#09090B]">
            {/* TAB 1: PRIVACY POLICY (ZERO-CLOUD) */}
            {activeTab === 'privacy' && (
              <div className="space-y-5">
                {/* Summary KPI Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-xl bg-[#111115] border border-white/[0.08]">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">Document Upload</div>
                    <div className="text-sm font-mono font-semibold text-emerald-400 mt-1">0 Bytes Transmitted</div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">100% browser RAM execution</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#111115] border border-white/[0.08]">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">AI / LLM Training</div>
                    <div className="text-sm font-mono font-semibold text-white mt-1">Strictly Prohibited</div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">Deterministic AST · zero LLM APIs</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#111115] border border-white/[0.08]">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">Ethics Alignment</div>
                    <div className="text-sm font-mono font-semibold text-white mt-1">ABA Model Rule 1.6</div>
                    <div className="text-[11px] text-zinc-400 mt-0.5">Verifiable offline in DevTools</div>
                  </div>
                </div>

                <div className="divide-y divide-white/[0.06] rounded-xl bg-[#111115] border border-white/[0.08]">
                  <div className="p-4 sm:p-5 space-y-2">
                    <h4 className="text-xs font-semibold text-zinc-100 flex items-center gap-2">
                      <span className="font-mono text-[10px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 px-1.5 py-0.5 rounded">01</span>
                      <span>Information ContractGuard Never Collects</span>
                    </h4>
                    <ul className="space-y-2 text-zinc-400 pl-1">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 size={13} className="text-emerald-400 shrink-0 mt-0.5" />
                        <span><strong className="text-zinc-200 font-medium">Zero Document Ingestion on Remote Servers:</strong> Contract text, party identities, financial terms, schedules, and redline history remain exclusively inside your local browser volatile memory (RAM).</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 size={13} className="text-emerald-400 shrink-0 mt-0.5" />
                        <span><strong className="text-zinc-200 font-medium">Zero Third-Party AI Calls:</strong> ContractGuard contains no external LLM endpoints, analytics trackers on contract bodies, or hidden telemetry payloads.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 size={13} className="text-emerald-400 shrink-0 mt-0.5" />
                        <span><strong className="text-zinc-200 font-medium">Zero File Retention:</strong> Closing your browser tab or clicking Reset flushes working memory immediately; saved local sessions live only in your browser&apos;s IndexedDB and support 1-click purge.</span>
                      </li>
                    </ul>
                  </div>

                  <div className="p-4 sm:p-5 space-y-1.5">
                    <h4 className="text-xs font-semibold text-zinc-100 flex items-center gap-2">
                      <span className="font-mono text-[10px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 px-1.5 py-0.5 rounded">02</span>
                      <span>Attorney-Client Privilege &amp; ABA Model Rule 1.6(c)</span>
                    </h4>
                    <p className="text-zinc-400 leading-relaxed">
                      ABA Model Rule 1.6(c) obligates counsel to make reasonable efforts to prevent unauthorized disclosure of client information. Because all parsing, Myers diffing, PII scrubbing, Bates stamping, and Word/PDF generation execute locally on your workstation without third-party cloud storage, no Business Associate Agreement (BAA) or third-party data processor disclosure is triggered for contract content.
                    </p>
                  </div>

                  <div className="p-4 sm:p-5 space-y-1.5">
                    <h4 className="text-xs font-semibold text-zinc-100 flex items-center gap-2">
                      <span className="font-mono text-[10px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 px-1.5 py-0.5 rounded">03</span>
                      <span>Commercial Billing &amp; Licensing Records</span>
                    </h4>
                    <p className="text-zinc-400 leading-relaxed">
                      Payment credentials are processed exclusively by our PCI-DSS Level 1 Merchant of Record (<strong className="text-zinc-200 font-medium">Whop Inc. / Stripe</strong>). Nexus never sees or stores your card number—only the purchaser email and issued license record needed for key recovery, tax receipts, and refund support.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: TERMS OF SERVICE (EULA) */}
            {activeTab === 'terms' && (
              <div className="space-y-5">
                <div className="p-4 rounded-xl bg-[#111115] border border-white/[0.08] border-l-2 border-l-emerald-500 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400">
                      Perpetual Workstation License Grant
                    </span>
                    <p className="text-zinc-300 mt-1">
                      Pay once for perpetual ownership—no recurring annual SaaS seat tax, per-document fees, or forced cloud lock-in.
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] font-mono text-zinc-300 bg-[#18181B] border border-white/[0.08] px-3 py-1.5 rounded-lg">
                    $199 Solo · $299 Firm (5 Seats)
                  </span>
                </div>

                <div className="divide-y divide-white/[0.06] rounded-xl bg-[#111115] border border-white/[0.08]">
                  <div className="p-4 sm:p-5 space-y-2">
                    <h4 className="text-xs font-semibold text-zinc-100">1. Licensed Seat Scope &amp; Hardware Portability</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                      <div className="p-3.5 rounded-lg bg-[#09090B] border border-white/[0.06]">
                        <div className="text-xs font-semibold text-white">Solo Counsel ($199 One-Time)</div>
                        <p className="text-[11.5px] text-zinc-400 mt-1 leading-relaxed">
                          Grants one (1) perpetual workstation seat for an individual practitioner. Includes single-click hardware release inside Settings whenever you upgrade or replace your computer.
                        </p>
                      </div>
                      <div className="p-3.5 rounded-lg bg-[#09090B] border border-emerald-500/20">
                        <div className="text-xs font-semibold text-emerald-300">Law Firm Suite ($299 One-Time)</div>
                        <p className="text-[11.5px] text-zinc-400 mt-1 leading-relaxed">
                          Grants five (5) independent perpetual workstation seats across attorneys and paralegals, unlocking Smart PII Redaction, Bates Stamping, and all 12 U.S. Commercial Templates + DOCX/PDF export.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 sm:p-5 space-y-1.5">
                    <h4 className="text-xs font-semibold text-zinc-100 flex items-center gap-1.5">
                      <AlertCircle size={14} className="text-amber-400 shrink-0" />
                      <span>2. Independent Counsel Responsibility (Not Legal Advice)</span>
                    </h4>
                    <p className="text-zinc-400 leading-relaxed">
                      Nexus ContractGuard is a deterministic computational verification workstation designed to assist licensed attorneys and contract professionals. It is not a law firm, does not establish an attorney-client relationship, and does not constitute formal legal advice. Reviewing counsel retains sole professional judgment and ethical responsibility for all final executed terms.
                    </p>
                  </div>

                  <div className="p-4 sm:p-5 space-y-1.5">
                    <h4 className="text-xs font-semibold text-zinc-100">3. Cryptographic Binding &amp; Acceptable Use</h4>
                    <p className="text-zinc-400 leading-relaxed">
                      License keys bind locally via an in-browser SHA-256 workstation profile. You may transfer seats cleanly using Deactivate Workstation. Reselling keys, sharing seats beyond your licensed tier, or reverse-engineering licensing protections terminates the license grant.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: SECURITY ARCHITECTURE */}
            {activeTab === 'security' && (
              <div className="space-y-5">
                {/* Visual Local Data-Flow Topology */}
                <div className="p-4 sm:p-5 rounded-xl bg-[#111115] border border-white/[0.08]">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400">
                      Sandboxed Execution Pipeline (Zero Network Egress)
                    </span>
                    <span className="text-[10px] font-mono text-zinc-500">Verifiable via Chrome DevTools</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center text-center">
                    <div className="p-3 rounded-lg bg-[#09090B] border border-white/[0.06]">
                      <FileCheck2 size={16} className="text-zinc-300 mx-auto mb-1.5" />
                      <div className="text-xs font-medium text-zinc-100">1. Local File Drop</div>
                      <div className="text-[10.5px] font-mono text-zinc-500 mt-0.5">.docx / .pdf read via FileReader</div>
                    </div>
                    <div className="p-3 rounded-lg bg-[#09090B] border border-emerald-500/25">
                      <Cpu size={16} className="text-emerald-400 mx-auto mb-1.5" />
                      <div className="text-xs font-medium text-white">2. Local RAM Web Worker</div>
                      <div className="text-[10.5px] font-mono text-emerald-400/90 mt-0.5">AST · Diff · PII · Matrix (0 B sent)</div>
                    </div>
                    <div className="p-3 rounded-lg bg-[#09090B] border border-white/[0.06]">
                      <HardDrive size={16} className="text-zinc-300 mx-auto mb-1.5" />
                      <div className="text-xs font-medium text-zinc-100">3. Direct Disk Export</div>
                      <div className="text-[10.5px] font-mono text-zinc-500 mt-0.5">In-RAM Blob → .docx / .pdf</div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-4 rounded-xl bg-[#111115] border border-white/[0.08] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <h5 className="font-semibold text-zinc-100 text-xs">Volatile Browser RAM</h5>
                      <span className="text-[10px] font-mono text-emerald-400">Web Workers</span>
                    </div>
                    <p className="text-zinc-400 text-[11.5px] leading-relaxed">
                      Mammoth DOCX extraction, pdfjs-dist parsing, Myers LCS diffing, and pdf-lib stamping execute in isolated browser threads and clear on reset or tab exit.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#111115] border border-white/[0.08] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <h5 className="font-semibold text-zinc-100 text-xs">Origin-Isolated Audit Vault</h5>
                      <span className="text-[10px] font-mono text-zinc-400">IndexedDB</span>
                    </div>
                    <p className="text-zinc-400 text-[11.5px] leading-relaxed">
                      Optional saved audit snapshots reside exclusively inside your own computer&apos;s local IndexedDB storage—never synced externally—with instant 1-click matter purge.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#111115] border border-white/[0.08] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <h5 className="font-semibold text-zinc-100 text-xs">Offline Workstation Readiness</h5>
                      <span className="text-[10px] font-mono text-zinc-400">Airplane Mode</span>
                    </div>
                    <p className="text-zinc-400 text-[11.5px] leading-relaxed">
                      Once loaded, every audit, redline diff, PII redaction, Bates stamp, and template export works with Wi-Fi physically disconnected.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#111115] border border-white/[0.08] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <h5 className="font-semibold text-zinc-100 text-xs">GDPR / CCPA Data Residency</h5>
                      <span className="text-[10px] font-mono text-zinc-400">By Architecture</span>
                    </div>
                    <p className="text-zinc-400 text-[11.5px] leading-relaxed">
                      Because client contracts never cross network borders or touch external processors, cross-border data residency compliance is preserved inherently.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: REFUND POLICY */}
            {activeTab === 'refund' && (
              <div className="space-y-5">
                <div className="p-4 rounded-xl bg-[#111115] border border-white/[0.08] border-l-2 border-l-emerald-500 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400">
                      Transparent 30-Day Money-Back Guarantee
                    </span>
                    <p className="text-zinc-300 mt-1">
                      Evaluate 3 real contracts free before paying—and every lifetime license is backed by a full 30-day refund window.
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 px-3 py-1.5 rounded-lg">
                    Whop Buyer Protection
                  </span>
                </div>

                <div className="divide-y divide-white/[0.06] rounded-xl bg-[#111115] border border-white/[0.08]">
                  <div className="p-4 sm:p-5 space-y-1.5">
                    <h4 className="text-xs font-semibold text-zinc-100">1. Try Free on Your Own Drafts First</h4>
                    <p className="text-zinc-400 leading-relaxed">
                      Every attorney receives <strong className="text-emerald-400 font-medium">3 unrestricted audits</strong> in the live <span className="font-mono text-zinc-200">/demo</span> studio—no email wall or credit card—so you can confirm parsing accuracy on your real Word (.docx) or PDF agreements before purchasing.
                    </p>
                  </div>

                  <div className="p-4 sm:p-5 space-y-1.5">
                    <h4 className="text-xs font-semibold text-zinc-100">2. Instant License Issuance &amp; Tax Receipt</h4>
                    <p className="text-zinc-400 leading-relaxed">
                      Immediately upon checkout confirmation through Whop / Stripe, your cryptographic workstation key(s) display on screen, unlock the workstation automatically, and arrive by email with an itemized tax receipt.
                    </p>
                  </div>

                  <div className="p-4 sm:p-5 space-y-1.5">
                    <h4 className="text-xs font-semibold text-zinc-100">3. Fast 30-Day Full Refund Process</h4>
                    <p className="text-zinc-400 leading-relaxed">
                      If ContractGuard does not fit your practice workflow or exhibits any unresolved compatibility issue within <strong className="text-zinc-200 font-medium">30 calendar days</strong> of purchase, email <span className="font-mono text-zinc-200">support@nexus-os.store</span> with your order ID for a prompt 100% refund processed back to your original payment method.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-3.5 bg-[#0C0C0F] border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] font-mono text-zinc-500 shrink-0">
            <span className="flex items-center gap-2">
              Direct Desk:{' '}
              {onOpenSupport ? (
                <button
                  type="button"
                  onClick={onOpenSupport}
                  className="text-zinc-300 hover:text-emerald-400 underline underline-offset-4 transition-colors cursor-pointer"
                >
                  support@nexus-os.store
                </button>
              ) : (
                <a
                  href="mailto:support@nexus-os.store"
                  className="text-zinc-300 hover:text-emerald-400 transition-colors"
                >
                  support@nexus-os.store
                </a>
              )}
            </span>

            <div className="flex items-center gap-2">
              {onOpenSupport && (
                <button
                  type="button"
                  onClick={onOpenSupport}
                  className="px-3.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-300 font-sans font-medium text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>Ask Ethics / Licensing Question</span>
                  <ArrowRight size={12} />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-sans font-semibold text-xs transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
