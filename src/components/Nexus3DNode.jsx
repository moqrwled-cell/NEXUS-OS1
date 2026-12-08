import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  RotateCcw,
  ArrowUpRight,
  FileText,
  Lock
} from 'lucide-react';

const DIAGNOSTIC_CASES = [
  {
    id: 'liability',
    tab: 'Liability Cap',
    fileName: 'Enterprise_MSA_Counterparty_v4.docx',
    section: '§ 12.1 · Limitation of Liability',
    statute: 'Delaware Chancery · Carve-Out Rule',
    severity: 'CRITICAL',
    exposureBefore: '$4.95M',
    exposureAfter: '$0',
    scoreBefore: 24,
    latency: '184ms',
    summary: 'Silent 99% cap cut without Track Changes—guts the $5M indemnity in § 14.1.',
    remedyNote: 'Restored mutual 12-month cap + express indemnity & gross negligence carve-out.',
    diffSegments: [
      { type: 'text', value: 'Aggregate liability of ' },
      { type: 'del', value: 'either Party' },
      { type: 'ins', value: 'Provider' },
      { type: 'text', value: ' under this Agreement shall not exceed fees paid in the prior ' },
      { type: 'del', value: 'twelve (12) months ($5,000,000)' },
      { type: 'ins', value: 'one (1) month ($41,600)' },
      { type: 'text', value: ', ' },
      { type: 'ins', value: 'including indemnification claims.' }
    ],
    resolvedSegments: [
      { type: 'text', value: 'Except for ' },
      { type: 'fix', value: 'indemnification under § 14.1, gross negligence, willful misconduct, or fraud' },
      { type: 'text', value: ', each Party’s aggregate liability shall not exceed total fees paid or payable in the prior ' },
      { type: 'fix', value: 'twelve (12) months ($5,000,000)' },
      { type: 'text', value: '.' }
    ]
  },
  {
    id: 'ucc',
    tab: 'UCC § 3-114',
    fileName: 'Apex_APA_Execution_Draft.docx',
    section: '§ 3.1 · Purchase Price Consideration',
    statute: 'UCC § 3-114 · Restatement § 203',
    severity: 'CRITICAL',
    exposureBefore: '$45,000',
    exposureAfter: '$0',
    scoreBefore: 35,
    latency: '142ms',
    summary: 'Spelled-out consideration conflicts with numeric figure—words legally govern.',
    remedyNote: 'Reconciled numeric consideration to match written words with controlling-words clause.',
    diffSegments: [
      { type: 'text', value: 'Buyer shall pay an aggregate cash Purchase Price of ' },
      { type: 'del', value: 'Two Million Four Hundred Fifty Thousand Dollars' },
      { type: 'text', value: ' (' },
      { type: 'ins', value: '$2,405,000' },
      { type: 'text', value: ') payable in immediately available funds at Closing.' }
    ],
    resolvedSegments: [
      { type: 'text', value: 'Buyer shall pay an aggregate cash Purchase Price of ' },
      { type: 'fix', value: 'Two Million Four Hundred Fifty Thousand Dollars ($2,450,000)' },
      { type: 'text', value: ' payable in immediately available funds at Closing.' }
    ]
  },
  {
    id: 'indemnity',
    tab: 'IP Indemnity',
    fileName: 'SaaS_Redline_CleanCopy.pdf',
    section: '§ 15.3 · Third-Party IP Defense',
    statute: 'Standard U.S. Commercial Allocation',
    severity: 'HIGH RISK',
    exposureBefore: 'Uncapped',
    exposureAfter: 'Protected',
    scoreBefore: 40,
    latency: '210ms',
    summary: 'Reverse indemnity inserted—shifts vendor’s patent defense burden onto Client.',
    remedyNote: 'Reinstated Provider IP defense duty with defense fees deemed direct damages.',
    diffSegments: [
      { type: 'del', value: 'Provider shall defend, indemnify, and hold harmless Client' },
      { type: 'ins', value: 'Client agrees to indemnify Provider' },
      { type: 'text', value: ' against any third-party claim alleging ' },
      { type: 'del', value: 'that the Deliverables infringe' },
      { type: 'ins', value: 'patent infringement arising from use of' },
      { type: 'text', value: ' third-party intellectual property rights.' }
    ],
    resolvedSegments: [
      { type: 'fix', value: 'Provider shall defend, indemnify, and hold harmless Client' },
      { type: 'text', value: ' against any third-party claim alleging that the Deliverables infringe any U.S. copyright, patent, or trade secret. ' },
      { type: 'fix', value: 'Defense costs shall constitute direct damages.' }
    ]
  }
];

export default function Nexus3DNode() {
  const navigate = useNavigate();
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [fixedMap, setFixedMap] = useState({});

  const active = DIAGNOSTIC_CASES[selectedIdx];
  const isFixed = Boolean(fixedMap[active.id]);

  const toggleFix = () => {
    setFixedMap((prev) => ({ ...prev, [active.id]: !prev[active.id] }));
  };

  return (
    <div className="w-full relative">
      {/* Subtle Ambient Emerald Edge Glow */}
      <div className="pointer-events-none absolute -inset-px rounded-2xl bg-gradient-to-b from-emerald-500/20 via-white/[0.06] to-transparent opacity-80" />

      <div className="relative w-full rounded-2xl bg-[#0D0E12] border border-white/[0.09] shadow-[0_28px_80px_rgba(0,0,0,0.85)] overflow-hidden text-left font-sans">
        {/* 1. Top Studio Window Chrome */}
        <div className="px-4 py-3 bg-[#131419] border-b border-white/[0.07] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="w-2.5 h-2.5 rounded-full bg-white/[0.12]" />
              <span className="w-2.5 h-2.5 rounded-full bg-white/[0.12]" />
              <span className={`w-2.5 h-2.5 rounded-full transition-colors ${isFixed ? 'bg-emerald-400' : 'bg-rose-400/90'}`} />
            </div>
            <div className="flex items-center gap-1.5 min-w-0 pl-1">
              <FileText size={12} className="text-zinc-500 shrink-0" />
              <span className="text-[11px] font-mono text-zinc-300 truncate">
                {active.fileName}
              </span>
            </div>
          </div>

          <span className="shrink-0 inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-[10px] font-mono text-emerald-400 tabular-nums">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>{active.latency} · RAM</span>
          </span>
        </div>

        {/* 2. Compact Segmented Case Switcher */}
        <div className="px-4 pt-3 pb-2.5 bg-[#0A0B0F] border-b border-white/[0.06]">
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-[#131419] border border-white/[0.06]">
            {DIAGNOSTIC_CASES.map((item, idx) => {
              const isSelected = idx === selectedIdx;
              const itemFixed = Boolean(fixedMap[item.id]);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className={`px-2.5 py-1.5 rounded-md text-[11px] font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    isSelected
                      ? 'bg-[#1D1F27] text-white shadow-sm ring-1 ring-white/[0.1]'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 transition-colors ${
                      itemFixed ? 'bg-emerald-400' : isSelected ? 'bg-rose-400' : 'bg-zinc-600'
                    }`}
                  />
                  <span className="truncate">{item.tab}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Live Status Telemetry Row */}
        <div className="grid grid-cols-3 divide-x divide-white/[0.06] bg-[#101116] border-b border-white/[0.06] text-center">
          <div className="py-2.5 px-2">
            <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">Status</div>
            <div className={`text-xs font-mono font-semibold mt-0.5 tabular-nums transition-colors ${
              isFixed ? 'text-emerald-400' : 'text-rose-400'
            }`}>
              {isFixed ? 'PROTECTED' : active.severity}
            </div>
          </div>
          <div className="py-2.5 px-2">
            <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">Exposure</div>
            <div className={`text-xs font-mono font-semibold mt-0.5 tabular-nums transition-colors ${
              isFixed ? 'text-emerald-400' : 'text-zinc-100'
            }`}>
              {isFixed ? active.exposureAfter : active.exposureBefore}
            </div>
          </div>
          <div className="py-2.5 px-2">
            <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">Integrity</div>
            <div className={`text-xs font-mono font-semibold mt-0.5 tabular-nums transition-colors ${
              isFixed ? 'text-emerald-400' : 'text-amber-400'
            }`}>
              {isFixed ? '100 / 100' : `${active.scoreBefore} / 100`}
            </div>
          </div>
        </div>

        {/* 4. Surgical Clause Canvas (Single Interactive Diff -> Resolved View) */}
        <div className="p-4 sm:p-5 bg-[#090A0D] space-y-3.5">
          {/* Clause Meta Bar */}
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
            <span className="text-zinc-300 font-medium">{active.section}</span>
            <span className="text-zinc-500 truncate">{active.statute}</span>
          </div>

          {/* Document Sheet Preview Box */}
          <AnimatePresence mode="wait">
            <motion.div
              key={`${active.id}-${isFixed ? 'fixed' : 'diff'}`}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className={`rounded-xl p-4 border transition-colors ${
                isFixed
                  ? 'bg-emerald-500/[0.04] border-emerald-500/30'
                  : 'bg-[#121318] border-white/[0.08]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2.5 pb-2 border-b border-white/[0.06] text-[10px] font-mono uppercase tracking-wider">
                {isFixed ? (
                  <span className="text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 size={12} />
                    <span>Amended Rider Applied · Ready to Execute</span>
                  </span>
                ) : (
                  <span className="text-rose-400 flex items-center gap-1.5">
                    <AlertTriangle size={12} />
                    <span>Unmarked Redline Detected</span>
                  </span>
                )}
                <span className="text-zinc-500">{isFixed ? 'Clean DOCX' : 'Myers Diff'}</span>
              </div>

              <p className="text-[13.5px] font-legal leading-[1.7] text-zinc-200">
                “
                {(isFixed ? active.resolvedSegments : active.diffSegments).map((seg, i) => {
                  if (seg.type === 'del') {
                    return (
                      <span
                        key={i}
                        className="line-through decoration-rose-400/80 text-rose-300/75 bg-rose-500/10 px-1 rounded mx-0.5"
                      >
                        {seg.value}
                      </span>
                    );
                  }
                  if (seg.type === 'ins') {
                    return (
                      <span
                        key={i}
                        className="text-amber-200 bg-amber-500/15 border-b border-amber-400/70 px-1 rounded-sm mx-0.5 font-medium"
                      >
                        {seg.value}
                      </span>
                    );
                  }
                  if (seg.type === 'fix') {
                    return (
                      <span
                        key={i}
                        className="text-emerald-300 bg-emerald-500/15 border-b border-emerald-400/60 px-1 rounded-sm font-medium"
                      >
                        {seg.value}
                      </span>
                    );
                  }
                  return <React.Fragment key={i}>{seg.value}</React.Fragment>;
                })}
                ”
              </p>
            </motion.div>
          </AnimatePresence>

          {/* 5. Interactive Solution Action Card */}
          <div className={`rounded-xl p-3.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
            isFixed
              ? 'bg-emerald-500/[0.06] border-emerald-500/25'
              : 'bg-[#121318] border-white/[0.07]'
          }`}>
            <div className="min-w-0">
              <div className={`text-[10px] font-mono uppercase tracking-wider mb-0.5 ${
                isFixed ? 'text-emerald-400' : 'text-zinc-400'
              }`}>
                {isFixed ? 'Resolution Verified' : 'Deterministic Finding'}
              </div>
              <p className="text-xs text-zinc-300 leading-relaxed">
                {isFixed ? active.remedyNote : active.summary}
              </p>
            </div>

            <button
              type="button"
              onClick={toggleFix}
              className={`shrink-0 px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                isFixed
                  ? 'bg-[#1A1C23] hover:bg-zinc-800 border border-white/[0.1] text-zinc-200'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-[0_6px_20px_rgba(16,185,129,0.25)]'
              }`}
            >
              {isFixed ? (
                <>
                  <RotateCcw size={12} />
                  <span>View Trap</span>
                </>
              ) : (
                <>
                  <Sparkles size={12} />
                  <span>Apply Fix Rider</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 6. Institutional Footer Bar */}
        <div className="px-4 py-2.5 bg-[#0C0D11] border-t border-white/[0.06] flex items-center justify-between gap-2 text-[11px] font-mono">
          <span className="flex items-center gap-1.5 text-zinc-400">
            <Lock size={11} className="text-emerald-500" />
            <span>ABA Rule 1.6 · 0 Bytes Sent</span>
          </span>
          <button
            type="button"
            onClick={() => navigate('/demo')}
            className="text-emerald-400 hover:text-emerald-300 flex items-center gap-1 transition-colors cursor-pointer"
          >
            <span>Test Your Own Draft</span>
            <ArrowUpRight size={12} />
          </button>
        </div>
      </div>
    </div>
  );
}
