import {
  FacilityUnit,
  Kaizen,
  KaizenStatus,
  MONTHLY_DEPT_KAIZEN_TARGET,
  MONTHS,
  getDepartmentsForFactory
} from '../types';

export interface DeptParticipationMetric {
  department: string;
  submitted: number;
  target: number;
  participation: number; // e.g., 2 / 4 = 50.0
}

export interface FactoryParticipationSummary {
  facility: FacilityUnit;
  deptCount: number;
  activeDeptCount: number;
  totalSubmitted: number;
  totalTarget: number;
  accepted: number;
  pending: number;
  rejected: number;
  sumOfDeptParticipation: number;
  avgParticipation: number; // Explicitly sum(deptParticipation) / deptCount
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

export function computeDeptParticipation(submitted: number, monthsCount: number = 1): {
  target: number;
  participation: number;
} {
  const safeMonths = Math.max(1, monthsCount);
  const target = MONTHLY_DEPT_KAIZEN_TARGET * safeMonths;
  const participation = target > 0 ? (submitted / target) * 100 : 0;
  return { target, participation };
}

/**
 * Computes a factory's participation explicitly as the arithmetic average of
 * all its departments' individual participation percentages:
 *   Dept Participation % = (Dept Kaizens / (4 × monthsCount)) × 100
 *   Factory Avg Participation % = Σ(Dept Participation %) ÷ Number of Departments
 */
export function computeFactoryParticipation(
  kaizens: Kaizen[],
  facility: FacilityUnit,
  monthsCount: number = 1,
  selectedDept: string = 'All'
): FactoryParticipationSummary {
  const safeMonths = Math.max(1, monthsCount);
  const allUnits = getDepartmentsForFactory(facility.factory);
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
    const { target, participation } = computeDeptParticipation(submitted, safeMonths);
    return {
      department: dept,
      submitted,
      target,
      participation
    };
  });

  const deptCount = deptBreakdown.length;
  const activeDeptCount = deptBreakdown.filter((d) => d.submitted > 0).length;
  const totalSubmitted = deptBreakdown.reduce((sum, d) => sum + d.submitted, 0);
  const totalTarget = deptBreakdown.reduce((sum, d) => sum + d.target, 0);
  const sumOfDeptParticipation = deptBreakdown.reduce((sum, d) => sum + d.participation, 0);
  const avgParticipation = deptCount > 0 ? sumOfDeptParticipation / deptCount : 0;

  return {
    facility,
    deptCount,
    activeDeptCount,
    totalSubmitted,
    totalTarget,
    accepted: facilityKaizens.filter((k) => k.status === KaizenStatus.ACCEPTED).length,
    pending: facilityKaizens.filter((k) => k.status === KaizenStatus.PENDING).length,
    rejected: facilityKaizens.filter((k) => k.status === KaizenStatus.REJECTED).length,
    sumOfDeptParticipation,
    avgParticipation,
    deptBreakdown
  };
}

/**
 * Builds month-by-month factory average participation comparison rows
 * (each month uses target = 4 Kaizens per department).
 */
export function computeMonthlyFactoryComparison(
  allScopedKaizens: Kaizen[],
  facilities: FacilityUnit[],
  months: string[],
  selectedDept: string = 'All'
): MonthlyFactoryComparisonRow[] {
  const targetMonths = months.length > 0 ? months : [getCurrentMonthLabel()];

  return targetMonths.map((month) => {
    const monthKaizens = allScopedKaizens.filter((k) => k.month === month);
    const cells: Record<string, MonthlyFactoryCell> = {};

    let totalSubmitted = 0;
    let totalTarget = 0;
    let sumFactoryAvgs = 0;
    let validFactoryCount = 0;
    let sumAllDeptPcts = 0;
    let totalDepts = 0;

    facilities.forEach((fac) => {
      const summary = computeFactoryParticipation(monthKaizens, fac, 1, selectedDept);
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
        sumAllDeptPcts += summary.sumOfDeptParticipation;
        totalDepts += summary.deptCount;
      }
    });

    return {
      month,
      cells,
      overallAvgAcrossFactories:
        validFactoryCount > 0 ? sumFactoryAvgs / validFactoryCount : 0,
      overallAvgAcrossDepts: totalDepts > 0 ? sumAllDeptPcts / totalDepts : 0,
      totalSubmitted,
      totalTarget
    };
  });
}

export const FACILITY_CHART_COLORS: Record<string, string> = {
  'Karachi::Master Lifestyle Pvt. Ltd.': '#1d4ed8',
  'Karachi::Master Molty Foam': '#0284c7',
  'Lahore::Master Lifestyle Pvt. Ltd.': '#059669',
  'Lahore::Master Molty Foam': '#0d9488',
  'Mirpur::Master Molty Foam': '#d97706'
};
