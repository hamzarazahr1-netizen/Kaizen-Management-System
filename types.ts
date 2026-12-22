export enum Location {
  KARACHI = 'Karachi',
  LAHORE = 'Lahore',
  MIRPUR = 'Mirpur'
}

export const LOCATIONS: Location[] = [Location.KARACHI, Location.LAHORE, Location.MIRPUR];

export const LOCATION_CODES: Record<string, string> = {
  [Location.KARACHI]: 'K',
  [Location.LAHORE]: 'L',
  [Location.MIRPUR]: 'M'
};

export enum Factory {
  MASTER_LIFESTYLE = 'Master Lifestyle Pvt. Ltd.',
  MASTER_MOLTY_FOAM = 'Master Molty Foam'
}

export const FACTORIES: Factory[] = [Factory.MASTER_LIFESTYLE, Factory.MASTER_MOLTY_FOAM];

export const FACTORY_CODES: Record<string, string> = {
  [Factory.MASTER_LIFESTYLE]: 'LS',
  [Factory.MASTER_MOLTY_FOAM]: 'MF'
};

export const LOCATION_FACTORIES: Record<string, Factory[]> = {
  [Location.KARACHI]: [Factory.MASTER_LIFESTYLE, Factory.MASTER_MOLTY_FOAM],
  [Location.LAHORE]: [Factory.MASTER_LIFESTYLE, Factory.MASTER_MOLTY_FOAM],
  [Location.MIRPUR]: [Factory.MASTER_MOLTY_FOAM]
};

export interface FacilityUnit {
  location: string;
  factory: string;
  key: string;
  label: string;
  shortLabel: string;
}

export const ALL_FACILITIES: FacilityUnit[] = [
  {
    location: Location.KARACHI,
    factory: Factory.MASTER_LIFESTYLE,
    key: `${Location.KARACHI}::${Factory.MASTER_LIFESTYLE}`,
    label: 'Karachi · Master Lifestyle Pvt. Ltd.',
    shortLabel: 'KHI · Lifestyle'
  },
  {
    location: Location.KARACHI,
    factory: Factory.MASTER_MOLTY_FOAM,
    key: `${Location.KARACHI}::${Factory.MASTER_MOLTY_FOAM}`,
    label: 'Karachi · Master Molty Foam',
    shortLabel: 'KHI · Molty Foam'
  },
  {
    location: Location.LAHORE,
    factory: Factory.MASTER_LIFESTYLE,
    key: `${Location.LAHORE}::${Factory.MASTER_LIFESTYLE}`,
    label: 'Lahore · Master Lifestyle Pvt. Ltd.',
    shortLabel: 'LHR · Lifestyle'
  },
  {
    location: Location.LAHORE,
    factory: Factory.MASTER_MOLTY_FOAM,
    key: `${Location.LAHORE}::${Factory.MASTER_MOLTY_FOAM}`,
    label: 'Lahore · Master Molty Foam',
    shortLabel: 'LHR · Molty Foam'
  },
  {
    location: Location.MIRPUR,
    factory: Factory.MASTER_MOLTY_FOAM,
    key: `${Location.MIRPUR}::${Factory.MASTER_MOLTY_FOAM}`,
    label: 'Mirpur · Master Molty Foam',
    shortLabel: 'MPR · Molty Foam'
  }
];

export enum KaizenType {
  IDEA = 'Idea',
  IMPLEMENTED = 'Implemented'
}

export enum KaizenStatus {
  PENDING = 'Pending',
  ACCEPTED = 'Accepted',
  REJECTED = 'Rejected'
}

export type WorkforceType = 'Blue Collar' | 'White Collar';

export interface KaizenImpact {
  costSaving: boolean;
  productivity: boolean;
  quality: boolean;
  safety: boolean;
  delivery: boolean;
}

export type KaizenCriteriaScores = Record<string, 1 | 2 | 3>;

export interface KaizenEvaluation {
  scores: KaizenCriteriaScores;
  aggregateScore: number;
  percentage: number;
  evaluatedAt?: string;
}

export interface LocationConfig {
  name: string;
  code: string;
}

export interface FactoryConfig {
  name: string;
  shortName: string;
  code: string;
  locations: string[];
  departments: string[];
}

export interface AwardsConfig {
  firstPlaceBonus: number;
  secondPlaceBonus: number;
  thirdPlaceBonus: number;
  acceptedImplementedBase: number;
  acceptedIdeaBase: number;
}

export interface CriterionConfig {
  key: string;
  label: string;
  shortLabel: string;
  weightPct: number;
  description: string;
  guide: {
    1: string;
    2: string;
    3: string;
  };
}

export interface SystemConfig {
  locations: LocationConfig[];
  factories: FactoryConfig[];
  monthlyDeptTarget: number;
  awards: AwardsConfig;
  criteria: CriterionConfig[];
  updatedAt?: string;
  updatedBy?: string;
}

export interface Kaizen {
  id: string;
  location: string;
  factory: string;
  department: string;
  initiator: string;
  workforceType?: WorkforceType | '';
  submissionDate: string;
  presentationDate: string;
  type: KaizenType;
  status: KaizenStatus;
  problem: string;
  solution: string;
  challenges: string;
  impact: KaizenImpact;
  reward: number;
  feedback: string;
  month: string;
  beforeImg?: string;
  afterImg?: string;
  evaluation?: KaizenEvaluation;
}

export interface RankedKaizen extends Kaizen {
  baseReward: number;
  position: 1 | 2 | 3 | null;
  positionLabel: string;
  positionBonus: number;
  totalReward: number;
}

export type AppTab =
  | 'dashboard'
  | 'submit'
  | 'records'
  | 'analytics'
  | 'passwords'
  | 'settings'
  | 'examples'
  | 'suggestions'
  | 'guide';

export type SuggestionStatus = 'New' | 'Reviewed' | 'Implemented' | 'Dismissed';

export const SUGGESTION_AREAS = [
  'Dashboard & Charts',
  'Kaizen Submission Form / QR',
  'Records & Evaluation',
  'Reports / PDF / Excel / Snapshot',
  'Login & Passwords',
  'Data Correction / Wrong Entry',
  'Mobile Experience',
  'New Feature Idea / Other'
] as const;

export interface AppSuggestion {
  id: string;
  name: string;
  location: string;
  factory: string;
  department: string;
  areaOfImprovement: string;
  currentBehavior: string;
  suggestedBehavior: string;
  status: SuggestionStatus;
  adminNote?: string;
  submittedByRole: 'DEPARTMENT' | 'ADMIN';
  submittedAt: string;
}

export interface PublishedResultRecord {
  id: string;
  location: string;
  factory: string;
  month: string;
  published: boolean;
  publishedAt: string;
  publishedBy: string;
}

export interface PortalFilters {
  location: string;
  factory: string;
  dept: string;
  month: string;
}

export const buildPublishedResultId = (
  location: string,
  factory: string,
  month: string
): string => {
  const slug = (s: string) =>
    (s || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
  return `pub_${slug(location)}_${slug(factory)}_${slug(month)}`.slice(0, 128);
};

export const MONTHLY_DEPT_KAIZEN_TARGET = 2;

export const DEFAULT_DEPARTMENT_PASSWORD = '123';

export interface DepartmentPasswordRecord {
  id: string;
  location: string;
  factory: string;
  department: string;
  password: string;
  isDefault: boolean;
  updatedAt: string;
  updatedBy?: string;
}

export const buildDepartmentAccountId = (
  location: string,
  factory: string,
  department: string
): string => {
  const locSlug = (location || 'loc')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const facLower = (factory || '').trim().toLowerCase();
  const facSlug =
    facLower === Factory.MASTER_MOLTY_FOAM.toLowerCase()
      ? 'molty'
      : facLower === Factory.MASTER_LIFESTYLE.toLowerCase()
        ? 'lifestyle'
        : facLower.replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'factory';
  const secSlug = (department || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `${locSlug}_${facSlug}_${secSlug || 'section'}`.slice(0, 128);
};

export interface User {
  id: string;
  name: string;
  role: 'ADMIN' | 'DEPARTMENT';
  department: string;
  location: string; // 'ALL' or location name
  factory: string;  // 'ALL' or factory name
  mustChangePassword?: boolean;
  activePassword?: string;
}

export const isSuperAdmin = (user: User): boolean =>
  user.role === 'ADMIN' && user.location === 'ALL';

export const isLocationAdmin = (user: User): boolean =>
  user.role === 'ADMIN' && user.location !== 'ALL';

export const canDeleteKaizen = (user: User, kaizenLocation: string): boolean =>
  isSuperAdmin(user) || (isLocationAdmin(user) && user.location === kaizenLocation);

export const FURNITURE_DEPARTMENTS = [
  'Chair', 'Furniture', 'CHF', 'Polish', 'RM Store', 'Chair Store', 'FG Store',
  'Weldshop', 'Logistic', 'Maintenance', 'HSE', 'Admin', 'PPMC', 'Quality', 'Lean', 'Department'
];

export const MOLTY_FOAM_DEPARTMENTS = [
  'Foam Section',
  'Spring Section',
  'Rebound Section',
  'Uncover Section',
  'Accessories Section'
];

export function normalizeDepartmentName(department: string): string {
  const trimmed = (department || '').trim();
  const lower = trimmed.toLowerCase();
  if (lower === 'uncver section' || lower === 'uncver') {
    return 'Uncover Section';
  }
  return trimmed;
}

export const FACTORY_DEPARTMENTS: Record<string, string[]> = {
  [Factory.MASTER_LIFESTYLE]: FURNITURE_DEPARTMENTS,
  [Factory.MASTER_MOLTY_FOAM]: MOLTY_FOAM_DEPARTMENTS
};

export const SECTION_CODES: Record<string, string> = {
  'Chair': 'CH',
  'Furniture': 'FN',
  'CHF': 'CHF',
  'Polish': 'PL',
  'RM Store': 'RMS',
  'Chair Store': 'CHS',
  'FG Store': 'FGS',
  'Weldshop': 'WS',
  'Logistic': 'LG',
  'Maintenance': 'MT',
  'HSE': 'HSE',
  'Admin': 'AD',
  'PPMC': 'PP',
  'Quality': 'QL',
  'Lean': 'LN',
  'Department': 'DP',
  'Foam Section': 'FM',
  'Spring Section': 'SP',
  'Rebound Section': 'RB',
  'Uncover Section': 'UC',
  'Uncver Section': 'UC',
  'Accessories Section': 'AC'
};

export const DEPARTMENTS = FURNITURE_DEPARTMENTS;

export const getFactoriesForLocation = (location: string): string[] => {
  if (!location || location === 'All' || location === 'ALL') {
    return FACTORIES;
  }
  return LOCATION_FACTORIES[location] || FACTORIES;
};

export const getDepartmentsForFactory = (factory: string): string[] => {
  if (!factory || factory === 'All' || factory === 'ALL') {
    return [...FURNITURE_DEPARTMENTS, ...MOLTY_FOAM_DEPARTMENTS];
  }
  return FACTORY_DEPARTMENTS[factory] || FURNITURE_DEPARTMENTS;
};

export const getShortFactoryName = (factory: string): string => {
  if (factory === Factory.MASTER_MOLTY_FOAM) return 'Molty Foam';
  if (factory === Factory.MASTER_LIFESTYLE) return 'Master Lifestyle';
  return factory;
};

export const getSectionCode = (department: string): string => {
  if (SECTION_CODES[department]) return SECTION_CODES[department];
  return department.replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase() || 'GEN';
};

export const MONTHS = [
  'Jan 25', 'Feb 25', 'Mar 25', 'Apr 25', 'May 25', 'Jun 25',
  'Jul 25', 'Aug 25', 'Sep 25', 'Oct 25', 'Nov 25', 'Dec 25',
  'Jan 26', 'Feb 26', 'Mar 26', 'Apr 26', 'May 26', 'Jun 26',
  'Jul 26', 'Aug 26', 'Sep 26', 'Oct 26', 'Nov 26', 'Dec 26',
  'Jan 27', 'Feb 27', 'Mar 27', 'Apr 27', 'May 27', 'Jun 27',
  'Jul 27', 'Aug 27', 'Sep 27', 'Oct 27', 'Nov 27', 'Dec 27'
];

export function normalizeKaizenRecord(raw: Record<string, any>, docId: string): Kaizen {
  const department = normalizeDepartmentName(raw.department || '');

  let factory: string;
  if (raw.factory === Factory.MASTER_MOLTY_FOAM || raw.factory === 'Karachi Molty Foam Port Qasim') {
    factory = Factory.MASTER_MOLTY_FOAM;
  } else if (raw.factory === Factory.MASTER_LIFESTYLE || raw.factory === 'Karachi Furniture Factory') {
    factory = Factory.MASTER_LIFESTYLE;
  } else if (typeof raw.factory === 'string' && raw.factory.trim().length > 0) {
    factory = raw.factory.trim();
  } else {
    factory = MOLTY_FOAM_DEPARTMENTS.includes(department)
      ? Factory.MASTER_MOLTY_FOAM
      : Factory.MASTER_LIFESTYLE;
  }

  let location: string;
  if (raw.location === Location.LAHORE) {
    location = Location.LAHORE;
  } else if (raw.location === Location.MIRPUR) {
    location = Location.MIRPUR;
  } else if (typeof raw.location === 'string' && raw.location.trim().length > 0) {
    location = raw.location.trim();
  } else {
    location = Location.KARACHI;
  }

  const workforceType: WorkforceType | '' =
    raw.workforceType === 'Blue Collar' || raw.workforceType === 'White Collar'
      ? raw.workforceType
      : '';

  return {
    ...raw,
    id: docId,
    department,
    location,
    factory,
    workforceType
  } as Kaizen;
}
