import { collection, getDocs, query, where, Firestore } from 'firebase/firestore';
import {
  Kaizen,
  KaizenCriteriaScores,
  KaizenEvaluation,
  KaizenStatus,
  KaizenType,
  RankedKaizen,
  SystemConfig,
  getSectionCode
} from '../types';
import {
  DEFAULT_CRITERIA,
  DEFAULT_SYSTEM_CONFIG,
  getConfigAllFacilities,
  getConfigFactoryCode,
  getConfigLocationCode
} from './systemConfig';

export interface CriterionDefinition {
  key: string;
  label: string;
  shortLabel: string;
  weight: number;
  weightPct: number;
  description: string;
  guide: {
    1: string;
    2: string;
    3: string;
  };
}

export function getCriteriaDefinitions(config: SystemConfig = DEFAULT_SYSTEM_CONFIG): CriterionDefinition[] {
  const src = config.criteria && config.criteria.length > 0 ? config.criteria : DEFAULT_CRITERIA;
  const totalWeightPct = src.reduce((s, c) => s + (c.weightPct || 0), 0);
  return src.map((c) => ({
    key: c.key,
    label: c.label,
    shortLabel: c.shortLabel,
    weightPct: c.weightPct,
    weight: totalWeightPct > 0 ? c.weightPct / totalWeightPct : 1 / src.length,
    description: c.description,
    guide: c.guide
  }));
}

// Legacy static export kept for modules that import EVALUATION_CRITERIA directly
export const EVALUATION_CRITERIA: CriterionDefinition[] = getCriteriaDefinitions(DEFAULT_SYSTEM_CONFIG);

export function buildDefaultCriteriaScores(
  config: SystemConfig = DEFAULT_SYSTEM_CONFIG
): KaizenCriteriaScores {
  const scores: KaizenCriteriaScores = {};
  const list = config.criteria && config.criteria.length > 0 ? config.criteria : DEFAULT_CRITERIA;
  list.forEach((c) => {
    scores[c.key] = 2;
  });
  return scores;
}

export const DEFAULT_CRITERIA_SCORES: KaizenCriteriaScores = buildDefaultCriteriaScores(DEFAULT_SYSTEM_CONFIG);

export function getPositionBonuses(
  config: SystemConfig = DEFAULT_SYSTEM_CONFIG
): Record<1 | 2 | 3, number> {
  return {
    1: config.awards.firstPlaceBonus,
    2: config.awards.secondPlaceBonus,
    3: config.awards.thirdPlaceBonus
  };
}

export const POSITION_BONUSES: Record<1 | 2 | 3, number> = getPositionBonuses(DEFAULT_SYSTEM_CONFIG);

export function calculateKaizenEvaluation(
  scores: KaizenCriteriaScores,
  config: SystemConfig = DEFAULT_SYSTEM_CONFIG
): KaizenEvaluation {
  const defs = getCriteriaDefinitions(config);
  const weightedSum = defs.reduce((sum, criterion) => {
    const rawVal = scores[criterion.key];
    const val = rawVal === 1 || rawVal === 2 || rawVal === 3 ? rawVal : 2;
    return sum + val * criterion.weight;
  }, 0);

  const normalizedScores: KaizenCriteriaScores = {};
  defs.forEach((criterion) => {
    const rawVal = scores[criterion.key];
    normalizedScores[criterion.key] = rawVal === 1 || rawVal === 2 || rawVal === 3 ? rawVal : 2;
  });

  const aggregateScore = Math.round(weightedSum * 100) / 100;
  const percentage = Math.round((weightedSum / 3) * 100);

  return {
    scores: normalizedScores,
    aggregateScore,
    percentage,
    evaluatedAt: new Date().toISOString()
  };
}

export function getMonthYYMM(monthStr: string): string {
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const parts = (monthStr || '').trim().split(/\s+/);
  if (parts.length === 2) {
    const mIdx = monthNames.findIndex((m) => m.toLowerCase() === parts[0].toLowerCase());
    const yr = parts[1].replace(/[^0-9]/g, '').slice(-2).padStart(2, '0');
    if (mIdx >= 0 && yr.length === 2) {
      return `${yr}${String(mIdx + 1).padStart(2, '0')}`;
    }
  }
  const now = new Date();
  return `${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function buildKaizenIdPrefix(
  location: string,
  factory: string,
  department: string,
  month: string,
  config: SystemConfig = DEFAULT_SYSTEM_CONFIG
): string {
  const locCode = getConfigLocationCode(location, config);
  const facCode = getConfigFactoryCode(factory, config);
  const secCode = getSectionCode(department);
  const yymm = getMonthYYMM(month);
  return `${locCode}-${facCode}-${secCode}-${yymm}`;
}

export async function generateNextKaizenId(
  db: Firestore,
  location: string,
  factory: string,
  department: string,
  month: string,
  config: SystemConfig = DEFAULT_SYSTEM_CONFIG
): Promise<string> {
  const prefix = buildKaizenIdPrefix(location, factory, department, month, config);

  try {
    const q = query(
      collection(db, 'kaizens'),
      where('id', '>=', prefix),
      where('id', '<=', `${prefix}\uf8ff`)
    );
    const snap = await getDocs(q);
    let maxSeq = 0;

    snap.docs.forEach((d) => {
      const docId = d.id || '';
      if (docId.startsWith(prefix)) {
        const suffix = docId.slice(prefix.length);
        const num = parseInt(suffix, 10);
        if (!Number.isNaN(num) && num > maxSeq) {
          maxSeq = num;
        }
      }
    });

    return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
  } catch {
    const rand = String(Math.floor(Math.random() * 900) + 100);
    return `${prefix}${rand}`;
  }
}

export function getBaseKaizenReward(
  k: Pick<Kaizen, 'status' | 'type'>,
  config: SystemConfig = DEFAULT_SYSTEM_CONFIG
): number {
  if (k.status !== KaizenStatus.ACCEPTED) return 0;
  return k.type === KaizenType.IDEA
    ? config.awards.acceptedIdeaBase
    : config.awards.acceptedImplementedBase;
}

export function enrichKaizensWithRankings(
  kaizens: Kaizen[],
  config: SystemConfig = DEFAULT_SYSTEM_CONFIG
): RankedKaizen[] {
  const bonuses = getPositionBonuses(config);
  const groups = new Map<string, Kaizen[]>();

  for (const k of kaizens) {
    if (
      k.status === KaizenStatus.ACCEPTED &&
      k.evaluation &&
      typeof k.evaluation.aggregateScore === 'number' &&
      k.evaluation.aggregateScore > 0
    ) {
      const groupKey = `${k.location}::${k.factory}::${k.month}`;
      const list = groups.get(groupKey) || [];
      list.push(k);
      groups.set(groupKey, list);
    }
  }

  const rankById = new Map<string, 1 | 2 | 3>();

  groups.forEach((groupList) => {
    const sorted = [...groupList].sort((a, b) => {
      const scoreDiff = (b.evaluation?.aggregateScore || 0) - (a.evaluation?.aggregateScore || 0);
      if (Math.abs(scoreDiff) > 0.0001) return scoreDiff;

      const impactDiff =
        (b.evaluation?.scores?.impactOnResults || 0) - (a.evaluation?.scores?.impactOnResults || 0);
      if (impactDiff !== 0) return impactDiff;

      const rootCauseDiff =
        (b.evaluation?.scores?.rootCauseAnalysis || 0) - (a.evaluation?.scores?.rootCauseAnalysis || 0);
      if (rootCauseDiff !== 0) return rootCauseDiff;

      const implDiff =
        (b.type === KaizenType.IMPLEMENTED ? 1 : 0) - (a.type === KaizenType.IMPLEMENTED ? 1 : 0);
      if (implDiff !== 0) return implDiff;

      return a.id.localeCompare(b.id);
    });

    if (sorted[0]) rankById.set(sorted[0].id, 1);
    if (sorted[1]) rankById.set(sorted[1].id, 2);
    if (sorted[2]) rankById.set(sorted[2].id, 3);
  });

  return kaizens.map((k) => {
    const baseReward = getBaseKaizenReward(k, config);
    const pos = rankById.get(k.id) || null;
    const positionBonus = pos ? bonuses[pos] : 0;
    const positionLabel =
      pos === 1
        ? '1st Position'
        : pos === 2
          ? '2nd Position'
          : pos === 3
            ? '3rd Position'
            : k.status === KaizenStatus.ACCEPTED && k.evaluation
              ? 'Better luck next time!'
              : k.status === KaizenStatus.ACCEPTED
                ? 'Awaiting Scoring'
                : '—';

    return {
      ...k,
      baseReward,
      position: pos,
      positionLabel,
      positionBonus,
      totalReward: baseReward + positionBonus
    };
  });
}

export interface FacilityFinanceSummary {
  location: string;
  factory: string;
  label: string;
  shortLabel: string;
  totalSubmitted: number;
  pendingCount: number;
  rejectedCount: number;
  acceptedIdeasCount: number;
  acceptedImplCount: number;
  ideasBasePool: number;
  implBasePool: number;
  basePoolTotal: number;
  positionBonusTotal: number;
  grandTotalPayable: number;
  winners: RankedKaizen[];
  firstPlaceCount: number;
  secondPlaceCount: number;
  thirdPlaceCount: number;
}

export function computeFacilityFinanceSummaries(
  allRankedKaizens: RankedKaizen[],
  monthFilter: string = 'All',
  config: SystemConfig = DEFAULT_SYSTEM_CONFIG
): FacilityFinanceSummary[] {
  const facilities = getConfigAllFacilities(config);
  return facilities.map((fac) => {
    const items = allRankedKaizens.filter(
      (k) =>
        k.location === fac.location &&
        k.factory === fac.factory &&
        (monthFilter === 'All' || k.month === monthFilter)
    );

    const acceptedIdeasCount = items.filter(
      (k) => k.status === KaizenStatus.ACCEPTED && k.type === KaizenType.IDEA
    ).length;
    const acceptedImplCount = items.filter(
      (k) => k.status === KaizenStatus.ACCEPTED && k.type === KaizenType.IMPLEMENTED
    ).length;
    const pendingCount = items.filter((k) => k.status === KaizenStatus.PENDING).length;
    const rejectedCount = items.filter((k) => k.status === KaizenStatus.REJECTED).length;

    const ideasBasePool = acceptedIdeasCount * config.awards.acceptedIdeaBase;
    const implBasePool = acceptedImplCount * config.awards.acceptedImplementedBase;
    const basePoolTotal = ideasBasePool + implBasePool;

    const winners = items
      .filter((k) => k.position !== null)
      .sort((a, b) => {
        if (a.month !== b.month) return b.month.localeCompare(a.month);
        return (a.position || 99) - (b.position || 99);
      });

    const positionBonusTotal = winners.reduce((s, w) => s + w.positionBonus, 0);

    return {
      location: fac.location,
      factory: fac.factory,
      label: fac.label,
      shortLabel: fac.shortLabel,
      totalSubmitted: items.length,
      pendingCount,
      rejectedCount,
      acceptedIdeasCount,
      acceptedImplCount,
      ideasBasePool,
      implBasePool,
      basePoolTotal,
      positionBonusTotal,
      grandTotalPayable: basePoolTotal + positionBonusTotal,
      winners,
      firstPlaceCount: winners.filter((w) => w.position === 1).length,
      secondPlaceCount: winners.filter((w) => w.position === 2).length,
      thirdPlaceCount: winners.filter((w) => w.position === 3).length
    };
  });
}
