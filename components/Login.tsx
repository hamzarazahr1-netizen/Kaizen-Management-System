import React, { useState } from 'react';
import { Building2, Lock, MapPin, UserCheck, ChevronRight, ShieldCheck, Eye, EyeOff, Users, HelpCircle, Mail, Copy, Check, X, AlertCircle } from 'lucide-react';
import {
  User,
  Location,
  Factory,
  MOLTY_FOAM_DEPARTMENTS,
  DEFAULT_DEPARTMENT_PASSWORD,
  SystemConfig,
  buildDepartmentAccountId
} from '../types';
import {
  DEFAULT_SYSTEM_CONFIG,
  getConfigDepartmentsForFactory,
  getConfigFactoriesForLocation
} from '../utils/systemConfig';
import { fetchDepartmentPassword } from '../utils/departmentPasswords';
import TrademarkStamp from './TrademarkStamp';
import PWAInstallButton from './PWAInstallButton';

interface LoginProps {
  onLogin: (user: User) => void;
  systemConfig?: SystemConfig;
}

const MOLTY_ALIASES: Record<string, string> = {
  'foam': 'Foam Section',
  'foam section': 'Foam Section',
  'spring': 'Spring Section',
  'spring section': 'Spring Section',
  'rebound': 'Rebound Section',
  'rebound section': 'Rebound Section',
  'uncver': 'Uncover Section',
  'uncver section': 'Uncover Section',
  'uncover': 'Uncover Section',
  'uncover section': 'Uncover Section',
  'accessories': 'Accessories Section',
  'accessories section': 'Accessories Section'
};

type AdminScope = 'ALL' | Location;

interface AdminAccountConfig {
  scope: AdminScope;
  id: string;
  aliases: string[];
  password: string;
  title: string;
  subtitle: string;
  departmentLabel: string;
}

const ADMIN_ACCOUNTS: AdminAccountConfig[] = [
  {
    scope: 'ALL',
    id: 'admin',
    aliases: ['admin', 'superadmin', 'super admin', 'kaizen committee'],
    password: 'Lean2025',
    title: 'Super Admin',
    subtitle: 'All 3 Locations · All Rights',
    departmentLabel: 'Kaizen Committee · Super Admin'
  },
  {
    scope: Location.KARACHI,
    id: 'karachiadmin',
    aliases: ['karachiadmin', 'karachi', 'karachi admin', 'karachi factory admin'],
    password: 'Karachiadmin2025',
    title: 'Karachi Admin',
    subtitle: 'Lifestyle & Molty Foam (KHI)',
    departmentLabel: 'Karachi · Location Admin'
  },
  {
    scope: Location.LAHORE,
    id: 'lahoreadmin',
    aliases: ['lahoreadmin', 'lahore', 'lahore admin', 'lahore factory admin'],
    password: 'Lahoreadmin2025',
    title: 'Lahore Admin',
    subtitle: 'Lifestyle & Molty Foam (LHR)',
    departmentLabel: 'Lahore · Location Admin'
  },
  {
    scope: Location.MIRPUR,
    id: 'mirpuradmin',
    aliases: ['mirpuradmin', 'mirpur', 'mirpur admin', 'mirpur factory admin'],
    password: 'Mirpuradmin2025',
    title: 'Mirpur Admin',
    subtitle: 'Master Molty Foam (MPR)',
    departmentLabel: 'Mirpur · Location Admin'
  }
];

const Login: React.FC<LoginProps> = ({ onLogin, systemConfig }) => {
  const activeConfig = systemConfig || DEFAULT_SYSTEM_CONFIG;
  const availableLocationConfigs = activeConfig.locations;
  const locationNames = availableLocationConfigs.map((l) => l.name);

  const [loginMode, setLoginMode] = useState<'SECTION' | 'ADMIN'>('SECTION');
  const [adminScope, setAdminScope] = useState<AdminScope>('ALL');
  const [selectedLocation, setSelectedLocation] = useState<string>(locationNames[0] || Location.KARACHI);
  const [selectedFactory, setSelectedFactory] = useState<string>(
    getConfigFactoriesForLocation(locationNames[0] || Location.KARACHI, activeConfig)[0] ||
      Factory.MASTER_LIFESTYLE
  );
  const [sectionInput, setSectionInput] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotReason, setForgotReason] = useState<'wrong' | 'forgot'>('forgot');
  const [copiedEmail, setCopiedEmail] = useState(false);

  const openHelpModal = (reason: 'wrong' | 'forgot') => {
    setForgotReason(reason);
    setCopiedEmail(false);
    setShowForgotModal(true);
  };

  const handleCopySupportEmail = async () => {
    try {
      await navigator.clipboard.writeText('hamza@master.com.pk');
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2500);
    } catch {
      setCopiedEmail(false);
    }
  };

  const availableFactories = getConfigFactoriesForLocation(selectedLocation, activeConfig);
  const availableUnits = getConfigDepartmentsForFactory(selectedFactory, activeConfig);

  const handleLocationChange = (loc: string) => {
    setSelectedLocation(loc);
    const factoriesForLoc = getConfigFactoriesForLocation(loc, activeConfig);
    const nextFactory = factoriesForLoc.includes(selectedFactory)
      ? selectedFactory
      : factoriesForLoc[0] || '';
    setSelectedFactory(nextFactory);
    setSectionInput('');
    setError('');
  };

  const handleFactoryChange = (factory: string) => {
    setSelectedFactory(factory);
    setSectionInput('');
    setError('');
  };

  const handleSelectAdminScope = (acct: AdminAccountConfig) => {
    setAdminScope(acct.scope);
    setSectionInput(acct.id);
    setPassword('');
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAuthenticating) return;
    setError('');

    const normalizedInput = sectionInput.trim();
    const normalizedId = normalizedInput.toLowerCase();

    // Check matching Admin account (Super Admin or Location Admin)
    const matchedAdminByAlias = ADMIN_ACCOUNTS.find((acct) =>
      acct.aliases.includes(normalizedId)
    );
    const activeAdminAccount =
      matchedAdminByAlias ||
      (loginMode === 'ADMIN' && normalizedId === ''
        ? ADMIN_ACCOUNTS.find((acct) => acct.scope === adminScope)
        : undefined);

    if (activeAdminAccount && password === activeAdminAccount.password) {
      onLogin({
        id: activeAdminAccount.id,
        name:
          activeAdminAccount.scope === 'ALL'
            ? 'Kaizen Committee Super Admin'
            : `${activeAdminAccount.scope} Factory Admin`,
        role: 'ADMIN',
        department: activeAdminAccount.departmentLabel,
        location: activeAdminAccount.scope,
        factory: 'ALL'
      });
      return;
    }

    if (loginMode === 'ADMIN') {
      setError(
        `Invalid credentials for ${
          activeAdminAccount ? activeAdminAccount.title : 'Admin Portal'
        }. Verify Admin ID and Password.`
      );
      openHelpModal('wrong');
      return;
    }

    // Section Login scoped to selected Location > Factory > Section
    let deptMatch: string | undefined;
    if (selectedFactory === Factory.MASTER_MOLTY_FOAM) {
      deptMatch =
        availableUnits.find((d) => d.toLowerCase() === normalizedId) ||
        MOLTY_FOAM_DEPARTMENTS.find((d) => d.toLowerCase() === normalizedId) ||
        MOLTY_ALIASES[normalizedId];
    } else {
      deptMatch = availableUnits.find((d) => d.toLowerCase() === normalizedId);
    }

    if (!deptMatch) {
      setError(
        `Section not found for ${selectedLocation} · ${selectedFactory}. Please choose your valid section.`
      );
      return;
    }

    setIsAuthenticating(true);
    try {
      const savedRecord = await fetchDepartmentPassword(
        selectedLocation,
        selectedFactory,
        deptMatch
      );
      const expectedPassword = savedRecord?.password || DEFAULT_DEPARTMENT_PASSWORD;
      const isDefaultActive = savedRecord
        ? savedRecord.isDefault || expectedPassword === DEFAULT_DEPARTMENT_PASSWORD
        : true;

      if (password === expectedPassword) {
        onLogin({
          id: buildDepartmentAccountId(selectedLocation, selectedFactory, deptMatch),
          name: deptMatch,
          role: 'DEPARTMENT',
          department: deptMatch,
          location: selectedLocation,
          factory: selectedFactory,
          mustChangePassword: isDefaultActive || password === DEFAULT_DEPARTMENT_PASSWORD,
          activePassword: expectedPassword
        });
        return;
      }

      if (!isDefaultActive && password === DEFAULT_DEPARTMENT_PASSWORD) {
        setError(
          `${deptMatch} (${selectedLocation}) has already set a unique password. Enter your updated department password, or contact your Department Head / Lean Department.`
        );
        openHelpModal('wrong');
        return;
      }

      setError(
        `Incorrect password for ${selectedLocation} · ${selectedFactory} · ${deptMatch}.`
      );
      openHelpModal('wrong');
    } catch {
      setError('Unable to verify department credentials. Please check your connection and try again.');
    } finally {
      setIsAuthenticating(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 p-4 md:p-8 text-slate-900">
      <div className="w-full max-w-6xl bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-800 grid grid-cols-1 lg:grid-cols-12 animate-fade-in-up">
        {/* Left Entrance Panel — Clear Master OffiSys Showroom Photo */}
        <div className="relative lg:col-span-5 bg-slate-900 text-white border-b lg:border-b-0 lg:border-r border-slate-800 p-8 md:p-9 flex flex-col justify-between overflow-hidden min-h-[380px]">
          <img
            src="/assets/aistudio/image_537346f6.png"
            alt="Master OffiSys Showroom"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-100 pointer-events-none select-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-slate-950/65 via-slate-950/20 to-slate-950/90 pointer-events-none"
          />

          <div className="relative z-10">
            <div className="mb-5 inline-flex items-center gap-4 bg-white/95 px-4 py-2.5 rounded-xl shadow-lg">
              <img
                src="/assets/aistudio/Master_Furnishings_68c64c06.jpeg"
                alt="Master Furnishings"
                className="h-10 sm:h-11 w-auto object-contain mix-blend-multiply"
                referrerPolicy="no-referrer"
              />
              <div className="h-9 w-px bg-slate-300 shrink-0" aria-hidden="true" />
              <img
                src="/assets/aistudio/Master_Logo_17bc2ec9.png"
                alt="Master Molty Foam Since 1963"
                className="h-10 sm:h-11 w-auto object-contain rounded shrink-0"
                referrerPolicy="no-referrer"
              />
            </div>

            <div className="inline-block bg-slate-950/55 backdrop-blur-[2px] rounded-xl px-4 py-3 border border-white/15">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-blue-300 mb-1">
                Master OffiSys Showroom · Continuous Improvement
              </p>
              <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight leading-snug drop-shadow">
                Master Kaizen Management System
              </h1>
            </div>
          </div>

          <div className="relative z-10 mt-20 pt-4 space-y-2.5">
            <div className="bg-slate-950/65 backdrop-blur-[2px] rounded-xl p-4 border border-white/15 space-y-1.5 text-xs text-slate-100">
              <p className="text-[10px] font-bold text-blue-300 uppercase tracking-wider">
                Pakistan Group Footprint
              </p>
              {availableLocationConfigs.map((loc) => (
                <p key={loc.name}>
                  <span className="font-bold text-white">{loc.name}:</span>{' '}
                  {getConfigFactoriesForLocation(loc.name, activeConfig).join(' · ')}
                </p>
              ))}
            </div>
          </div>

          <div className="relative z-10 mt-8 pt-5 border-t border-white/15 space-y-2.5">
            <p className="text-[10px] font-bold text-blue-300 uppercase tracking-wider">
              {selectedLocation} · {selectedFactory} Sections
            </p>
            <div className="flex flex-wrap gap-x-2 gap-y-1.5 text-xs text-slate-200 leading-relaxed">
              {availableUnits.map((unit, idx) => (
                <React.Fragment key={unit}>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginMode('SECTION');
                      setSectionInput(unit);
                    }}
                    className="hover:text-blue-300 hover:underline font-medium text-left transition-colors"
                  >
                    {unit}
                  </button>
                  {idx < availableUnits.length - 1 && (
                    <span aria-hidden="true" className="text-slate-500">·</span>
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>

        {/* Right Sign-In Form */}
        <div className="lg:col-span-7 p-7 sm:p-9 md:p-10 bg-white">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 tracking-tight">Facility Sign In</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Choose your location, factory, and section to open your dashboard.
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0 self-start">
              <button
                type="button"
                onClick={() => {
                  setLoginMode('SECTION');
                  setError('');
                  const isAdminAlias = ADMIN_ACCOUNTS.some((a) =>
                    a.aliases.includes(sectionInput.trim().toLowerCase())
                  );
                  if (isAdminAlias) setSectionInput('');
                }}
                className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors whitespace-nowrap ${
                  loginMode === 'SECTION'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Section Portal
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginMode('ADMIN');
                  const currentAcct =
                    ADMIN_ACCOUNTS.find((a) => a.scope === adminScope) || ADMIN_ACCOUNTS[0];
                  setSectionInput(currentAcct.id);
                  setError('');
                }}
                className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors whitespace-nowrap ${
                  loginMode === 'ADMIN'
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Admin & Committee
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="bg-red-50 text-red-700 p-3.5 rounded-lg border border-red-200 text-xs font-semibold">
                {error}
              </div>
            )}

            {loginMode === 'SECTION' ? (
              <>
                {/* Step 1: Location Selector */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-2">
                    1. Select Location
                  </label>
                  <div className={`grid gap-2.5 ${locationNames.length <= 3 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-3'}`}>
                    {locationNames.map((loc) => {
                      const isActive = selectedLocation === loc;
                      const facCount = getConfigFactoriesForLocation(loc, activeConfig).length;
                      return (
                        <button
                          key={loc}
                          type="button"
                          onClick={() => handleLocationChange(loc)}
                          className={`p-3 rounded-lg border text-left transition-all ${
                            isActive
                              ? 'border-blue-700 bg-blue-50/70 ring-1 ring-blue-700'
                              : 'border-slate-200 bg-slate-50 hover:border-slate-300 hover:bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 mb-1">
                            <MapPin className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-blue-700' : 'text-slate-400'}`} />
                            <span className={`text-[11px] font-semibold tabular-nums ${isActive ? 'text-blue-700' : 'text-slate-400'}`}>
                              {facCount} {facCount === 1 ? 'Factory' : 'Factories'}
                            </span>
                          </div>
                          <span className={`text-xs font-bold block ${isActive ? 'text-slate-900' : 'text-slate-700'}`}>
                            {loc}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Step 2: Factory Selector (filtered by Location) */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-2">
                    2. Select Factory ({selectedLocation})
                  </label>
                  <div className={`grid gap-2.5 ${availableFactories.length === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
                    {availableFactories.map((factory) => {
                      const isActive = selectedFactory === factory;
                      const unitCount = getConfigDepartmentsForFactory(factory, activeConfig).length;
                      return (
                        <button
                          key={factory}
                          type="button"
                          onClick={() => handleFactoryChange(factory)}
                          className={`p-3.5 rounded-lg border text-left transition-all flex flex-col gap-1 ${
                            isActive
                              ? 'border-blue-700 bg-blue-50/70 ring-1 ring-blue-700'
                              : 'border-slate-200 bg-slate-50 hover:border-slate-300 hover:bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <Building2 className={`w-4 h-4 shrink-0 ${isActive ? 'text-blue-700' : 'text-slate-400'}`} />
                            <span className={`text-[11px] font-semibold tabular-nums ${isActive ? 'text-blue-700' : 'text-slate-400'}`}>
                              {unitCount} Sections
                            </span>
                          </div>
                          <span className={`text-xs font-bold leading-snug ${isActive ? 'text-slate-900' : 'text-slate-700'}`}>
                            {factory}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Step 3: Section Selector */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      3. Choose Section
                    </label>
                    <select
                      value={availableUnits.includes(sectionInput) ? sectionInput : ''}
                      onChange={(e) => {
                        if (e.target.value) setSectionInput(e.target.value);
                      }}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:border-blue-700 focus:bg-white outline-none transition-all"
                    >
                      <option value="">Select section...</option>
                      {availableUnits.map((unit) => (
                        <option key={unit} value={unit}>
                          {unit}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Or Type Section ID
                    </label>
                    <div className="relative">
                      <UserCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={sectionInput}
                        onChange={(e) => setSectionInput(e.target.value)}
                        list="factory-unit-list"
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:border-blue-700 focus:bg-white outline-none transition-all placeholder:text-slate-400"
                        placeholder={selectedFactory === Factory.MASTER_MOLTY_FOAM ? 'e.g. Foam Section' : 'e.g. Chair'}
                        required
                      />
                      <datalist id="factory-unit-list">
                        {availableUnits.map((unit) => (
                          <option key={unit} value={unit} />
                        ))}
                      </datalist>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-4">
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" />
                  <div className="text-xs text-slate-600 leading-relaxed">
                    <p className="font-bold text-slate-900">Super Admin & Location Factory Admin Access</p>
                    <p className="mt-0.5">
                      Super Admin views all 3 locations nationwide. Location Admins (Karachi, Lahore, Mirpur) view, edit, evaluate, and generate summaries for their own location factories.
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-2">
                    1. Select Admin Scope
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {ADMIN_ACCOUNTS.map((acct) => {
                      const isActive = adminScope === acct.scope;
                      return (
                        <button
                          key={acct.id}
                          type="button"
                          onClick={() => handleSelectAdminScope(acct)}
                          className={`p-3 rounded-lg border text-left transition-all ${
                            isActive
                              ? 'border-blue-700 bg-blue-50/70 ring-1 ring-blue-700'
                              : 'border-slate-200 bg-slate-50 hover:border-slate-300 hover:bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-xs font-extrabold ${isActive ? 'text-slate-900' : 'text-slate-700'}`}>
                              {acct.title}
                            </span>
                            <span className={`text-[10px] font-mono font-bold ${isActive ? 'text-blue-700' : 'text-slate-400'}`}>
                              {acct.id}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-500 block mt-0.5">{acct.subtitle}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    2. Admin ID
                  </label>
                  <div className="relative">
                    <UserCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={sectionInput}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSectionInput(val);
                        const matched = ADMIN_ACCOUNTS.find((a) =>
                          a.aliases.includes(val.trim().toLowerCase())
                        );
                        if (matched) setAdminScope(matched.scope);
                      }}
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:border-blue-700 focus:bg-white outline-none transition-all"
                      placeholder="admin, karachiadmin, lahoreadmin, or mirpuradmin"
                      required
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Password with Visibility Eye Toggle & Forgot Link */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-bold text-slate-700">
                  {loginMode === 'ADMIN' ? '3. Admin Password' : '4. Section Password'}
                </label>
                <button
                  type="button"
                  onClick={() => openHelpModal('forgot')}
                  className="text-[11px] font-bold text-blue-700 hover:text-blue-900 hover:underline flex items-center gap-1"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>Forgot Password?</span>
                </button>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-11 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:border-blue-700 focus:bg-white outline-none transition-all placeholder:text-slate-400"
                  placeholder="Enter your password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 rounded transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {loginMode === 'SECTION' && (
              <div className="bg-blue-50/80 border border-blue-200 rounded-lg px-3.5 py-2.5 flex items-start gap-2.5 text-[11px] text-blue-950 leading-relaxed">
                <Users className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                <p>
                  <strong className="font-extrabold">Note for Section Heads:</strong> Please share your updated departmental password with your team so they can log in to the Dashboard, submit Kaizens, and view their progress and awards.
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={isAuthenticating}
              className="w-full bg-slate-900 hover:bg-blue-800 text-white text-xs font-bold uppercase tracking-wider py-3.5 px-4 rounded-lg transition-all shadow-sm active:scale-[0.99] flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isAuthenticating ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/25 border-t-white rounded-full animate-spin" />
                  <span>Verifying Credentials...</span>
                </>
              ) : (
                <>
                  <span>
                    {loginMode === 'ADMIN'
                      ? adminScope === 'ALL'
                        ? 'Open Super Admin Portal'
                        : `Open ${adminScope} Admin Portal`
                      : 'Sign In to Section Portal'}
                  </span>
                  <ChevronRight className="w-4 h-4" />
                </>
              )}
            </button>

            <PWAInstallButton variant="login" />

            <div className="pt-4 border-t border-slate-100 text-center space-y-1.5">
              <p className="text-[11px] text-slate-500">
                {loginMode === 'ADMIN'
                  ? 'Super Admin ID: admin · Location Admins: karachiadmin / lahoreadmin / mirpuradmin'
                  : 'Authorized Personnel Only · Select Location, Factory & Section (Pass: 123)'}
              </p>
              <TrademarkStamp />
            </div>
          </form>
        </div>
      </div>

      {/* Wrong Password / Forgot Password Help Popup */}
      {showForgotModal && (
        <div
          className="fixed inset-0 z-[300] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowForgotModal(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="forgot-password-title"
        >
          <div
            className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-fade-in-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-amber-500/20 text-amber-300">
                  <AlertCircle className="w-4 h-4" />
                </div>
                <h3 id="forgot-password-title" className="text-sm font-extrabold">
                  {forgotReason === 'wrong' ? 'Incorrect Password Entered' : 'Password Help & Support'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowForgotModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                aria-label="Close popup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-slate-700 leading-relaxed">
              <p className="text-slate-900 font-semibold text-sm">
                Please contact your <strong className="text-blue-700">Department Head</strong> to check the correct password, or contact the <strong className="text-blue-700">Lean Department</strong> to share your query.
              </p>

              <p dir="rtl" className="text-right text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3 leading-loose">
                براہِ کرم درست پاس ورڈ معلوم کرنے کے لیے اپنے <strong>ڈیپارٹمنٹ ہیڈ</strong> سے رابطہ کریں، یا اپنی شکایت/مدد کے لیے <strong>لین ڈیپارٹمنٹ</strong> کو ای میل کریں۔
              </p>

              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-blue-900 uppercase tracking-wider">
                    Lean Department Email
                  </span>
                  <button
                    type="button"
                    onClick={handleCopySupportEmail}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-blue-200 text-blue-800 hover:bg-blue-100 text-[11px] font-bold transition-colors"
                  >
                    {copiedEmail ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-600" />
                        <span className="text-emerald-700">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
                <a
                  href={`mailto:hamza@master.com.pk?subject=${encodeURIComponent(
                    `Kaizen Portal Password Query - ${selectedLocation} / ${selectedFactory}${
                      sectionInput ? ` / ${sectionInput}` : ''
                    }`
                  )}`}
                  className="flex items-center gap-2 text-sm font-extrabold text-blue-800 hover:text-blue-950 hover:underline break-all"
                >
                  <Mail className="w-4 h-4 shrink-0" />
                  <span>hamza@master.com.pk</span>
                </a>
                {loginMode === 'SECTION' && (
                  <p className="text-[11px] text-blue-900/80">
                    Selected: <strong>{selectedLocation}</strong> · {selectedFactory}
                    {sectionInput ? ` · ${sectionInput}` : ''}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <a
                  href={`mailto:hamza@master.com.pk?subject=${encodeURIComponent(
                    `Kaizen Portal Password Query - ${selectedLocation} / ${selectedFactory}${
                      sectionInput ? ` / ${sectionInput}` : ''
                    }`
                  )}`}
                  className="px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold rounded-lg transition-colors inline-flex items-center gap-1.5"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Email Lean Dept</span>
                </a>
                <button
                  type="button"
                  onClick={() => setShowForgotModal(false)}
                  className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg transition-colors"
                >
                  Try Again
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Login;
