import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Pencil,
  RotateCcw,
  Search,
  ShieldCheck,
  X
} from 'lucide-react';
import {
  DEFAULT_DEPARTMENT_PASSWORD,
  DepartmentPasswordRecord,
  SystemConfig,
  buildDepartmentAccountId,
  normalizeDepartmentName
} from '../types';
import {
  DEFAULT_SYSTEM_CONFIG,
  getConfigAllFacilities,
  getConfigDepartmentsForFactory,
  getConfigFactoriesForLocation,
  getConfigLocations,
  getConfigShortFactoryName
} from '../utils/systemConfig';
import {
  resetDepartmentPasswordToDefault,
  saveDepartmentPassword
} from '../utils/departmentPasswords';
import TrademarkStamp from './TrademarkStamp';

interface SuperAdminPasswordsProps {
  passwordRecords: DepartmentPasswordRecord[];
  systemConfig?: SystemConfig;
}

interface PasswordTableRow {
  id: string;
  location: string;
  factory: string;
  department: string;
  password: string;
  isDefault: boolean;
  updatedAt: string;
  updatedBy: string;
}

const sanitizeCsvCell = (val: string): string => {
  const str = String(val ?? '');
  const guarded = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${guarded.replace(/"/g, '""')}"`;
};

const formatTimestamp = (iso: string): string => {
  if (!iso) return 'Not changed yet';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const SuperAdminPasswords: React.FC<SuperAdminPasswordsProps> = ({
  passwordRecords,
  systemConfig
}) => {
  const activeConfig = systemConfig || DEFAULT_SYSTEM_CONFIG;
  const locations = useMemo(() => getConfigLocations(activeConfig), [activeConfig]);
  const allFacilities = useMemo(() => getConfigAllFacilities(activeConfig), [activeConfig]);

  const [locationFilter, setLocationFilter] = useState<string>('All');
  const [factoryFilter, setFactoryFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'CUSTOM' | 'DEFAULT'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllPasswords, setShowAllPasswords] = useState(true);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [resetTarget, setResetTarget] = useState<PasswordTableRow | null>(null);
  const [editTarget, setEditTarget] = useState<PasswordTableRow | null>(null);
  const [editPasswordInput, setEditPasswordInput] = useState('');
  const [modalError, setModalError] = useState('');
  const [isMutating, setIsMutating] = useState(false);
  const [statusBanner, setStatusBanner] = useState('');

  const recordMap = useMemo(() => {
    const map = new Map<string, DepartmentPasswordRecord>();
    passwordRecords.forEach((rec) => {
      const normalizedDept = normalizeDepartmentName(rec.department);
      const canonicalId = buildDepartmentAccountId(rec.location, rec.factory, normalizedDept);
      const existing = map.get(canonicalId);
      // Prefer canonical doc ID over legacy uncver_section doc ID if both exist
      if (!existing || rec.id === canonicalId) {
        map.set(canonicalId, { ...rec, id: canonicalId, department: normalizedDept });
      }
    });
    return map;
  }, [passwordRecords]);

  const allRows = useMemo<PasswordTableRow[]>(() => {
    const rows: PasswordTableRow[] = [];
    allFacilities.forEach((fac) => {
      const units = getConfigDepartmentsForFactory(fac.factory, activeConfig);
      units.forEach((dept) => {
        const id = buildDepartmentAccountId(fac.location, fac.factory, dept);
        const saved = recordMap.get(id);
        const activePassword = saved?.password || DEFAULT_DEPARTMENT_PASSWORD;
        const isDefault = saved ? saved.isDefault || activePassword === DEFAULT_DEPARTMENT_PASSWORD : true;
        rows.push({
          id,
          location: fac.location,
          factory: fac.factory,
          department: dept,
          password: activePassword,
          isDefault,
          updatedAt: saved?.updatedAt || '',
          updatedBy: saved?.updatedBy || 'System Default'
        });
      });
    });
    return rows;
  }, [recordMap, allFacilities, activeConfig]);

  const availableFactories = useMemo(
    () => getConfigFactoriesForLocation(locationFilter, activeConfig),
    [locationFilter, activeConfig]
  );

  const handleLocationChange = (val: string) => {
    setLocationFilter(val);
    const allowed = getConfigFactoriesForLocation(val, activeConfig);
    if (factoryFilter !== 'All' && !allowed.includes(factoryFilter)) {
      setFactoryFilter('All');
    }
  };

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allRows.filter((row) => {
      const locMatch = locationFilter === 'All' || row.location === locationFilter;
      const facMatch = factoryFilter === 'All' || row.factory === factoryFilter;
      const statMatch =
        statusFilter === 'All' ||
        (statusFilter === 'CUSTOM' && !row.isDefault) ||
        (statusFilter === 'DEFAULT' && row.isDefault);
      const qMatch =
        !q ||
        row.department.toLowerCase().includes(q) ||
        row.location.toLowerCase().includes(q) ||
        row.factory.toLowerCase().includes(q);
      return locMatch && facMatch && statMatch && qMatch;
    });
  }, [allRows, locationFilter, factoryFilter, statusFilter, searchQuery]);

  const stats = useMemo(() => {
    const total = allRows.length;
    const customCount = allRows.filter((r) => !r.isDefault).length;
    const defaultCount = total - customCount;
    const pct = total > 0 ? Math.round((customCount / total) * 100) : 0;
    return { total, customCount, defaultCount, pct };
  }, [allRows]);

  const toggleRowReveal = (id: string) => {
    setRevealedIds((prev) => ({
      ...prev,
      [id]: !(prev[id] ?? showAllPasswords)
    }));
  };

  const isRowVisible = (id: string) => revealedIds[id] ?? showAllPasswords;

  const handleToggleAll = () => {
    const next = !showAllPasswords;
    setShowAllPasswords(next);
    setRevealedIds({});
  };

  const handleCopy = async (row: PasswordTableRow) => {
    try {
      await navigator.clipboard.writeText(row.password);
      setCopiedId(row.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard permission errors inside restricted iframes
    }
  };

  const handleConfirmReset = async () => {
    if (!resetTarget || isMutating) return;
    setIsMutating(true);
    setModalError('');
    try {
      await resetDepartmentPasswordToDefault(
        resetTarget.location,
        resetTarget.factory,
        resetTarget.department
      );
      setStatusBanner(
        `Reset ${resetTarget.location} · ${getConfigShortFactoryName(resetTarget.factory, activeConfig)} · ${resetTarget.department} back to default (123). They will be prompted to set a new password on next login.`
      );
      setResetTarget(null);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to reset password.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleSaveCustomPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget || isMutating) return;
    const clean = editPasswordInput.trim();
    if (clean.length < 4 || clean.length > 64) {
      setModalError('Password must be between 4 and 64 characters.');
      return;
    }
    setIsMutating(true);
    setModalError('');
    try {
      await saveDepartmentPassword(
        editTarget.location,
        editTarget.factory,
        editTarget.department,
        clean,
        'Super Admin',
        clean === DEFAULT_DEPARTMENT_PASSWORD
      );
      setStatusBanner(
        `Updated password for ${editTarget.location} · ${getConfigShortFactoryName(editTarget.factory, activeConfig)} · ${editTarget.department}.`
      );
      setEditTarget(null);
      setEditPasswordInput('');
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Location',
      'Factory',
      'Section / Department',
      'Status',
      'Current Password',
      'Last Updated',
      'Updated By'
    ];
    const lines = filteredRows.map((r) =>
      [
        sanitizeCsvCell(r.location),
        sanitizeCsvCell(r.factory),
        sanitizeCsvCell(r.department),
        sanitizeCsvCell(r.isDefault ? 'Default (123)' : 'Custom Set'),
        sanitizeCsvCell(r.password),
        sanitizeCsvCell(formatTimestamp(r.updatedAt)),
        sanitizeCsvCell(r.updatedBy)
      ].join(',')
    );
    const csv = [headers.join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Master_Department_Passwords_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 2500);
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Header */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-slate-900 text-blue-300 flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Department Password Directory
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Super Admin exclusive · Live list of all {locations.join(', ')} factory section passwords saved across Pakistan.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleAll}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            {showAllPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{showAllPasswords ? 'Hide All Passwords' : 'Show All Passwords'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredRows.length === 0}
            className="px-3.5 py-2 bg-slate-900 hover:bg-blue-800 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {statusBanner && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-xl text-xs font-semibold flex items-center justify-between gap-3">
          <span>{statusBanner}</span>
          <button
            type="button"
            onClick={() => setStatusBanner('')}
            className="text-emerald-700 hover:text-emerald-950 p-1"
            aria-label="Dismiss notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200">
          <p className="text-xs font-bold text-slate-500 mb-1">Total Section Portals</p>
          <p className="text-3xl font-extrabold text-slate-900 tabular-nums">{stats.total}</p>
          <p className="text-xs text-slate-500 mt-1.5">Across {allFacilities.length} Facilities</p>
        </div>

        <div className="bg-emerald-50 p-5 rounded-xl border border-emerald-200">
          <p className="text-xs font-bold text-emerald-900 mb-1">Custom Passwords Set</p>
          <p className="text-3xl font-extrabold text-emerald-700 tabular-nums">{stats.customCount}</p>
          <p className="text-xs text-emerald-800 mt-1.5">Unique dept credentials active</p>
        </div>

        <div className="bg-amber-50 p-5 rounded-xl border border-amber-200">
          <p className="text-xs font-bold text-amber-900 mb-1">Default Password (123)</p>
          <p className="text-3xl font-extrabold text-amber-700 tabular-nums">{stats.defaultCount}</p>
          <p className="text-xs text-amber-800 mt-1.5">Will prompt change on login</p>
        </div>

        <div className="bg-slate-900 p-5 rounded-xl border border-slate-800 text-white">
          <p className="text-xs font-semibold text-slate-400 mb-1">Rollout Adoption</p>
          <p className="text-3xl font-extrabold text-blue-400 tabular-nums">{stats.pct}%</p>
          <div className="w-full bg-slate-800 rounded-full h-1.5 mt-3 overflow-hidden">
            <div
              className="h-full bg-emerald-400 transition-all"
              style={{ width: `${stats.pct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 flex flex-wrap gap-3 items-end justify-between">
        <div className="flex flex-wrap gap-3 items-end">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">Location</label>
            <select
              value={locationFilter}
              onChange={(e) => handleLocationChange(e.target.value)}
              className="px-3.5 py-2 border border-slate-200 rounded-lg text-xs font-semibold bg-slate-50 text-slate-900 outline-none focus:border-blue-600"
            >
              <option value="All">All Locations ({locations.length})</option>
              {locations.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">Factory</label>
            <select
              value={factoryFilter}
              onChange={(e) => setFactoryFilter(e.target.value)}
              className="px-3.5 py-2 border border-slate-200 rounded-lg text-xs font-semibold bg-slate-50 text-slate-900 outline-none focus:border-blue-600"
            >
              <option value="All">All Factories</option>
              {availableFactories.map((fac) => (
                <option key={fac} value={fac}>
                  {fac}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'All' | 'CUSTOM' | 'DEFAULT')}
              className="px-3.5 py-2 border border-slate-200 rounded-lg text-xs font-semibold bg-slate-50 text-slate-900 outline-none focus:border-blue-600"
            >
              <option value="All">All Statuses</option>
              <option value="CUSTOM">Custom Password Set</option>
              <option value="DEFAULT">Default (123)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">Search Section</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="e.g. Chair, Foam..."
                className="pl-8 pr-3 py-2 border border-slate-200 rounded-lg text-xs bg-slate-50 text-slate-900 outline-none focus:border-blue-600 focus:bg-white w-48"
              />
            </div>
          </div>
        </div>

        <p className="text-xs font-semibold text-slate-500 tabular-nums">
          Showing {filteredRows.length} of {allRows.length} departments
        </p>
      </div>

      {/* Password Directory Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden overflow-x-auto">
        <table className="w-full text-left min-w-[920px]">
          <thead className="bg-slate-900 text-white text-xs font-bold">
            <tr>
              <th className="px-4 py-3.5">Location</th>
              <th className="px-4 py-3.5">Factory</th>
              <th className="px-4 py-3.5">Section / Department</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-4 py-3.5">Saved Password</th>
              <th className="px-4 py-3.5">Last Updated</th>
              <th className="px-4 py-3.5 text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {filteredRows.map((row) => {
              const visible = isRowVisible(row.id);
              return (
                <tr key={row.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-4 py-3 font-bold text-slate-900 whitespace-nowrap">
                    {row.location}
                  </td>
                  <td className="px-4 py-3 text-slate-600 font-medium whitespace-nowrap">
                    {row.factory}
                  </td>
                  <td className="px-4 py-3 font-bold text-blue-800 whitespace-nowrap">
                    {row.department}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {row.isDefault ? (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                        Default (123)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                        <ShieldCheck className="w-3 h-3" />
                        Custom Set
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5 bg-slate-100 border border-slate-200 rounded-md px-2.5 py-1">
                      <span className="font-mono font-bold text-slate-900 min-w-[72px]">
                        {visible ? row.password : '••••••••'}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleRowReveal(row.id)}
                        className="text-slate-500 hover:text-slate-900 p-0.5"
                        title={visible ? 'Hide password' : 'Show password'}
                      >
                        {visible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(row)}
                        className="text-slate-500 hover:text-blue-700 p-0.5"
                        title="Copy password"
                      >
                        {copiedId === row.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                    <span className="block tabular-nums">{formatTimestamp(row.updatedAt)}</span>
                    <span className="text-[10px] text-slate-400">{row.updatedBy}</span>
                  </td>
                  <td className="px-4 py-3 text-center whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditTarget(row);
                          setEditPasswordInput(row.isDefault ? '' : row.password);
                          setModalError('');
                        }}
                        className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors"
                        title="Set or update password"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      {!row.isDefault && (
                        <button
                          type="button"
                          onClick={() => {
                            setResetTarget(row);
                            setModalError('');
                          }}
                          className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors"
                          title="Reset password back to 123"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reset</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {filteredRows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-6 py-12 text-center text-slate-400 text-xs font-semibold">
                  No departments match the selected filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Note on reset behavior */}
      <div className="bg-slate-100 border border-slate-200 rounded-xl p-4 text-xs text-slate-600 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <p>
          <strong className="text-slate-900">Tip:</strong> Resetting any department to <span className="font-mono font-bold">123</span> will automatically ask that department to set a new unique password on their very next login.
        </p>
        <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">
          Super Admin Restricted View
        </span>
      </div>

      {/* Reset to Default Confirmation Modal */}
      {resetTarget && (
        <div className="fixed inset-0 bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-4 z-[250]">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden">
            <div className="bg-slate-900 px-5 py-4 text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">Reset Department Password</h3>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-xs text-slate-700 leading-relaxed">
                Reset the password for{' '}
                <strong className="text-slate-900">
                  {resetTarget.location} · {resetTarget.factory} · {resetTarget.department}
                </strong>{' '}
                back to the default <span className="font-mono font-bold">123</span>? On next login,
                the department will be required to confirm their identity and set a new unique
                password.
              </p>
              {modalError && (
                <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-lg text-xs font-semibold">
                  {modalError}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  disabled={isMutating}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReset}
                  disabled={isMutating}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg disabled:opacity-60"
                >
                  {isMutating ? 'Resetting...' : 'Reset to 123'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Super Admin Set/Edit Password Modal */}
      {editTarget && (
        <div className="fixed inset-0 bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-4 z-[250]">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden">
            <div className="bg-slate-900 px-5 py-4 text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">Set Department Password</h3>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="text-slate-400 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveCustomPassword} className="p-5 space-y-4">
              <p className="text-xs text-slate-600">
                Assign a custom password for{' '}
                <strong className="text-slate-900">
                  {editTarget.location} · {getConfigShortFactoryName(editTarget.factory, activeConfig)} ·{' '}
                  {editTarget.department}
                </strong>
                .
              </p>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  New Password (4–64 chars)
                </label>
                <input
                  type="text"
                  value={editPasswordInput}
                  onChange={(e) => setEditPasswordInput(e.target.value)}
                  minLength={4}
                  maxLength={64}
                  required
                  placeholder="Enter new department password"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono text-slate-900 focus:border-blue-700 focus:bg-white outline-none"
                />
              </div>
              {modalError && (
                <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-lg text-xs font-semibold">
                  {modalError}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  disabled={isMutating}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isMutating}
                  className="px-4 py-2 bg-slate-900 hover:bg-blue-800 text-white text-xs font-bold rounded-lg disabled:opacity-60"
                >
                  {isMutating ? 'Saving...' : 'Save Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="pt-2">
        <TrademarkStamp />
      </div>
    </div>
  );
};

export default SuperAdminPasswords;
