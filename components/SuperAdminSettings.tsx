import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Building2,
  CheckCircle2,
  ListChecks,
  MapPin,
  Plus,
  RotateCcw,
  Save,
  Settings,
  Trash2,
  AlertTriangle,
  X
} from 'lucide-react';
import {
  CriterionConfig,
  FactoryConfig,
  LocationConfig,
  SystemConfig
} from '../types';
import {
  DEFAULT_SYSTEM_CONFIG,
  createCriterionSlug,
  saveSystemConfig
} from '../utils/systemConfig';
import TrademarkStamp from './TrademarkStamp';

interface SuperAdminSettingsProps {
  config: SystemConfig;
  onConfigSaved: (next: SystemConfig) => void;
}

type SettingsSection = 'org' | 'awards' | 'criteria';

const SuperAdminSettings: React.FC<SuperAdminSettingsProps> = ({ config, onConfigSaved }) => {
  const [activeSection, setActiveSection] = useState<SettingsSection>('org');
  const [draft, setDraft] = useState<SystemConfig>(() => JSON.parse(JSON.stringify(config)));
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');
  const [showResetModal, setShowResetModal] = useState(false);

  // Add Location inputs
  const [newLocName, setNewLocName] = useState('');
  const [newLocCode, setNewLocCode] = useState('');

  // Add Factory inputs
  const [newFacName, setNewFacName] = useState('');
  const [newFacShort, setNewFacShort] = useState('');
  const [newFacCode, setNewFacCode] = useState('');
  const [newFacLocations, setNewFacLocations] = useState<string[]>([]);

  // Per-factory new section input
  const [newSectionInputs, setNewSectionInputs] = useState<Record<string, string>>({});

  // Add Criterion inputs
  const [newCritLabel, setNewCritLabel] = useState('');
  const [newCritShort, setNewCritShort] = useState('');
  const [newCritWeight, setNewCritWeight] = useState('10');

  useEffect(() => {
    setDraft(JSON.parse(JSON.stringify(config)));
  }, [config]);

  const isDirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(config),
    [draft, config]
  );

  const totalWeightPct = useMemo(
    () =>
      Math.round(
        draft.criteria.reduce((sum, c) => sum + (Number(c.weightPct) || 0), 0) * 100
      ) / 100,
    [draft.criteria]
  );

  const handleSave = async () => {
    setSaveError('');
    setSaveMessage('');
    if (draft.locations.length === 0) {
      setSaveError('At least one Location is required.');
      return;
    }
    if (draft.factories.length === 0) {
      setSaveError('At least one Factory is required.');
      return;
    }
    if (draft.criteria.length === 0) {
      setSaveError('At least one Scoring Criterion is required.');
      return;
    }
    if (draft.monthlyDeptTarget < 1 || draft.monthlyDeptTarget > 100) {
      setSaveError('Monthly department target must be between 1 and 100.');
      return;
    }

    setIsSaving(true);
    try {
      const saved = await saveSystemConfig(draft, 'Super Admin');
      onConfigSaved(saved);
      setSaveMessage(
        'Configuration saved! All new Locations, Factories, Sections (default password: 123), Targets, Awards & Criteria are now active across the portal.'
      );
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save configuration.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetToDefaults = async () => {
    setShowResetModal(false);
    setDraft(JSON.parse(JSON.stringify(DEFAULT_SYSTEM_CONFIG)));
    setIsSaving(true);
    setSaveError('');
    try {
      const saved = await saveSystemConfig(DEFAULT_SYSTEM_CONFIG, 'Super Admin (Reset)');
      onConfigSaved(saved);
      setSaveMessage('Configuration reset back to Master Group default settings.');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to reset configuration.');
    } finally {
      setIsSaving(false);
    }
  };

  // --- Locations CRUD ---
  const handleAddLocation = () => {
    const name = newLocName.trim();
    if (!name) return;
    if (draft.locations.some((l) => l.name.toLowerCase() === name.toLowerCase())) {
      setSaveError(`Location "${name}" already exists.`);
      return;
    }
    const code = (newLocCode.trim() || name.slice(0, 1)).toUpperCase().slice(0, 4);
    const nextLoc: LocationConfig = { name, code };
    setDraft((prev) => ({ ...prev, locations: [...prev.locations, nextLoc] }));
    setNewLocName('');
    setNewLocCode('');
    setSaveError('');
  };

  const handleDeleteLocation = (locName: string) => {
    if (draft.locations.length <= 1) {
      setSaveError('Cannot remove the last remaining Location.');
      return;
    }
    setDraft((prev) => ({
      ...prev,
      locations: prev.locations.filter((l) => l.name !== locName),
      factories: prev.factories.map((f) => ({
        ...f,
        locations: f.locations.filter((loc) => loc !== locName)
      }))
    }));
  };

  // --- Factories & Sections CRUD ---
  const handleAddFactory = () => {
    const name = newFacName.trim();
    if (!name) return;
    if (draft.factories.some((f) => f.name.toLowerCase() === name.toLowerCase())) {
      setSaveError(`Factory "${name}" already exists.`);
      return;
    }
    const shortName = (newFacShort.trim() || name).slice(0, 40);
    const code = (newFacCode.trim() || name.replace(/[^a-zA-Z0-9]/g, '').slice(0, 2))
      .toUpperCase()
      .slice(0, 4);
    const locations =
      newFacLocations.length > 0 ? newFacLocations : draft.locations.map((l) => l.name);
    const nextFactory: FactoryConfig = {
      name,
      shortName,
      code,
      locations,
      departments: ['General Section']
    };
    setDraft((prev) => ({ ...prev, factories: [...prev.factories, nextFactory] }));
    setNewFacName('');
    setNewFacShort('');
    setNewFacCode('');
    setNewFacLocations([]);
    setSaveError('');
  };

  const handleDeleteFactory = (facName: string) => {
    if (draft.factories.length <= 1) {
      setSaveError('Cannot remove the last remaining Factory.');
      return;
    }
    setDraft((prev) => ({
      ...prev,
      factories: prev.factories.filter((f) => f.name !== facName)
    }));
  };

  const handleToggleFactoryLocation = (facIdx: number, locName: string) => {
    setDraft((prev) => {
      const factories = [...prev.factories];
      const fac = { ...factories[facIdx] };
      fac.locations = fac.locations.includes(locName)
        ? fac.locations.filter((l) => l !== locName)
        : [...fac.locations, locName];
      factories[facIdx] = fac;
      return { ...prev, factories };
    });
  };

  const handleAddSection = (facIdx: number, facName: string) => {
    const secName = (newSectionInputs[facName] || '').trim();
    if (!secName) return;
    setDraft((prev) => {
      const factories = [...prev.factories];
      const fac = { ...factories[facIdx] };
      if (fac.departments.some((d) => d.toLowerCase() === secName.toLowerCase())) {
        return prev;
      }
      fac.departments = [...fac.departments, secName];
      factories[facIdx] = fac;
      return { ...prev, factories };
    });
    setNewSectionInputs((prev) => ({ ...prev, [facName]: '' }));
  };

  const handleDeleteSection = (facIdx: number, deptName: string) => {
    setDraft((prev) => {
      const factories = [...prev.factories];
      const fac = { ...factories[facIdx] };
      fac.departments = fac.departments.filter((d) => d !== deptName);
      factories[facIdx] = fac;
      return { ...prev, factories };
    });
  };

  // --- Criteria CRUD ---
  const handleAddCriterion = () => {
    const label = newCritLabel.trim();
    if (!label) return;
    const key = createCriterionSlug(
      label,
      draft.criteria.map((c) => c.key)
    );
    const shortLabel = (newCritShort.trim() || label.slice(0, 16)).slice(0, 32);
    const weightPct = Math.max(0, Math.min(100, Number(newCritWeight) || 0));
    const next: CriterionConfig = {
      key,
      label,
      shortLabel,
      weightPct,
      description: 'Describe how this criterion is evaluated.',
      guide: {
        1: '1 = Low / Needs improvement',
        2: '2 = Meets expectations',
        3: '3 = Exceeds expectations'
      }
    };
    setDraft((prev) => ({ ...prev, criteria: [...prev.criteria, next] }));
    setNewCritLabel('');
    setNewCritShort('');
    setNewCritWeight('10');
  };

  const handleUpdateCriterion = (idx: number, patch: Partial<CriterionConfig>) => {
    setDraft((prev) => {
      const criteria = [...prev.criteria];
      criteria[idx] = { ...criteria[idx], ...patch };
      return { ...prev, criteria };
    });
  };

  const handleDeleteCriterion = (idx: number) => {
    if (draft.criteria.length <= 1) {
      setSaveError('At least one scoring criterion must remain.');
      return;
    }
    setDraft((prev) => ({
      ...prev,
      criteria: prev.criteria.filter((_, i) => i !== idx)
    }));
  };

  const handleNormalizeWeights = () => {
    const sum = draft.criteria.reduce((s, c) => s + (Number(c.weightPct) || 0), 0);
    if (sum <= 0) return;
    let running = 0;
    const normalized = draft.criteria.map((c, idx) => {
      if (idx === draft.criteria.length - 1) {
        return { ...c, weightPct: Math.max(0, Math.round((100 - running) * 10) / 10) };
      }
      const w = Math.round(((Number(c.weightPct) || 0) / sum) * 100 * 10) / 10;
      running += w;
      return { ...c, weightPct: w };
    });
    setDraft((prev) => ({ ...prev, criteria: normalized }));
  };

  return (
    <div className="space-y-6 pb-12 animate-fade-in-up">
      {/* Header Bar */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-slate-900 text-blue-300 flex items-center justify-center shrink-0">
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
              System Configuration (Super Admin Only)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage Locations, Factories, Sections (auto default password <span className="font-mono font-bold">123</span>), Monthly Targets, Award Prizes &amp; Scoring Criteria.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowResetModal(true)}
            disabled={isSaving}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || !isDirty}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 ${
              isDirty
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSaving ? 'Saving...' : isDirty ? 'Save All Changes' : 'All Saved'}</span>
          </button>
        </div>
      </div>

      {saveMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-xl text-xs font-semibold flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{saveMessage}</span>
          </span>
          <button type="button" onClick={() => setSaveMessage('')} className="p-1 text-emerald-700">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {saveError && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-xs font-semibold flex items-center justify-between gap-3">
          <span>{saveError}</span>
          <button type="button" onClick={() => setSaveError('')} className="p-1 text-red-700">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Sub-Navigation Pills */}
      <div className="flex flex-wrap gap-2 bg-white p-2 rounded-xl border border-slate-200">
        {[
          { id: 'org' as const, label: 'Locations, Factories & Sections', icon: Building2 },
          { id: 'awards' as const, label: 'Monthly Target & Awards (PKR)', icon: Award },
          { id: 'criteria' as const, label: 'Scoring Criteria Rubric', icon: ListChecks }
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id)}
              className={`px-4 py-2.5 rounded-lg text-xs font-bold flex items-center gap-2 transition-colors ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* SECTION 1: Locations, Factories & Sections */}
      {activeSection === 'org' && (
        <div className="space-y-6">
          {/* Locations Card */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-blue-700" />
                  <span>Locations ({draft.locations.length})</span>
                </h3>
                <p className="text-xs text-slate-500">Add cities/regions for future factory expansion.</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {draft.locations.map((loc) => (
                <div
                  key={loc.name}
                  className="inline-flex items-center gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                >
                  <span className="font-mono font-extrabold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded">
                    {loc.code}
                  </span>
                  <span className="font-bold text-slate-900">{loc.name}</span>
                  <button
                    type="button"
                    onClick={() => handleDeleteLocation(loc.name)}
                    className="text-slate-400 hover:text-red-600 p-0.5"
                    title={`Delete ${loc.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-end gap-3 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">New Location Name</label>
                <input
                  type="text"
                  value={newLocName}
                  onChange={(e) => setNewLocName(e.target.value)}
                  placeholder="e.g. Islamabad"
                  className="px-3 py-2 border border-slate-200 rounded-lg text-xs bg-slate-50 focus:bg-white focus:border-blue-600 outline-none w-48"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">ID Code (1–4 chars)</label>
                <input
                  type="text"
                  maxLength={4}
                  value={newLocCode}
                  onChange={(e) => setNewLocCode(e.target.value.toUpperCase())}
                  placeholder="e.g. I"
                  className="px-3 py-2 border border-slate-200 rounded-lg text-xs font-mono bg-slate-50 focus:bg-white focus:border-blue-600 outline-none w-24"
                />
              </div>
              <button
                type="button"
                onClick={handleAddLocation}
                className="px-4 py-2 bg-slate-900 hover:bg-blue-800 text-white text-xs font-bold rounded-lg flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Location</span>
              </button>
            </div>
          </div>

          {/* Factories & Sections */}
          <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-5">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-blue-700" />
                <span>Factories &amp; Sections ({draft.factories.length} Factories)</span>
              </h3>
              <p className="text-xs text-slate-500">
                Assign factories to locations and manage their sections. Every newly added section automatically starts with default password <span className="font-mono font-bold">123</span>.
              </p>
            </div>

            <div className="space-y-4">
              {draft.factories.map((fac, facIdx) => (
                <div
                  key={fac.name}
                  className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-mono text-[11px] font-bold">
                          {fac.code}
                        </span>
                        <h4 className="text-sm font-extrabold text-slate-900">{fac.name}</h4>
                        <span className="text-xs text-slate-500">({fac.shortName})</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1">
                        {fac.departments.length} Sections · Active in:{' '}
                        <strong className="text-slate-700">
                          {fac.locations.length > 0 ? fac.locations.join(', ') : 'None assigned'}
                        </strong>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteFactory(fac.name)}
                      className="px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg text-[11px] font-bold flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Remove Factory</span>
                    </button>
                  </div>

                  {/* Assigned Locations Toggles */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-600">Locations:</span>
                    {draft.locations.map((loc) => {
                      const checked = fac.locations.includes(loc.name);
                      return (
                        <button
                          key={loc.name}
                          type="button"
                          onClick={() => handleToggleFactoryLocation(facIdx, loc.name)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition-colors ${
                            checked
                              ? 'bg-blue-700 text-white border-blue-700'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-blue-400'
                          }`}
                        >
                          {loc.name}
                        </button>
                      );
                    })}
                  </div>

                  {/* Sections List */}
                  <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2.5">
                    <p className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                      Sections / Departments (Default Pass: 123)
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {fac.departments.map((dept) => (
                        <span
                          key={dept}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 text-slate-800 text-xs font-semibold"
                        >
                          <span>{dept}</span>
                          <button
                            type="button"
                            onClick={() => handleDeleteSection(facIdx, dept)}
                            className="text-slate-400 hover:text-red-600"
                            title={`Remove ${dept}`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                      <input
                        type="text"
                        value={newSectionInputs[fac.name] || ''}
                        onChange={(e) =>
                          setNewSectionInputs((prev) => ({ ...prev, [fac.name]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddSection(facIdx, fac.name);
                          }
                        }}
                        placeholder="Add new section (e.g. Packaging)"
                        className="flex-1 min-w-[200px] px-3 py-1.5 border border-slate-200 rounded-lg text-xs bg-slate-50 focus:bg-white focus:border-blue-600 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddSection(facIdx, fac.name)}
                        className="px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold rounded-lg flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Section</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Add New Factory Form */}
            <div className="border-t border-slate-200 pt-5 space-y-3">
              <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                Add New Factory
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  value={newFacName}
                  onChange={(e) => setNewFacName(e.target.value)}
                  placeholder="Factory Name (e.g. Master OffiSys)"
                  className="sm:col-span-2 px-3 py-2 border border-slate-200 rounded-lg text-xs bg-slate-50 focus:bg-white focus:border-blue-600 outline-none"
                />
                <input
                  type="text"
                  value={newFacShort}
                  onChange={(e) => setNewFacShort(e.target.value)}
                  placeholder="Short Label (e.g. OffiSys)"
                  className="px-3 py-2 border border-slate-200 rounded-lg text-xs bg-slate-50 focus:bg-white focus:border-blue-600 outline-none"
                />
                <input
                  type="text"
                  maxLength={4}
                  value={newFacCode}
                  onChange={(e) => setNewFacCode(e.target.value.toUpperCase())}
                  placeholder="Code (e.g. OS)"
                  className="px-3 py-2 border border-slate-200 rounded-lg text-xs font-mono bg-slate-50 focus:bg-white focus:border-blue-600 outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold text-slate-600">Assign Locations:</span>
                  {draft.locations.map((loc) => {
                    const active = newFacLocations.includes(loc.name);
                    return (
                      <button
                        key={loc.name}
                        type="button"
                        onClick={() =>
                          setNewFacLocations((prev) =>
                            prev.includes(loc.name)
                              ? prev.filter((l) => l !== loc.name)
                              : [...prev, loc.name]
                          )
                        }
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold border ${
                          active
                            ? 'bg-blue-700 text-white border-blue-700'
                            : 'bg-slate-50 text-slate-600 border-slate-200'
                        }`}
                      >
                        {loc.name}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={handleAddFactory}
                  className="px-4 py-2 bg-slate-900 hover:bg-blue-800 text-white text-xs font-bold rounded-lg flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Factory</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: Monthly Target & Awards */}
      {activeSection === 'awards' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900 border-b border-slate-100 pb-3">
              Department Monthly Target
            </h3>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Kaizens Required per Department / Month
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={draft.monthlyDeptTarget}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    monthlyDeptTarget: Math.max(1, Math.min(100, Number(e.target.value) || 2))
                  }))
                }
                className="w-full max-w-[200px] px-4 py-2.5 border border-slate-200 rounded-lg text-lg font-extrabold text-blue-700 tabular-nums bg-slate-50 focus:bg-white focus:border-blue-600 outline-none"
              />
              <p className="text-xs text-slate-500 mt-2">
                All Dashboard KPIs, Participation % bars, Monthly Summary PDF reports, and Excel sheets automatically recalculate using this target.
              </p>
            </div>
          </div>

          <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900 border-b border-slate-100 pb-3">
              Base Rewards &amp; Top 3 Position Bonuses (PKR)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">1st Position Bonus (PKR)</label>
                <input
                  type="number"
                  min={0}
                  value={draft.awards.firstPlaceBonus}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      awards: { ...prev.awards, firstPlaceBonus: Math.max(0, Number(e.target.value) || 0) }
                    }))
                  }
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-lg font-bold text-emerald-700 tabular-nums bg-slate-50 focus:bg-white focus:border-blue-600 outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">2nd Position Bonus (PKR)</label>
                <input
                  type="number"
                  min={0}
                  value={draft.awards.secondPlaceBonus}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      awards: { ...prev.awards, secondPlaceBonus: Math.max(0, Number(e.target.value) || 0) }
                    }))
                  }
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-lg font-bold text-blue-700 tabular-nums bg-slate-50 focus:bg-white focus:border-blue-600 outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">3rd Position Bonus (PKR)</label>
                <input
                  type="number"
                  min={0}
                  value={draft.awards.thirdPlaceBonus}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      awards: { ...prev.awards, thirdPlaceBonus: Math.max(0, Number(e.target.value) || 0) }
                    }))
                  }
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-lg font-bold text-amber-700 tabular-nums bg-slate-50 focus:bg-white focus:border-blue-600 outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Accepted Implemented Base (PKR)</label>
                <input
                  type="number"
                  min={0}
                  value={draft.awards.acceptedImplementedBase}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      awards: {
                        ...prev.awards,
                        acceptedImplementedBase: Math.max(0, Number(e.target.value) || 0)
                      }
                    }))
                  }
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-lg font-bold text-slate-900 tabular-nums bg-slate-50 focus:bg-white focus:border-blue-600 outline-none"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Accepted Idea Base (PKR)</label>
                <input
                  type="number"
                  min={0}
                  value={draft.awards.acceptedIdeaBase}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      awards: {
                        ...prev.awards,
                        acceptedIdeaBase: Math.max(0, Number(e.target.value) || 0)
                      }
                    }))
                  }
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-lg font-bold text-slate-900 tabular-nums bg-slate-50 focus:bg-white focus:border-blue-600 outline-none"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 3: Scoring Criteria */}
      {activeSection === 'criteria' && (
        <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                Kaizen Evaluation Scoring Criteria ({draft.criteria.length})
              </h3>
              <p className="text-xs text-slate-500">
                Edit labels, weights, and rating rubrics (1–3). Keep total weight at 100% for accurate scores.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`px-3 py-1 rounded-lg text-xs font-extrabold tabular-nums border ${
                  Math.abs(totalWeightPct - 100) < 0.01
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                Total Weight: {totalWeightPct}%
              </span>
              {Math.abs(totalWeightPct - 100) >= 0.01 && (
                <button
                  type="button"
                  onClick={handleNormalizeWeights}
                  className="px-3 py-1 bg-slate-900 hover:bg-blue-800 text-white text-xs font-bold rounded-lg"
                >
                  Normalize to 100%
                </button>
              )}
            </div>
          </div>

          <div className="space-y-4">
            {draft.criteria.map((c, idx) => (
              <div key={c.key} className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  <div className="sm:col-span-5">
                    <label className="block font-bold text-slate-600 mb-1">Criterion Label</label>
                    <input
                      type="text"
                      value={c.label}
                      onChange={(e) => handleUpdateCriterion(idx, { label: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white font-semibold text-slate-900"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block font-bold text-slate-600 mb-1">Short Label</label>
                    <input
                      type="text"
                      value={c.shortLabel}
                      onChange={(e) => handleUpdateCriterion(idx, { shortLabel: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white text-slate-900"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-slate-600 mb-1">Weight (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={0.5}
                      value={c.weightPct}
                      onChange={(e) =>
                        handleUpdateCriterion(idx, { weightPct: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white font-bold text-blue-700 tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleDeleteCriterion(idx)}
                      className="px-3 py-2 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-lg font-bold flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-600 mb-1">Description</label>
                  <input
                    type="text"
                    value={c.description}
                    onChange={(e) => handleUpdateCriterion(idx, { description: e.target.value })}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg bg-white text-slate-700"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  {([1, 2, 3] as const).map((rating) => (
                    <div key={rating}>
                      <label className="block font-bold text-slate-600 mb-1">Score {rating} Guide</label>
                      <input
                        type="text"
                        value={c.guide[rating]}
                        onChange={(e) =>
                          handleUpdateCriterion(idx, {
                            guide: { ...c.guide, [rating]: e.target.value }
                          })
                        }
                        className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white text-[11px] text-slate-800"
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-slate-200 pt-4 flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[200px]">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">New Criterion Name</label>
              <input
                type="text"
                value={newCritLabel}
                onChange={(e) => setNewCritLabel(e.target.value)}
                placeholder="e.g. Safety & Ergonomics Impact"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs bg-slate-50 focus:bg-white outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Short Label</label>
              <input
                type="text"
                value={newCritShort}
                onChange={(e) => setNewCritShort(e.target.value)}
                placeholder="e.g. Safety"
                className="w-36 px-3 py-2 border border-slate-200 rounded-lg text-xs bg-slate-50 focus:bg-white outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Weight %</label>
              <input
                type="number"
                min={0}
                max={100}
                value={newCritWeight}
                onChange={(e) => setNewCritWeight(e.target.value)}
                className="w-24 px-3 py-2 border border-slate-200 rounded-lg text-xs font-bold tabular-nums bg-slate-50 focus:bg-white outline-none"
              />
            </div>
            <button
              type="button"
              onClick={handleAddCriterion}
              className="px-4 py-2 bg-slate-900 hover:bg-blue-800 text-white text-xs font-bold rounded-lg flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Criterion</span>
            </button>
          </div>
        </div>
      )}

      {/* Unsaved Sticky Save Footer */}
      {isDirty && (
        <div className="bg-slate-900 text-white px-5 py-3.5 rounded-xl shadow-lg flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-semibold">
            You have unsaved configuration changes. Save to publish immediately to all portals.
          </p>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold rounded-lg flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSaving ? 'Saving...' : 'Save Configuration Now'}</span>
          </button>
        </div>
      )}

      {/* Reset Defaults Confirmation Modal */}
      {showResetModal && (
        <div className="fixed inset-0 bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-4 z-[260]">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden">
            <div className="bg-slate-900 px-5 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-bold">Reset to Default Settings</h3>
              </div>
              <button type="button" onClick={() => setShowResetModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs text-slate-700">
              <p>
                Restore default Locations (Karachi, Lahore, Mirpur), Factories (Master Lifestyle &amp; Master Molty Foam), Target (2/dept/mo), Awards (1,300 / 700 / 500, 200, 50), and the 7 default evaluation criteria? Existing Kaizen records will <strong>not</strong> be deleted.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowResetModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleResetToDefaults}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg"
                >
                  Reset Defaults
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="pt-2">
        <TrademarkStamp />
      </div>
    </div>
  );
};

export default SuperAdminSettings;
