import React, { useState, useMemo, useEffect } from 'react';
import {
  User,
  Kaizen,
  KaizenStatus,
  MONTHS,
  KaizenType,
  KaizenImpact,
  KaizenCriteriaScores,
  RankedKaizen,
  SystemConfig,
  PortalFilters,
  PublishedResultRecord,
  buildPublishedResultId,
  WorkforceType,
  canDeleteKaizen,
  isSuperAdmin,
  isLocationAdmin
} from '../types';
import {
  DEFAULT_SYSTEM_CONFIG,
  getConfigDepartmentsForFactory,
  getConfigFactoriesForLocation,
  getConfigLocations,
  getConfigShortFactoryName
} from '../utils/systemConfig';
import {
  getCriteriaDefinitions,
  buildDefaultCriteriaScores,
  calculateKaizenEvaluation,
  enrichKaizensWithRankings,
  getBaseKaizenReward
} from '../utils/kaizenScoring';
import { downloadSingleKaizenPdf, downloadPictorialKaizenBookletPdf } from '../utils/kaizenReportPdf';
import { exportKaizensWithPicturesExcel, exportRecordsCsv } from '../utils/excelExport';
import {
  FileDown,
  FileSpreadsheet,
  Search,
  Award,
  CheckCircle2,
  XCircle,
  Image as ImageIcon,
  Pencil,
  Upload,
  Trash2,
  Save,
  AlertTriangle,
  Download,
  ChevronLeft,
  ChevronRight,
  Camera,
  X
} from 'lucide-react';
import FilterNoticeBanner from './FilterNoticeBanner';
import TrademarkStamp from './TrademarkStamp';
import { downloadDailySnapshotPng } from '../utils/snapshotImage';

const PAGE_SIZE = 40;

interface AdminEditDraft {
  location: string;
  factory: string;
  department: string;
  initiator: string;
  workforceType: WorkforceType | '';
  type: KaizenType;
  month: string;
  presentationDate: string;
  problem: string;
  solution: string;
  challenges: string;
  impact: KaizenImpact;
  beforeImg: string;
  afterImg: string;
}

const parseReadableError = (err: unknown, fallback: string): string => {
  if (!(err instanceof Error)) return fallback;
  const msg = err.message || fallback;
  if (msg.startsWith('{') && msg.includes('"error"')) {
    try {
      const parsed = JSON.parse(msg) as { error?: string };
      if (parsed.error) return parsed.error;
    } catch {
      return msg;
    }
  }
  return msg;
};

const downloadKaizenImage = (dataUrlOrSrc: string, filename: string) => {
  try {
    if (!dataUrlOrSrc) return;
    if (dataUrlOrSrc.startsWith('data:')) {
      const parts = dataUrlOrSrc.split(',');
      const header = parts[0] || '';
      const base64 = parts[1] || '';
      const mimeMatch = header.match(/data:([^;]+);base64/i);
      const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
      const byteString = atob(base64);
      const buffer = new Uint8Array(byteString.length);
      for (let i = 0; i < byteString.length; i += 1) {
        buffer[i] = byteString.charCodeAt(i);
      }
      const blob = new Blob([buffer], { type: mime });
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
      return;
    }
    const link = document.createElement('a');
    link.href = dataUrlOrSrc;
    link.download = filename;
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch {
    // Silent fallback avoided via caller error handler if needed
  }
};

const compressImageFile = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    if (file.size > 6 * 1024 * 1024) {
      reject(new Error('Image file too large. Please select an image under 6MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read selected image file.'));
    reader.onloadend = () => {
      const img = new Image();
      img.src = String(reader.result || '');
      img.onload = () => {
        const maxSideSteps = [720, 620, 520];
        const qualitySteps = [0.64, 0.52, 0.42];
        let best = '';
        for (let i = 0; i < maxSideSteps.length; i += 1) {
          const MAX_SIDE = maxSideSteps[i];
          const quality = qualitySteps[i];
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          if (width > MAX_SIDE || height > MAX_SIDE) {
            const ratio = Math.min(MAX_SIDE / width, MAX_SIDE / height);
            width = Math.max(1, Math.round(width * ratio));
            height = Math.max(1, Math.round(height * ratio));
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, width, height);
            ctx.drawImage(img, 0, 0, width, height);
          }
          best = canvas.toDataURL('image/jpeg', quality);
          if (best.length <= 380000) break;
        }
        resolve(best.slice(0, 440000));
      };
      img.onerror = () =>
        reject(new Error('Unsupported or unreadable image format. Please choose a JPG or PNG photo.'));
    };
    reader.readAsDataURL(file);
  });
};

interface RecordsProps {
  user: User;
  kaizens: Kaizen[];
  rankedKaizens?: RankedKaizen[];
  systemConfig?: SystemConfig;
  filters?: PortalFilters;
  onFiltersChange?: React.Dispatch<React.SetStateAction<PortalFilters>>;
  publishedResults?: PublishedResultRecord[];
  onUpdate: (kaizen: Kaizen) => Promise<void> | void;
  onDelete?: (kaizenId: string) => Promise<void>;
  onDeleteAll?: () => Promise<number>;
}

const Records: React.FC<RecordsProps> = ({
  user,
  kaizens,
  rankedKaizens: preRankedKaizens,
  systemConfig,
  filters,
  onFiltersChange,
  publishedResults = [],
  onUpdate,
  onDelete,
  onDeleteAll
}) => {
  const activeConfig = systemConfig || DEFAULT_SYSTEM_CONFIG;
  const awards = activeConfig.awards;
  const criteriaDefs = useMemo(() => getCriteriaDefinitions(activeConfig), [activeConfig]);
  const defaultScores = useMemo(() => buildDefaultCriteriaScores(activeConfig), [activeConfig]);
  const locations = useMemo(() => getConfigLocations(activeConfig), [activeConfig]);

  const userIsSuperAdmin = isSuperAdmin(user);
  const userIsLocationAdmin = isLocationAdmin(user);
  const rankedKaizens = useMemo(
    () => preRankedKaizens || enrichKaizensWithRankings(kaizens, activeConfig),
    [preRankedKaizens, kaizens, activeConfig]
  );

  const [localFilters, setLocalFilters] = useState<PortalFilters>({
    location: userIsSuperAdmin ? 'All' : String(user.location),
    factory: user.role === 'ADMIN' ? 'All' : String(user.factory),
    dept: user.role === 'ADMIN' ? 'All' : user.department,
    month: 'All'
  });

  const activeFilters = filters || localFilters;
  const updateFilters = (patch: Partial<PortalFilters>) => {
    const updater = (prev: PortalFilters): PortalFilters => ({ ...prev, ...patch });
    if (onFiltersChange) {
      onFiltersChange(updater);
    } else {
      setLocalFilters(updater);
    }
  };

  const locationFilter = userIsSuperAdmin ? activeFilters.location : String(user.location);
  const factoryFilter = user.role === 'ADMIN' ? activeFilters.factory : String(user.factory);
  const monthFilter = activeFilters.month;
  const deptFilter = user.role === 'ADMIN' ? activeFilters.dept : user.department;

  const setMonthFilter = (val: string) => updateFilters({ month: val });
  const setDeptFilter = (val: string) => updateFilters({ dept: val });

  const publishedKeySet = useMemo(() => {
    const set = new Set<string>();
    publishedResults.forEach((r) => {
      if (r.published) {
        set.add(buildPublishedResultId(r.location, r.factory, r.month));
      }
    });
    return set;
  }, [publishedResults]);

  const isPublishedRecord = (k: RankedKaizen): boolean =>
    publishedKeySet.has(buildPublishedResultId(k.location, k.factory, k.month));

  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const [selectedKaizenId, setSelectedKaizenId] = useState<string | null>(null);
  const [feedbackDraft, setFeedbackDraft] = useState('');
  const [decisionMode, setDecisionMode] = useState<'NONE' | 'ACCEPT' | 'REJECT'>('NONE');
  const [criteriaDraft, setCriteriaDraft] = useState<KaizenCriteriaScores>(defaultScores);
  const [isEditingDetails, setIsEditingDetails] = useState(false);
  const [editDraft, setEditDraft] = useState<AdminEditDraft | null>(null);
  const [editError, setEditError] = useState('');
  const [editNotice, setEditNotice] = useState('');
  const [isSavingModal, setIsSavingModal] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [isExportingBooklet, setIsExportingBooklet] = useState(false);
  const [isExportingSnapshot, setIsExportingSnapshot] = useState(false);
  const [downloadingPdfId, setDownloadingPdfId] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<RankedKaizen | null>(null);
  const [isDeletingSingle, setIsDeletingSingle] = useState(false);
  const [showDeleteAllModal, setShowDeleteAllModal] = useState(false);
  const [deleteAllConfirmText, setDeleteAllConfirmText] = useState('');
  const [isDeletingAll, setIsDeletingAll] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [deleteSuccessNotice, setDeleteSuccessNotice] = useState('');

  const selectedKaizen = useMemo(
    () => rankedKaizens.find((k) => k.id === selectedKaizenId) || null,
    [rankedKaizens, selectedKaizenId]
  );

  const availableFactories = useMemo(
    () => getConfigFactoriesForLocation(locationFilter, activeConfig),
    [locationFilter, activeConfig]
  );
  const availableDepts = useMemo(() => {
    if (factoryFilter !== 'All') return getConfigDepartmentsForFactory(factoryFilter, activeConfig);
    if (availableFactories.length === 1) return getConfigDepartmentsForFactory(availableFactories[0], activeConfig);
    return getConfigDepartmentsForFactory('All', activeConfig);
  }, [factoryFilter, availableFactories, activeConfig]);

  const handleLocationFilterChange = (val: string) => {
    const allowedFactories = getConfigFactoriesForLocation(val, activeConfig);
    if (factoryFilter !== 'All' && !allowedFactories.includes(factoryFilter)) {
      updateFilters({ location: val, factory: 'All', dept: 'All' });
    } else {
      updateFilters({ location: val });
    }
  };

  const handleFactoryFilterChange = (val: string) => {
    if (val !== 'All') {
      const units = getConfigDepartmentsForFactory(val, activeConfig);
      if (deptFilter !== 'All' && !units.includes(deptFilter)) {
        updateFilters({ factory: val, dept: 'All' });
        return;
      }
    }
    updateFilters({ factory: val });
  };

  const activeMonthsInRecords = useMemo(() => {
    const months = Array.from(new Set(rankedKaizens.map((k) => k.month)));
    return months.sort((a, b) => MONTHS.indexOf(a as string) - MONTHS.indexOf(b as string));
  }, [rankedKaizens]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rankedKaizens.filter((k) => {
      const lMatch = userIsSuperAdmin
        ? locationFilter === 'All' || k.location === locationFilter
        : k.location === user.location;
      const fMatch = user.role === 'ADMIN'
        ? factoryFilter === 'All' || k.factory === factoryFilter
        : k.factory === user.factory;
      const mMatch = monthFilter === 'All' || k.month === monthFilter;
      const sMatch = statusFilter === 'All' || k.status === statusFilter;
      const dMatch = user.role === 'ADMIN'
        ? deptFilter === 'All' || k.department === deptFilter
        : k.department === user.department;
      const qMatch =
        !q ||
        k.id.toLowerCase().includes(q) ||
        (k.initiator || '').toLowerCase().includes(q) ||
        (k.department || '').toLowerCase().includes(q) ||
        (k.problem || '').toLowerCase().includes(q);
      return lMatch && fMatch && mMatch && sMatch && dMatch && qMatch;
    });
  }, [rankedKaizens, locationFilter, factoryFilter, monthFilter, statusFilter, deptFilter, searchQuery, user]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [locationFilter, factoryFilter, monthFilter, statusFilter, deptFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage]
  );

  const liveEvaluationPreview = useMemo(
    () => calculateKaizenEvaluation(criteriaDraft, activeConfig),
    [criteriaDraft, activeConfig]
  );

  const openModal = (k: RankedKaizen) => {
    setSelectedKaizenId(k.id);
    setFeedbackDraft(k.feedback || '');
    setCriteriaDraft({ ...defaultScores, ...(k.evaluation?.scores || {}) });
    setIsEditingDetails(false);
    setEditError('');
    setEditNotice('');
    setEditDraft({
      location: k.location,
      factory: k.factory,
      department: k.department,
      initiator: k.initiator || '',
      workforceType: k.workforceType || '',
      type: k.type,
      month: k.month,
      presentationDate: k.presentationDate || '',
      problem: k.problem || '',
      solution: k.solution || '',
      challenges: k.challenges || '',
      impact: {
        costSaving: Boolean(k.impact?.costSaving),
        productivity: Boolean(k.impact?.productivity),
        quality: Boolean(k.impact?.quality),
        safety: Boolean(k.impact?.safety),
        delivery: Boolean(k.impact?.delivery)
      },
      beforeImg: k.beforeImg || '',
      afterImg: k.afterImg || ''
    });
    if (k.status === KaizenStatus.PENDING) {
      setDecisionMode('NONE');
    } else if (k.status === KaizenStatus.ACCEPTED) {
      setDecisionMode('ACCEPT');
    } else {
      setDecisionMode('REJECT');
    }
  };

  const hasUnsavedDraftChanges = useMemo(() => {
    if (!selectedKaizen || !editDraft || user.role !== 'ADMIN') return false;
    return (
      editDraft.location !== selectedKaizen.location ||
      editDraft.factory !== selectedKaizen.factory ||
      editDraft.department !== selectedKaizen.department ||
      editDraft.initiator !== (selectedKaizen.initiator || '') ||
      editDraft.workforceType !== (selectedKaizen.workforceType || '') ||
      editDraft.type !== selectedKaizen.type ||
      editDraft.month !== selectedKaizen.month ||
      editDraft.presentationDate !== (selectedKaizen.presentationDate || '') ||
      editDraft.problem !== (selectedKaizen.problem || '') ||
      editDraft.solution !== (selectedKaizen.solution || '') ||
      editDraft.challenges !== (selectedKaizen.challenges || '') ||
      editDraft.beforeImg !== (selectedKaizen.beforeImg || '') ||
      editDraft.afterImg !== (selectedKaizen.afterImg || '') ||
      feedbackDraft !== (selectedKaizen.feedback || '') ||
      Boolean(editDraft.impact.costSaving) !== Boolean(selectedKaizen.impact?.costSaving) ||
      Boolean(editDraft.impact.productivity) !== Boolean(selectedKaizen.impact?.productivity) ||
      Boolean(editDraft.impact.quality) !== Boolean(selectedKaizen.impact?.quality) ||
      Boolean(editDraft.impact.safety) !== Boolean(selectedKaizen.impact?.safety) ||
      Boolean(editDraft.impact.delivery) !== Boolean(selectedKaizen.impact?.delivery)
    );
  }, [selectedKaizen, editDraft, feedbackDraft, user.role]);

  const buildEditedPayload = (base: RankedKaizen): Kaizen | null => {
    if (!editDraft) return base;
    const cleanProblem = editDraft.problem.trim().slice(0, 10000);
    const cleanSolution = editDraft.solution.trim().slice(0, 10000);
    const cleanInitiator = editDraft.initiator.trim().slice(0, 100);
    if (!cleanInitiator || !cleanProblem || !cleanSolution || !editDraft.department) {
      setEditError('Initiator, Section, Problem Statement, and Proposed Solution cannot be empty.');
      return null;
    }

    const safeLocation = userIsLocationAdmin ? String(user.location) : editDraft.location;
    const allowedFactories = getConfigFactoriesForLocation(safeLocation, activeConfig);
    const safeFactory = allowedFactories.includes(editDraft.factory)
      ? editDraft.factory
      : allowedFactories[0] || editDraft.factory;

    return {
      ...base,
      location: safeLocation,
      factory: safeFactory,
      department: editDraft.department.slice(0, 100),
      initiator: cleanInitiator,
      workforceType: editDraft.workforceType,
      type: editDraft.type,
      month: editDraft.month.slice(0, 30),
      presentationDate: editDraft.presentationDate.slice(0, 40),
      problem: cleanProblem,
      solution: cleanSolution,
      challenges: editDraft.challenges.trim().slice(0, 5000),
      impact: { ...editDraft.impact },
      beforeImg: editDraft.beforeImg.slice(0, 900000),
      afterImg: editDraft.afterImg.slice(0, 900000)
    };
  };

  const handleAdminPhotoChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    slot: 'beforeImg' | 'afterImg'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editDraft) return;
    setEditError('');
    setEditNotice('');
    try {
      const compressed = await compressImageFile(file);
      setEditDraft((prev) => (prev ? { ...prev, [slot]: compressed } : prev));
      setEditNotice(
        `${slot === 'afterImg' ? 'After' : 'Before'} photo staged — click Save Edits or Confirm decision to apply.`
      );
    } catch (err) {
      setEditError(parseReadableError(err, 'Unable to load image.'));
    }
  };

  const handleSaveDetailsOnly = async () => {
    if (!selectedKaizen || isSavingModal) return;
    setEditError('');
    setEditNotice('');
    const merged = buildEditedPayload(selectedKaizen);
    if (!merged) return;

    setIsSavingModal(true);
    try {
      const recalculatedBase =
        merged.status === KaizenStatus.ACCEPTED
          ? getBaseKaizenReward({ status: KaizenStatus.ACCEPTED, type: merged.type }, activeConfig)
          : 0;
      await onUpdate({
        ...merged,
        reward: recalculatedBase,
        feedback: feedbackDraft.trim().slice(0, 5000)
      });
      setIsEditingDetails(false);
      setEditNotice('All Kaizen changes & photos saved to cloud database.');
    } catch (err) {
      setEditError(parseReadableError(err, 'Failed to save changes. Please verify your internet connection.'));
    } finally {
      setIsSavingModal(false);
    }
  };

  const handleSaveAcceptWithCriteria = async () => {
    if (!selectedKaizen || isSavingModal) return;
    setEditError('');
    const merged = buildEditedPayload(selectedKaizen);
    if (!merged) return;

    const evaluation = calculateKaizenEvaluation(criteriaDraft, activeConfig);
    const baseReward = getBaseKaizenReward({ status: KaizenStatus.ACCEPTED, type: merged.type }, activeConfig);

    setIsSavingModal(true);
    try {
      await onUpdate({
        ...merged,
        status: KaizenStatus.ACCEPTED,
        reward: baseReward,
        feedback: feedbackDraft.trim().slice(0, 5000),
        evaluation
      });
      setSelectedKaizenId(null);
    } catch (err) {
      setEditError(parseReadableError(err, 'Failed to save acceptance.'));
    } finally {
      setIsSavingModal(false);
    }
  };

  const handleReject = async () => {
    if (!selectedKaizen || isSavingModal) return;
    setEditError('');
    const merged = buildEditedPayload(selectedKaizen);
    if (!merged) return;

    const { evaluation: _removed, ...rest } = merged;
    setIsSavingModal(true);
    try {
      await onUpdate({
        ...(rest as Kaizen),
        status: KaizenStatus.REJECTED,
        reward: 0,
        feedback: feedbackDraft.trim().slice(0, 5000)
      });
      setSelectedKaizenId(null);
    } catch (err) {
      setEditError(parseReadableError(err, 'Failed to save rejection.'));
    } finally {
      setIsSavingModal(false);
    }
  };

  const handleDownloadSinglePdf = async (k: RankedKaizen) => {
    setDownloadingPdfId(k.id);
    try {
      await downloadSingleKaizenPdf(k, activeConfig);
    } finally {
      setDownloadingPdfId(null);
    }
  };

  const handleExportExcelWithPhotos = async () => {
    if (filtered.length === 0) return;
    setIsExportingExcel(true);
    try {
      await exportKaizensWithPicturesExcel(
        filtered,
        rankedKaizens,
        monthFilter,
        userIsLocationAdmin ? `Master_${user.location}_Kaizen_Records` : 'Master_Kaizen_Pictorial_Records',
        userIsLocationAdmin ? user.location : 'ALL'
      );
    } finally {
      setIsExportingExcel(false);
    }
  };

  const handleExportBooklet = async () => {
    if (filtered.length === 0) return;
    setIsExportingBooklet(true);
    try {
      await downloadPictorialKaizenBookletPdf(filtered, 'Master_Kaizen_OnePager_Booklet', activeConfig);
    } finally {
      setIsExportingBooklet(false);
    }
  };

  const handleConfirmDeleteSingle = async () => {
    if (!deleteTarget || !onDelete || isDeletingSingle) return;
    setIsDeletingSingle(true);
    setDeleteError('');
    try {
      const removedId = deleteTarget.id;
      await onDelete(removedId);
      if (selectedKaizenId === removedId) {
        setSelectedKaizenId(null);
      }
      setDeleteTarget(null);
      setDeleteSuccessNotice(`Kaizen ${removedId} permanently deleted from the database.`);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Failed to delete Kaizen record.');
    } finally {
      setIsDeletingSingle(false);
    }
  };

  const handleConfirmDeleteAll = async () => {
    if (!onDeleteAll || isDeletingAll || deleteAllConfirmText.trim().toUpperCase() !== 'DELETE ALL') {
      return;
    }
    setIsDeletingAll(true);
    setDeleteError('');
    try {
      const deletedCount = await onDeleteAll();
      setSelectedKaizenId(null);
      setShowDeleteAllModal(false);
      setDeleteAllConfirmText('');
      setDeleteSuccessNotice(
        deletedCount > 0
          ? `Successfully removed all ${deletedCount} Kaizen records from the backend database. Portal is clean and ready for live data.`
          : 'Database is already empty.'
      );
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Failed to remove all Kaizen records.');
    } finally {
      setIsDeletingAll(false);
    }
  };

  const handleExportRecordsSnapshot = async () => {
    if (isExportingSnapshot) return;
    setIsExportingSnapshot(true);
    try {
      const locLabel = userIsSuperAdmin
        ? locationFilter === 'All'
          ? 'All Pakistan'
          : locationFilter
        : String(user.location);
      const facLabel =
        user.role === 'ADMIN'
          ? factoryFilter === 'All'
            ? userIsLocationAdmin
              ? `All ${user.location} Factories`
              : 'All Factories'
            : factoryFilter
          : String(user.factory);
      const secLabel =
        user.role === 'ADMIN'
          ? deptFilter === 'All'
            ? 'All Sections'
            : deptFilter
          : user.department;
      const monLabel = monthFilter === 'All' ? 'All Months' : monthFilter;

      const deptTarget = activeConfig.monthlyDeptTarget;
      const monthsCount = monthFilter === 'All' ? Math.max(1, activeMonthsInRecords.length) : 1;

      const sectionCountMap = new Map<string, number>();
      filtered.forEach((k) => {
        const key = `${k.department}${factoryFilter === 'All' ? ` (${k.location.slice(0, 3)})` : ''}`;
        sectionCountMap.set(key, (sectionCountMap.get(key) || 0) + 1);
      });

      const sections = Array.from(sectionCountMap.entries())
        .map(([name, submissions]) => {
          const t = deptTarget * monthsCount;
          return {
            name,
            submissions,
            target: t,
            participation: t > 0 ? (submissions / t) * 100 : 0
          };
        })
        .sort((a, b) => b.submissions - a.submissions)
        .slice(0, 22);

      const distinctUnits = Math.max(1, sections.length);
      const targetTotal = distinctUnits * deptTarget * monthsCount;

      await downloadDailySnapshotPng({
        title: 'Kaizen Records Summary Snapshot',
        subtitle: `Status Filter: ${statusFilter}${searchQuery.trim() ? ` · Search: "${searchQuery.trim()}"` : ''}`,
        locationLabel: locLabel,
        factoryLabel: facLabel,
        sectionLabel: secLabel,
        monthLabel: monLabel,
        totalReceived: filtered.length,
        ideasCount: filtered.filter((k) => k.type === KaizenType.IDEA).length,
        implCount: filtered.filter((k) => k.type === KaizenType.IMPLEMENTED).length,
        acceptedCount: filtered.filter((k) => k.status === KaizenStatus.ACCEPTED).length,
        pendingCount: filtered.filter((k) => k.status === KaizenStatus.PENDING).length,
        rejectedCount: filtered.filter((k) => k.status === KaizenStatus.REJECTED).length,
        participationPct: targetTotal > 0 ? (filtered.length / targetTotal) * 100 : 0,
        targetTotal,
        deptTarget,
        sections,
        filename: `Kaizen_Records_Snapshot_${locLabel}_${monLabel}`
      });
    } finally {
      setIsExportingSnapshot(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Mandatory Filter Reminder Banner */}
      <FilterNoticeBanner
        user={user}
        locationFilter={locationFilter}
        factoryFilter={factoryFilter}
        deptFilter={deptFilter}
        monthFilter={monthFilter}
      />

      {deleteSuccessNotice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-xl text-xs font-semibold flex items-center justify-between gap-3">
          <span>{deleteSuccessNotice}</span>
          <button
            type="button"
            onClick={() => setDeleteSuccessNotice('')}
            className="text-emerald-700 hover:text-emerald-950 p-1"
            aria-label="Dismiss notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {/* Filter & Export Bar */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-4">
        <div className="flex flex-wrap gap-3 items-end justify-between">
          <div className="flex flex-wrap gap-3 items-end">
            {user.role === 'ADMIN' && (
              <>
                {userIsSuperAdmin ? (
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">Location</label>
                    <select
                      value={locationFilter}
                      onChange={(e) => handleLocationFilterChange(e.target.value)}
                      className="px-3.5 py-2 border border-slate-200 rounded-lg text-xs font-semibold bg-slate-50 text-slate-900 outline-none focus:border-blue-600"
                    >
                      <option value="All">All Locations ({locations.length})</option>
                      {locations.map((loc) => (
                        <option key={loc} value={loc}>{loc}</option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">Location Scope</label>
                    <div className="px-3.5 py-2 border border-blue-200 rounded-lg text-xs font-bold bg-blue-50 text-blue-800">
                      {user.location} Only
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1.5">Factory</label>
                  <select
                    value={factoryFilter}
                    onChange={(e) => handleFactoryFilterChange(e.target.value)}
                    className="px-3.5 py-2 border border-slate-200 rounded-lg text-xs font-semibold bg-slate-50 text-slate-900 outline-none focus:border-blue-600"
                  >
                    <option value="All">
                      {userIsLocationAdmin ? `All ${user.location} Factories` : 'All Factories'}
                    </option>
                    {availableFactories.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1.5">Section</label>
                  <select
                    value={deptFilter}
                    onChange={(e) => setDeptFilter(e.target.value)}
                    className="px-3.5 py-2 border border-slate-200 rounded-lg text-xs font-semibold bg-slate-50 text-slate-900 outline-none focus:border-blue-600"
                  >
                    <option value="All">All Sections ({availableDepts.length})</option>
                    {availableDepts.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">Month</label>
              <select
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="px-3.5 py-2 border border-slate-200 rounded-lg text-xs font-semibold bg-slate-50 text-slate-900 outline-none focus:border-blue-600"
              >
                <option value="All">All Active Months</option>
                {activeMonthsInRecords.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">Status</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3.5 py-2 border border-slate-200 rounded-lg text-xs font-semibold bg-slate-50 text-slate-900 outline-none focus:border-blue-600"
              >
                <option value="All">All Statuses</option>
                {Object.values(KaizenStatus).map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">Search ID / Initiator</label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="e.g. K-LS-CH..."
                  className="pl-8 pr-3 py-2 border border-slate-200 rounded-lg text-xs bg-slate-50 text-slate-900 outline-none focus:border-blue-600 focus:bg-white w-44"
                />
              </div>
            </div>
          </div>

          <p className="text-xs font-semibold text-slate-500 tabular-nums">
            Showing {filtered.length} {filtered.length === 1 ? 'record' : 'records'}
          </p>
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            Export filtered Kaizens with embedded Before/After photographs or generate printable one-pager PDF reports.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportRecordsSnapshot}
              disabled={isExportingSnapshot}
              className="px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
              title="Download WhatsApp-ready PNG picture of current filtered records"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{isExportingSnapshot ? 'Capturing...' : 'WhatsApp Image (PNG)'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcelWithPhotos}
              disabled={isExportingExcel || filtered.length === 0}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{isExportingExcel ? 'Building Excel w/ Photos...' : 'Export Excel w/ Pictures (.xlsx)'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportBooklet}
              disabled={isExportingBooklet || filtered.length === 0}
              className="px-3.5 py-2 bg-slate-900 hover:bg-blue-800 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>{isExportingBooklet ? 'Creating PDF Booklet...' : 'Export Pictorial PDF Booklet'}</span>
            </button>

            <button
              type="button"
              onClick={() => exportRecordsCsv(filtered)}
              disabled={filtered.length === 0}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>

            {userIsSuperAdmin && onDeleteAll && (
              <button
                type="button"
                onClick={() => {
                  setDeleteAllConfirmText('');
                  setDeleteError('');
                  setShowDeleteAllModal(true);
                }}
                disabled={kaizens.length === 0}
                className="px-3.5 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap"
                title="Remove all dummy/trial Kaizen records from database"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove All Kaizens</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Records Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden overflow-x-auto">
        <table className="w-full text-left min-w-[1040px]">
          <thead className="bg-slate-900 text-white text-xs font-bold">
            <tr>
              <th className="px-4 py-3.5">Kaizen ID</th>
              <th className="px-4 py-3.5">Date & Period</th>
              {user.role === 'ADMIN' && <th className="px-4 py-3.5">Location · Factory</th>}
              <th className="px-4 py-3.5">Section</th>
              <th className="px-4 py-3.5">Initiator</th>
              <th className="px-4 py-3.5">Type & Photos</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-4 py-3.5">{user.role === 'ADMIN' ? 'Criteria Score & Position' : 'Final Position'}</th>
              <th className="px-4 py-3.5 text-right">Reward (PKR)</th>
              <th className="px-4 py-3.5 text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {paginatedRows.map((k) => (
              <tr key={k.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-4 py-3.5 font-mono font-bold text-slate-900 whitespace-nowrap">
                  {k.id}
                </td>
                <td className="px-4 py-3.5 text-slate-500 tabular-nums whitespace-nowrap">
                  {k.submissionDate} <span className="text-slate-300">·</span> {k.month}
                </td>
                {user.role === 'ADMIN' && (
                  <td className="px-4 py-3.5 font-semibold text-slate-700 whitespace-nowrap">
                    {k.location} <span className="text-slate-300">·</span> {getConfigShortFactoryName(k.factory, activeConfig)}
                  </td>
                )}
                <td className="px-4 py-3.5 font-bold text-slate-900">{k.department}</td>
                <td className="px-4 py-3.5">
                  <span className="font-semibold text-blue-700 block">{k.initiator}</span>
                  {k.workforceType && (
                    <span className="text-[10px] font-medium text-slate-400">{k.workforceType}</span>
                  )}
                </td>
                <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap">
                  <span>{k.type}</span>
                  {(k.beforeImg || k.afterImg) && (
                    <span className="inline-flex items-center gap-1 ml-2 text-[11px] text-slate-400">
                      <ImageIcon className="w-3 h-3" />
                      {(k.beforeImg ? 1 : 0) + (k.afterImg ? 1 : 0)}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3.5 whitespace-nowrap">
                  <span
                    className={`font-bold ${
                      k.status === KaizenStatus.ACCEPTED
                        ? 'text-emerald-700'
                        : k.status === KaizenStatus.REJECTED
                          ? 'text-red-700'
                          : 'text-amber-600'
                    }`}
                  >
                    {k.status}
                  </span>
                </td>
                <td className="px-4 py-3.5 tabular-nums whitespace-nowrap">
                  {user.role === 'ADMIN' ? (
                    k.evaluation ? (
                      <div>
                        <span className="font-bold text-slate-900">
                          {k.evaluation.aggregateScore.toFixed(2)} ({k.evaluation.percentage}%)
                        </span>
                        <span
                          className={`block text-[11px] font-bold ${
                            k.position === 1
                              ? 'text-emerald-700'
                              : k.position === 2
                                ? 'text-blue-700'
                                : k.position === 3
                                  ? 'text-amber-700'
                                  : 'text-slate-400'
                          }`}
                        >
                          {k.positionLabel}
                          {k.position && (
                            <span className="ml-1 text-[10px] font-semibold text-slate-400">
                              {isPublishedRecord(k) ? '(Pub.)' : '(Draft)'}
                            </span>
                          )}
                        </span>
                      </div>
                    ) : (
                      <span className="text-slate-400">
                        {k.status === KaizenStatus.ACCEPTED ? 'Awaiting Scoring' : '—'}
                      </span>
                    )
                  ) : isPublishedRecord(k) && k.position ? (
                    <span
                      className={`font-bold ${
                        k.position === 1
                          ? 'text-emerald-700'
                          : k.position === 2
                            ? 'text-blue-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {k.positionLabel}
                    </span>
                  ) : (
                    <span className="text-slate-400 text-[11px]">
                      {k.status === KaizenStatus.ACCEPTED ? 'Pending Announcement' : '—'}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3.5 text-right font-bold tabular-nums whitespace-nowrap">
                  <span className="text-slate-900">{k.totalReward.toLocaleString()}</span>
                  {k.positionBonus > 0 && (user.role === 'ADMIN' || isPublishedRecord(k)) && (
                    <span className="block text-[10px] text-emerald-700 font-semibold">
                      {k.baseReward} + {k.positionBonus} Pos.
                    </span>
                  )}
                </td>
                <td className="px-4 py-3.5 text-center whitespace-nowrap">
                  <div className="flex items-center justify-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openModal(k)}
                      className="text-white bg-slate-900 hover:bg-blue-800 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors"
                    >
                      {user.role === 'ADMIN' && k.status === KaizenStatus.PENDING ? 'Review' : 'View'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadSinglePdf(k)}
                      disabled={downloadingPdfId === k.id}
                      title="Download One-Pager PDF Report"
                      className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-colors flex items-center gap-1 disabled:opacity-50"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      <span>{downloadingPdfId === k.id ? '...' : 'PDF'}</span>
                    </button>
                    {onDelete && canDeleteKaizen(user, k.location) && (
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError('');
                          setDeleteTarget(k);
                        }}
                        title={`Delete ${k.id} permanently`}
                        className="p-1.5 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded-lg transition-colors"
                        aria-label={`Delete Kaizen ${k.id}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={user.role === 'ADMIN' ? 10 : 9} className="px-6 py-16 text-center text-slate-400 text-xs font-semibold">
                  No Kaizen records found for the selected filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="text-slate-600 font-medium tabular-nums">
              Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} records
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safePage === 1}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-800 font-bold flex items-center gap-1 disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>
              <span className="font-bold text-slate-700 tabular-nums px-1">
                Page {safePage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={safePage === totalPages}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-800 font-bold flex items-center gap-1 disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Review, Judgment Criteria & Report Modal */}
      {selectedKaizen && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4 z-[200]">
          <div className="bg-white rounded-xl shadow-2xl max-w-5xl w-full max-h-[92vh] overflow-y-auto border border-slate-200 animate-modal-pop">
            <div className="p-5 sm:p-6 border-b border-slate-800 flex flex-wrap justify-between items-center gap-4 bg-slate-900 text-white sticky top-0 z-10">
              <div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-extrabold text-blue-300">{selectedKaizen.id}</span>
                  <span className="text-slate-500" aria-hidden="true">·</span>
                  <h3 className="text-sm font-bold">{selectedKaizen.type} Kaizen Report</h3>
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  {selectedKaizen.location} · {selectedKaizen.factory} · {selectedKaizen.department} · Initiator:{' '}
                  <span className="text-blue-300 font-semibold">{selectedKaizen.initiator}</span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {user.role === 'ADMIN' && editDraft && (isEditingDetails || hasUnsavedDraftChanges) && (
                  <button
                    type="button"
                    onClick={handleSaveDetailsOnly}
                    disabled={isSavingModal}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-3.5 py-2 rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-60 shadow-sm"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isSavingModal ? 'Saving...' : 'Save Changes'}</span>
                  </button>
                )}
                {user.role === 'ADMIN' && editDraft && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingDetails((prev) => !prev);
                      setEditError('');
                    }}
                    className={`text-xs font-bold px-3.5 py-2 rounded-lg transition-colors flex items-center gap-1.5 ${
                      isEditingDetails
                        ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                        : 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-700'
                    }`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>{isEditingDetails ? 'Hide Editor' : 'Edit Details & Photos'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDownloadSinglePdf(selectedKaizen)}
                  disabled={downloadingPdfId === selectedKaizen.id}
                  className="bg-blue-700 hover:bg-blue-600 text-white text-xs font-bold px-3.5 py-2 rounded-lg transition-colors flex items-center gap-1.5"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  <span>{downloadingPdfId === selectedKaizen.id ? 'Generating...' : 'Download 1-Page PDF'}</span>
                </button>
                {onDelete && canDeleteKaizen(user, selectedKaizen.location) && (
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError('');
                      setDeleteTarget(selectedKaizen);
                    }}
                    className="bg-red-600 hover:bg-red-500 text-white text-xs font-bold px-3.5 py-2 rounded-lg transition-colors flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedKaizenId(null)}
                  className="text-white hover:bg-slate-800 text-xs font-bold border border-slate-700 px-4 py-2 rounded-lg transition-colors"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="p-6 md:p-8 space-y-7">
              {editError && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-xs font-semibold">
                  {editError}
                </div>
              )}
              {editNotice && !editError && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-lg text-xs font-semibold flex flex-wrap items-center justify-between gap-2">
                  <span>{editNotice}</span>
                  {user.role === 'ADMIN' && (
                    <button
                      type="button"
                      onClick={handleSaveDetailsOnly}
                      disabled={isSavingModal}
                      className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-md font-bold flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{isSavingModal ? 'Saving...' : 'Save Changes Now'}</span>
                    </button>
                  )}
                </div>
              )}

              {/* Admin Inline Metadata Editor (when Edit mode is active) */}
              {user.role === 'ADMIN' && isEditingDetails && editDraft && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                    <div>
                      <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                        Admin Kaizen Correction & Metadata Editor
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Correct facility, section, initiator, workflow type, descriptions, or attach missing Before/After photos.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleSaveDetailsOnly}
                      disabled={isSavingModal}
                      className="px-3.5 py-2 bg-slate-900 hover:bg-blue-800 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-60"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{isSavingModal ? 'Saving...' : 'Save Edits Only'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Location {userIsLocationAdmin ? '(Locked)' : ''}
                      </label>
                      <select
                        value={editDraft.location}
                        disabled={userIsLocationAdmin}
                        onChange={(e) => {
                          if (userIsLocationAdmin) return;
                          const loc = e.target.value;
                          const allowedFacs = getConfigFactoriesForLocation(loc, activeConfig);
                          const nextFac = allowedFacs.includes(editDraft.factory)
                            ? editDraft.factory
                            : allowedFacs[0] || '';
                          const allowedDepts = getConfigDepartmentsForFactory(nextFac, activeConfig);
                          const nextDept = allowedDepts.includes(editDraft.department)
                            ? editDraft.department
                            : allowedDepts[0] || '';
                          setEditDraft({
                            ...editDraft,
                            location: loc,
                            factory: nextFac,
                            department: nextDept
                          });
                        }}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg font-semibold text-slate-900 outline-none focus:border-blue-600 disabled:bg-slate-100 disabled:text-slate-500"
                      >
                        {locations.map((loc) => (
                          <option key={loc} value={loc}>{loc}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Factory</label>
                      <select
                        value={editDraft.factory}
                        onChange={(e) => {
                          const fac = e.target.value;
                          const allowedDepts = getConfigDepartmentsForFactory(fac, activeConfig);
                          const nextDept = allowedDepts.includes(editDraft.department)
                            ? editDraft.department
                            : allowedDepts[0] || '';
                          setEditDraft({ ...editDraft, factory: fac, department: nextDept });
                        }}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg font-semibold text-slate-900 outline-none focus:border-blue-600"
                      >
                        {getConfigFactoriesForLocation(editDraft.location, activeConfig).map((fac) => (
                          <option key={fac} value={fac}>{fac}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Section</label>
                      <select
                        value={editDraft.department}
                        onChange={(e) => setEditDraft({ ...editDraft, department: e.target.value })}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg font-semibold text-slate-900 outline-none focus:border-blue-600"
                      >
                        {getConfigDepartmentsForFactory(editDraft.factory, activeConfig).map((sec) => (
                          <option key={sec} value={sec}>{sec}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Initiator Name</label>
                      <input
                        type="text"
                        maxLength={100}
                        value={editDraft.initiator}
                        onChange={(e) => setEditDraft({ ...editDraft, initiator: e.target.value })}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 outline-none focus:border-blue-600"
                      />
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Workforce Category</label>
                      <select
                        value={editDraft.workforceType}
                        onChange={(e) =>
                          setEditDraft({
                            ...editDraft,
                            workforceType: e.target.value as WorkforceType | ''
                          })
                        }
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg font-semibold text-slate-900 outline-none focus:border-blue-600"
                      >
                        <option value="">Unspecified</option>
                        <option value="Blue Collar">Blue Collar</option>
                        <option value="White Collar">White Collar</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Workflow Type</label>
                      <select
                        value={editDraft.type}
                        onChange={(e) => setEditDraft({ ...editDraft, type: e.target.value as KaizenType })}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg font-semibold text-slate-900 outline-none focus:border-blue-600"
                      >
                        <option value={KaizenType.IMPLEMENTED}>
                          Implemented ({awards.acceptedImplementedBase} PKR Base + Position)
                        </option>
                        <option value={KaizenType.IDEA}>
                          Idea ({awards.acceptedIdeaBase} PKR Base)
                        </option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Recording Period</label>
                      <select
                        value={editDraft.month}
                        onChange={(e) => setEditDraft({ ...editDraft, month: e.target.value })}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg font-semibold text-slate-900 outline-none focus:border-blue-600"
                      >
                        {MONTHS.map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 mb-2">Problem Statement</h4>
                  {user.role === 'ADMIN' && isEditingDetails && editDraft ? (
                    <textarea
                      maxLength={10000}
                      value={editDraft.problem}
                      onChange={(e) => setEditDraft({ ...editDraft, problem: e.target.value })}
                      className="w-full text-slate-900 text-sm leading-relaxed bg-white p-3.5 rounded-lg border border-blue-300 h-32 focus:ring-1 focus:ring-blue-600 outline-none resize-y"
                      placeholder="Edit or correct problem description..."
                    />
                  ) : (
                    <p className="text-slate-700 text-sm leading-relaxed bg-slate-50 p-4 rounded-lg border border-slate-200 whitespace-pre-wrap">
                      {editDraft && user.role === 'ADMIN' ? editDraft.problem : selectedKaizen.problem}
                    </p>
                  )}
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-900 mb-2">Proposed Solution</h4>
                  {user.role === 'ADMIN' && isEditingDetails && editDraft ? (
                    <textarea
                      maxLength={10000}
                      value={editDraft.solution}
                      onChange={(e) => setEditDraft({ ...editDraft, solution: e.target.value })}
                      className="w-full text-slate-900 text-sm leading-relaxed bg-white p-3.5 rounded-lg border border-blue-300 h-32 focus:ring-1 focus:ring-blue-600 outline-none resize-y"
                      placeholder="Edit or correct proposed/applied solution..."
                    />
                  ) : (
                    <p className="text-slate-700 text-sm leading-relaxed bg-slate-50 p-4 rounded-lg border border-slate-200 whitespace-pre-wrap">
                      {editDraft && user.role === 'ADMIN' ? editDraft.solution : selectedKaizen.solution}
                    </p>
                  )}
                </div>
              </div>

              {(selectedKaizen.challenges || (user.role === 'ADMIN' && isEditingDetails)) && (
                <div>
                  <h4 className="text-xs font-bold text-slate-900 mb-2">Operational Challenges</h4>
                  {user.role === 'ADMIN' && isEditingDetails && editDraft ? (
                    <textarea
                      maxLength={5000}
                      value={editDraft.challenges}
                      onChange={(e) => setEditDraft({ ...editDraft, challenges: e.target.value })}
                      className="w-full text-slate-900 text-sm leading-relaxed bg-white p-3.5 rounded-lg border border-blue-300 h-24 focus:ring-1 focus:ring-blue-600 outline-none resize-y"
                      placeholder="Optional challenges encountered..."
                    />
                  ) : (
                    <p className="text-slate-700 text-sm leading-relaxed bg-slate-50 p-4 rounded-lg border border-slate-200 whitespace-pre-wrap">
                      {editDraft && user.role === 'ADMIN' ? editDraft.challenges : selectedKaizen.challenges}
                    </p>
                  )}
                </div>
              )}

              <div>
                <h4 className="text-xs font-bold text-slate-900 mb-2">Strategic Impact</h4>
                {user.role === 'ADMIN' && isEditingDetails && editDraft ? (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    {(Object.keys(editDraft.impact) as Array<keyof KaizenImpact>).map((key) => (
                      <label
                        key={key}
                        className="flex items-center gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer hover:border-blue-400 text-xs font-semibold text-slate-800"
                      >
                        <input
                          type="checkbox"
                          checked={editDraft.impact[key]}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              impact: { ...editDraft.impact, [key]: e.target.checked }
                            })
                          }
                          className="w-4 h-4 text-blue-600 rounded"
                        />
                        <span className="capitalize">{key.replace('Saving', ' Saving')}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs font-semibold text-slate-700">
                    {Object.entries((editDraft && user.role === 'ADMIN' ? editDraft.impact : selectedKaizen.impact) || {})
                      .filter(([, value]) => Boolean(value))
                      .map(([key]) => key.replace('Saving', ' Saving').replace(/^\w/, (c) => c.toUpperCase()))
                      .join(' · ') || 'General Process Improvement'}
                  </p>
                )}
              </div>

              {user.role === 'ADMIN' && (isEditingDetails || hasUnsavedDraftChanges) && (
                <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs font-semibold text-blue-950">
                    {hasUnsavedDraftChanges
                      ? 'You have unsaved edits. Click Save Changes to update the cloud database immediately.'
                      : 'Edit any fields above, then click Save Changes to apply.'}
                  </p>
                  <button
                    type="button"
                    onClick={handleSaveDetailsOnly}
                    disabled={isSavingModal}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isSavingModal ? 'Saving Changes...' : 'Save Changes'}</span>
                  </button>
                </div>
              )}

              {(user.role === 'ADMIN' || selectedKaizen.beforeImg || selectedKaizen.afterImg) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {(user.role === 'ADMIN' || selectedKaizen.beforeImg) && (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-bold text-slate-600">Baseline Photograph (Before)</p>
                        {user.role === 'ADMIN' && editDraft && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {editDraft.beforeImg && (
                              <button
                                type="button"
                                onClick={() =>
                                  downloadKaizenImage(editDraft.beforeImg, `${selectedKaizen.id}_before.jpg`)
                                }
                                className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded text-[11px] font-bold flex items-center gap-1 transition-colors"
                                title="Download Before Image"
                              >
                                <Download className="w-3 h-3" />
                                <span>Save Image</span>
                              </button>
                            )}
                            <label className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded text-[11px] font-bold cursor-pointer flex items-center gap-1">
                              <Upload className="w-3 h-3" />
                              <span>{editDraft.beforeImg ? 'Replace' : 'Add Before Photo'}</span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => handleAdminPhotoChange(e, 'beforeImg')}
                                className="hidden"
                              />
                            </label>
                            {editDraft.beforeImg && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditDraft({ ...editDraft, beforeImg: '' });
                                  setEditNotice('Before photo removed — click Save Changes to apply.');
                                }}
                                className="p-1 text-red-600 hover:bg-red-50 rounded"
                                title="Remove Before Photo"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                      {(user.role === 'ADMIN' && editDraft ? editDraft.beforeImg : selectedKaizen.beforeImg) ? (
                        <img
                          src={user.role === 'ADMIN' && editDraft ? editDraft.beforeImg : selectedKaizen.beforeImg}
                          alt="Before optimization"
                          className="w-full h-64 object-cover rounded-lg border border-slate-200"
                        />
                      ) : (
                        <div className="w-full h-44 rounded-lg border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center text-xs text-slate-400">
                          <ImageIcon className="w-6 h-6 mb-1.5 text-slate-300" />
                          <span>No Before photo uploaded</span>
                        </div>
                      )}
                    </div>
                  )}

                  {(user.role === 'ADMIN' || selectedKaizen.afterImg) && (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-bold text-slate-600">Optimized Photograph (After)</p>
                        {user.role === 'ADMIN' && editDraft && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {editDraft.afterImg && (
                              <button
                                type="button"
                                onClick={() =>
                                  downloadKaizenImage(editDraft.afterImg, `${selectedKaizen.id}_after.jpg`)
                                }
                                className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded text-[11px] font-bold flex items-center gap-1 transition-colors"
                                title="Download After Image"
                              >
                                <Download className="w-3 h-3" />
                                <span>Save Image</span>
                              </button>
                            )}
                            <label className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded text-[11px] font-bold cursor-pointer flex items-center gap-1">
                              <Upload className="w-3 h-3" />
                              <span>{editDraft.afterImg ? 'Replace' : 'Add After Photo'}</span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => handleAdminPhotoChange(e, 'afterImg')}
                                className="hidden"
                              />
                            </label>
                            {editDraft.afterImg && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditDraft({ ...editDraft, afterImg: '' });
                                  setEditNotice('After photo removed — click Save Changes to apply.');
                                }}
                                className="p-1 text-red-600 hover:bg-red-50 rounded"
                                title="Remove After Photo"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                      {(user.role === 'ADMIN' && editDraft ? editDraft.afterImg : selectedKaizen.afterImg) ? (
                        <img
                          src={user.role === 'ADMIN' && editDraft ? editDraft.afterImg : selectedKaizen.afterImg}
                          alt="After optimization"
                          className="w-full h-64 object-cover rounded-lg border border-slate-200"
                        />
                      ) : (
                        <div className="w-full h-44 rounded-lg border border-dashed border-slate-300 bg-slate-50 flex flex-col items-center justify-center text-xs text-slate-400">
                          <ImageIcon className="w-6 h-6 mb-1.5 text-slate-300" />
                          <span>No After photo attached yet — click Add After Photo above</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Confidential criteria scores are strictly Admin-only — never shown on Section portals */}

              {/* Management Decision & Judgment Criteria Scoring Portal */}
              {user.role === 'ADMIN' ? (
                <div className="bg-slate-900 p-6 md:p-7 rounded-xl space-y-5 text-white">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
                    <div>
                      <h4 className="text-sm font-bold">Kaizen Committee Decision & Judgment Portal</h4>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Select Accepted to mark the {criteriaDefs.length}-criteria evaluation rubric and compute factory ranking (1st +{awards.firstPlaceBonus.toLocaleString()} · 2nd +{awards.secondPlaceBonus.toLocaleString()} · 3rd +{awards.thirdPlaceBonus.toLocaleString()} PKR).
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setDecisionMode('ACCEPT')}
                        className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                          decisionMode === 'ACCEPT'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Accept & Score</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDecisionMode('REJECT')}
                        className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors ${
                          decisionMode === 'REJECT'
                            ? 'bg-red-600 text-white'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>

                  {decisionMode === 'ACCEPT' && (
                    <div className="bg-white text-slate-900 rounded-xl p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                        <div>
                          <h5 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                            <Award className="w-4 h-4 text-blue-700" />
                            <span>Confidential Admin Marking (Rating 1 – 3)</span>
                          </h5>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Factory Admin only — scoring &amp; month-end adjustments are hidden from section portals. Top 3 across {editDraft?.location || selectedKaizen.location} · {editDraft?.factory || selectedKaizen.factory} ({editDraft?.month || selectedKaizen.month}) stay private until published.
                          </p>
                        </div>

                        <div className="text-right tabular-nums">
                          <p className="text-xs text-slate-500 font-semibold">Live Weighted Score</p>
                          <p className="text-xl font-extrabold text-blue-700">
                            {liveEvaluationPreview.aggregateScore.toFixed(2)} <span className="text-sm text-slate-500">/ 3.00</span>{' '}
                            <span className="text-emerald-700">({liveEvaluationPreview.percentage}%)</span>
                          </p>
                        </div>
                      </div>

                      <div className="space-y-3">
                        {criteriaDefs.map((criterion, idx) => {
                          const currentVal = criteriaDraft[criterion.key] ?? 2;
                          return (
                            <div
                              key={criterion.key}
                              className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <span className="text-xs font-extrabold text-slate-900">
                                    {idx + 1}. {criterion.label}
                                  </span>
                                  <span className="ml-2 text-[11px] font-bold text-blue-700 tabular-nums">
                                    Weight: {criterion.weightPct}%
                                  </span>
                                  <p className="text-[11px] text-slate-500 mt-0.5">{criterion.description}</p>
                                </div>
                                <span className="text-xs font-extrabold text-slate-900 tabular-nums">
                                  Selected: {currentVal} / 3
                                </span>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                {([1, 2, 3] as const).map((rating) => {
                                  const isSelected = currentVal === rating;
                                  return (
                                    <button
                                      key={rating}
                                      type="button"
                                      onClick={() =>
                                        setCriteriaDraft((prev) => ({ ...prev, [criterion.key]: rating }))
                                      }
                                      className={`p-2.5 rounded-lg border text-left text-xs transition-all ${
                                        isSelected
                                          ? rating === 3
                                            ? 'border-emerald-600 bg-emerald-50 text-emerald-900 font-bold ring-1 ring-emerald-600'
                                            : rating === 2
                                              ? 'border-blue-600 bg-blue-50 text-blue-900 font-bold ring-1 ring-blue-600'
                                              : 'border-amber-600 bg-amber-50 text-amber-900 font-bold ring-1 ring-amber-600'
                                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                                      }`}
                                    >
                                      {criterion.guide[rating]}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">
                      Management Feedback & Remarks
                    </label>
                    <textarea
                      value={feedbackDraft}
                      onChange={(e) => setFeedbackDraft(e.target.value)}
                      className="w-full p-3.5 border border-slate-700 bg-slate-800 text-white rounded-lg text-xs h-20 focus:border-blue-500 outline-none resize-none"
                      placeholder="Enter official committee remarks..."
                    />
                  </div>

                  {decisionMode === 'ACCEPT' && (
                    <button
                      type="button"
                      onClick={handleSaveAcceptWithCriteria}
                      disabled={isSavingModal}
                      className="w-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase tracking-wider py-3.5 px-4 rounded-lg transition-colors disabled:opacity-60"
                    >
                      {isSavingModal
                        ? 'Saving Evaluation & Edits...'
                        : selectedKaizen.status === KaizenStatus.ACCEPTED
                          ? 'Save Updated Confidential Marking & Changes'
                          : `Confirm Accepted & Save Criteria Score (${(editDraft?.type || selectedKaizen.type) === KaizenType.IDEA ? awards.acceptedIdeaBase : awards.acceptedImplementedBase} PKR Base + Position Eligible)`}
                    </button>
                  )}

                  {decisionMode === 'REJECT' && (
                    <button
                      type="button"
                      onClick={handleReject}
                      disabled={isSavingModal}
                      className="w-full bg-red-600 hover:bg-red-500 text-white text-xs font-bold uppercase tracking-wider py-3.5 px-4 rounded-lg transition-colors disabled:opacity-60"
                    >
                      {isSavingModal ? 'Saving Rejection & Edits...' : 'Confirm Reject Proposal (0 PKR)'}
                    </button>
                  )}

                  {decisionMode === 'NONE' && (
                    <p className="text-xs text-slate-400 text-center">
                      Choose <strong>Accept & Score</strong> or <strong>Reject</strong> above to submit your decision.
                    </p>
                  )}
                </div>
              ) : (
                <div
                  className={`p-6 rounded-xl border ${
                    selectedKaizen.status === KaizenStatus.ACCEPTED
                      ? 'bg-emerald-50 border-emerald-200'
                      : selectedKaizen.status === KaizenStatus.REJECTED
                        ? 'bg-red-50 border-red-200'
                        : 'bg-amber-50 border-amber-200'
                  }`}
                >
                  <div className="flex justify-between items-center mb-4">
                    <h4 className="text-xs font-bold text-slate-900">Official Decision Summary</h4>
                    <span className="text-sm font-extrabold text-slate-900">
                      {selectedKaizen.status}
                      {isPublishedRecord(selectedKaizen) && selectedKaizen.position
                        ? ` · ${selectedKaizen.positionLabel}`
                        : ''}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    {isPublishedRecord(selectedKaizen) ? 'Total Assessed Reward' : 'Approved Base Reward'}
                  </p>
                  <p className="text-xl font-extrabold text-slate-900 tabular-nums mt-0.5">
                    {selectedKaizen.totalReward.toLocaleString()} PKR{' '}
                    {isPublishedRecord(selectedKaizen) && selectedKaizen.positionBonus > 0 && (
                      <span className="text-xs font-semibold text-emerald-700">
                        ({selectedKaizen.baseReward} Base + {selectedKaizen.positionBonus.toLocaleString()} {selectedKaizen.positionLabel} Bonus)
                      </span>
                    )}
                  </p>
                  {selectedKaizen.status === KaizenStatus.ACCEPTED && !isPublishedRecord(selectedKaizen) && (
                    <p className="text-[11px] font-semibold text-blue-800 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 mt-3">
                      Monthly 1st, 2nd &amp; 3rd positions and bonus rewards will be visible after month-end results are published by your Location Admin.
                    </p>
                  )}
                  {selectedKaizen.feedback && (
                    <div className="border-t border-slate-200/80 pt-4 mt-4">
                      <p className="text-xs font-bold text-slate-600 mb-1.5">Management Feedback</p>
                      <p className="bg-white p-3.5 rounded-lg border border-slate-200 text-slate-700 text-xs">
                        "{selectedKaizen.feedback}"
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Single Kaizen Permanent Delete Confirmation Modal (Super Admin & Regional Admins for own location) */}
      {onDelete && deleteTarget && canDeleteKaizen(user, deleteTarget.location) && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4 z-[260]">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden">
            <div className="bg-red-700 px-5 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                <h3 className="text-sm font-bold">Delete Kaizen Permanently</h3>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={isDeletingSingle}
                className="text-red-100 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-xs text-slate-700 leading-relaxed">
                Are you sure you want to permanently delete this Kaizen record and its attached
                Before/After photos from the cloud database to free storage?
              </p>
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 text-xs space-y-1">
                <p className="font-mono font-extrabold text-slate-900">{deleteTarget.id}</p>
                <p className="text-slate-600">
                  {deleteTarget.location} · {deleteTarget.factory} ·{' '}
                  <strong className="text-slate-900">{deleteTarget.department}</strong>
                </p>
                <p className="text-slate-500">
                  Initiator: {deleteTarget.initiator} · {deleteTarget.month} · {deleteTarget.status}
                </p>
              </div>
              <p className="text-[11px] font-semibold text-red-700">
                This action cannot be undone. Factory rankings and rewards will recalculate automatically.
              </p>
              {deleteError && (
                <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-lg text-xs font-semibold">
                  {deleteError}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  disabled={isDeletingSingle}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteSingle}
                  disabled={isDeletingSingle}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 disabled:opacity-60"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isDeletingSingle ? 'Deleting...' : 'Delete Forever'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Remove All Kaizens Confirmation Modal (Super Admin Go-Live Cleanup) */}
      {userIsSuperAdmin && showDeleteAllModal && (
        <div className="fixed inset-0 bg-slate-900/85 backdrop-blur-sm flex items-center justify-center p-4 z-[260]">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-red-200 overflow-hidden">
            <div className="bg-red-700 px-6 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="w-5 h-5" />
                <div>
                  <h3 className="text-sm font-extrabold">Remove All Kaizen Records</h3>
                  <p className="text-[11px] text-red-100">Clear all dummy / trial data from database</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDeleteAllModal(false)}
                disabled={isDeletingAll}
                className="text-red-100 hover:text-white p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-xs text-red-900 space-y-1.5">
                <p className="font-extrabold">
                  Warning: You are about to permanently delete all {kaizens.length} Kaizen{' '}
                  {kaizens.length === 1 ? 'record' : 'records'} across Karachi, Lahore, and Mirpur!
                </p>
                <p className="text-red-800 leading-relaxed">
                  All submissions, scores, evaluations, and embedded Before/After photos will be
                  erased from backend Firestore storage. Department passwords and your permanent
                  shopfloor QR code will <strong>not</strong> be affected.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Type <span className="font-mono font-extrabold text-red-700">DELETE ALL</span> to confirm:
                </label>
                <input
                  type="text"
                  value={deleteAllConfirmText}
                  onChange={(e) => setDeleteAllConfirmText(e.target.value)}
                  disabled={isDeletingAll}
                  placeholder="DELETE ALL"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-lg text-sm font-mono font-bold text-slate-900 bg-slate-50 focus:bg-white focus:border-red-600 outline-none"
                />
              </div>

              {deleteError && (
                <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-lg text-xs font-semibold">
                  {deleteError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDeleteAllModal(false)}
                  disabled={isDeletingAll}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteAll}
                  disabled={
                    isDeletingAll || deleteAllConfirmText.trim().toUpperCase() !== 'DELETE ALL'
                  }
                  className="px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-lg flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {isDeletingAll ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white/25 border-t-white rounded-full animate-spin" />
                      <span>Deleting All Records...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Permanently Delete All ({kaizens.length})</span>
                    </>
                  )}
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

export default Records;
