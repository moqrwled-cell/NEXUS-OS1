import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Key,
  Loader2,
  ArrowLeft,
  ShieldAlert,
  Lock,
  FileText,
  ShieldCheck
} from 'lucide-react';
import { grantToolAccess, validateEnterpriseKey } from '../utils/auth';
import { bindKeyToCurrentDevice } from '../utils/licenseManager';
import { openSeamlessCheckout } from '../utils/checkoutPopup';
import LicensePlanModal from '../components/LicensePlanModal';

export default function Login() {
  const [licenseKey, setLicenseKey] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPlanModal, setShowPlanModal] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    if (e) e.preventDefault();
    setError('');

    const input = licenseKey.trim();
    if (!input) {
      setError('Please enter your cryptographic license key.');
      return;
    }

    setIsLoading(true);

    const validation = validateEnterpriseKey(input);
    if (validation.valid) {
      try {
        await bindKeyToCurrentDevice(validation.key || input);
      } catch {
        // Fallback for non-hardware bound keys
      }

      const urlParams = new URLSearchParams(window.location.search);
      const redirectPath = urlParams.get('redirect') || 'contractcompare';

      grantToolAccess(input, redirectPath === 'hub' ? 'all' : redirectPath);
      setIsLoading(false);

      if (redirectPath === 'hub') {
        navigate('/app/contractcompare');
      } else {
        navigate(`/app/${redirectPath}`);
      }
      return;
    }

    setError(validation.reason || 'Invalid license key format. Expected: CG-SOLO-..., CG-FIRM-..., or NX-XXXX-XXXX-XXXX');
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#09090B] p-4 font-sans text-zinc-100 antialiased relative" dir="ltr">
      <div className="w-full max-w-md relative">
        <div className="pointer-events-none absolute -inset-px rounded-2xl bg-gradient-to-b from-emerald-500/20 via-white/[0.06] to-transparent opacity-80" />

        <div className="relative p-7 sm:p-8 rounded-2xl bg-[#111115] border border-white/[0.09] shadow-[0_28px_80px_rgba(0,0,0,0.85)] overflow-hidden">
          {/* Brand & Portal Header */}
          <div className="text-center mb-6 flex flex-col items-center">
            <img
              src="/brand/logo-horizontal.svg"
              alt="Nexus ContractGuard"
              className="h-7 w-auto object-contain mb-5"
            />
            <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center mb-3 text-emerald-400">
              <Key size={20} />
            </div>
            <h1 className="text-2xl font-serif font-normal text-white tracking-tight">
              Workstation License Sign In
            </h1>
            <p className="text-xs text-zinc-400 mt-1 font-mono">
              Local SHA-256 Binding · Zero Cloud Account Required
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs flex items-start gap-2">
              <ShieldAlert size={14} className="shrink-0 mt-0.5 text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          {/* License Key Form */}
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-[11px] font-mono text-zinc-400 uppercase tracking-wider mb-1.5">
                Perpetual License Key
              </label>
              <input
                type="text"
                value={licenseKey}
                onChange={(e) => setLicenseKey(e.target.value.toUpperCase())}
                placeholder="CG-SOLO-... or CG-FIRM-..."
                className="w-full bg-[#09090B] border border-white/[0.1] focus:border-emerald-500/70 rounded-lg px-4 py-3 text-center font-mono text-sm text-white placeholder:text-zinc-600 outline-none transition-colors"
                required
              />
              <p className="text-[11px] text-zinc-500 mt-1.5 text-center">
                Paste the key from your Whop checkout receipt or activation email.
              </p>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-3 rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 text-xs tracking-wide"
            >
              {isLoading ? (
                <Loader2 className="animate-spin" size={16} />
              ) : (
                <>
                  <span>Unlock Local Workstation</span>
                  <ArrowRight size={14} />
                </>
              )}
            </button>
          </form>

          {/* Checkout Trigger */}
          <div className="mt-6 pt-5 border-t border-white/[0.06] flex flex-col items-center gap-2.5">
            <span className="text-xs text-zinc-400">Need a lifetime workstation key?</span>
            <button
              type="button"
              onClick={() => setShowPlanModal(true)}
              className="w-full py-2.5 px-4 bg-[#18181B] hover:bg-zinc-800 text-zinc-100 border border-white/[0.08] font-medium rounded-lg text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <Lock size={13} className="text-emerald-400" />
              <span>View Perpetual Plans ($199 Solo / $299 Firm)</span>
            </button>
          </div>

          {/* Privacy Assurance */}
          <div className="mt-4 px-3 py-2 rounded-lg bg-[#09090B] border border-white/[0.06] flex items-center justify-center gap-1.5 text-[10.5px] font-mono text-zinc-500">
            <ShieldCheck size={12} className="text-emerald-500 shrink-0" />
            <span>ABA Model Rule 1.6 · 0 Bytes Uploaded</span>
          </div>

          {/* Footer Navigation */}
          <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs text-zinc-400">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="hover:text-zinc-200 transition-colors flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft size={13} />
              <span>Back to Home</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/demo')}
              className="text-emerald-400 hover:text-emerald-300 font-medium transition-colors flex items-center gap-1 cursor-pointer"
            >
              <FileText size={13} />
              <span>Run 3 Free Audits</span>
            </button>
          </div>
        </div>
      </div>

      <LicensePlanModal
        isOpen={showPlanModal}
        onClose={() => setShowPlanModal(false)}
        onSelectPlan={(plan) => {
          setShowPlanModal(false);
          openSeamlessCheckout({
            plan,
            toolName: 'contractcompare',
            onSuccess: () => navigate(`/welcome?plan=${plan}&status=success`)
          });
        }}
      />
    </div>
  );
}
