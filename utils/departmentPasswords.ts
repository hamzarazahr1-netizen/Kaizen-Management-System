import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import {
  DEFAULT_DEPARTMENT_PASSWORD,
  DepartmentPasswordRecord,
  Factory,
  Location,
  buildDepartmentAccountId
} from '../types';

const COLLECTION_NAME = 'departmentPasswords';

export async function fetchDepartmentPassword(
  location: Location,
  factory: Factory,
  department: string
): Promise<DepartmentPasswordRecord | null> {
  const safeFactory = location === Location.MIRPUR ? Factory.MASTER_MOLTY_FOAM : factory;
  const canonicalId = buildDepartmentAccountId(location, safeFactory, department);
  const candidateIds = [canonicalId];
  if (department.trim().toLowerCase() === 'uncover section') {
    const legacyId = buildDepartmentAccountId(location, safeFactory, 'Uncver Section');
    if (legacyId !== canonicalId) candidateIds.push(legacyId);
  }

  try {
    for (const id of candidateIds) {
      const snap = await getDoc(doc(db, COLLECTION_NAME, id));
      if (!snap.exists()) continue;
      const raw = snap.data() as Partial<DepartmentPasswordRecord>;
      if (!raw.password || typeof raw.password !== 'string') continue;
      return {
        id: canonicalId,
        location: (raw.location as Location) || location,
        factory: (raw.factory as Factory) || safeFactory,
        department,
        password: raw.password,
        isDefault: Boolean(raw.isDefault ?? raw.password === DEFAULT_DEPARTMENT_PASSWORD),
        updatedAt: raw.updatedAt || '',
        updatedBy: raw.updatedBy
      };
    }
    return null;
  } catch (err) {
    console.error('Failed to read department password:', err);
    return null;
  }
}

export async function saveDepartmentPassword(
  location: Location,
  factory: Factory,
  department: string,
  newPassword: string,
  updatedBy: string,
  isDefault: boolean = false
): Promise<DepartmentPasswordRecord> {
  const safeFactory = location === Location.MIRPUR ? Factory.MASTER_MOLTY_FOAM : factory;
  const cleanDept = department.trim().slice(0, 100);
  const cleanPassword = newPassword.trim().slice(0, 64);
  if (!cleanPassword) {
    throw new Error('Password cannot be empty.');
  }
  const id = buildDepartmentAccountId(location, safeFactory, cleanDept);
  const payload: DepartmentPasswordRecord = {
    id,
    location,
    factory: safeFactory,
    department: cleanDept,
    password: cleanPassword,
    isDefault,
    updatedAt: new Date().toISOString().slice(0, 40),
    updatedBy: updatedBy.trim().slice(0, 100) || 'Department User'
  };

  await setDoc(doc(db, COLLECTION_NAME, id), payload);
  return payload;
}

export async function resetDepartmentPasswordToDefault(
  location: Location,
  factory: Factory,
  department: string
): Promise<DepartmentPasswordRecord> {
  return saveDepartmentPassword(
    location,
    factory,
    department,
    DEFAULT_DEPARTMENT_PASSWORD,
    'Super Admin (Reset to Default)',
    true
  );
}
