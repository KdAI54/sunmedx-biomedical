import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  Archive,
  BarChart3,
  BookOpen,
  Boxes,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Cloud,
  Database,
  FileSpreadsheet,
  FileText,
  Gauge,
  GraduationCap,
  HeartPulse,
  HelpCircle,
  Layers,
  LogOut,
  Menu,
  PackagePlus,
  QrCode,
  Settings,
  ShieldCheck,
  ShoppingCart,
  TrendingUp,
  UserCheck,
  Wallet,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { SUNMEDX_MODULES } from '../data/seedData';
import { getModuleLabel, useCmms } from '../store/useCmmsStore';
import { AccessRole, ModuleId, NavGroup } from '../types/cmms';
import { BrandLogo } from './BrandLogo';
import { OfflineIndicator, PWAInstallButton } from './PWAInstallButton';
import { QrPointOfWorkModal } from './QrPointOfWorkModal';

const GROUP_ORDER: NavGroup[] = [
  'Overview',
  'Assets',
  'Maintenance',
  'Commerce',
  'Finance',
  'Governance',
  'Intelligence',
  'Records',
  'People',
  'Support',
  'Setup',
];

const MODULE_ICONS: Record<ModuleId, React.ReactNode> = {
  dashboard: <Gauge className="w-[18px] h-[18px] shrink-0" />,
  inventory: <Layers className="w-[18px] h-[18px] shrink-0" />,
  assets: <ClipboardCheck className="w-[18px] h-[18px] shrink-0" />,
  complaints: <AlertOctagon className="w-[18px] h-[18px] shrink-0" />,
  pm: <Wrench className="w-[18px] h-[18px] shrink-0" />,
  calibration: <Activity className="w-[18px] h-[18px] shrink-0" />,
  safety: <Zap className="w-[18px] h-[18px] shrink-0" />,
  procurement: <ShoppingCart className="w-[18px] h-[18px] shrink-0" />,
  newpurchase: <PackagePlus className="w-[18px] h-[18px] shrink-0" />,
  supply: <Boxes className="w-[18px] h-[18px] shrink-0" />,
  budgetplan: <Wallet className="w-[18px] h-[18px] shrink-0" />,
  kpi: <TrendingUp className="w-[18px] h-[18px] shrink-0" />,
  approvals: <CheckSquare className="w-[18px] h-[18px] shrink-0" />,
  escalation: <HeartPulse className="w-[18px] h-[18px] shrink-0" />,
  predictive: <BarChart3 className="w-[18px] h-[18px] shrink-0" />,
  roi: <FileSpreadsheet className="w-[18px] h-[18px] shrink-0" />,
  reports: <BookOpen className="w-[18px] h-[18px] shrink-0" />,
  records: <Archive className="w-[18px] h-[18px] shrink-0" />,
  equipmentsop: <FileText className="w-[18px] h-[18px] shrink-0" />,
  compliance: <ShieldCheck className="w-[18px] h-[18px] shrink-0" />,
  training: <GraduationCap className="w-[18px] h-[18px] shrink-0" />,
  stafftraining: <UserCheck className="w-[18px] h-[18px] shrink-0" />,
  help: <HelpCircle className="w-[18px] h-[18px] shrink-0" />,
  master: <Database className="w-[18px] h-[18px] shrink-0" />,
  settings: <Settings className="w-[18px] h-[18px] shrink-0" />,
};

export const Layout: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const {
    state,
    currentUser,
    signOut,
    activeModule,
    setActiveModule,
    allowedModules,
    setActiveRole,
    activeSite,
    setActiveSite,
    flushOfflineQueue,
  } = useCmms();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [initialAssetTag, setInitialAssetTag] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const assetParam = new URLSearchParams(window.location.search).get('asset');
    if (assetParam && assetParam.trim()) {
      setInitialAssetTag(assetParam.trim());
      setQrOpen(true);
    }
  }, []);

  const activeRoleObj = state.roleSettings.find((r) => r.role === state.activeRole);
  const avatarInitial = (currentUser?.name?.[0] ?? activeRoleObj?.label[0] ?? 'S').toUpperCase();
  const todayLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const renderSidebar = (isMobile = false) => {
    const isCollapsed = !isMobile && collapsed;
    return (
      <div
        className={`flex flex-col h-full bg-[#0B1324]/90 backdrop-blur-2xl text-slate-200 border-r border-white/10 shadow-[4px_0_24px_rgba(15,23,42,0.14)] select-none transition-all duration-300 ease-in-out ${
          isCollapsed ? 'w-16' : 'w-64'
        }`}
      >
        {/* SunMedX Brand Header */}
        <div className="flex items-center gap-3 px-4 py-4 border-b border-white/10 shrink-0 h-16">
          <button
            onClick={() => {
              setActiveModule('dashboard');
              setMobileMenuOpen(false);
            }}
            className="flex items-center justify-center shrink-0 hover:opacity-90 transition-opacity cursor-pointer"
            title={`${state.brandConfig.brandName} ${state.brandConfig.brandSubtitle}`}
          >
            <BrandLogo
              className="w-9 h-9"
              logoUrl={state.brandConfig.customLogoDataUrl}
              brandName={state.brandConfig.brandName}
              accentColor={state.brandConfig.accentColor}
            />
          </button>
          {!isCollapsed && (
            <div className="overflow-hidden text-left">
              <div className="font-display font-bold text-white text-base leading-tight truncate">
                {state.brandConfig.brandName || 'SunMedX'}
              </div>
              <div className="text-slate-400 text-xs truncate">
                {state.brandConfig.brandSubtitle || 'Biomedical Services & Digital Solutions'}
              </div>
            </div>
          )}
          {isMobile ? (
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="ml-auto text-slate-400 hover:text-white p-1"
              aria-label="Close menu"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={() => setCollapsed((c) => !c)}
              className="ml-auto text-slate-400 hover:text-white transition-colors p-1"
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {isCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          )}
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 py-3 px-2 overflow-y-auto space-y-3">
          {GROUP_ORDER.map((group) => {
            const items = SUNMEDX_MODULES.filter((m) => m.group === group && allowedModules.has(m.id));
            if (items.length === 0) return null;
            return (
              <div key={group}>
                {!isCollapsed && (
                  <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400/50">
                    {group}
                  </p>
                )}
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const isActive = activeModule === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => {
                          setActiveModule(item.id);
                          setMobileMenuOpen(false);
                        }}
                        title={isCollapsed ? item.label : undefined}
                        className={`relative w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 ${
                          isActive
                            ? 'bg-[#0B7CB8]/90 backdrop-blur-md text-white shadow-md shadow-sky-950/40 ring-1 ring-white/20'
                            : 'text-slate-300 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {MODULE_ICONS[item.id]}
                        {!isCollapsed && <span className="truncate">{item.label}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Pinned Settings & Sidebar Footer */}
        {(allowedModules.has('settings') || !isCollapsed) && (
          <div className="px-2 py-2.5 border-t border-white/10 shrink-0 space-y-2">
            {allowedModules.has('settings') && (
              <button
                onClick={() => {
                  setActiveModule('settings');
                  setMobileMenuOpen(false);
                }}
                title={isCollapsed ? 'Settings & Brevo Setup' : undefined}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150 cursor-pointer ${
                  activeModule === 'settings'
                    ? 'bg-[#0B7CB8]/90 backdrop-blur-md text-white shadow-md shadow-sky-950/40 ring-1 ring-white/20'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Settings className="w-[18px] h-[18px] shrink-0" />
                {!isCollapsed && <span className="truncate">Settings</span>}
              </button>
            )}
            {!isCollapsed && (
              <div className="px-2 pt-0.5 text-xs text-slate-400 text-center space-y-0.5">
                <div className="truncate">{state.brandConfig.footerText || '© 2026 SunMedX Pvt. Ltd.'}</div>
                {state.brandConfig.brandMode === 'whitelabel' && state.brandConfig.showPoweredBySunMedX && (
                  <div className="text-[10px] text-slate-500 truncate">Powered by SunMedX</div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen flex text-slate-900">
      {/* Fixed / Sticky Desktop Dark Frosted Sidebar */}
      <aside className="hidden lg:block sticky top-0 h-screen shrink-0 no-print">
        {renderSidebar(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-slate-950/45 backdrop-blur-sm" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 h-full">{renderSidebar(true)}</div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* SunMedX Frosted Glass Top Bar (h-16) */}
        <header className="h-16 bg-white/65 backdrop-blur-xl border-b border-white/80 shadow-[0_4px_24px_rgba(15,23,42,0.04)] flex items-center justify-between px-6 lg:px-10 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display font-semibold text-slate-900 text-lg leading-tight truncate">
                {getModuleLabel(activeModule)}
              </h1>
              <p className="text-xs text-slate-500 hidden sm:block truncate">{todayLabel}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {state.sites.length > 0 && (
              <select
                aria-label="Filter active site"
                value={activeSite}
                onChange={(e) => setActiveSite(e.target.value)}
                className="hidden md:block px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white/80 border border-slate-200 rounded-lg focus:outline-none focus:border-[#0B7CB8]"
              >
                <option value="ALL">All Hospital Sites</option>
                {state.sites.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white/85 hover:bg-white text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
              title="Open Point-of-Work QR Asset Triage"
            >
              <QrCode className="w-3.5 h-3.5 text-[#0B7CB8]" />
              <span className="hidden sm:inline">QR Triage</span>
            </button>

            {allowedModules.has('settings') && (
              <button
                type="button"
                onClick={() => setActiveModule('settings')}
                className="hidden xl:inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white/80 hover:bg-white text-[11px] font-medium text-slate-600 transition-colors cursor-pointer"
                title="Configure Cloud Provider (Firebase Firestore vs Cloudflare D1/KV/R2)"
              >
                <Cloud className="w-3.5 h-3.5 text-[#0B7CB8]" />
                {state.cloudConfig.provider === 'firebase'
                  ? 'Firebase Cloud'
                  : state.cloudConfig.provider === 'cloudflare'
                    ? 'Cloudflare Edge'
                    : 'Local Mode'}
                {state.offlineQueue.length > 0 ? ` · ${state.offlineQueue.length} Pending` : ' · Synced'}
              </button>
            )}

            <PWAInstallButton compact />

            <div className="relative">
              <button
                onClick={() => setRoleMenuOpen((o) => !o)}
                className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg hover:bg-white/70 transition-colors"
              >
                <div className="w-8 h-8 rounded-full bg-[#0B7CB8] flex items-center justify-center text-white text-xs font-semibold shrink-0 shadow-xs">
                  {avatarInitial}
                </div>
                <div className="hidden sm:block text-left">
                  <div className="text-sm font-medium text-slate-900 leading-tight whitespace-nowrap">
                    {currentUser?.name ?? state.hospitalName}
                  </div>
                  <div className="text-xs text-slate-500 whitespace-nowrap">
                    {state.hospitalName} · {activeRoleObj?.label}
                  </div>
                </div>
                <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              {roleMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white/90 backdrop-blur-2xl border border-white/85 rounded-xl shadow-[0_16px_40px_rgba(15,23,42,0.14)] ring-1 ring-slate-900/5 py-1.5 z-50">
                  {currentUser && (
                    <div className="px-3 py-2 border-b border-slate-100">
                      <div className="text-xs font-semibold text-slate-900 truncate">{currentUser.name}</div>
                      <div className="text-[11px] text-slate-500 truncate">{currentUser.email}</div>
                    </div>
                  )}
                  {currentUser?.role === 'super_admin' ? (
                    <>
                      <div className="px-3 py-1.5 text-[11px] font-semibold text-slate-400 border-b border-slate-100">
                        Switch Access Level
                      </div>
                      {state.roleSettings.map((rs) => (
                        <button
                          key={rs.role}
                          onClick={() => {
                            setActiveRole(rs.role as AccessRole);
                            setRoleMenuOpen(false);
                          }}
                          className={`w-full text-left px-3 py-2 text-xs hover:bg-slate-50 transition-colors cursor-pointer ${
                            state.activeRole === rs.role ? 'font-semibold text-sky-700 bg-sky-50/70' : 'text-slate-700'
                          }`}
                        >
                          <div>{rs.label}</div>
                          <div className="text-[11px] text-slate-500 truncate">{rs.description}</div>
                        </button>
                      ))}
                    </>
                  ) : (
                    <div className="px-3 py-2 border-b border-slate-100 text-xs">
                      <div className="text-[11px] font-semibold text-slate-400">Active Access Level</div>
                      <div className="font-semibold text-sky-700 mt-0.5">{activeRoleObj?.label}</div>
                      {activeRoleObj?.description && (
                        <div className="text-[11px] text-slate-500 truncate">{activeRoleObj.description}</div>
                      )}
                    </div>
                  )}
                  <div className="border-t border-slate-100 mt-1 pt-1">
                    {allowedModules.has('settings') && (
                      <button
                        onClick={() => {
                          setActiveModule('settings');
                          setRoleMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <Settings className="w-3.5 h-3.5 text-slate-500" />
                        Settings &amp; Brevo Wizard
                      </button>
                    )}
                    <button
                      onClick={() => {
                        setRoleMenuOpen(false);
                        signOut();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Spacious Page Viewport with Smooth Module Transition */}
        <main className="flex-1 px-6 py-8 lg:px-10 lg:py-10 max-w-[1440px] w-full mx-auto">
          <div
            key={activeModule}
            className="animate-[fadeIn_160ms_cubic-bezier(0.16,1,0.3,1)] space-y-8"
          >
            {children}
          </div>
        </main>
      </div>

      <QrPointOfWorkModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        initialTag={initialAssetTag}
      />
      <OfflineIndicator
        pendingCount={state.offlineQueue.length}
        onFlushSync={() => {
          flushOfflineQueue();
        }}
      />
    </div>
  );
};
