import React, { useState, useMemo } from 'react';
import {
  MessageSquarePlus,
  Send,
  CheckCircle2,
  Inbox,
  Trash2,
  Search,
  Save,
  Clock,
  Sparkles,
  AlertCircle
} from 'lucide-react';
import {
  AppSuggestion,
  SUGGESTION_AREAS,
  SuggestionStatus,
  SystemConfig,
  User,
  isSuperAdmin
} from '../types';
import {
  DEFAULT_SYSTEM_CONFIG,
  getConfigDepartmentsForFactory,
  getConfigFactoriesForLocation,
  getConfigLocations
} from '../utils/systemConfig';
import TrademarkStamp from './TrademarkStamp';

interface SuggestionBoxViewProps {
  user: User;
  suggestions: AppSuggestion[];
  systemConfig?: SystemConfig;
  onSubmitSuggestion: (payload: Omit<AppSuggestion, 'id' | 'status' | 'submittedAt'>) => Promise<void>;
  onUpdateSuggestion?: (id: string, status: SuggestionStatus, adminNote: string) => Promise<void>;
  onDeleteSuggestion?: (id: string) => Promise<void>;
}

const STATUS_STYLES: Record<SuggestionStatus, string> = {
  New: 'bg-blue-100 text-blue-800 border-blue-200',
  Reviewed: 'bg-amber-100 text-amber-800 border-amber-200',
  Implemented: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Dismissed: 'bg-slate-200 text-slate-700 border-slate-300'
};

const SuggestionBoxView: React.FC<SuggestionBoxViewProps> = ({
  user,
  suggestions,
  systemConfig,
  onSubmitSuggestion,
  onUpdateSuggestion,
  onDeleteSuggestion
}) => {
  const activeConfig = systemConfig || DEFAULT_SYSTEM_CONFIG;
  const userIsSuperAdmin = isSuperAdmin(user);
  const locations = useMemo(() => getConfigLocations(activeConfig), [activeConfig]);

  // Submission Form State (for Section & Location Admin portals)
  const initialLocation = user.location !== 'ALL' ? user.location : locations[0] || 'Karachi';
  const initialFactories = getConfigFactoriesForLocation(initialLocation, activeConfig);
  const initialFactory = user.factory !== 'ALL' ? user.factory : initialFactories[0] || '';
  const initialDepts = getConfigDepartmentsForFactory(initialFactory, activeConfig);

  const [name, setName] = useState(user.role === 'ADMIN' ? user.name : '');
  const [location, setLocation] = useState(initialLocation);
  const [factory, setFactory] = useState(initialFactory);
  const [department, setDepartment] = useState(
    user.role === 'DEPARTMENT' ? user.department : initialDepts[0] || 'All / Location Admin'
  );
  const [area, setArea] = useState<string>(SUGGESTION_AREAS[0]);
  const [currentBehavior, setCurrentBehavior] = useState('');
  const [suggestedBehavior, setSuggestedBehavior] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState(false);

  // Super Admin Inbox Filters & Note Editor State
  const [statusFilter, setStatusFilter] = useState<'ALL' | SuggestionStatus>('ALL');
  const [locFilter, setLocFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [statusDrafts, setStatusDrafts] = useState<Record<string, SuggestionStatus>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedNoticeId, setSavedNoticeId] = useState<string | null>(null);

  const availableFactories = useMemo(
    () => getConfigFactoriesForLocation(location, activeConfig),
    [location, activeConfig]
  );
  const availableDepts = useMemo(
    () => getConfigDepartmentsForFactory(factory, activeConfig),
    [factory, activeConfig]
  );

  const handleLocationChange = (val: string) => {
    setLocation(val);
    const facs = getConfigFactoriesForLocation(val, activeConfig);
    const nextFac = facs.includes(factory) ? factory : facs[0] || '';
    setFactory(nextFac);
    const depts = getConfigDepartmentsForFactory(nextFac, activeConfig);
    if (!depts.includes(department)) {
      setDepartment(depts[0] || 'General');
    }
  };

  const handleFactoryChange = (val: string) => {
    setFactory(val);
    const depts = getConfigDepartmentsForFactory(val, activeConfig);
    if (!depts.includes(department)) {
      setDepartment(depts[0] || 'General');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitSuccess(false);

    if (!name.trim() || !currentBehavior.trim() || !suggestedBehavior.trim()) {
      setSubmitError('Please fill in your Name, What is Current, and What Should Be.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmitSuggestion({
        name: name.trim(),
        location: location.trim(),
        factory: factory.trim(),
        department: department.trim() || user.department,
        areaOfImprovement: area,
        currentBehavior: currentBehavior.trim(),
        suggestedBehavior: suggestedBehavior.trim(),
        submittedByRole: user.role
      });
      setCurrentBehavior('');
      setSuggestedBehavior('');
      setSubmitSuccess(true);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to send suggestion. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminSave = async (item: AppSuggestion) => {
    if (!onUpdateSuggestion) return;
    setSavingId(item.id);
    try {
      const nextStatus = statusDrafts[item.id] ?? item.status;
      const nextNote = noteDrafts[item.id] ?? item.adminNote ?? '';
      await onUpdateSuggestion(item.id, nextStatus, nextNote);
      setSavedNoticeId(item.id);
      setTimeout(() => setSavedNoticeId(null), 2500);
    } finally {
      setSavingId(null);
    }
  };

  const myRecentSuggestions = useMemo(() => {
    if (userIsSuperAdmin) return suggestions;
    return suggestions.filter((s) => {
      if (user.role === 'DEPARTMENT') {
        return (
          s.location === user.location &&
          s.factory === user.factory &&
          s.department === user.department
        );
      }
      return s.location === user.location;
    });
  }, [suggestions, user, userIsSuperAdmin]);

  const filteredAdminInbox = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return suggestions.filter((s) => {
      const stMatch = statusFilter === 'ALL' || s.status === statusFilter;
      const locMatch = locFilter === 'ALL' || s.location === locFilter;
      const qMatch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q) ||
        s.factory.toLowerCase().includes(q) ||
        s.areaOfImprovement.toLowerCase().includes(q) ||
        s.currentBehavior.toLowerCase().includes(q) ||
        s.suggestedBehavior.toLowerCase().includes(q);
      return stMatch && locMatch && qMatch;
    });
  }, [suggestions, statusFilter, locFilter, searchQuery]);

  const inboxCounts = useMemo(
    () => ({
      total: suggestions.length,
      newCount: suggestions.filter((s) => s.status === 'New').length,
      reviewed: suggestions.filter((s) => s.status === 'Reviewed').length,
      implemented: suggestions.filter((s) => s.status === 'Implemented').length
    }),
    [suggestions]
  );

  if (userIsSuperAdmin) {
    return (
      <div className="space-y-6 animate-fade-in-up">
        {/* Header */}
        <div className="bg-white p-6 rounded-xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
              <Inbox className="w-5 h-5 text-blue-700" />
              <span>Super Admin Suggestion Box</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Review feedback, correction requests, and feature ideas submitted by sections and location admins across Pakistan.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-bold tabular-nums">
            <span className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-800">
              Total: {inboxCounts.total}
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-blue-800">
              New: {inboxCounts.newCount}
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800">
              Reviewed: {inboxCounts.reviewed}
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800">
              Implemented: {inboxCounts.implemented}
            </span>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, section, area, or text..."
              className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-xs bg-slate-50 focus:bg-white focus:border-blue-600 outline-none"
            />
          </div>
          <select
            value={locFilter}
            onChange={(e) => setLocFilter(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-xs font-semibold bg-slate-50 text-slate-900 outline-none focus:border-blue-600"
          >
            <option value="ALL">All Locations</option>
            {locations.map((loc) => (
              <option key={loc} value={loc}>{loc}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | SuggestionStatus)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-xs font-semibold bg-slate-50 text-slate-900 outline-none focus:border-blue-600"
          >
            <option value="ALL">All Statuses</option>
            <option value="New">New</option>
            <option value="Reviewed">Reviewed</option>
            <option value="Implemented">Implemented</option>
            <option value="Dismissed">Dismissed</option>
          </select>
        </div>

        {/* Suggestion Cards */}
        {filteredAdminInbox.length > 0 ? (
          <div className="space-y-4">
            {filteredAdminInbox.map((item) => {
              const currentStatus = statusDrafts[item.id] ?? item.status;
              const currentNote = noteDrafts[item.id] ?? item.adminNote ?? '';
              const dateLabel = item.submittedAt
                ? new Date(item.submittedAt).toLocaleString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })
                : '';

              return (
                <div
                  key={item.id}
                  className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs"
                >
                  <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-slate-900">{item.name}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${STATUS_STYLES[item.status]}`}
                        >
                          {item.status}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-200/80 text-slate-700 text-[10px] font-bold">
                          {item.areaOfImprovement}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {item.location} · {item.factory} · <strong>{item.department}</strong>{' '}
                        <span className="text-slate-400">({item.submittedByRole === 'ADMIN' ? 'Location Admin' : 'Section'})</span>
                        {dateLabel ? ` · ${dateLabel}` : ''}
                      </p>
                    </div>
                    {onDeleteSuggestion && (
                      <button
                        type="button"
                        onClick={() => onDeleteSuggestion(item.id)}
                        className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Delete suggestion"
                        aria-label="Delete suggestion"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-lg border border-red-200 bg-red-50/40 p-3.5 space-y-1">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-red-700">
                        What is Current
                      </span>
                      <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-wrap">
                        {item.currentBehavior}
                      </p>
                    </div>
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3.5 space-y-1">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                        What Should Be
                      </span>
                      <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-wrap">
                        {item.suggestedBehavior}
                      </p>
                    </div>
                  </div>

                  <div className="px-5 py-3.5 bg-slate-50/80 border-t border-slate-100 flex flex-col md:flex-row md:items-center gap-3">
                    <select
                      value={currentStatus}
                      onChange={(e) =>
                        setStatusDrafts((prev) => ({
                          ...prev,
                          [item.id]: e.target.value as SuggestionStatus
                        }))
                      }
                      className="px-3 py-2 border border-slate-200 rounded-lg text-xs font-bold bg-white text-slate-900 outline-none focus:border-blue-600 shrink-0"
                    >
                      <option value="New">New</option>
                      <option value="Reviewed">Reviewed</option>
                      <option value="Implemented">Implemented</option>
                      <option value="Dismissed">Dismissed</option>
                    </select>
                    <input
                      type="text"
                      value={currentNote}
                      onChange={(e) =>
                        setNoteDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      placeholder="Optional response / action note visible to sender..."
                      className="flex-1 px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white focus:border-blue-600 outline-none"
                    />
                    <button
                      type="button"
                      disabled={savingId === item.id}
                      onClick={() => handleAdminSave(item)}
                      className="px-4 py-2 bg-slate-900 hover:bg-blue-800 text-white text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-60"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>
                        {savingId === item.id
                          ? 'Saving...'
                          : savedNoticeId === item.id
                            ? 'Saved!'
                            : 'Update'}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
            <Inbox className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700">No suggestions match your filter</p>
            <p className="text-xs text-slate-500 mt-1">
              Feedback submitted from Section and Location Admin portals will appear here immediately.
            </p>
          </div>
        )}

        <div className="pt-2">
          <TrademarkStamp />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Header */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 flex items-start gap-4">
        <div className="p-3 rounded-xl bg-blue-700 text-white shrink-0">
          <MessageSquarePlus className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
            Portal Suggestion Box &amp; Feedback
          </h2>
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">
            Spot a correction, report an issue, or share an idea to improve future versions of this Kaizen app?
            Submit it below and it goes straight to the <strong>Lean &amp; Transformation Super Admin</strong> inbox.
          </p>
          <p dir="rtl" className="text-xs text-blue-800 font-medium mt-1 text-left">
            ایپ کی بہتری، کسی غلطی کی درستگی یا نئے فیچر کی تجویز یہاں بھیجیں — یہ براہِ راست سپر ایڈمن انباکس میں موصول ہوگی۔
          </p>
        </div>
      </div>

      {/* Submission Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white p-6 rounded-xl border border-slate-200 space-y-5"
      >
        {submitSuccess && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl p-4 flex items-center gap-3 text-xs font-semibold">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <p className="font-extrabold">Thank you! Your suggestion has been sent to Super Admin.</p>
              <p className="text-emerald-800 mt-0.5">
                You can track its status below as the Lean &amp; Transformation team reviews it.
              </p>
            </div>
          </div>
        )}

        {submitError && (
          <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl p-3.5 flex items-center gap-2 text-xs font-semibold">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Your Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Muhammad Ali"
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm bg-slate-50 focus:bg-white focus:border-blue-600 outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Location <span className="text-red-500">*</span>
            </label>
            <select
              value={location}
              onChange={(e) => handleLocationChange(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm bg-slate-50 focus:bg-white focus:border-blue-600 outline-none"
            >
              {locations.map((loc) => (
                <option key={loc} value={loc}>{loc}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Factory <span className="text-red-500">*</span>
            </label>
            <select
              value={factory}
              onChange={(e) => handleFactoryChange(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm bg-slate-50 focus:bg-white focus:border-blue-600 outline-none"
            >
              {availableFactories.map((fac) => (
                <option key={fac} value={fac}>{fac}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Department / Section <span className="text-red-500">*</span>
            </label>
            <select
              value={availableDepts.includes(department) ? department : department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm bg-slate-50 focus:bg-white focus:border-blue-600 outline-none"
            >
              {user.role === 'ADMIN' && (
                <option value="All / Location Admin">All / Location Admin</option>
              )}
              {availableDepts.map((dept) => (
                <option key={dept} value={dept}>{dept}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            Area of Improvement in App <span className="text-red-500">*</span>
          </label>
          <select
            value={area}
            onChange={(e) => setArea(e.target.value)}
            className="w-full md:max-w-md px-3.5 py-2.5 border border-slate-200 rounded-lg text-sm bg-slate-50 focus:bg-white focus:border-blue-600 outline-none"
          >
            {SUGGESTION_AREAS.map((opt) => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-red-800 mb-1.5">
              What is Current? (موجودہ صورتحال کیا ہے؟) <span className="text-red-500">*</span>
            </label>
            <textarea
              value={currentBehavior}
              onChange={(e) => setCurrentBehavior(e.target.value)}
              rows={4}
              placeholder="Describe how it currently works or what issue/error you observed..."
              className="w-full px-3.5 py-2.5 border border-red-200 rounded-lg text-sm bg-red-50/30 focus:bg-white focus:border-red-500 outline-none resize-y"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-emerald-800 mb-1.5">
              What Should Be? (اسے کیسا ہونا چاہیے؟) <span className="text-red-500">*</span>
            </label>
            <textarea
              value={suggestedBehavior}
              onChange={(e) => setSuggestedBehavior(e.target.value)}
              rows={4}
              placeholder="Explain clearly what improvement, correction, or feature you suggest..."
              className="w-full px-3.5 py-2.5 border border-emerald-200 rounded-lg text-sm bg-emerald-50/30 focus:bg-white focus:border-emerald-500 outline-none resize-y"
              required
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-6 py-3 bg-slate-900 hover:bg-blue-800 text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors flex items-center gap-2 disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            <span>{isSubmitting ? 'Sending Suggestion...' : 'Send Suggestion'}</span>
          </button>
        </div>
      </form>

      {/* Recent Submissions from this Department / Location */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-blue-700" />
            <span>Submitted Feedback History ({myRecentSuggestions.length})</span>
          </h3>
          <span className="text-[11px] text-slate-500">Live status from Super Admin</span>
        </div>

        {myRecentSuggestions.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {myRecentSuggestions.map((s) => (
              <div key={s.id} className="p-4 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-slate-900">{s.areaOfImprovement}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${STATUS_STYLES[s.status]}`}
                    >
                      {s.status}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(s.submittedAt).toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric'
                    })}{' '}
                    · {s.name}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-slate-700">
                  <p className="bg-red-50/50 border border-red-100 rounded-lg p-2.5">
                    <strong className="text-red-700">Current:</strong> {s.currentBehavior}
                  </p>
                  <p className="bg-emerald-50/50 border border-emerald-100 rounded-lg p-2.5">
                    <strong className="text-emerald-700">Suggested:</strong> {s.suggestedBehavior}
                  </p>
                </div>
                {s.adminNote && (
                  <p className="text-[11px] bg-blue-50 border border-blue-200 text-blue-950 rounded-lg px-3 py-2">
                    <strong>Super Admin Reply:</strong> {s.adminNote}
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="p-8 text-center text-xs text-slate-400">
            No suggestions sent yet. Your submissions and Admin replies will appear here.
          </div>
        )}
      </div>

      <div className="pt-2">
        <TrademarkStamp />
      </div>
    </div>
  );
};

export default SuggestionBoxView;
