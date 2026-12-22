import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import {
  AwardsConfig,
  CriterionConfig,
  FURNITURE_DEPARTMENTS,
  FacilityUnit,
  Factory,
  Location,
  MOLTY_FOAM_DEPARTMENTS,
  MONTHLY_DEPT_KAIZEN_TARGET,
  SystemConfig
} from '../types';

const CONFIG_STORAGE_KEY = 'mf_kaizen_system_config_v1';
const CONFIG_COLLECTION = 'settings';
const CONFIG_DOC_ID = 'systemConfig';

export const DEFAULT_AWARDS: AwardsConfig = {
  firstPlaceBonus: 1300,
  secondPlaceBonus: 700,
  thirdPlaceBonus: 500,
  acceptedImplementedBase: 200,
  acceptedIdeaBase: 50
};

export const DEFAULT_CRITERIA: CriterionConfig[] = [
  {
    key: 'problemIdentification',
    label: 'Problem Identification & Target Setting',
    shortLabel: 'Problem & Target',
    weightPct: 15,
    description: 'How clearly the problem was defined, and target setting according to SMART criteria',
    guide: {
      1: '1 = Not Defined',
      2: '2 = Vaguely defined',
      3: '3 = Clearly defined with data'
    }
  },
  {
    key: 'rootCauseAnalysis',
    label: 'Root Cause Analysis',
    shortLabel: 'Root Cause',
    weightPct: 20,
    description: 'Problem is clearly understood and root cause is identified using QC tools',
    guide: {
      1: '1 = Incorrect root cause identification',
      2: '2 = Root cause identified but no visualization using tools',
      3: '3 = Clear logical cause identified with tools usage'
    }
  },
  {
    key: 'creativityInnovation',
    label: 'Creativity / Innovation',
    shortLabel: 'Creativity',
    weightPct: 10,
    description: 'Uniqueness and simplicity of the idea',
    guide: {
      1: '1 = Common idea',
      2: '2 = Idea adapted from somewhere',
      3: '3 = Innovative / self developed'
    }
  },
  {
    key: 'impactOnResults',
    label: 'Impact on Results (Before vs. After)',
    shortLabel: 'Impact (Results)',
    weightPct: 25,
    description: 'Measurable KPI improvement',
    guide: {
      1: '1 = Low impact',
      2: '2 = 1 KPI measurable improvement',
      3: '3 = Multi KPI measurable improvements'
    }
  },
  {
    key: 'sustainability',
    label: 'Sustainability / Standardization',
    shortLabel: 'Sustainability',
    weightPct: 10,
    description: 'How well the change is standardized and sustained (updated SOP, visualized, training done)',
    guide: {
      1: '1 = Temporary fix',
      2: '2 = Kaizen implemented but documents not updated',
      3: '3 = Fully standardized with documents updated'
    }
  },
  {
    key: 'employeeInvolvement',
    label: 'Employee Involvement',
    shortLabel: 'Involvement',
    weightPct: 10,
    description: 'Involvement of operators & cross-functional teamwork',
    guide: {
      1: '1 = Only 1 department involvement',
      2: '2 = Department collaboration',
      3: '3 = Multi department collaboration'
    }
  },
  {
    key: 'abilityToYokoten',
    label: 'Ability to Yokoten',
    shortLabel: 'Yokoten',
    weightPct: 10,
    description: 'Possibility of kaizen to yokoten to other areas',
    guide: {
      1: '1 = Cannot yokoten',
      2: '2 = Yokoten essence',
      3: '3 = Possible yokoten'
    }
  }
];

export const DEFAULT_SYSTEM_CONFIG: SystemConfig = {
  locations: [
    { name: Location.KARACHI, code: 'K' },
    { name: Location.LAHORE, code: 'L' },
    { name: Location.MIRPUR, code: 'M' }
  ],
  factories: [
    {
      name: Factory.MASTER_LIFESTYLE,
      shortName: 'Lifestyle',
      code: 'LS',
      locations: [Location.KARACHI, Location.LAHORE],
      departments: [...FURNITURE_DEPARTMENTS]
    },
    {
      name: Factory.MASTER_MOLTY_FOAM,
      shortName: 'Molty Foam',
      code: 'MF',
      locations: [Location.KARACHI, Location.LAHORE, Location.MIRPUR],
      departments: [...MOLTY_FOAM_DEPARTMENTS]
    }
  ],
  monthlyDeptTarget: MONTHLY_DEPT_KAIZEN_TARGET,
  awards: { ...DEFAULT_AWARDS },
  criteria: DEFAULT_CRITERIA.map((c) => ({ ...c, guide: { ...c.guide } }))
};

export function sanitizeSystemConfig(raw?: Partial<SystemConfig> | null): SystemConfig {
  if (!raw || typeof raw !== 'object') {
    return DEFAULT_SYSTEM_CONFIG;
  }

  const locations =
    Array.isArray(raw.locations) && raw.locations.length > 0
      ? raw.locations
          .filter((l) => l && typeof l.name === 'string' && l.name.trim())
          .map((l) => ({
            name: l.name.trim().slice(0, 100),
            code: (l.code || l.name.slice(0, 1)).trim().toUpperCase().slice(0, 4) || 'X'
          }))
      : DEFAULT_SYSTEM_CONFIG.locations;

  const factories =
    Array.isArray(raw.factories) && raw.factories.length > 0
      ? raw.factories
          .filter((f) => f && typeof f.name === 'string' && f.name.trim())
          .map((f) => ({
            name: f.name.trim().slice(0, 100),
            shortName: (f.shortName || f.name).trim().slice(0, 40),
            code: (f.code || f.name.slice(0, 2)).trim().toUpperCase().slice(0, 4) || 'FX',
            locations: Array.isArray(f.locations)
              ? f.locations.filter((loc) => typeof loc === 'string' && loc.trim()).map((loc) => loc.trim())
              : [],
            departments: Array.isArray(f.departments)
              ? Array.from(
                  new Set(
                    f.departments
                      .filter((d) => typeof d === 'string' && d.trim())
                      .map((d) => d.trim().slice(0, 100))
                  )
                )
              : []
          }))
      : DEFAULT_SYSTEM_CONFIG.factories;

  const monthlyDeptTarget =
    typeof raw.monthlyDeptTarget === 'number' &&
    Number.isFinite(raw.monthlyDeptTarget) &&
    raw.monthlyDeptTarget >= 1 &&
    raw.monthlyDeptTarget <= 100
      ? Math.round(raw.monthlyDeptTarget)
      : DEFAULT_SYSTEM_CONFIG.monthlyDeptTarget;

  const numOr = (val: unknown, fallback: number): number =>
    typeof val === 'number' && Number.isFinite(val) && val >= 0 ? Math.round(val) : fallback;

  const awards: AwardsConfig = {
    firstPlaceBonus: numOr(raw.awards?.firstPlaceBonus, DEFAULT_AWARDS.firstPlaceBonus),
    secondPlaceBonus: numOr(raw.awards?.secondPlaceBonus, DEFAULT_AWARDS.secondPlaceBonus),
    thirdPlaceBonus: numOr(raw.awards?.thirdPlaceBonus, DEFAULT_AWARDS.thirdPlaceBonus),
    acceptedImplementedBase: numOr(
      raw.awards?.acceptedImplementedBase,
      DEFAULT_AWARDS.acceptedImplementedBase
    ),
    acceptedIdeaBase: numOr(raw.awards?.acceptedIdeaBase, DEFAULT_AWARDS.acceptedIdeaBase)
  };

  const criteria =
    Array.isArray(raw.criteria) && raw.criteria.length > 0
      ? raw.criteria
          .filter((c) => c && typeof c.key === 'string' && c.key.trim() && typeof c.label === 'string' && c.label.trim())
          .map((c) => ({
            key: c.key.trim().replace(/[^a-zA-Z0-9_]/g, '').slice(0, 60) || 'criterion',
            label: c.label.trim().slice(0, 120),
            shortLabel: (c.shortLabel || c.label.slice(0, 16)).trim().slice(0, 32),
            weightPct:
              typeof c.weightPct === 'number' && Number.isFinite(c.weightPct) && c.weightPct >= 0 && c.weightPct <= 100
                ? Math.round(c.weightPct * 100) / 100
                : 0,
            description: String(c.description || '').trim().slice(0, 300),
            guide: {
              1: String(c.guide?.[1] || '1 = Low / Needs improvement').trim().slice(0, 200),
              2: String(c.guide?.[2] || '2 = Meets expectations').trim().slice(0, 200),
              3: String(c.guide?.[3] || '3 = Exceeds expectations').trim().slice(0, 200)
            }
          }))
      : DEFAULT_SYSTEM_CONFIG.criteria;

  return {
    locations,
    factories,
    monthlyDeptTarget,
    awards,
    criteria,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
    updatedBy: typeof raw.updatedBy === 'string' ? raw.updatedBy : undefined
  };
}

export function loadCachedSystemConfig(): SystemConfig {
  try {
    const raw = window.localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_SYSTEM_CONFIG;
    return sanitizeSystemConfig(JSON.parse(raw) as Partial<SystemConfig>);
  } catch {
    return DEFAULT_SYSTEM_CONFIG;
  }
}

export function cacheSystemConfig(config: SystemConfig): void {
  try {
    window.localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota / iframe restrictions
  }
}

export async function fetchSystemConfig(): Promise<SystemConfig> {
  try {
    const snap = await getDoc(doc(db, CONFIG_COLLECTION, CONFIG_DOC_ID));
    if (snap.exists()) {
      const cfg = sanitizeSystemConfig(snap.data() as Partial<SystemConfig>);
      cacheSystemConfig(cfg);
      return cfg;
    }
  } catch {
    // Return cached/default config if offline
  }
  return loadCachedSystemConfig();
}

export function subscribeSystemConfig(
  onChange: (config: SystemConfig) => void
): () => void {
  return onSnapshot(
    doc(db, CONFIG_COLLECTION, CONFIG_DOC_ID),
    (snap) => {
      if (snap.exists()) {
        const cfg = sanitizeSystemConfig(snap.data() as Partial<SystemConfig>);
        cacheSystemConfig(cfg);
        onChange(cfg);
      } else {
        onChange(DEFAULT_SYSTEM_CONFIG);
      }
    },
    (err) => {
      console.error('System config subscription error:', err);
    }
  );
}

export async function saveSystemConfig(
  config: SystemConfig,
  updatedBy: string
): Promise<SystemConfig> {
  const sanitized = sanitizeSystemConfig({
    ...config,
    updatedAt: new Date().toISOString().slice(0, 40),
    updatedBy: updatedBy.trim().slice(0, 100) || 'Super Admin'
  });

  await setDoc(doc(db, CONFIG_COLLECTION, CONFIG_DOC_ID), sanitized);
  cacheSystemConfig(sanitized);
  return sanitized;
}

// ---------- Dynamic Helpers Using SystemConfig ----------

export function getConfigLocations(config: SystemConfig): string[] {
  return config.locations.map((l) => l.name);
}

export function getConfigLocationCode(location: string, config: SystemConfig): string {
  const found = config.locations.find((l) => l.name === location);
  if (found?.code) return found.code;
  return (location || 'X').slice(0, 1).toUpperCase();
}

export function getConfigFactoryCode(factory: string, config: SystemConfig): string {
  const found = config.factories.find((f) => f.name === factory);
  if (found?.code) return found.code;
  return (factory || 'FX').replace(/[^a-zA-Z0-9]/g, '').slice(0, 2).toUpperCase() || 'FX';
}

export function getConfigShortFactoryName(factory: string, config: SystemConfig): string {
  const found = config.factories.find((f) => f.name === factory);
  return found?.shortName || factory;
}

export function getConfigFactoriesForLocation(
  location: string,
  config: SystemConfig
): string[] {
  if (!location || location === 'All' || location === 'ALL') {
    return config.factories.map((f) => f.name);
  }
  return config.factories
    .filter((f) => f.locations.includes(location))
    .map((f) => f.name);
}

export function getConfigDepartmentsForFactory(
  factory: string,
  config: SystemConfig
): string[] {
  if (!factory || factory === 'All' || factory === 'ALL') {
    const all = new Set<string>();
    config.factories.forEach((f) => f.departments.forEach((d) => all.add(d)));
    return Array.from(all);
  }
  const found = config.factories.find((f) => f.name === factory);
  return found ? found.departments : [];
}

export function getConfigAllFacilities(config: SystemConfig): FacilityUnit[] {
  const units: FacilityUnit[] = [];
  config.locations.forEach((loc) => {
    config.factories
      .filter((f) => f.locations.includes(loc.name))
      .forEach((fac) => {
        const shortLoc = loc.name.length > 4 ? loc.name.slice(0, 3).toUpperCase() : loc.name.toUpperCase();
        units.push({
          location: loc.name,
          factory: fac.name,
          key: `${loc.name}::${fac.name}`,
          label: `${loc.name} · ${fac.name}`,
          shortLabel: `${shortLoc === 'KAR' ? 'KHI' : shortLoc === 'LAH' ? 'LHR' : shortLoc === 'MIR' ? 'MPR' : shortLoc} · ${fac.shortName}`
        });
      });
  });
  return units;
}

export function getConfigTotalSectionPortals(config: SystemConfig): number {
  return getConfigAllFacilities(config).reduce(
    (sum, fac) => sum + getConfigDepartmentsForFactory(fac.factory, config).length,
    0
  );
}

export function createCriterionSlug(label: string, existingKeys: string[]): string {
  const base =
    label
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40) || 'criterion';
  let candidate = base;
  let counter = 2;
  while (existingKeys.includes(candidate)) {
    candidate = `${base}_${counter}`;
    counter += 1;
  }
  return candidate;
}
