import {
  FacilityUnit,
  Kaizen,
  KaizenStatus,
  MONTHS,
  SystemConfig
} from '../types';
import {
  DEFAULT_SYSTEM_CONFIG,
  getConfigDepartmentsForFactory
} from './systemConfig';

export interface DeptParticipationMetric {
  department: string;
  submitted: number;
  target: number; // Always monthlyDeptTarget per month (e.g., 2)
  participation: number; // e.g., 1 / 2 = 50.0, 3 / 2 = 150.0
}

export interface FactoryParticipationSummary {
  facility: FacilityUnit;
  deptCount: number;
  activeDeptCount: number;
  totalSubmitted: number;
  totalTarget: number;
  monthlyTarget: number;
  accepted: number;
  pending: number;
  rejected: number;
  sumOfDeptParticipation: number;
  avgParticipation: number; // (totalSubmitted / totalTarget) * 100
  deptBreakdown: DeptParticipationMetric[];
}

export interface MonthlyFactoryCell {
  facilityKey: string;
  shortLabel: string;
  label: string;
  submitted: number;
  target: number;
  deptCount: number;
  activeDeptCount: number;
  sumOfDeptParticipation: number;
  avgParticipation: number;
}

export interface MonthlyFactoryComparisonRow {
  month: string;
  cells: Record<string, MonthlyFactoryCell>;
  overallAvgAcrossFactories: number;
  overallAvgAcrossDepts: number;
  totalSubmitted: number;
  totalTarget: number;
}

export function getCurrentMonthLabel(): string {
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const now = new Date();
  const label = `${names[now.getMonth()]} ${String(now.getFullYear()).slice(-2)}`;
  return MONTHS.includes(label) ? label : MONTHS[MONTHS.length - 1];
}

export function computeDeptParticipation(
  submitted: number,
  monthsCount: number = 1,
  monthlyDeptTarget: number = DEFAULT_SYSTEM_CONFIG.monthlyDeptTarget
): {
  target: number;
  avgMonthlySubmitted: number;
  participation: number;
} {
  const safeMonths = Math.max(1, monthsCount);
  const safeTarget = Math.max(1, monthlyDeptTarget);
  const avgMonthlySubmitted = submitted / safeMonths;
  // Keep per-department target strictly at monthlyDeptTarget (default 2/mo)
  const participation = (avgMonthlySubmitted / safeTarget) * 100;
  return {
    target: safeTarget,
    avgMonthlySubmitted,
    participation
  };
}

export const TREND_START_MONTH = 'Nov 26';

export function getTrendMonthsFromNov26(activeMonths: string[]): string[] {
  const startIdx = MONTHS.indexOf(TREND_START_MONTH);
  if (startIdx < 0) return activeMonths;

  const currentIdx = MONTHS.indexOf(getCurrentMonthLabel());
  const maxActiveIdx = activeMonths.reduce((max, m) => {
    const idx = MONTHS.indexOf(m);
    return idx > max ? idx : max;
  }, -1);

  const endIdx = Math.min(
    MONTHS.length - 1,
    Math.max(
      startIdx,
      currentIdx >= startIdx ? currentIdx : startIdx,
      maxActiveIdx >= startIdx ? maxActiveIdx : startIdx
    )
  );

  return MONTHS.slice(startIdx, endIdx + 1);
}

/**
 * Returns the exact 6-month trend window ending on `endMonth` (e.g. for Nov 26 -> Jun 26..Nov 26).
 */
export function getLastSixMonths(endMonth: string): string[] {
  let endIdx = MONTHS.indexOf(endMonth);
  if (endIdx < 0) {
    endIdx = MONTHS.indexOf(getCurrentMonthLabel());
  }
  if (endIdx < 0) endIdx = MONTHS.length - 1;
  const startIdx = Math.max(0, endIdx - 5);
  return MONTHS.slice(startIdx, endIdx + 1);
}

/**
 * Computes a factory's overall participation strictly from total submitted Kaizens
 * (including Pending & Accepted) against total factory target:
 *   Monthly Factory Target = monthlyDeptTarget × Number of Departments (default 2 × Depts)
 *   Factory Participation % = (All Submitted Kaizens ÷ (Monthly Target × Months)) × 100
 */
export function computeFactoryParticipation(
  kaizens: Kaizen[],
  facility: FacilityUnit,
  monthsCount: number = 1,
  selectedDept: string = 'All',
  config: SystemConfig = DEFAULT_SYSTEM_CONFIG
): FactoryParticipationSummary {
  const safeMonths = Math.max(1, monthsCount);
  const deptTarget = Math.max(1, config.monthlyDeptTarget);
  const allUnits = getConfigDepartmentsForFactory(facility.factory, config);
  const units =
    selectedDept === 'All' ? allUnits : allUnits.filter((u) => u === selectedDept);

  const facilityKaizens = kaizens.filter(
    (k) =>
      k.location === facility.location &&
      k.factory === facility.factory &&
      (selectedDept === 'All' || k.department === selectedDept)
  );

  const deptBreakdown: DeptParticipationMetric[] = units.map((dept) => {
    const submitted = facilityKaizens.filter((k) => k.department === dept).length;
    const { target, participation } = computeDeptParticipation(submitted, safeMonths, deptTarget);
    return {
      department: dept,
      submitted,
      target, // strictly 2/mo (or configured target)
      participation
    };
  });

  const deptCount = deptBreakdown.length;
  const activeDeptCount = deptBreakdown.filter((d) => d.submitted > 0).length;
  const totalSubmitted = deptBreakdown.reduce((sum, d) => sum + d.submitted, 0);
  const monthlyTarget = deptCount * deptTarget;
  const totalTarget = monthlyTarget * safeMonths;
  const sumOfDeptParticipation = deptBreakdown.reduce((sum, d) => sum + d.participation, 0);
  const avgParticipation = totalTarget > 0 ? (totalSubmitted / totalTarget) * 100 : 0;

  return {
    facility,
    deptCount,
    activeDeptCount,
    totalSubmitted,
    totalTarget,
    monthlyTarget,
    accepted: facilityKaizens.filter((k) => k.status === KaizenStatus.ACCEPTED).length,
    pending: facilityKaizens.filter((k) => k.status === KaizenStatus.PENDING).length,
    rejected: facilityKaizens.filter((k) => k.status === KaizenStatus.REJECTED).length,
    sumOfDeptParticipation,
    avgParticipation,
    deptBreakdown
  };
}

export function computeMonthlyFactoryComparison(
  allScopedKaizens: Kaizen[],
  facilities: FacilityUnit[],
  months: string[],
  selectedDept: string = 'All',
  config: SystemConfig = DEFAULT_SYSTEM_CONFIG
): MonthlyFactoryComparisonRow[] {
  const targetMonths = months.length > 0 ? months : [getCurrentMonthLabel()];

  return targetMonths.map((month) => {
    const monthKaizens = allScopedKaizens.filter((k) => k.month === month);
    const cells: Record<string, MonthlyFactoryCell> = {};

    let totalSubmitted = 0;
    let totalTarget = 0;
    let sumFactoryAvgs = 0;
    let validFactoryCount = 0;

    facilities.forEach((fac) => {
      const summary = computeFactoryParticipation(monthKaizens, fac, 1, selectedDept, config);
      cells[fac.key] = {
        facilityKey: fac.key,
        shortLabel: fac.shortLabel,
        label: fac.label,
        submitted: summary.totalSubmitted,
        target: summary.totalTarget,
        deptCount: summary.deptCount,
        activeDeptCount: summary.activeDeptCount,
        sumOfDeptParticipation: summary.sumOfDeptParticipation,
        avgParticipation: summary.avgParticipation
      };

      totalSubmitted += summary.totalSubmitted;
      totalTarget += summary.totalTarget;
      if (summary.deptCount > 0) {
        sumFactoryAvgs += summary.avgParticipation;
        validFactoryCount += 1;
      }
    });

    return {
      month,
      cells,
      overallAvgAcrossFactories:
        validFactoryCount > 0 ? sumFactoryAvgs / validFactoryCount : 0,
      overallAvgAcrossDepts: totalTarget > 0 ? (totalSubmitted / totalTarget) * 100 : 0,
      totalSubmitted,
      totalTarget
    };
  });
}

const DEFAULT_FACILITY_COLORS: Record<string, string> = {
  'Karachi::Master Lifestyle Pvt. Ltd.': '#1d4ed8',
  'Karachi::Master Molty Foam': '#0284c7',
  'Lahore::Master Lifestyle Pvt. Ltd.': '#059669',
  'Lahore::Master Molty Foam': '#0d9488',
  'Mirpur::Master Molty Foam': '#d97706'
};

const PALETTE = ['#1d4ed8', '#0284c7', '#059669', '#0d9488', '#d97706', '#7c3aed', '#e11d48', '#475569'];

export function getFacilityChartColor(key: string, index: number = 0): string {
  return DEFAULT_FACILITY_COLORS[key] || PALETTE[index % PALETTE.length];
}

export const FACILITY_CHART_COLORS: Record<string, string> = DEFAULT_FACILITY_COLORS;
