import React, { useMemo, useState } from 'react';
import {
  User,
  Kaizen,
  KaizenStatus,
  KaizenType,
  MONTHS,
  Location,
  Factory,
  AppTab,
  RankedKaizen,
  SystemConfig,
  PortalFilters,
  PublishedResultRecord,
  buildPublishedResultId,
  isSuperAdmin,
  isLocationAdmin
} from '../types';
import {
  DEFAULT_SYSTEM_CONFIG,
  getConfigAllFacilities,
  getConfigDepartmentsForFactory,
  getConfigFactoriesForLocation,
  getConfigLocations
} from '../utils/systemConfig';
import {
  enrichKaizensWithRankings,
  computeFacilityFinanceSummaries
} from '../utils/kaizenScoring';
import {
  computeDeptParticipation,
  computeFactoryParticipation,
  getCurrentMonthLabel,
  TREND_START_MONTH,
  getTrendMonthsFromNov26
} from '../utils/participation';
import { downloadMonthlySummaryPdf } from '../utils/monthlySummaryPdf';
import {
  BarChart,
  Bar,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
  LabelList,
  ReferenceLine
} from 'recharts';
import { QrCode, ArrowRight, Trophy, Users, FileDown, Camera, EyeOff, CheckCircle2, Globe } from 'lucide-react';
import DepartmentQrCard from './DepartmentQrCard';
import QrPosterModal from './QrPosterModal';
import MonthlyFactoryParticipationCard from './MonthlyFactoryParticipationCard';
import FilterNoticeBanner from './FilterNoticeBanner';
import TrademarkStamp from './TrademarkStamp';
import { downloadDailySnapshotPng } from '../utils/snapshotImage';

interface DashboardProps {
  user: User;
  kaizens: Kaizen[];
  rankedKaizens?: RankedKaizen[];
  systemConfig?: SystemConfig;
  filters?: PortalFilters;
  onFiltersChange?: React.Dispatch<React.SetStateAction<PortalFilters>>;
  publishedResults?: PublishedResultRecord[];
  onTogglePublishResult?: (
    location: string,
    factory: string,
    month: string,
    published: boolean
  ) => Promise<void>;
  onNavigateTab?: (tab: AppTab) => void;
}

const Dashboard: React.FC<DashboardProps> = ({
  user,
  kaizens,
  rankedKaizens: preRankedKaizens,
  systemConfig,
  filters,
  onFiltersChange,
  publishedResults = [],
  onTogglePublishResult,
  onNavigateTab
}) => {
  const activeConfig = systemConfig || DEFAULT_SYSTEM_CONFIG;
  const deptTarget = activeConfig.monthlyDeptTarget;
  const awards = activeConfig.awards;
  const locations = useMemo(() => getConfigLocations(activeConfig), [activeConfig]);
  const allFacilities = useMemo(() => getConfigAllFacilities(activeConfig), [activeConfig]);

  const userIsSuperAdmin = isSuperAdmin(user);
  const userIsLocationAdmin = isLocationAdmin(user);
  const rankedKaizens = useMemo(
    () => preRankedKaizens || enrichKaizensWithRankings(kaizens, activeConfig),
    [preRankedKaizens, kaizens, activeConfig]
  );

  const [showQrModal, setShowQrModal] = useState(false);
  const [isExportingSummaryPdf, setIsExportingSummaryPdf] = useState(false);
  const [isExportingSnapshot, setIsExportingSnapshot] = useState(false);
  const [snapshotToast, setSnapshotToast] = useState('');
  const [publishingKey, setPublishingKey] = useState<string | null>(null);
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

  const selectedLocation = userIsSuperAdmin ? activeFilters.location : String(user.location);
  const selectedFactory = user.role === 'ADMIN' ? activeFilters.factory : String(user.factory);
  const selectedMonth = activeFilters.month;
  const selectedDept = user.role === 'ADMIN' ? activeFilters.dept : user.department;

  const setSelectedLocation = (val: string) => updateFilters({ location: val });
  const setSelectedFactory = (val: string) => updateFilters({ factory: val });
  const setSelectedMonth = (val: string) => updateFilters({ month: val });
  const setSelectedDept = (val: string) => updateFilters({ dept: val });

  const publishedKeySet = useMemo(() => {
    const set = new Set<string>();
    publishedResults.forEach((r) => {
      if (r.published) {
        set.add(buildPublishedResultId(r.location, r.factory, r.month));
      }
    });
    return set;
  }, [publishedResults]);

  const handleTogglePublish = async (location: string, factory: string, month: string, nextPublished: boolean) => {
    if (!onTogglePublishResult || !month || month === 'All') return;
    const key = buildPublishedResultId(location, factory, month);
    setPublishingKey(key);
    try {
      await onTogglePublishResult(location, factory, month, nextPublished);
    } finally {
      setPublishingKey(null);
    }
  };

  const availableFactories = useMemo(
    () => getConfigFactoriesForLocation(selectedLocation, activeConfig),
    [selectedLocation, activeConfig]
  );

  const availableDepts = useMemo(() => {
    if (selectedFactory === 'All' && availableFactories.length === 1) {
      return getConfigDepartmentsForFactory(availableFactories[0], activeConfig);
    }
    return getConfigDepartmentsForFactory(selectedFactory, activeConfig);
  }, [selectedFactory, availableFactories, activeConfig]);

  const handleLocationChange = (val: string) => {
    const allowedFacs = getConfigFactoriesForLocation(val, activeConfig);
    if (selectedFactory !== 'All' && !allowedFacs.includes(selectedFactory)) {
      updateFilters({ location: val, factory: 'All', dept: 'All' });
    } else {
      updateFilters({ location: val });
    }
  };

  const handleFactoryChange = (val: string) => {
    if (val !== 'All') {
      const units = getConfigDepartmentsForFactory(val, activeConfig);
      if (selectedDept !== 'All' && !units.includes(selectedDept)) {
        updateFilters({ factory: val, dept: 'All' });
        return;
      }
    }
    updateFilters({ factory: val });
  };

  const activeMonthsInSystem = useMemo(() => {
    const months = Array.from(new Set(rankedKaizens.map((k) => k.month)));
    return months.sort((a, b) => MONTHS.indexOf(a as string) - MONTHS.indexOf(b as string));
  }, [rankedKaizens]);

  // All visualizations sync strictly with filteredKaizens
  const filteredKaizens = useMemo(() => {
    return rankedKaizens.filter((k) => {
      const locMatch = userIsSuperAdmin
        ? selectedLocation === 'All' || k.location === selectedLocation
        : k.location === user.location;
      const factoryMatch = user.role === 'ADMIN'
        ? selectedFactory === 'All' || k.factory === selectedFactory
        : k.factory === user.factory;
      const monthMatch = selectedMonth === 'All' || k.month === selectedMonth;
      const deptMatch = user.role === 'ADMIN'
        ? selectedDept === 'All' || k.department === selectedDept
        : k.department === user.department;
      return locMatch && factoryMatch && monthMatch && deptMatch;
    });
  }, [rankedKaizens, selectedLocation, selectedFactory, selectedMonth, selectedDept, user]);

  // Active facility units in current filter scope
  const activeFacilityUnits = useMemo(() => {
    return allFacilities.filter(
      (f) =>
        (selectedLocation === 'All' || f.location === selectedLocation) &&
        (selectedFactory === 'All' || f.factory === selectedFactory)
    );
  }, [allFacilities, selectedLocation, selectedFactory]);

  const stats = useMemo(() => {
    const total = filteredKaizens.length;
    const accIdeas = filteredKaizens.filter(
      (k) => k.status === KaizenStatus.ACCEPTED && k.type === KaizenType.IDEA
    ).length;
    const accImp = filteredKaizens.filter(
      (k) => k.status === KaizenStatus.ACCEPTED && k.type === KaizenType.IMPLEMENTED
    ).length;
    const rejIdeas = filteredKaizens.filter(
      (k) => k.status === KaizenStatus.REJECTED && k.type === KaizenType.IDEA
    ).length;
    const rejImp = filteredKaizens.filter(
      (k) => k.status === KaizenStatus.REJECTED && k.type === KaizenType.IMPLEMENTED
    ).length;
    const pending = filteredKaizens.filter((k) => k.status === KaizenStatus.PENDING).length;

    const totalIdeasCount = filteredKaizens.filter((k) => k.type === KaizenType.IDEA).length;
    const totalImpCount = filteredKaizens.filter((k) => k.type === KaizenType.IMPLEMENTED).length;

    const baseReward = filteredKaizens.reduce((s, k) => s + k.baseReward, 0);
    const positionBonus = filteredKaizens.reduce((s, k) => s + k.positionBonus, 0);
    const totalReward = baseReward + positionBonus;

    const monthsCount = selectedMonth === 'All' ? Math.max(1, activeMonthsInSystem.length) : 1;

    let totalSectionSlots = 0;
    let sumOfDeptParticipation = 0;
    let target = 0;

    if (user.role === 'DEPARTMENT') {
      totalSectionSlots = 1;
      const metric = computeDeptParticipation(total, monthsCount, deptTarget);
      // Keep displayed department target strictly at deptTarget/mo (default 4)
      target = deptTarget * monthsCount;
      sumOfDeptParticipation = metric.participation;
    } else {
      activeFacilityUnits.forEach((fac) => {
        const summary = computeFactoryParticipation(
          filteredKaizens,
          fac,
          monthsCount,
          selectedDept,
          activeConfig
        );
        totalSectionSlots += summary.deptCount;
        target += summary.totalTarget;
        sumOfDeptParticipation += summary.sumOfDeptParticipation;
      });
    }

    const participation = target > 0 ? (total / target) * 100 : 0;

    return {
      total,
      accIdeas,
      accImp,
      rejIdeas,
      rejImp,
      pending,
      baseReward,
      positionBonus,
      totalReward,
      participation,
      target,
      monthsCount,
      totalSectionSlots,
      sumOfDeptParticipation,
      totalIdeasCount,
      totalImpCount
    };
  }, [filteredKaizens, selectedMonth, selectedDept, activeMonthsInSystem, activeFacilityUnits, user.role, deptTarget, activeConfig]);

  // Dynamic Factory-wise cross-location comparisons (Molty Foam & Lifestyle)
  const buildBrandComparison = (factoryName: string) => {
    const monthsCount = selectedMonth === 'All' ? Math.max(1, activeMonthsInSystem.length) : 1;
    const facCfg = activeConfig.factories.find((f) => f.name === factoryName);
    const locs = facCfg ? facCfg.locations : [];
    const depts = facCfg ? facCfg.departments : [];
    return locs
      .filter((loc) => selectedLocation === 'All' || loc === selectedLocation)
      .map((loc) => {
        const list = filteredKaizens.filter(
          (k) => k.location === loc && k.factory === factoryName
        );
        const unitCount =
          selectedDept === 'All'
            ? depts.length
            : depts.includes(selectedDept)
              ? 1
              : 0;
        const target = deptTarget * monthsCount * unitCount;
        const participation = target > 0 ? Math.round((list.length / target) * 100) : 0;
        return {
          name: loc,
          Total: list.length,
          Accepted: list.filter((k) => k.status === KaizenStatus.ACCEPTED).length,
          Pending: list.filter((k) => k.status === KaizenStatus.PENDING).length,
          participation,
          reward: list.reduce((s, k) => s + k.totalReward, 0)
        };
      });
  };

  const moltyLocationComparison = useMemo(
    () => buildBrandComparison(Factory.MASTER_MOLTY_FOAM),
    [filteredKaizens, selectedLocation, selectedMonth, selectedDept, activeMonthsInSystem, deptTarget, activeConfig]
  );

  const lifestyleLocationComparison = useMemo(
    () => buildBrandComparison(Factory.MASTER_LIFESTYLE),
    [filteredKaizens, selectedLocation, selectedMonth, selectedDept, activeMonthsInSystem, deptTarget, activeConfig]
  );

  // All Facility Units Comparison (Overall % = Total Submitted ÷ Factory Target)
  const facilityCards = useMemo(() => {
    const monthsCount = selectedMonth === 'All' ? Math.max(1, activeMonthsInSystem.length) : 1;
    return activeFacilityUnits.map((fac) => {
      const summary = computeFactoryParticipation(
        filteredKaizens,
        fac,
        monthsCount,
        selectedDept,
        activeConfig
      );
      const reward = filteredKaizens
        .filter((k) => k.location === fac.location && k.factory === fac.factory)
        .reduce((s, k) => s + k.totalReward, 0);

      return {
        ...fac,
        unitsCount: summary.deptCount,
        activeDeptCount: summary.activeDeptCount,
        total: summary.totalSubmitted,
        target: summary.totalTarget,
        monthlyTarget: summary.monthlyTarget,
        sumOfDeptParticipation: summary.sumOfDeptParticipation,
        participation: summary.avgParticipation,
        accepted: summary.accepted,
        pending: summary.pending,
        reward
      };
    });
  }, [activeFacilityUnits, filteredKaizens, selectedMonth, selectedDept, activeMonthsInSystem, activeConfig]);

  // Section-Wise Participation Data — Department Target ALWAYS stays strictly deptTarget (4/mo)
  const buildSectionParticipation = (factory: string, units: string[]) => {
    const monthsCount = selectedMonth === 'All' ? Math.max(1, activeMonthsInSystem.length) : 1;
    const matchingFacilities = activeFacilityUnits.filter((f) => f.factory === factory);
    const locationMultiplier = Math.max(1, matchingFacilities.length);
    const divisor = monthsCount * (user.role === 'ADMIN' ? locationMultiplier : 1);

    return units
      .filter((u) => (user.role === 'ADMIN' ? selectedDept === 'All' || u === selectedDept : u === user.department))
      .map((dept) => {
        const submissions = filteredKaizens.filter(
          (k) => k.factory === factory && k.department === dept
        ).length;
        // Keep per-department target strictly at deptTarget (default 4/mo), never 8/16/24
        const avgPerDeptPerMonth = submissions / divisor;
        const exactPct = deptTarget > 0 ? (avgPerDeptPerMonth / deptTarget) * 100 : 0;
        return {
          name: dept,
          submissions,
          avgSubmitted: Number(avgPerDeptPerMonth.toFixed(1)),
          target: deptTarget,
          exactPct,
          participation: Math.round(exactPct),
          isAveraged: divisor > 1
        };
      })
      .sort((a, b) => b.exactPct - a.exactPct || b.submissions - a.submissions);
  };

  const lifestyleDepts = useMemo(
    () => getConfigDepartmentsForFactory(Factory.MASTER_LIFESTYLE, activeConfig),
    [activeConfig]
  );
  const moltyDepts = useMemo(
    () => getConfigDepartmentsForFactory(Factory.MASTER_MOLTY_FOAM, activeConfig),
    [activeConfig]
  );

  const lifestyleParticipationData = useMemo(
    () => buildSectionParticipation(Factory.MASTER_LIFESTYLE, lifestyleDepts),
    [filteredKaizens, selectedMonth, selectedDept, activeMonthsInSystem, activeFacilityUnits, user, deptTarget, lifestyleDepts]
  );

  const moltyParticipationData = useMemo(
    () => buildSectionParticipation(Factory.MASTER_MOLTY_FOAM, moltyDepts),
    [filteredKaizens, selectedMonth, selectedDept, activeMonthsInSystem, activeFacilityUnits, user, deptTarget, moltyDepts]
  );

  const singleSelectedFactoryDepts = useMemo(
    () => getConfigDepartmentsForFactory(user.role === 'ADMIN' ? selectedFactory : String(user.factory), activeConfig),
    [user.role, selectedFactory, user.factory, activeConfig]
  );

  const singleFactoryParticipationData = useMemo(() => {
    const targetFac = user.role === 'ADMIN' ? selectedFactory : String(user.factory);
    if (targetFac === 'All') return [];
    return buildSectionParticipation(targetFac, singleSelectedFactoryDepts);
  }, [user.role, selectedFactory, user.factory, singleSelectedFactoryDepts, filteredKaizens, selectedMonth, selectedDept, activeMonthsInSystem, activeFacilityUnits, deptTarget]);

  const lifestyleAvgPct = useMemo(() => {
    if (lifestyleParticipationData.length === 0) return 0;
    const sum = lifestyleParticipationData.reduce((s, d) => s + d.exactPct, 0);
    return sum / lifestyleParticipationData.length;
  }, [lifestyleParticipationData]);

  const moltyAvgPct = useMemo(() => {
    if (moltyParticipationData.length === 0) return 0;
    const sum = moltyParticipationData.reduce((s, d) => s + d.exactPct, 0);
    return sum / moltyParticipationData.length;
  }, [moltyParticipationData]);

  const singleFactoryAvgPct = useMemo(() => {
    if (singleFactoryParticipationData.length === 0) return 0;
    const sum = singleFactoryParticipationData.reduce((s, d) => s + d.exactPct, 0);
    return sum / singleFactoryParticipationData.length;
  }, [singleFactoryParticipationData]);

  // Monthly Trend strictly starting from Nov 26 (shows both Volume & Participation % line)
  const monthlyTrendData = useMemo(() => {
    const trendMonths = getTrendMonthsFromNov26(activeMonthsInSystem);
    return trendMonths.map((m) => {
      const monthRows = filteredKaizens.filter((k) => k.month === m);
      const totalInMonth = monthRows.length;
      if (user.role === 'ADMIN' && selectedFactory === 'All') {
        const monthTarget = activeFacilityUnits.reduce(
          (sum, fac) =>
            sum +
            computeFactoryParticipation([], fac, 1, selectedDept, activeConfig).totalTarget,
          0
        );
        return {
          name: m,
          lifestyle: monthRows.filter((k) => k.factory === Factory.MASTER_LIFESTYLE).length,
          molty: monthRows.filter((k) => k.factory === Factory.MASTER_MOLTY_FOAM).length,
          total: totalInMonth,
          participationPct: monthTarget > 0 ? Number(((totalInMonth / monthTarget) * 100).toFixed(1)) : 0,
          target: monthTarget
        };
      }
      const trendTarget =
        user.role === 'DEPARTMENT'
          ? deptTarget
          : activeFacilityUnits.reduce(
              (sum, fac) => sum + computeFactoryParticipation([], fac, 1, selectedDept, activeConfig).totalTarget,
              0
            );
      const deptPct = trendTarget > 0 ? Number(((totalInMonth / trendTarget) * 100).toFixed(1)) : 0;
      return {
        name: m,
        count: totalInMonth,
        deptPct,
        target: trendTarget
      };
    });
  }, [filteredKaizens, activeMonthsInSystem, selectedFactory, selectedDept, activeFacilityUnits, user.role, deptTarget, activeConfig]);

  // Strategic Impact Pillars synced with filters
  const impactChartData = useMemo(() => {
    const keys: Array<{ key: keyof Kaizen['impact']; label: string }> = [
      { key: 'costSaving', label: 'Cost Saving' },
      { key: 'productivity', label: 'Productivity' },
      { key: 'quality', label: 'Quality' },
      { key: 'safety', label: 'Safety' },
      { key: 'delivery', label: 'Delivery' }
    ];
    return keys.map((item) => ({
      name: item.label,
      count: filteredKaizens.filter((k) => k.impact && k.impact[item.key]).length
    }));
  }, [filteredKaizens]);

  // Segregated Facility Finance & Top 3 Winners preview
  const financeSummaries = useMemo(
    () =>
      computeFacilityFinanceSummaries(rankedKaizens, selectedMonth, activeConfig).filter(
        (s) =>
          (selectedLocation === 'All' || s.location === selectedLocation) &&
          (selectedFactory === 'All' || s.factory === selectedFactory)
      ),
    [rankedKaizens, selectedMonth, selectedLocation, selectedFactory, activeConfig]
  );

  const sectionPositionWinners = useMemo(
    () => filteredKaizens.filter((k) => k.position !== null).sort((a, b) => (a.position || 9) - (b.position || 9)),
    [filteredKaizens]
  );

  const handleDownloadMonthlySummary = async () => {
    if (isExportingSummaryPdf) return;
    setIsExportingSummaryPdf(true);
    try {
      const reportMonth =
        selectedMonth !== 'All'
          ? selectedMonth
          : activeMonthsInSystem[activeMonthsInSystem.length - 1] || getCurrentMonthLabel();
      await downloadMonthlySummaryPdf({
        kaizens: rankedKaizens,
        month: reportMonth,
        selectedLocation: userIsSuperAdmin ? selectedLocation : String(user.location),
        selectedFactory: user.role === 'ADMIN' ? selectedFactory : String(user.factory),
        selectedDept: user.role === 'ADMIN' ? selectedDept : user.department,
        config: activeConfig
      });
    } finally {
      setIsExportingSummaryPdf(false);
    }
  };

  const handleDownloadSnapshot = async () => {
    if (isExportingSnapshot) return;
    setIsExportingSnapshot(true);
    try {
      const locLabel = userIsSuperAdmin
        ? selectedLocation === 'All'
          ? 'All Pakistan'
          : selectedLocation
        : String(user.location);
      const facLabel =
        user.role === 'ADMIN'
          ? selectedFactory === 'All'
            ? userIsLocationAdmin
              ? `All ${user.location} Factories`
              : 'All Factories'
            : selectedFactory
          : String(user.factory);
      const secLabel =
        user.role === 'ADMIN'
          ? selectedDept === 'All'
            ? 'All Sections'
            : selectedDept
          : user.department;
      const monLabel = selectedMonth === 'All' ? 'All Months' : selectedMonth;

      let sectionsForSnap: Array<{
        name: string;
        submissions: number;
        target: number;
        participation: number;
        label?: string;
      }> = [];

      if (user.role === 'DEPARTMENT') {
        sectionsForSnap = [
          {
            name: user.department,
            submissions: stats.total,
            target: stats.target,
            participation: stats.participation,
            label: `${stats.total}/${stats.target}  ·  ${stats.participation.toFixed(0)}%`
          }
        ];
      } else if (selectedFactory !== 'All') {
        sectionsForSnap = singleFactoryParticipationData.map((d) => ({
          name: d.name,
          submissions: d.submissions,
          target: d.isAveraged ? deptTarget : deptTarget,
          participation: d.exactPct,
          label: d.isAveraged
            ? `${d.avgSubmitted}/${deptTarget} avg  ·  ${Math.round(d.exactPct)}%`
            : `${d.submissions}/${deptTarget}  ·  ${Math.round(d.exactPct)}%`
        }));
      } else {
        const combined = [
          ...lifestyleParticipationData.map((d) => ({
            name: `${d.name} (LS)`,
            submissions: d.submissions,
            target: deptTarget,
            participation: d.exactPct,
            label: d.isAveraged
              ? `${d.avgSubmitted}/${deptTarget} avg  ·  ${Math.round(d.exactPct)}%`
              : `${d.submissions}/${deptTarget}  ·  ${Math.round(d.exactPct)}%`
          })),
          ...moltyParticipationData.map((d) => ({
            name: `${d.name} (MF)`,
            submissions: d.submissions,
            target: deptTarget,
            participation: d.exactPct,
            label: d.isAveraged
              ? `${d.avgSubmitted}/${deptTarget} avg  ·  ${Math.round(d.exactPct)}%`
              : `${d.submissions}/${deptTarget}  ·  ${Math.round(d.exactPct)}%`
          }))
        ];
        sectionsForSnap = combined
          .sort((a, b) => b.participation - a.participation || b.submissions - a.submissions)
          .slice(0, 22);
      }

      await downloadDailySnapshotPng({
        title:
          user.role === 'DEPARTMENT'
            ? `${user.department} Daily Kaizen Progress`
            : selectedFactory !== 'All'
              ? `${selectedFactory} — Progress`
              : `${locLabel} Kaizen Progress`,
        locationLabel: locLabel,
        factoryLabel: facLabel,
        sectionLabel: secLabel,
        monthLabel: monLabel,
        totalReceived: stats.total,
        ideasCount: stats.totalIdeasCount,
        implCount: stats.totalImpCount,
        acceptedCount: stats.accIdeas + stats.accImp,
        pendingCount: stats.pending,
        rejectedCount: stats.rejIdeas + stats.rejImp,
        participationPct: stats.participation,
        targetTotal: stats.target,
        deptTarget,
        facilities:
          user.role === 'ADMIN'
            ? facilityCards.map((fc) => ({
                label: fc.shortLabel || `${fc.location} · ${fc.factory}`,
                total: fc.total,
                target: fc.target,
                participation: fc.participation,
                pending: fc.pending
              }))
            : undefined,
        sections: sectionsForSnap,
        filename: `Kaizen_Snapshot_${locLabel}_${facLabel}_${monLabel}`
      });

      setSnapshotToast('WhatsApp PNG snapshot downloaded! Ready to share in your group.');
      setTimeout(() => setSnapshotToast(''), 4500);
    } finally {
      setIsExportingSnapshot(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Section Head Team Password Sharing Reminder */}
      {user.role === 'DEPARTMENT' && (
        <div className="bg-blue-50/90 border border-blue-200 rounded-xl px-4 py-3 flex items-start gap-3 text-xs text-blue-950">
          <Users className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong className="font-extrabold">Reminder for Section Heads:</strong> Please share your updated departmental password with your team so everyone in <strong>{user.department}</strong> can log into the Dashboard, submit Kaizens, and view their progress and awards.
          </p>
        </div>
      )}

      {/* Mandatory Filter Reminder Banner */}
      <FilterNoticeBanner
        user={user}
        locationFilter={selectedLocation}
        factoryFilter={selectedFactory}
        deptFilter={selectedDept}
        monthFilter={selectedMonth}
      />

      {snapshotToast && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2">
          <Camera className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{snapshotToast}</span>
        </div>
      )}

      {/* Header & Synchronized Filters */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 flex flex-col xl:flex-row gap-4 xl:items-center justify-between">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
            {userIsSuperAdmin
              ? 'Kaizen Committee · Super Admin Dashboard'
              : userIsLocationAdmin
                ? `${user.location} Factory Admin · Dashboard`
                : `${user.department} Section Dashboard`}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {userIsSuperAdmin
              ? `${selectedLocation === 'All' ? 'All Pakistan (Karachi · Lahore · Mirpur)' : selectedLocation} · ${
                  selectedFactory === 'All' ? 'All Factories' : selectedFactory
                }`
              : userIsLocationAdmin
                ? `${user.location} Scope · ${selectedFactory === 'All' ? 'All Location Factories' : selectedFactory}`
                : `${user.location} · ${user.factory} · Master Group of Industries`}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 items-center">
          {user.role === 'ADMIN' && (
            <>
              {userIsSuperAdmin ? (
                <select
                  value={selectedLocation}
                  onChange={(e) => handleLocationChange(e.target.value)}
                  className="px-3 py-2 border border-slate-200 rounded-lg text-xs font-semibold bg-slate-50 text-slate-900 outline-none focus:border-blue-600"
                >
                  <option value="All">All Locations ({locations.length})</option>
                  {locations.map((loc) => (
                    <option key={loc} value={loc}>{loc}</option>
                  ))}
                </select>
              ) : (
                <span className="px-3 py-2 border border-blue-200 rounded-lg text-xs font-bold bg-blue-50 text-blue-800">
                  {user.location} Admin
                </span>
              )}

              <select
                value={selectedFactory}
                onChange={(e) => handleFactoryChange(e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-lg text-xs font-semibold bg-slate-50 text-slate-900 outline-none focus:border-blue-600"
              >
                <option value="All">
                  {userIsLocationAdmin ? `All ${user.location} Factories` : 'All Factories'}
                </option>
                {availableFactories.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>

              <select
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-lg text-xs font-semibold bg-slate-50 text-slate-900 outline-none focus:border-blue-600"
              >
                <option value="All">All Sections ({availableDepts.length})</option>
                {availableDepts.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </>
          )}

          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-xs font-semibold bg-slate-50 text-slate-900 outline-none focus:border-blue-600"
          >
            <option value="All">All Active Months</option>
            {activeMonthsInSystem.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleDownloadSnapshot}
            disabled={isExportingSnapshot}
            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
            title="Download WhatsApp-ready PNG picture of currently applied filters"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>{isExportingSnapshot ? 'Capturing...' : 'WhatsApp Image (PNG)'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadMonthlySummary}
            disabled={isExportingSummaryPdf}
            className="px-3.5 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60"
            title="Download 1-page Monthly Executive Summary PDF"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>{isExportingSummaryPdf ? 'Building PDF...' : 'Monthly Summary PDF'}</span>
          </button>

          {user.role === 'ADMIN' && (
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="px-3.5 py-2 bg-slate-900 hover:bg-blue-800 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>Centralized QR (PDF)</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-6 border border-slate-200 rounded-xl kpi-card">
          <p className="text-xs font-bold text-slate-500 mb-1">Total Received</p>
          <p className="text-3xl font-extrabold text-slate-900 tabular-nums">{stats.total}</p>
          <div className="mt-2 text-xs text-slate-500 font-semibold flex gap-3 tabular-nums">
            <span>Ideas: {stats.totalIdeasCount}</span>
            <span aria-hidden="true">·</span>
            <span>Impl: {stats.totalImpCount}</span>
          </div>
        </div>

        <div className="bg-white p-6 border border-slate-200 rounded-xl kpi-card">
          <p className="text-xs font-bold text-slate-500 mb-1">
            {user.role === 'ADMIN' ? 'Overall Participation Rate' : 'Department Participation'}
          </p>
          <p className="text-3xl font-extrabold text-blue-700 tabular-nums">{stats.participation.toFixed(1)}%</p>
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mt-2">
            <div
              className={`h-full transition-all duration-500 ${stats.participation >= 100 ? 'bg-emerald-500' : 'bg-blue-600'}`}
              style={{ width: `${Math.min(100, stats.participation)}%` }}
            />
          </div>
          <p className="text-xs font-medium text-slate-500 mt-1.5 tabular-nums">
            {stats.total} / {stats.target} Submitted · Pending &amp; Accepted count
          </p>
        </div>

        <div className="bg-white p-6 border border-slate-200 rounded-xl kpi-card">
          <p className="text-xs font-bold text-slate-500 mb-1">
            {user.role === 'DEPARTMENT' && stats.positionBonus === 0
              ? 'Approved Base Rewards (PKR)'
              : 'Total Rewards (Base + Positions)'}
          </p>
          <p className="text-3xl font-extrabold text-emerald-700 tabular-nums">
            {stats.totalReward.toLocaleString()}
          </p>
          <p className="text-xs font-medium text-slate-500 mt-2 tabular-nums">
            {user.role === 'DEPARTMENT' && stats.positionBonus === 0
              ? 'Position bonuses announced at month end'
              : `Base: ${stats.baseReward.toLocaleString()} · Pos. Bonus: ${stats.positionBonus.toLocaleString()} PKR`}
          </p>
        </div>

        <div className="bg-white p-6 border border-slate-200 rounded-xl flex flex-col justify-between kpi-card">
          <div>
            <p className="text-xs font-bold text-slate-500 mb-1">Pending Review</p>
            <p className="text-3xl font-extrabold text-amber-600 tabular-nums">{stats.pending}</p>
          </div>
          {user.role === 'ADMIN' && stats.pending > 0 && onNavigateTab ? (
            <button
              type="button"
              onClick={() => onNavigateTab('records')}
              className="mt-2 text-xs font-bold text-blue-700 hover:underline flex items-center gap-1 self-start"
            >
              <span>Review & Score Pending</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <p className="text-xs font-medium text-slate-500 mt-2">Counted in participation %</p>
          )}
        </div>
      </div>

      {/* Super Admin Brand Comparisons: Master Molty Foam (KHI vs LHR vs MPR) & Master Lifestyle (KHI vs LHR) */}
      {userIsSuperAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {(selectedFactory === 'All' || selectedFactory === Factory.MASTER_MOLTY_FOAM) && (
            <div className="bg-white p-6 border border-slate-200 rounded-xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Master Molty Foam — Location Comparison
                  </h3>
                  <p className="text-xs text-slate-500">Karachi vs. Lahore vs. Mirpur</p>
                </div>
                <span className="text-xs font-bold text-sky-700 tabular-nums">
                  {moltyLocationComparison.reduce((s, r) => s + r.Total, 0)} Total
                </span>
              </div>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={moltyLocationComparison} margin={{ top: 20, right: 12, left: -12, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="name" fontSize={11} fontWeight={700} />
                    <YAxis fontSize={10} allowDecimals={false} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 600 }} />
                    <Bar dataKey="Total" fill="#0f172a" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                      <LabelList dataKey="Total" position="top" style={{ fontSize: 10, fontWeight: 700, fill: '#0f172a' }} />
                    </Bar>
                    <Bar dataKey="Accepted" fill="#059669" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                      <LabelList dataKey="Accepted" position="top" style={{ fontSize: 10, fontWeight: 700, fill: '#047857' }} />
                    </Bar>
                    <Bar dataKey="Pending" fill="#d97706" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                      <LabelList dataKey="Pending" position="top" style={{ fontSize: 10, fontWeight: 700, fill: '#b45309' }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 text-[11px] tabular-nums">
                {moltyLocationComparison.map((loc) => (
                  <span
                    key={`mf-avg-${loc.name}`}
                    className="px-2.5 py-1 rounded-md bg-sky-50 border border-sky-200 text-sky-900 font-bold"
                  >
                    {loc.name} Avg: <strong className="text-sky-700">{loc.participation}%</strong>
                  </span>
                ))}
              </div>
            </div>
          )}

          {(selectedFactory === 'All' || selectedFactory === Factory.MASTER_LIFESTYLE) &&
            selectedLocation !== Location.MIRPUR && (
              <div className="bg-white p-6 border border-slate-200 rounded-xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900">
                      Master Lifestyle Pvt. Ltd. — Location Comparison
                    </h3>
                    <p className="text-xs text-slate-500">Karachi vs. Lahore</p>
                  </div>
                  <span className="text-xs font-bold text-blue-700 tabular-nums">
                    {lifestyleLocationComparison.reduce((s, r) => s + r.Total, 0)} Total
                  </span>
                </div>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={lifestyleLocationComparison} margin={{ top: 20, right: 12, left: -12, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="name" fontSize={11} fontWeight={700} />
                      <YAxis fontSize={10} allowDecimals={false} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 600 }} />
                      <Bar dataKey="Total" fill="#1d4ed8" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                        <LabelList dataKey="Total" position="top" style={{ fontSize: 10, fontWeight: 700, fill: '#1e3a8a' }} />
                      </Bar>
                      <Bar dataKey="Accepted" fill="#059669" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                        <LabelList dataKey="Accepted" position="top" style={{ fontSize: 10, fontWeight: 700, fill: '#047857' }} />
                      </Bar>
                      <Bar dataKey="Pending" fill="#d97706" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                        <LabelList dataKey="Pending" position="top" style={{ fontSize: 10, fontWeight: 700, fill: '#b45309' }} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 text-[11px] tabular-nums">
                  {lifestyleLocationComparison.map((loc) => (
                    <span
                      key={`ls-avg-${loc.name}`}
                      className="px-2.5 py-1 rounded-md bg-blue-50 border border-blue-200 text-blue-900 font-bold"
                    >
                      {loc.name} Avg: <strong className="text-blue-700">{loc.participation}%</strong>
                    </span>
                  ))}
                </div>
              </div>
            )}
        </div>
      )}

      {/* Facility Segregated Average Participation Comparison Strip */}
      {user.role === 'ADMIN' && (
        <div
          className={`grid grid-cols-1 gap-4 ${
            facilityCards.length === 1
              ? ''
              : facilityCards.length === 2
                ? 'md:grid-cols-2'
                : 'md:grid-cols-2 xl:grid-cols-3'
          }`}
        >
          {facilityCards.map((fc) => (
            <button
              key={fc.key}
              type="button"
              onClick={() => {
                if (userIsSuperAdmin) setSelectedLocation(fc.location);
                setSelectedFactory(fc.factory);
              }}
              className="bg-white p-5 rounded-xl border border-slate-200 hover:border-blue-600 text-left transition-all group"
            >
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold text-slate-900 group-hover:text-blue-700 transition-colors truncate">
                    {fc.location} · {fc.factory}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                    {fc.unitsCount} Sections · Target {fc.target} ({deptTarget}/dept/mo)
                  </p>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <span className="text-base font-extrabold text-blue-700 block leading-tight">
                    {fc.participation.toFixed(1)}%
                  </span>
                  <span className="text-[10px] font-semibold text-slate-400 uppercase">
                    Overall %
                  </span>
                </div>
              </div>
              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden mb-2">
                <div
                  className={`h-full transition-all ${fc.participation >= 100 ? 'bg-emerald-500' : 'bg-blue-600'}`}
                  style={{ width: `${Math.min(100, fc.participation)}%` }}
                />
              </div>
              <p className="text-[10px] font-mono text-slate-400 tabular-nums mb-2.5">
                {fc.total} ÷ {fc.target} ({fc.unitsCount} depts × {deptTarget}{stats.monthsCount > 1 ? ` × ${stats.monthsCount}m` : ''}) = {fc.participation.toFixed(1)}% ({fc.activeDeptCount}/{fc.unitsCount} active)
              </p>
              <div className="grid grid-cols-4 gap-2 pt-2.5 border-t border-slate-100 text-xs tabular-nums">
                <div>
                  <span className="block text-[11px] text-slate-400">Received</span>
                  <span className="font-bold text-slate-900">{fc.total}</span>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-400">Accepted</span>
                  <span className="font-bold text-emerald-700">{fc.accepted}</span>
                </div>
                <div>
                  <span className="block text-[11px] text-slate-400">Pending</span>
                  <span className="font-bold text-amber-600">{fc.pending}</span>
                </div>
                <div className="text-right">
                  <span className="block text-[11px] text-slate-400">Payable</span>
                  <span className="font-bold text-slate-900">{fc.reward.toLocaleString()}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Monthly Factory Participation Comparison (Admin: Super Admin & Location/Factory Admin) */}
      {user.role === 'ADMIN' && (
        <MonthlyFactoryParticipationCard
          kaizens={rankedKaizens}
          facilities={activeFacilityUnits}
          activeMonths={activeMonthsInSystem}
          selectedMonth={selectedMonth}
          selectedDept={selectedDept}
          systemConfig={activeConfig}
          title={
            userIsSuperAdmin
              ? `Monthly Factory Participation & Volume Trend (From ${TREND_START_MONTH})`
              : `${user.location} Factories — Monthly Participation & Volume Trend (From ${TREND_START_MONTH})`
          }
          subtitle={`Each dept target = ${deptTarget}/mo (Pending & Accepted count) · Factory % = Total Submitted ÷ (${deptTarget} × No. of Depts)`}
        />
      )}

      {/* Section-Wise Participation Charts (Synced with Filters) */}
      {user.role === 'ADMIN' && selectedFactory === 'All' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {selectedLocation !== Location.MIRPUR && (
            <div className="lg:col-span-7 bg-white p-6 border border-slate-200 rounded-xl">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3 mb-4">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Master Lifestyle Pvt. Ltd. — Section Participation
                  </h3>
                  <p className="text-xs text-slate-500">
                    {lifestyleDepts.length} Sections ({selectedLocation === 'All' ? 'Karachi & Lahore' : selectedLocation}) · Target {deptTarget}/dept/mo
                  </p>
                </div>
                <span className="text-xs font-extrabold text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-md tabular-nums shrink-0">
                  Avg {lifestyleAvgPct.toFixed(1)}%
                </span>
              </div>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={lifestyleParticipationData} margin={{ top: 24, right: 18, left: -12, bottom: 28 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="name" fontSize={10} fontWeight={600} interval={0} angle={-25} textAnchor="end" height={48} />
                    <YAxis yAxisId="pct" fontSize={10} unit="%" />
                    <YAxis yAxisId="count" orientation="right" fontSize={10} allowDecimals={false} stroke="#0f172a" />
                    <Tooltip
                      formatter={(value: any, name: any, item: any) => {
                        const row = item?.payload;
                        if (name === 'Kaizens Submitted') {
                          return [
                            row?.isAveraged
                              ? `${row.avgSubmitted} / ${deptTarget} avg/dept/mo (${value} total)`
                              : `${value} / ${deptTarget} Kaizens`,
                            name
                          ];
                        }
                        return [
                          row?.isAveraged
                            ? `${value}% (${row.avgSubmitted}/${deptTarget} avg/dept/mo · ${row.submissions} total)`
                            : `${value}% (${row?.submissions ?? 0}/${deptTarget} Kaizens)`,
                          'Participation %'
                        ];
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '10px', fontWeight: 600 }} />
                    <ReferenceLine yAxisId="pct" y={100} stroke="#10b981" strokeDasharray="4 4" />
                    {lifestyleAvgPct > 0 && (
                      <ReferenceLine yAxisId="pct" y={Number(lifestyleAvgPct.toFixed(1))} stroke="#f59e0b" strokeDasharray="3 3" />
                    )}
                    <Bar yAxisId="pct" dataKey="participation" name="Participation %" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                      {lifestyleParticipationData.map((entry, index) => (
                        <Cell key={`ls-${index}`} fill={entry.participation >= 100 ? '#10b981' : '#1d4ed8'} />
                      ))}
                      <LabelList dataKey="participation" position="top" formatter={(v: any) => `${v}%`} style={{ fontSize: 10, fontWeight: 700, fill: '#0f172a' }} />
                    </Bar>
                    <Line
                      yAxisId="count"
                      type="monotone"
                      dataKey="submissions"
                      name="Kaizens Submitted"
                      stroke="#0f172a"
                      strokeWidth={2}
                      dot={{ r: 3, fill: '#0f172a', strokeWidth: 1.5, stroke: '#ffffff' }}
                      isAnimationActive={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className={`${selectedLocation === Location.MIRPUR ? 'lg:col-span-12' : 'lg:col-span-5'} bg-white p-6 border border-slate-200 rounded-xl`}>
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3 mb-4">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Master Molty Foam — Section Participation
                </h3>
                <p className="text-xs text-slate-500">
                  {moltyDepts.length} Sections ({selectedLocation === 'All' ? 'Karachi, Lahore & Mirpur' : selectedLocation}) · Target {deptTarget}/dept/mo
                </p>
              </div>
              <span className="text-xs font-extrabold text-sky-700 bg-sky-50 border border-sky-200 px-2.5 py-1 rounded-md tabular-nums shrink-0">
                Overall {moltyAvgPct.toFixed(1)}%
              </span>
            </div>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={moltyParticipationData} margin={{ top: 24, right: 18, left: -12, bottom: 28 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="name" fontSize={10} fontWeight={600} interval={0} angle={-15} textAnchor="end" height={48} />
                  <YAxis yAxisId="pct" fontSize={10} unit="%" />
                  <YAxis yAxisId="count" orientation="right" fontSize={10} allowDecimals={false} stroke="#0f172a" />
                  <Tooltip
                    formatter={(value: any, name: any, item: any) => {
                      const row = item?.payload;
                      if (name === 'Kaizens Submitted') {
                        return [
                          row?.isAveraged
                            ? `${row.avgSubmitted} / ${deptTarget} avg/dept/mo (${value} total)`
                            : `${value} / ${deptTarget} Kaizens`,
                          name
                        ];
                      }
                      return [
                        row?.isAveraged
                          ? `${value}% (${row.avgSubmitted}/${deptTarget} avg/dept/mo · ${row.submissions} total)`
                          : `${value}% (${row?.submissions ?? 0}/${deptTarget} Kaizens)`,
                        'Participation %'
                      ];
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '10px', fontWeight: 600 }} />
                  <ReferenceLine yAxisId="pct" y={100} stroke="#10b981" strokeDasharray="4 4" />
                  {moltyAvgPct > 0 && (
                    <ReferenceLine yAxisId="pct" y={Number(moltyAvgPct.toFixed(1))} stroke="#f59e0b" strokeDasharray="3 3" />
                  )}
                  <Bar yAxisId="pct" dataKey="participation" name="Participation %" radius={[4, 4, 0, 0]} barSize={36} isAnimationActive={false}>
                    {moltyParticipationData.map((entry, index) => (
                      <Cell key={`mf-${index}`} fill={entry.participation >= 100 ? '#10b981' : '#0284c7'} />
                    ))}
                    <LabelList dataKey="participation" position="top" formatter={(v: any) => `${v}%`} style={{ fontSize: 11, fontWeight: 700, fill: '#0f172a' }} />
                  </Bar>
                  <Line
                    yAxisId="count"
                    type="monotone"
                    dataKey="submissions"
                    name="Kaizens Submitted"
                    stroke="#0f172a"
                    strokeWidth={2}
                    dot={{ r: 3.5, fill: '#0f172a', strokeWidth: 1.5, stroke: '#ffffff' }}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white p-6 border border-slate-200 rounded-xl">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3 mb-4">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {selectedDept === 'All'
                  ? `${user.role === 'ADMIN' ? selectedFactory : user.factory} — Section Participation & Submitted Kaizens`
                  : `${selectedDept} Participation & Submitted Kaizens`}
              </h3>
              <p className="text-xs text-slate-500">
                Target: 100% ({deptTarget} Kaizens/mo per dept · Pending &amp; Accepted count · e.g., {Math.max(1, Math.floor(deptTarget / 2))}/{deptTarget} = {Math.round((Math.max(1, Math.floor(deptTarget / 2)) / deptTarget) * 100)}%)
              </p>
            </div>
            <span className="text-xs font-extrabold text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-md tabular-nums shrink-0">
              {selectedDept === 'All' ? 'Factory ' : ''}
              {singleFactoryAvgPct.toFixed(1)}%
            </span>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={singleFactoryParticipationData}
                margin={{ top: 24, right: 20, left: -10, bottom: 24 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" fontSize={10} fontWeight={600} interval={0} angle={-18} textAnchor="end" height={44} />
                <YAxis yAxisId="pct" fontSize={10} unit="%" />
                <YAxis yAxisId="count" orientation="right" fontSize={10} allowDecimals={false} stroke="#0f172a" />
                <Tooltip
                  formatter={(value: any, name: any, item: any) => {
                    const row = item?.payload;
                    if (name === 'Kaizens Submitted') {
                      return [
                        row?.isAveraged
                          ? `${row.avgSubmitted} / ${deptTarget} avg/dept/mo (${value} total)`
                          : `${value} / ${deptTarget} Kaizens`,
                        name
                      ];
                    }
                    return [
                      row?.isAveraged
                        ? `${value}% (${row.avgSubmitted}/${deptTarget} avg/dept/mo · ${row.submissions} total)`
                        : `${value}% (${row?.submissions ?? 0}/${deptTarget} Kaizens)`,
                      'Participation %'
                    ];
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 600 }} />
                <ReferenceLine yAxisId="pct" y={100} stroke="#10b981" strokeDasharray="4 4" />
                <Bar yAxisId="pct" dataKey="participation" name="Participation %" radius={[4, 4, 0, 0]} maxBarSize={52} isAnimationActive={false}>
                  {singleFactoryParticipationData.map((entry, index) => (
                    <Cell key={`single-${index}`} fill={entry.participation >= 100 ? '#10b981' : '#1d4ed8'} />
                  ))}
                  <LabelList dataKey="participation" position="top" formatter={(v: any) => `${v}%`} style={{ fontSize: 11, fontWeight: 700, fill: '#0f172a' }} />
                </Bar>
                <Line
                  yAxisId="count"
                  type="monotone"
                  dataKey="submissions"
                  name="Kaizens Submitted"
                  stroke="#0f172a"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#0f172a', strokeWidth: 2, stroke: '#ffffff' }}
                  activeDot={{ r: 6 }}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Monthly Trend (From Nov 26) & Strategic Impact Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 border border-slate-200 rounded-xl">
          <div className="border-b border-slate-100 pb-3 mb-4 flex justify-between items-center gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                Kaizen Trends (From {TREND_START_MONTH})
              </h3>
              <p className="text-[11px] text-slate-500">
                Participation % bars with Number of Kaizens Submitted line
              </p>
            </div>
            <span className="text-xs text-slate-500 shrink-0">Since {TREND_START_MONTH}</span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={monthlyTrendData} margin={{ top: 24, right: 20, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" fontSize={11} fontWeight={600} />
                <YAxis yAxisId="pct" fontSize={10} unit="%" />
                <YAxis yAxisId="count" orientation="right" fontSize={10} allowDecimals={false} stroke="#0f172a" />
                <Tooltip
                  formatter={(value: any, name: any, item: any) => {
                    if (name === 'Participation %') {
                      return [`${value}% (${item?.payload?.total ?? item?.payload?.count ?? 0}/${item?.payload?.target ?? deptTarget})`, name];
                    }
                    return [`${value} Kaizens`, name];
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 600 }} />
                {user.role === 'ADMIN' && selectedFactory === 'All' ? (
                  <>
                    <Bar yAxisId="pct" dataKey="participationPct" name="Participation %" fill="#1d4ed8" radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false}>
                      <LabelList dataKey="participationPct" position="top" formatter={(v: any) => `${v}%`} style={{ fontSize: 10, fontWeight: 700, fill: '#1e3a8a' }} />
                    </Bar>
                    <Line
                      yAxisId="count"
                      type="monotone"
                      dataKey="total"
                      name="Kaizens Submitted"
                      stroke="#0f172a"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#0f172a', strokeWidth: 2, stroke: '#ffffff' }}
                      isAnimationActive={false}
                    />
                  </>
                ) : (
                  <>
                    <Bar yAxisId="pct" dataKey="deptPct" name="Participation %" fill="#1d4ed8" radius={[4, 4, 0, 0]} maxBarSize={48} isAnimationActive={false}>
                      <LabelList dataKey="deptPct" position="top" formatter={(v: any) => `${v}%`} style={{ fontSize: 10, fontWeight: 700, fill: '#1e3a8a' }} />
                    </Bar>
                    <Line
                      yAxisId="count"
                      type="monotone"
                      dataKey="count"
                      name="Kaizens Submitted"
                      stroke="#0f172a"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#0f172a', strokeWidth: 2, stroke: '#ffffff' }}
                      isAnimationActive={false}
                    />
                  </>
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          {user.role === 'DEPARTMENT' && monthlyTrendData.length > 0 && (
            <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap gap-2 text-[11px] tabular-nums">
              {monthlyTrendData.map((row: any) => (
                <span
                  key={`dept-m-${row.name}`}
                  className={`px-2.5 py-1 rounded-md border font-bold ${
                    (row.deptPct ?? 0) >= 100
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  {row.name}: {row.count}/{deptTarget} ({row.deptPct ?? 0}%)
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white p-6 border border-slate-200 rounded-xl">
          <div className="border-b border-slate-100 pb-3 mb-4 flex justify-between items-center">
            <h3 className="text-sm font-extrabold text-slate-900">Strategic Impact Pillars</h3>
            <span className="text-xs text-slate-500">Focus Distribution</span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={impactChartData} margin={{ top: 24, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" fontSize={11} fontWeight={600} />
                <YAxis fontSize={10} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" name="Kaizens" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={48} isAnimationActive={false}>
                  <LabelList dataKey="count" position="top" style={{ fontSize: 11, fontWeight: 700, fill: '#065f46' }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Outcome Breakup */}
      <div className="bg-white p-6 border border-slate-200 rounded-xl">
        <h3 className="text-sm font-extrabold text-slate-900 mb-4 border-b border-slate-100 pb-2">Outcome Breakup</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 bg-emerald-50 rounded-lg border border-emerald-200">
            <span className="block text-xs font-bold text-emerald-800 mb-1">Accepted Ideas</span>
            <span className="text-2xl font-extrabold text-emerald-700 tabular-nums">{stats.accIdeas}</span>
          </div>
          <div className="p-4 bg-emerald-100/70 rounded-lg border border-emerald-200">
            <span className="block text-xs font-bold text-emerald-900 mb-1">Accepted Implemented</span>
            <span className="text-2xl font-extrabold text-emerald-800 tabular-nums">{stats.accImp}</span>
          </div>
          <div className="p-4 bg-red-50 rounded-lg border border-red-200">
            <span className="block text-xs font-bold text-red-800 mb-1">Rejected Ideas</span>
            <span className="text-2xl font-extrabold text-red-700 tabular-nums">{stats.rejIdeas}</span>
          </div>
          <div className="p-4 bg-red-100/60 rounded-lg border border-red-200">
            <span className="block text-xs font-bold text-red-900 mb-1">Rejected Implemented</span>
            <span className="text-2xl font-extrabold text-red-800 tabular-nums">{stats.rejImp}</span>
          </div>
        </div>
      </div>

      {/* Top 3 Position Winners Spotlight */}
      {user.role === 'ADMIN' ? (
        <div className="bg-white p-6 border border-slate-200 rounded-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-600" />
                <span>Segregated Top 3 Positions &amp; Finance Summary (Per Location &amp; Factory)</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                1st Position: +{awards.firstPlaceBonus.toLocaleString()} PKR · 2nd Position: +{awards.secondPlaceBonus.toLocaleString()} PKR · 3rd Position: +{awards.thirdPlaceBonus.toLocaleString()} PKR (added on top of {awards.acceptedImplementedBase.toLocaleString()} PKR submission reward)
              </p>
              {selectedMonth === 'All' && (
                <p className="text-[11px] font-semibold text-amber-700 mt-1 flex items-center gap-1.5">
                  <EyeOff className="w-3.5 h-3.5 shrink-0" />
                  <span>Select a specific Month filter above to finalize &amp; publish positions to Section Portals.</span>
                </p>
              )}
            </div>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('analytics')}
                className="text-xs font-bold text-blue-700 hover:underline flex items-center gap-1"
              >
                <span>Open Full Finance &amp; Criteria Matrix</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {financeSummaries.map((fac) => {
              const pubKey =
                selectedMonth !== 'All'
                  ? buildPublishedResultId(fac.location, fac.factory, selectedMonth)
                  : '';
              const isPublished = Boolean(pubKey && publishedKeySet.has(pubKey));
              const isUpdating = Boolean(pubKey && publishingKey === pubKey);

              return (
                <div key={`${fac.location}-${fac.factory}`} className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-3">
                  <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-2.5">
                    <div>
                      <p className="text-xs font-extrabold text-slate-900">{fac.location} · {fac.factory}</p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        Base: {fac.basePoolTotal.toLocaleString()} PKR · Pos. Bonus: {fac.positionBonusTotal.toLocaleString()} PKR
                      </p>
                    </div>
                    <div className="text-right tabular-nums">
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">Payable</span>
                      <span className="text-sm font-extrabold text-emerald-700">{fac.grandTotalPayable.toLocaleString()} PKR</span>
                    </div>
                  </div>

                  {selectedMonth !== 'All' && onTogglePublishResult && (
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-2.5 py-2">
                      {isPublished ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Published ({selectedMonth})</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700">
                          <EyeOff className="w-3.5 h-3.5 shrink-0" />
                          <span>Draft — Hidden from Sections</span>
                        </span>
                      )}
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() => handleTogglePublish(fac.location, fac.factory, selectedMonth, !isPublished)}
                        className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-md transition disabled:opacity-60 ${
                          isPublished
                            ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        }`}
                      >
                        <Globe className="w-3 h-3" />
                        <span>
                          {isUpdating
                            ? 'Updating...'
                            : isPublished
                            ? 'Unpublish'
                            : 'Finalize & Publish Results'}
                        </span>
                      </button>
                    </div>
                  )}

                  {fac.winners.length > 0 ? (
                    <div className="space-y-1.5 text-xs">
                      {fac.winners.slice(0, 3).map((w) => (
                        <div key={w.id} className="bg-white border border-slate-200 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span
                              className={`font-extrabold ${
                                w.position === 1 ? 'text-emerald-700' : w.position === 2 ? 'text-blue-700' : 'text-amber-700'
                              }`}
                            >
                              {w.positionLabel}
                            </span>
                            <span className="text-slate-300 mx-1.5">·</span>
                            <span className="font-mono font-bold text-slate-900">{w.id}</span>
                            <p className="text-[11px] text-slate-500 truncate">
                              {w.department} · {w.initiator} ({w.month})
                            </p>
                          </div>
                          <div className="text-right tabular-nums shrink-0">
                            <span className="font-extrabold text-slate-900 block">{w.totalReward.toLocaleString()} PKR</span>
                            <span className="text-[10px] text-slate-500">{w.evaluation?.percentage}%</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 py-3 text-center">
                      No scored position winners yet for this facility.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="bg-white p-6 border border-slate-200 rounded-xl space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-600" />
            <span>Section Position Achievements</span>
          </h3>
          {sectionPositionWinners.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {sectionPositionWinners.map((w) => (
                <div key={w.id} className="p-4 rounded-lg border border-emerald-200 bg-emerald-50/60 text-xs space-y-1">
                  <div className="flex justify-between font-extrabold">
                    <span className="text-emerald-800">{w.positionLabel}</span>
                    <span className="font-mono text-slate-900">{w.id}</span>
                  </div>
                  <p className="font-bold text-slate-900">{w.initiator} · {w.month}</p>
                  <p className="text-slate-600 tabular-nums">
                    Final Reward: {w.totalReward.toLocaleString()} PKR
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-4 rounded-lg border border-slate-200 bg-slate-50 flex items-center gap-3 text-xs text-slate-600">
              <EyeOff className="w-4 h-4 text-slate-400 shrink-0" />
              <p>
                Month-end 1st, 2nd &amp; 3rd positions will appear here once finalized and published by your Location Admin.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Centralized Pakistan QR Code Card */}
      {user.role === 'DEPARTMENT' && (
        <DepartmentQrCard
          location={String(user.location)}
          factory={String(user.factory)}
          department={user.department}
        />
      )}

      {/* Centralized QR Poster Generator Modal */}
      {showQrModal && user.role === 'ADMIN' && (
        <QrPosterModal onClose={() => setShowQrModal(false)} />
      )}

      <div className="pt-2">
        <TrademarkStamp />
      </div>
    </div>
  );
};

export default Dashboard;
