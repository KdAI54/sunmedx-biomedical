import React, { useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Cpu,
  KeyRound,
  Layers,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { SUNMEDX_MODULES } from '../data/seedData';
import { useCmms } from '../store/useCmmsStore';
import { BrandLogo } from './BrandLogo';

export const LandingAuthView: React.FC<{
  onOpenVendorToken?: (token: string) => void;
}> = ({ onOpenVendorToken }) => {
  const { state, signIn, signInWithGoogleZeroTrust, signInWithCloudflareAccess, cloudStatus } = useCmms();
  const [view, setView] = useState<'landing' | 'signin'>('landing');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [hospitalName, setHospitalName] = useState(state.hospitalName || 'SunMedX Biomedical Services');
  const [submitting, setSubmitting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showVendorInput, setShowVendorInput] = useState(false);
  const [vendorTokenInput, setVendorTokenInput] = useState('');

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    const res = await signIn({
      name,
      email,
      role: state.activeRole || 'super_admin',
      hospitalName,
    });
    setSubmitting(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Unable to sign in. Check your details and try again.');
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setOauthLoading(true);
    const res = await signInWithGoogleZeroTrust(state.activeRole || 'super_admin', hospitalName);
    setOauthLoading(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Google authentication did not complete.');
    }
  };

  const handleCloudflareSignIn = async () => {
    setErrorMsg('');
    setOauthLoading(true);
    const res = await signInWithCloudflareAccess(state.activeRole || 'super_admin', hospitalName);
    setOauthLoading(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'Cloudflare Access verification failed.');
    }
  };

  const brand = state.brandConfig;
  const brandName = brand?.brandName?.trim() || 'SunMedX';
  const brandSubtitle = brand?.brandSubtitle?.trim() || 'Biomedical Services & Digital Solutions';
  const isWhiteLabel = brand?.brandMode === 'whitelabel';

  if (view === 'signin') {
    return (
      <div className="min-h-screen flex flex-col lg:flex-row">
        {/* Left Institutional Brand & Visual Column */}
        <div className="lg:w-[46%] bg-[#0B1324]/92 backdrop-blur-2xl text-white p-8 lg:p-14 flex flex-col justify-between border-r border-white/10">
          <div>
            <div className="flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setView('landing')}
                className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Overview
              </button>
              <div className="flex items-center gap-2.5">
                <BrandLogo
                  className="w-8 h-8"
                  logoUrl={brand?.customLogoDataUrl}
                  brandName={brandName}
                  accentColor={brand?.accentColor}
                />
                <span className="font-display font-bold text-base tracking-tight">{brandName}</span>
              </div>
            </div>

            <div className="mt-12 space-y-4">
              <p className="text-xs font-mono uppercase tracking-wider text-sky-400">
                {brandName} · {brandSubtitle}
              </p>
              <h1 className="font-display text-3xl lg:text-4xl font-bold leading-tight text-white">
                Sign in to manage clinical equipment &amp; biomedical operations.
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed max-w-md">
                Zero Trust cloud workspace unifying asset history cards, planned preventive maintenance, NABL calibration certificates, 5-Whys CAPA gates, and offline PWA sync.
              </p>
            </div>

            <div className="mt-8 rounded-xl overflow-hidden border border-white/15 shadow-lg">
              <img
                src="/src/assets/images/diagnostics_workstation_1795851996237.jpg"
                alt="Biomedical technician calibrating critical care hospital equipment"
                className="w-full h-56 object-cover"
              />
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-white/10 grid grid-cols-3 gap-4 text-xs">
            <div>
              <div className="font-mono font-bold text-white text-base">{SUNMEDX_MODULES.length}</div>
              <div className="text-slate-400 mt-0.5">CMMS Modules</div>
            </div>
            <div>
              <div className="font-mono font-bold text-white text-base">Zero Trust</div>
              <div className="text-slate-400 mt-0.5">Firebase + CF Access</div>
            </div>
            <div>
              <div className="font-mono font-bold text-white text-base">DPDP 2023</div>
              <div className="text-slate-400 mt-0.5">Cloud + PWA Sync</div>
            </div>
          </div>
        </div>

        {/* Right Neat Glass Sign-In Form */}
        <div className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-16">
          <div className="w-full max-w-md bg-white/75 backdrop-blur-2xl border border-white/85 rounded-2xl p-8 sm:p-10 shadow-[0_20px_60px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.95)] ring-1 ring-slate-900/5 space-y-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900">Workspace Sign In</h2>
              <p className="text-xs text-slate-500 mt-1">
                Authenticate via Cloud Zero Trust or enter your staff session details.
              </p>
            </div>

            {/* Cloud Zero Trust Providers */}
            <div className="space-y-2.5">
              {cloudStatus?.cfAccessHeaderDetected && cloudStatus.cfAccessEmail && (
                <button
                  type="button"
                  onClick={handleCloudflareSignIn}
                  disabled={oauthLoading}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Continue via Cloudflare Access ({cloudStatus.cfAccessEmail})
                </button>
              )}

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={oauthLoading}
                className="w-full inline-flex items-center justify-center gap-2.5 py-2.5 px-4 text-xs font-semibold text-slate-800 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-60 rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                <KeyRound className="w-4 h-4 text-[#0B7CB8]" />
                {oauthLoading ? 'Verifying Google Cloud Identity...' : 'Continue with Google (Firebase Zero Trust)'}
              </button>
            </div>

            <div className="relative flex items-center py-0.5">
              <div className="flex-grow border-t border-slate-200" />
              <span className="shrink mx-3 text-[11px] font-medium text-slate-400">or staff session</span>
              <div className="flex-grow border-t border-slate-200" />
            </div>

            <form onSubmit={handleSignInSubmit} className="space-y-4 text-xs">
              <div>
                <label htmlFor="signin-name" className="block font-semibold text-slate-700 mb-1.5">
                  Staff Name *
                </label>
                <input
                  id="signin-name"
                  required
                  type="text"
                  placeholder="e.g. Dr. Ananya Rao / Rajesh Nair"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0B7CB8]"
                />
              </div>

              <div>
                <label htmlFor="signin-email" className="block font-semibold text-slate-700 mb-1.5">
                  Work Email *
                </label>
                <input
                  id="signin-email"
                  required
                  type="email"
                  placeholder="bme.lead@hospital.org"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0B7CB8]"
                />
              </div>

              <div>
                <label htmlFor="signin-hospital" className="block font-semibold text-slate-700 mb-1.5">
                  Organization / Hospital Name
                </label>
                <input
                  id="signin-hospital"
                  type="text"
                  placeholder="Organization, Hospital, or Medical Center"
                  value={hospitalName}
                  onChange={(e) => setHospitalName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-[#0B7CB8]"
                />
              </div>

              {errorMsg && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs font-medium">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
              >
                {submitting ? 'Starting Session...' : `Sign In to ${brandName}`}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <p className="text-[11px] text-slate-400 text-center">
              Configured for {state.cloudConfig.provider === 'cloudflare' ? 'Cloudflare D1/KV/R2' : 'Firebase Firestore'} with offline PWA local cache.
            </p>

            {onOpenVendorToken && (
              <div className="pt-2 border-t border-slate-200/80 text-xs">
                <button
                  type="button"
                  onClick={() => setShowVendorInput((v) => !v)}
                  className="w-full text-center font-medium text-sky-700 hover:underline cursor-pointer"
                >
                  {showVendorInput ? 'Hide External NABL / OEM Partner Portal' : 'External NABL / OEM Partner? Open Portal Token'}
                </button>
                {showVendorInput && (
                  <div className="mt-3 flex gap-2">
                    <input
                      type="text"
                      value={vendorTokenInput}
                      onChange={(e) => setVendorTokenInput(e.target.value)}
                      placeholder="Paste partner token or ?vendorToken= link..."
                      className="flex-1 px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const raw = vendorTokenInput.trim();
                        if (!raw) return;
                        let token = raw;
                        try {
                          if (raw.includes('vendorToken=')) {
                            const url = new URL(raw.startsWith('http') ? raw : `https://example.com/${raw.replace(/^\?/, '?')}`);
                            token = url.searchParams.get('vendorToken') || raw;
                          }
                        } catch {
                          const match = raw.match(/vendorToken=([^&\s]+)/);
                          if (match?.[1]) token = decodeURIComponent(match[1]);
                        }
                        if (token.trim()) onOpenVendorToken(token.trim());
                      }}
                      className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg whitespace-nowrap cursor-pointer"
                    >
                      Open
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen text-slate-900">
      {/* Sticky Single-Row Frosted Glass Top Navigation */}
      <header className="sticky top-0 z-40 h-16 bg-white/65 backdrop-blur-xl border-b border-white/80 shadow-[0_4px_24px_rgba(15,23,42,0.04)]">
        <div className="max-w-7xl mx-auto h-full px-6 lg:px-10 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 shrink-0">
            <BrandLogo
              className="w-9 h-9"
              logoUrl={brand?.customLogoDataUrl}
              brandName={brandName}
              accentColor={brand?.accentColor}
            />
            <div>
              <div className="font-display font-bold text-slate-900 text-base leading-tight">{brandName}</div>
              <div className="text-[11px] text-slate-500 leading-tight">{brandSubtitle}</div>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-8 text-xs font-semibold text-slate-600">
            <a href="#capabilities" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#equipment-scope" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Equipment Scope
            </a>
            <a href="#ai-diagnostics" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              AI Diagnostics
            </a>
            <button
              type="button"
              onClick={() => setView('signin')}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          </nav>

          <button
            type="button"
            onClick={() => setView('signin')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sign In to Workspace
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Editorial Hero */}
      <section className="max-w-7xl mx-auto px-6 lg:px-10 pt-14 pb-20 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#0B7CB8]">
              {brandSubtitle}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold text-slate-900 leading-[1.08] [text-wrap:balance]">
              Precision lifecycle control for every clinical device.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              {isWhiteLabel
                ? `${brandName} delivers structured ${brandSubtitle.toLowerCase()}—unifying hospital asset registers, equipment history cards, preventive maintenance, traceable calibrations, breakdown MTBF analytics, and AI predictive diagnostics in one workspace.`
                : `${brandName} is a service provider of biomedical services and digital solutions—unifying hospital asset registers, equipment history cards, preventive maintenance, traceable calibrations, breakdown MTBF analytics, and AI predictive diagnostics in one structured workspace.`}
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => setView('signin')}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
              >
                Sign In to Workspace
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#capabilities"
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-700 bg-white/75 backdrop-blur-md border border-white/85 hover:bg-white/90 rounded-xl transition-colors whitespace-nowrap shadow-xs"
              >
                Explore {SUNMEDX_MODULES.length} Modules
              </a>
            </div>
            <div className="pt-4 grid grid-cols-3 gap-6 border-t border-slate-200/70 max-w-lg text-xs">
              <div>
                <div className="font-mono font-bold text-slate-900 text-lg">{SUNMEDX_MODULES.length} Modules</div>
                <div className="text-slate-500 mt-0.5">Assets to Governance</div>
              </div>
              <div>
                <div className="font-mono font-bold text-slate-900 text-lg">MTBF &amp; RCA</div>
                <div className="text-slate-500 mt-0.5">Reliability Analytics</div>
              </div>
              <div>
                <div className="font-mono font-bold text-slate-900 text-lg">Gemini AI</div>
                <div className="text-slate-500 mt-0.5">Diagnostics &amp; Courses</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="p-2 rounded-2xl bg-white/65 backdrop-blur-xl border border-white/85 shadow-[0_20px_50px_rgba(15,23,42,0.1)]">
              <div className="rounded-xl overflow-hidden">
                <img
                  src="/src/assets/images/hero_biomedical_lab_1795851996177.jpg"
                  alt="Hospital biomedical engineering calibration workbench with patient monitor, infusion pump stack, and electrical safety analyzer"
                  className="w-full aspect-video object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Asymmetric Frosted Grid */}
      <section id="capabilities" className="bg-white/45 backdrop-blur-xl border-y border-white/80 py-20">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 space-y-12">
          <div className="max-w-2xl space-y-2">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#0B7CB8]">
              Operational Architecture
            </p>
            <h2 className="font-display text-3xl font-bold text-slate-900">
              Built for clinical engineers, ICU staff, and hospital leadership.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                num: '01',
                icon: <Layers className="w-5 h-5 text-[#0B7CB8]" />,
                title: 'Asset Master & EHC',
                desc: 'Unique asset tagging, risk classification, quarantine segregation, and printable consolidated Equipment History Cards.',
              },
              {
                num: '02',
                icon: <Wrench className="w-5 h-5 text-[#0B7CB8]" />,
                title: 'PPM & Calibration',
                desc: 'Scheduled preventive maintenance with electrical leakage tracking, traceable calibration certificates, and sticker validity.',
              },
              {
                num: '03',
                icon: <Cpu className="w-5 h-5 text-[#0B7CB8]" />,
                title: 'AI Predictive Diagnostics',
                desc: 'Analyze fleet operating hours, recurring faults, and calibration status to forecast component risk before clinical downtime.',
              },
              {
                num: '04',
                icon: <ShieldCheck className="w-5 h-5 text-[#0B7CB8]" />,
                title: 'Audit & Vendor Control',
                desc: 'Daily pre-use shift checklists with weekly countersignatures, AMC/CMC visit tracking, incident logs, and 4-role RBAC.',
              },
            ].map((item) => (
              <div
                key={item.num}
                className="bg-white/75 backdrop-blur-xl border border-white/85 rounded-xl p-6 space-y-4 shadow-[0_8px_28px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.9)] hover:bg-white/85 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-slate-400">{item.num}</span>
                  {item.icon}
                </div>
                <h3 className="font-display text-base font-bold text-slate-900">{item.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Equipment Scope + AI Diagnostics Feature Band */}
      <section id="equipment-scope" className="max-w-7xl mx-auto px-6 lg:px-10 py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-5">
            <div className="p-2 rounded-2xl bg-white/70 backdrop-blur-xl border border-white/85 shadow-[0_16px_40px_rgba(15,23,42,0.08)]">
              <div className="rounded-xl overflow-hidden">
                <img
                  src="/src/assets/images/diagnostics_workstation_1795851996237.jpg"
                  alt="Biomedical engineer testing defibrillator and patient monitor calibration"
                  className="w-full aspect-4/3 object-cover"
                />
              </div>
            </div>
          </div>

          <div id="ai-diagnostics" className="lg:col-span-7 space-y-6">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#0B7CB8]">
              Hospital-Wide Biomedical Coverage
            </p>
            <h2 className="font-display text-3xl font-bold text-slate-900">
              One register for every clinical department and modality.
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Manage critical care, operating theatres, dialysis, diagnostics, and general ward equipment in a unified fleet ledger—complete with live MTBF calculation and Gemini-powered predictive maintenance prioritization.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              {[
                'Multiparameter Monitors',
                'ICU & Neonatal Ventilators',
                'Defibrillators & AEDs',
                'Syringe & Infusion Pumps',
                'Anesthesia Workstations',
                'Hemodialysis Units',
                'Electrosurgical Cautery',
                'Ultrasound & Imaging',
                'Radiant Warmers & OT Tables',
              ].map((eq) => (
                <div key={eq} className="flex items-center gap-2 py-2.5 px-3 bg-white/75 backdrop-blur-md border border-white/85 rounded-lg shadow-[0_4px_14px_rgba(15,23,42,0.03)]">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#0B7CB8] shrink-0" />
                  <span className="font-medium text-slate-800 truncate">{eq}</span>
                </div>
              ))}
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setView('signin')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] rounded-lg transition-colors cursor-pointer"
              >
                <Activity className="w-4 h-4" />
                Sign In &amp; Open Dashboard
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Clean Minimal Footer */}
      <footer className="bg-[#0F172A] text-slate-400 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2.5 text-white font-display font-semibold">
            <BrandLogo
              className="w-6 h-6"
              logoUrl={brand?.customLogoDataUrl}
              brandName={brandName}
              accentColor={brand?.accentColor}
            />
            <span>{brandName} · {brandSubtitle}</span>
          </div>
          <div className="text-slate-400">
            {SUNMEDX_MODULES.length}-Module Biomedical Engineering CMMS · Digital Solutions
            {isWhiteLabel && brand?.showPoweredBySunMedX ? ' · Powered by SunMedX' : ''}
          </div>
          <div>{brand?.footerText || '© 2026 SunMedX Pvt. Ltd.'}</div>
        </div>
      </footer>
    </div>
  );
};
