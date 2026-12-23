import React, { useState, useEffect, useMemo } from 'react';
import {
  collection,
  query,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  writeBatch,
  doc,
  orderBy,
  serverTimestamp,
  setDoc,
  deleteField,
  limit
} from 'firebase/firestore';
import {
  LogOut,
  LayoutDashboard,
  PlusCircle,
  FileText,
  BarChart3,
  KeyRound,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  CheckCircle2,
  BookOpen,
  FileDown,
  Settings,
  Lightbulb,
  MessageSquarePlus
} from 'lucide-react';
import { db } from './firebase';
import {
  User,
  Kaizen,
  KaizenStatus,
  Location,
  AppTab,
  AppSuggestion,
  SuggestionStatus,
  PublishedResultRecord,
  PortalFilters,
  buildPublishedResultId,
  DepartmentPasswordRecord,
  SystemConfig,
  WorkforceType,
  canDeleteKaizen,
  isSuperAdmin,
  isLocationAdmin,
  normalizeKaizenRecord
} from './types';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import KaizenForm from './components/KaizenForm';
import Records from './components/Records';
import AdminGlobalAnalytics from './components/AdminGlobalAnalytics';
import QuickSubmitPortal from './components/QuickSubmitPortal';
import ChangePasswordModal from './components/ChangePasswordModal';
import SuperAdminPasswords from './components/SuperAdminPasswords';
import SuperAdminSettings from './components/SuperAdminSettings';
import KaizenExamplesView from './components/KaizenExamplesView';
import SuggestionBoxView from './components/SuggestionBoxView';
import UserGuideView from './components/UserGuideView';
import PWAInstallButton from './components/PWAInstallButton';
import OfflineIndicator from './components/OfflineIndicator';
import { downloadBilingualUserGuidePdf } from './utils/userGuidePdf';
import { enrichKaizensWithRankings } from './utils/kaizenScoring';
import {
  DEFAULT_SYSTEM_CONFIG,
  getConfigFactoriesForLocation,
  getConfigTotalSectionPortals,
  loadCachedSystemConfig,
  subscribeSystemConfig
} from './utils/systemConfig';
import {
  parseQuickSubmitFromUrl,
  ParsedQuickSubmitTarget,
  fetchCloudPortalSettings,
  normalizeBaseUrl
} from './utils/qrPdf';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function stripUndefined<T extends Record<string, any>>(obj: T): Record<string, any> {
  const clean: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) clean[k] = v;
  }
  return clean;
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  declare props: ErrorBoundaryProps;
  declare state: ErrorBoundaryState;

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'An unexpected application error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8 text-center shadow-sm">
            <h1 className="text-lg font-extrabold text-slate-900">Connection or Data Error</h1>
            <p className="text-xs text-slate-500 mt-2 break-words">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-6 px-5 py-2.5 bg-slate-900 hover:bg-blue-800 text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors"
            >
              Reload Portal
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const AppContent: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [systemConfig, setSystemConfig] = useState<SystemConfig>(() => loadCachedSystemConfig());
  const [kaizens, setKaizens] = useState<Kaizen[]>([]);
  const [suggestions, setSuggestions] = useState<AppSuggestion[]>([]);
  const [publishedResults, setPublishedResults] = useState<PublishedResultRecord[]>([]);
  const [passwordRecords, setPasswordRecords] = useState<DepartmentPasswordRecord[]>([]);
  const [portalFilters, setPortalFilters] = useState<PortalFilters>({
    location: 'All',
    factory: 'All',
    dept: 'All',
    month: 'All'
  });
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [isSyncing, setIsSyncing] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [showVoluntaryPasswordModal, setShowVoluntaryPasswordModal] = useState(false);
  const [passwordToast, setPasswordToast] = useState('');
  const [isDownloadingGuide, setIsDownloadingGuide] = useState(false);
  const [qrTarget, setQrTarget] = useState<ParsedQuickSubmitTarget | null>(() =>
    parseQuickSubmitFromUrl()
  );

  // Permanent QR code optional redirect check
  useEffect(() => {
    if (!qrTarget?.isQuickSubmit) return;
    let active = true;
    fetchCloudPortalSettings().then((settings) => {
      if (!active) return;
      const targetBase = settings.liveTargetUrl ? normalizeBaseUrl(settings.liveTargetUrl) : '';
      const currentOrigin = normalizeBaseUrl(window.location.origin);
      if (targetBase && targetBase !== currentOrigin && /^https?:\/\//i.test(targetBase)) {
        window.location.replace(`${targetBase}/${window.location.search || '?q=1'}`);
      }
    });
    return () => {
      active = false;
    };
  }, [qrTarget?.isQuickSubmit]);

  // Live System Configuration subscription (always active for Login, QR & Portals)
  useEffect(() => {
    const unsubscribe = subscribeSystemConfig((cfg) => {
      setSystemConfig(cfg || DEFAULT_SYSTEM_CONFIG);
    });
    return () => unsubscribe();
  }, []);

  // Preload live Kaizens immediately on app mount so login shows data instantly
  // (Skipped only for anonymous QR quick-submit visitors to keep QR scan instant)
  const shouldLoadKaizens = Boolean(currentUser) || !qrTarget?.isQuickSubmit;
  useEffect(() => {
    if (!shouldLoadKaizens) {
      setIsSyncing(false);
      return;
    }

    const q = query(collection(db, 'kaizens'), orderBy('submissionDate', 'desc'));

    setIsSyncing(true);
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map((docSnap) =>
          normalizeKaizenRecord(docSnap.data(), docSnap.id)
        );
        setKaizens(data);
        setIsSyncing(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'kaizens');
        setIsSyncing(false);
      }
    );

    return () => unsubscribe();
  }, [shouldLoadKaizens]);

  // Live Department Passwords subscription — strictly Super Admin ONLY
  useEffect(() => {
    if (!currentUser || !isSuperAdmin(currentUser)) {
      setPasswordRecords([]);
      return;
    }

    const unsubscribe = onSnapshot(
      collection(db, 'departmentPasswords'),
      (snapshot) => {
        const records: DepartmentPasswordRecord[] = snapshot.docs.map((d) => {
          const raw = d.data() as Partial<DepartmentPasswordRecord>;
          return {
            id: d.id,
            location: (raw.location as Location) || Location.KARACHI,
            factory: raw.factory!,
            department: raw.department || '',
            password: raw.password || '123',
            isDefault: Boolean(raw.isDefault ?? raw.password === '123'),
            updatedAt: raw.updatedAt || '',
            updatedBy: raw.updatedBy
          };
        });
        setPasswordRecords(records);
      },
      (error) => {
        console.error('Failed to sync department passwords:', error);
      }
    );

    return () => unsubscribe();
  }, [currentUser]);

  // Live Suggestions Box subscription for all logged-in portals
  useEffect(() => {
    if (!currentUser) {
      setSuggestions([]);
      return;
    }

    const q = query(collection(db, 'suggestions'), orderBy('submittedAt', 'desc'));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list: AppSuggestion[] = snapshot.docs.map((d) => {
          const raw = d.data() as Partial<AppSuggestion>;
          return {
            id: d.id,
            name: raw.name || '',
            location: raw.location || '',
            factory: raw.factory || '',
            department: raw.department || '',
            areaOfImprovement: raw.areaOfImprovement || 'New Feature Idea / Other',
            currentBehavior: raw.currentBehavior || '',
            suggestedBehavior: raw.suggestedBehavior || '',
            status: (raw.status as SuggestionStatus) || 'New',
            adminNote: raw.adminNote || '',
            submittedByRole: raw.submittedByRole === 'ADMIN' ? 'ADMIN' : 'DEPARTMENT',
            submittedAt: raw.submittedAt || ''
          };
        });
        setSuggestions(list);
      },
      (error) => {
        console.error('Failed to sync suggestions:', error);
      }
    );

    return () => unsubscribe();
  }, [currentUser]);

  const submitSuggestion = async (
    payload: Omit<AppSuggestion, 'id' | 'status' | 'submittedAt'>
  ) => {
    const id = `SG_${Date.now()}_${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    const docData = {
      id,
      name: payload.name.trim().slice(0, 100),
      location: payload.location.trim().slice(0, 100),
      factory: payload.factory.trim().slice(0, 100),
      department: payload.department.trim().slice(0, 100),
      areaOfImprovement: payload.areaOfImprovement.trim().slice(0, 120),
      currentBehavior: payload.currentBehavior.trim().slice(0, 3000),
      suggestedBehavior: payload.suggestedBehavior.trim().slice(0, 3000),
      status: 'New' as SuggestionStatus,
      adminNote: '',
      submittedByRole: payload.submittedByRole,
      submittedAt: new Date().toISOString(),
      createdAt: serverTimestamp()
    };
    await setDoc(doc(db, 'suggestions', id), docData);
  };

  const updateSuggestion = async (
    id: string,
    status: SuggestionStatus,
    adminNote: string
  ) => {
    if (!currentUser || !isSuperAdmin(currentUser)) return;
    const existing = suggestions.find((s) => s.id === id);
    if (!existing) return;
    await setDoc(
      doc(db, 'suggestions', id),
      {
        id,
        name: existing.name.slice(0, 100),
        location: existing.location.slice(0, 100),
        factory: existing.factory.slice(0, 100),
        department: existing.department.slice(0, 100),
        areaOfImprovement: existing.areaOfImprovement.slice(0, 120),
        currentBehavior: existing.currentBehavior.slice(0, 3000),
        suggestedBehavior: existing.suggestedBehavior.slice(0, 3000),
        status,
        adminNote: adminNote.trim().slice(0, 1000),
        submittedByRole: existing.submittedByRole,
        submittedAt: existing.submittedAt,
        updatedAt: serverTimestamp()
      }
    );
  };

  const deleteSuggestion = async (id: string) => {
    if (!currentUser || !isSuperAdmin(currentUser)) return;
    await deleteDoc(doc(db, 'suggestions', id));
  };

  // Live Published Month-End Results subscription
  useEffect(() => {
    if (!currentUser) {
      setPublishedResults([]);
      return;
    }

    let cancelled = false;
    let unsubscribe: (() => void) | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let retryAttempt = 0;
    const retryDelaysMs = [1500, 3000, 5000];

    const subscribe = () => {
      if (cancelled) return;
      const q = query(collection(db, 'publishedResults'), limit(500));
      unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          retryAttempt = 0;
          const list: PublishedResultRecord[] = snapshot.docs.map((d) => {
            const raw = d.data() as Partial<PublishedResultRecord>;
            return {
              id: d.id,
              location: raw.location || '',
              factory: raw.factory || '',
              month: raw.month || '',
              published: Boolean(raw.published),
              publishedAt: raw.publishedAt || '',
              publishedBy: raw.publishedBy || ''
            };
          });
          setPublishedResults(list);
        },
        (error) => {
          if (unsubscribe) {
            unsubscribe();
            unsubscribe = null;
          }
          if (
            !cancelled &&
            error?.code === 'permission-denied' &&
            retryAttempt < retryDelaysMs.length
          ) {
            const delay = retryDelaysMs[retryAttempt++];
            retryTimer = setTimeout(subscribe, delay);
            return;
          }
          console.error('Failed to sync publishedResults:', error);
        }
      );
    };

    subscribe();

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      if (unsubscribe) unsubscribe();
    };
  }, [currentUser]);

  const togglePublishResult = async (
    location: string,
    factory: string,
    month: string,
    published: boolean
  ) => {
    if (!currentUser) return;
    const allowed =
      isSuperAdmin(currentUser) ||
      (isLocationAdmin(currentUser) && currentUser.location === location);
    if (!allowed || !location || !factory || !month || month === 'All') return;

    const id = buildPublishedResultId(location, factory, month);
    await setDoc(doc(db, 'publishedResults', id), {
      id,
      location: location.trim().slice(0, 100),
      factory: factory.trim().slice(0, 100),
      month: month.trim().slice(0, 30),
      published,
      publishedAt: new Date().toISOString(),
      publishedBy: String(currentUser.name || currentUser.department || 'Admin').slice(0, 100),
      updatedAt: serverTimestamp()
    });
  };

  const saveKaizenToFirestore = async (newKaizen: Kaizen) => {
    setIsSyncing(true);
    try {
      const kaizensRef = collection(db, 'kaizens');
      const payload = stripUndefined({
        ...newKaizen,
        createdAt: serverTimestamp()
      });
      if (newKaizen.id) {
        await setDoc(doc(db, 'kaizens', newKaizen.id), payload);
      } else {
        await addDoc(kaizensRef, payload);
      }
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, 'kaizens');
    } finally {
      setIsSyncing(false);
    }
  };

  const addKaizen = async (newKaizen: Kaizen) => {
    await saveKaizenToFirestore(newKaizen);
    setActiveTab('records');
  };

  const updateKaizen = async (updatedKaizen: Kaizen) => {
    setIsSyncing(true);
    try {
      const kaizenRef = doc(db, 'kaizens', updatedKaizen.id);
      const safeStatus =
        updatedKaizen.status === KaizenStatus.ACCEPTED ||
        updatedKaizen.status === KaizenStatus.REJECTED ||
        updatedKaizen.status === KaizenStatus.PENDING
          ? updatedKaizen.status
          : KaizenStatus.PENDING;

      const safeType =
        updatedKaizen.type === 'Idea' || updatedKaizen.type === 'Implemented'
          ? updatedKaizen.type
          : 'Implemented';

      const safeLocation = String(updatedKaizen.location || 'Karachi').trim().slice(0, 100) || 'Karachi';
      const safeFactory = String(updatedKaizen.factory || 'Master Lifestyle Pvt. Ltd.').trim().slice(0, 100) || 'Master Lifestyle Pvt. Ltd.';
      const safeWorkforceType: WorkforceType | '' =
        updatedKaizen.workforceType === 'Blue Collar' || updatedKaizen.workforceType === 'White Collar'
          ? updatedKaizen.workforceType
          : '';

      const cleanPayload: Record<string, any> = {
        id: String(updatedKaizen.id).slice(0, 128),
        location: safeLocation,
        factory: safeFactory,
        department: String(updatedKaizen.department || '').trim().slice(0, 100),
        initiator: String(updatedKaizen.initiator || '').trim().slice(0, 100),
        workforceType: safeWorkforceType,
        submissionDate: String(updatedKaizen.submissionDate || new Date().toLocaleDateString()).slice(0, 40),
        presentationDate: String(updatedKaizen.presentationDate || '').slice(0, 40),
        month: String(updatedKaizen.month || '').slice(0, 30),
        type: safeType,
        status: safeStatus,
        problem: String(updatedKaizen.problem || '').trim().slice(0, 10000),
        solution: String(updatedKaizen.solution || '').trim().slice(0, 10000),
        challenges: String(updatedKaizen.challenges || '').trim().slice(0, 5000),
        feedback: String(updatedKaizen.feedback || '').trim().slice(0, 5000),
        impact: {
          costSaving: Boolean(updatedKaizen.impact?.costSaving),
          productivity: Boolean(updatedKaizen.impact?.productivity),
          quality: Boolean(updatedKaizen.impact?.quality),
          safety: Boolean(updatedKaizen.impact?.safety),
          delivery: Boolean(updatedKaizen.impact?.delivery)
        },
        reward:
          typeof updatedKaizen.reward === 'number' && Number.isFinite(updatedKaizen.reward) && updatedKaizen.reward >= 0
            ? updatedKaizen.reward
            : 0,
        beforeImg: typeof updatedKaizen.beforeImg === 'string' ? updatedKaizen.beforeImg.slice(0, 900000) : '',
        afterImg: typeof updatedKaizen.afterImg === 'string' ? updatedKaizen.afterImg.slice(0, 900000) : '',
        updatedAt: serverTimestamp()
      };

      // Guard combined base64 payload under Firestore 1 MiB document cap
      const estimatedBytes =
        cleanPayload.beforeImg.length +
        cleanPayload.afterImg.length +
        cleanPayload.problem.length +
        cleanPayload.solution.length +
        cleanPayload.challenges.length +
        cleanPayload.feedback.length +
        4096;
      if (estimatedBytes > 980000) {
        throw new Error(
          'Combined Before and After photos are too large to save in one record. Please replace one photo with a smaller image or remove it.'
        );
      }

      if (safeStatus === KaizenStatus.REJECTED) {
        cleanPayload.evaluation = deleteField();
      } else if (
        updatedKaizen.evaluation &&
        updatedKaizen.evaluation.scores &&
        typeof updatedKaizen.evaluation.aggregateScore === 'number' &&
        updatedKaizen.evaluation.aggregateScore >= 1 &&
        updatedKaizen.evaluation.aggregateScore <= 3 &&
        typeof updatedKaizen.evaluation.percentage === 'number' &&
        updatedKaizen.evaluation.percentage >= 0 &&
        updatedKaizen.evaluation.percentage <= 100
      ) {
        const cleanScores: Record<string, 1 | 2 | 3> = {};
        Object.entries(updatedKaizen.evaluation.scores).slice(0, 25).forEach(([k, v]) => {
          const safeKey = String(k).replace(/[^a-zA-Z0-9_]/g, '').slice(0, 60);
          if (safeKey && (v === 1 || v === 2 || v === 3)) {
            cleanScores[safeKey] = v;
          }
        });
        if (Object.keys(cleanScores).length > 0) {
          cleanPayload.evaluation = {
            scores: cleanScores,
            aggregateScore: updatedKaizen.evaluation.aggregateScore,
            percentage: updatedKaizen.evaluation.percentage,
            evaluatedAt: String(updatedKaizen.evaluation.evaluatedAt || new Date().toISOString()).slice(0, 40)
          };
        }
      }

      await updateDoc(kaizenRef, stripUndefined(cleanPayload));
    } catch (e) {
      if (e instanceof Error && e.message.includes('too large')) {
        throw e;
      }
      handleFirestoreError(e, OperationType.UPDATE, `kaizens/${updatedKaizen.id}`);
    } finally {
      setIsSyncing(false);
    }
  };

  const deleteKaizen = async (kaizenId: string) => {
    if (!currentUser) return;
    const target = kaizens.find((k) => k.id === kaizenId);
    if (!target || !canDeleteKaizen(currentUser, target.location)) return;
    setIsSyncing(true);
    try {
      await deleteDoc(doc(db, 'kaizens', kaizenId));
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, `kaizens/${kaizenId}`);
    } finally {
      setIsSyncing(false);
    }
  };

  const deleteAllKaizens = async (): Promise<number> => {
    if (!currentUser || !isSuperAdmin(currentUser)) return 0;
    setIsSyncing(true);
    try {
      const snap = await getDocs(collection(db, 'kaizens'));
      const docs = snap.docs;
      const CHUNK_SIZE = 400;
      for (let i = 0; i < docs.length; i += CHUNK_SIZE) {
        const batch = writeBatch(db);
        docs.slice(i, i + CHUNK_SIZE).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
      return docs.length;
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, 'kaizens/*');
      return 0;
    } finally {
      setIsSyncing(false);
    }
  };

  const handleExitQrMode = () => {
    setQrTarget(null);
    if (window.location.search) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  const handleLogin = (user: User) => {
    handleExitQrMode();
    setCurrentUser(user);
    setPortalFilters({
      location: isSuperAdmin(user) ? 'All' : String(user.location),
      factory: user.role === 'ADMIN' ? 'All' : String(user.factory),
      dept: user.role === 'ADMIN' ? 'All' : user.department,
      month: 'All'
    });
    setActiveTab('dashboard');
    setMobileSidebarOpen(false);
    setShowVoluntaryPasswordModal(false);
    setPasswordToast('');
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setShowVoluntaryPasswordModal(false);
    setMobileSidebarOpen(false);
    setPasswordToast('');
  };

  const handlePasswordUpdated = (newPassword: string) => {
    setCurrentUser((prev) =>
      prev ? { ...prev, mustChangePassword: false, activePassword: newPassword } : prev
    );
    setShowVoluntaryPasswordModal(false);
    setPasswordToast(
      'Your unique department password has been saved. Section Heads: please share this password with your team to access the dashboard, submit Kaizens, and view progress & awards.'
    );
    setTimeout(() => setPasswordToast(''), 9000);
  };

  const handleSelectTab = (tab: AppTab) => {
    setActiveTab(tab);
    setMobileSidebarOpen(false);
  };

  const handleDownloadGuidePdf = async () => {
    if (isDownloadingGuide) return;
    setIsDownloadingGuide(true);
    try {
      await downloadBilingualUserGuidePdf();
    } finally {
      setIsDownloadingGuide(false);
    }
  };

  const totalSectionPortals = useMemo(
    () => getConfigTotalSectionPortals(systemConfig),
    [systemConfig]
  );

  // Compute rankings ONCE across the app for fast login & tab switches
  const allRankedKaizens = useMemo(
    () => enrichKaizensWithRankings(kaizens, systemConfig),
    [kaizens, systemConfig]
  );

  const publishedKeysSet = useMemo(() => {
    const set = new Set<string>();
    publishedResults.forEach((r) => {
      if (r.published) {
        set.add(buildPublishedResultId(r.location, r.factory, r.month));
      }
    });
    return set;
  }, [publishedResults]);

  const scopedKaizens = useMemo(() => {
    if (!currentUser) return [];
    if (isLocationAdmin(currentUser)) {
      return allRankedKaizens.filter((k) => k.location === currentUser.location);
    }
    if (currentUser.role === 'DEPARTMENT') {
      // Mask confidential evaluation scores ALWAYS, and hide 1st/2nd/3rd positions & bonuses until published
      return allRankedKaizens.map((k) => {
        const isPub = publishedKeysSet.has(buildPublishedResultId(k.location, k.factory, k.month));
        const { evaluation: _hiddenEval, ...withoutEval } = k;
        if (isPub) {
          return withoutEval;
        }
        return {
          ...withoutEval,
          position: null,
          positionLabel: 'Pending Announcement',
          positionBonus: 0,
          totalReward: k.baseReward
        };
      });
    }
    return allRankedKaizens;
  }, [allRankedKaizens, currentUser, publishedKeysSet]);

  const pendingBadgeCount = useMemo(() => {
    if (!currentUser) return 0;
    if (currentUser.role === 'DEPARTMENT') {
      return scopedKaizens.filter(
        (k) =>
          k.location === currentUser.location &&
          k.factory === currentUser.factory &&
          k.department === currentUser.department &&
          k.status === KaizenStatus.PENDING
      ).length;
    }
    return scopedKaizens.filter((k) => k.status === KaizenStatus.PENDING).length;
  }, [scopedKaizens, currentUser]);

  const customPasswordsCount = useMemo(
    () => passwordRecords.filter((r) => !r.isDefault && r.password !== '123').length,
    [passwordRecords]
  );

  const newSuggestionsCount = useMemo(
    () => suggestions.filter((s) => s.status === 'New').length,
    [suggestions]
  );

  if (!currentUser && qrTarget?.isQuickSubmit) {
    return (
      <QuickSubmitPortal
        initialLocation={qrTarget.location}
        initialFactory={qrTarget.factory}
        initialDepartment={qrTarget.department}
        systemConfig={systemConfig}
        onSubmit={saveKaizenToFirestore}
        onGoToLogin={handleExitQrMode}
      />
    );
  }

  if (!currentUser) {
    return <Login onLogin={handleLogin} systemConfig={systemConfig} />;
  }

  const userIsSuperAdmin = isSuperAdmin(currentUser);
  const userIsLocationAdmin = isLocationAdmin(currentUser);
  const locationFactoriesLabel =
    userIsLocationAdmin && currentUser.location !== 'ALL'
      ? getConfigFactoriesForLocation(currentUser.location, systemConfig).join(' & ')
      : '';

  const navItems: Array<{
    id: AppTab;
    label: string;
    icon: React.FC<{ className?: string }>;
    visible: boolean;
    badge?: string;
    badgeTone?: 'amber' | 'emerald';
  }> = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
      visible: true
    },
    {
      id: 'submit',
      label: 'Submit Kaizen',
      icon: PlusCircle,
      visible: currentUser.role === 'DEPARTMENT'
    },
    {
      id: 'records',
      label: 'Records Management',
      icon: FileText,
      visible: true,
      badge: pendingBadgeCount > 0 ? String(pendingBadgeCount) : undefined,
      badgeTone: 'amber'
    },
    {
      id: 'analytics',
      label: 'Finance & Analytics',
      icon: BarChart3,
      visible: currentUser.role === 'ADMIN'
    },
    {
      id: 'passwords',
      label: 'Password List',
      icon: KeyRound,
      visible: userIsSuperAdmin,
      badge: `${customPasswordsCount}/${totalSectionPortals}`,
      badgeTone: 'emerald'
    },
    {
      id: 'settings',
      label: 'Configuration',
      icon: Settings,
      visible: userIsSuperAdmin
    },
    {
      id: 'examples',
      label: 'Kaizen Examples',
      icon: Lightbulb,
      visible: true,
      badge: 'New',
      badgeTone: 'amber'
    },
    {
      id: 'suggestions',
      label: 'Suggestion Box',
      icon: MessageSquarePlus,
      visible: true,
      badge: userIsSuperAdmin && newSuggestionsCount > 0 ? String(newSuggestionsCount) : undefined,
      badgeTone: 'amber'
    },
    {
      id: 'guide',
      label: 'How to Use Guide',
      icon: BookOpen,
      visible: true,
      badge: 'EN/اردو',
      badgeTone: 'emerald'
    }
  ];

  const activeNavLabel = navItems.find((n) => n.id === activeTab)?.label || 'Dashboard';

  const renderSidebarInner = (isMobile: boolean) => (
    <div className="flex flex-col h-full bg-slate-900 text-white w-64 shrink-0">
      {/* Sidebar Brand Header */}
      <div className="px-4 py-4 border-b border-slate-800 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-extrabold tracking-tight text-white truncate">
            Master Kaizen Portal
          </p>
          <p className="text-[10px] font-semibold text-blue-300 uppercase tracking-wider truncate mt-0.5">
            {userIsSuperAdmin
              ? 'Super Admin'
              : userIsLocationAdmin
                ? `${currentUser.location} Admin`
                : 'Section Portal'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => (isMobile ? setMobileSidebarOpen(false) : setSidebarOpen(false))}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
          title="Hide Sidebar"
          aria-label="Hide Sidebar"
        >
          {isMobile ? <X className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
      </div>

      {/* Active User Scope Card */}
      <div className="px-4 py-3.5 border-b border-slate-800/80 bg-slate-950/40">
        <p className="text-xs font-bold text-white truncate">{currentUser.department}</p>
        <p className="text-[11px] text-slate-400 truncate mt-0.5">
          {userIsSuperAdmin
            ? 'Karachi · Lahore · Mirpur'
            : userIsLocationAdmin
              ? `${currentUser.location} · All Factories`
              : `${currentUser.location} · ${currentUser.factory}`}
        </p>
      </div>

      {/* Navigation Tabs */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <p className="px-3 pb-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-wider">
          Navigation
        </p>
        {navItems
          .filter((item) => item.visible)
          .map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-xs font-bold transition-all text-left ${
                  isActive
                    ? 'bg-blue-700 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge && (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold tabular-nums shrink-0 ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : item.badgeTone === 'amber'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
      </nav>

      {/* Bottom Controls */}
      <div className="p-3 border-t border-slate-800 space-y-1.5">
        <PWAInstallButton variant="sidebar" />
        <button
          type="button"
          onClick={handleDownloadGuidePdf}
          disabled={isDownloadingGuide}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-bold bg-emerald-600/20 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-600 hover:text-white transition-colors disabled:opacity-60"
        >
          <FileDown className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">
            {isDownloadingGuide ? 'Preparing Guide PDF...' : 'Download Guide PDF'}
          </span>
        </button>
        {currentUser.role === 'DEPARTMENT' && (
          <button
            type="button"
            onClick={() => {
              setMobileSidebarOpen(false);
              setShowVoluntaryPasswordModal(true);
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <Lock className="w-3.5 h-3.5 text-slate-400" />
            <span>Change Password</span>
          </button>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-bold text-red-300 hover:text-white hover:bg-red-600/80 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Logout</span>
        </button>
        <p className="text-[9.5px] leading-snug text-slate-400/65 text-center pt-1 select-none px-1">
          ™ Developed by Lean &amp; Transformation Department-Master lifestyle Karachi.
        </p>
      </div>
    </div>
  );

  const shouldForcePasswordChange =
    currentUser.role === 'DEPARTMENT' && Boolean(currentUser.mustChangePassword);

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden md:block shrink-0 sticky top-0 h-screen transition-all duration-200 overflow-hidden border-r ${
          sidebarOpen ? 'w-64 border-slate-800' : 'w-0 border-r-0'
        }`}
        aria-label="Portal Navigation Sidebar"
      >
        {renderSidebarInner(false)}
      </aside>

      {/* Mobile Slide-Over Sidebar Drawer */}
      {mobileSidebarOpen && (
        <div className="md:hidden fixed inset-0 z-[180] flex">
          <div
            className="fixed inset-0 bg-slate-900/65 backdrop-blur-xs"
            onClick={() => setMobileSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full shadow-2xl">
            {renderSidebarInner(true)}
          </aside>
        </div>
      )}

      {/* Right Main Column */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Top Bar */}
        <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-4 sticky top-0 z-[100]">
          <div className="flex items-center gap-3 min-w-0">
            {/* Mobile Menu Toggle */}
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="md:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>

            {/* Desktop Sidebar Show/Hide Toggle */}
            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors text-xs font-bold shrink-0"
              title={sidebarOpen ? 'Hide Sidebar' : 'Show Sidebar'}
              aria-label={sidebarOpen ? 'Hide Sidebar' : 'Show Sidebar'}
            >
              {sidebarOpen ? (
                <PanelLeftClose className="w-4 h-4" />
              ) : (
                <PanelLeftOpen className="w-4 h-4" />
              )}
              <span className="hidden lg:inline">{sidebarOpen ? 'Hide Menu' : 'Show Menu'}</span>
            </button>

            <div className="flex items-center gap-2 shrink-0">
              <img
                src="/assets/aistudio/Master_Furnishings_68c64c06.jpeg"
                alt="Master Furnishings"
                className="h-8 sm:h-9 w-auto object-contain mix-blend-multiply shrink-0"
                referrerPolicy="no-referrer"
              />
              <img
                src="/assets/aistudio/Master_Logo_17bc2ec9.png"
                alt="Master Molty Foam"
                className="h-8 sm:h-9 w-auto object-contain rounded shrink-0"
                referrerPolicy="no-referrer"
              />
            </div>

            <div className="hidden sm:block border-l border-slate-200 pl-3 min-w-0">
              <h1 className="text-sm font-extrabold text-slate-900 tracking-tight truncate">
                {userIsSuperAdmin
                  ? 'Kaizen Committee · Super Admin Portal'
                  : userIsLocationAdmin
                    ? `${currentUser.location} Factory Admin Portal`
                    : 'Master Kaizen Management System'}
              </h1>
              <p className="text-xs text-slate-500 truncate">
                <span className="font-semibold text-blue-700">{activeNavLabel}</span>
                <span aria-hidden="true" className="mx-1.5 text-slate-300">·</span>
                {userIsSuperAdmin
                  ? 'Master Lifestyle & Master Molty Foam · Karachi, Lahore & Mirpur'
                  : userIsLocationAdmin
                    ? `${currentUser.location} · ${locationFactoriesLabel}`
                    : `${currentUser.location} · ${currentUser.factory} · ${currentUser.department}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="text-right hidden xl:block">
              <p className="text-xs font-bold text-slate-900">{currentUser.department}</p>
              <p className="text-[11px] text-slate-500">
                {userIsSuperAdmin
                  ? 'All Pakistan Super Admin'
                  : userIsLocationAdmin
                    ? `${currentUser.location} · All Location Factories`
                    : `${currentUser.location} · ${currentUser.factory}`}
              </p>
            </div>
            <div className="md:hidden">
              <PWAInstallButton variant="header" />
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="px-3.5 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-auto p-4 md:p-6 pb-16">
          <div className="max-w-7xl mx-auto space-y-4">
            {passwordToast && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-xl text-xs font-semibold flex items-center justify-between gap-3">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{passwordToast}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setPasswordToast('')}
                  className="text-emerald-700 hover:text-emerald-950 p-1"
                  aria-label="Dismiss notification"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {activeTab === 'dashboard' && (
              <Dashboard
                user={currentUser}
                kaizens={scopedKaizens}
                rankedKaizens={scopedKaizens}
                systemConfig={systemConfig}
                filters={portalFilters}
                onFiltersChange={setPortalFilters}
                publishedResults={publishedResults}
                onTogglePublishResult={currentUser.role === 'ADMIN' ? togglePublishResult : undefined}
                onNavigateTab={handleSelectTab}
              />
            )}
            {activeTab === 'submit' &&
              currentUser.role === 'DEPARTMENT' &&
              currentUser.location !== 'ALL' &&
              currentUser.factory !== 'ALL' && (
                <KaizenForm
                  location={currentUser.location}
                  factory={currentUser.factory}
                  department={currentUser.department}
                  systemConfig={systemConfig}
                  onSubmit={addKaizen}
                />
              )}
            {activeTab === 'records' && (
              <Records
                user={currentUser}
                kaizens={scopedKaizens}
                rankedKaizens={scopedKaizens}
                systemConfig={systemConfig}
                filters={portalFilters}
                onFiltersChange={setPortalFilters}
                publishedResults={publishedResults}
                onUpdate={updateKaizen}
                onDelete={currentUser.role === 'ADMIN' ? deleteKaizen : undefined}
                onDeleteAll={userIsSuperAdmin ? deleteAllKaizens : undefined}
              />
            )}
            {activeTab === 'analytics' && currentUser.role === 'ADMIN' && (
              <AdminGlobalAnalytics
                user={currentUser}
                kaizens={scopedKaizens}
                rankedKaizens={scopedKaizens}
                systemConfig={systemConfig}
                filters={portalFilters}
                onFiltersChange={setPortalFilters}
                publishedResults={publishedResults}
                onTogglePublishResult={togglePublishResult}
              />
            )}
            {activeTab === 'passwords' && userIsSuperAdmin && (
              <SuperAdminPasswords
                passwordRecords={passwordRecords}
                systemConfig={systemConfig}
              />
            )}
            {activeTab === 'settings' && userIsSuperAdmin && (
              <SuperAdminSettings
                config={systemConfig}
                onConfigSaved={setSystemConfig}
              />
            )}
            {activeTab === 'examples' && (
              <KaizenExamplesView
                user={currentUser}
                onNavigateTab={handleSelectTab}
              />
            )}
            {activeTab === 'suggestions' && (
              <SuggestionBoxView
                user={currentUser}
                suggestions={suggestions}
                systemConfig={systemConfig}
                onSubmitSuggestion={submitSuggestion}
                onUpdateSuggestion={userIsSuperAdmin ? updateSuggestion : undefined}
                onDeleteSuggestion={userIsSuperAdmin ? deleteSuggestion : undefined}
              />
            )}
            {activeTab === 'guide' && <UserGuideView />}
          </div>
        </main>

        <footer className="bg-white border-t border-slate-200 py-3 px-6 text-xs text-slate-500">
          <div className="flex flex-col sm:flex-row justify-between items-center max-w-7xl mx-auto gap-2">
            <p className="font-medium">
              © 2026 Master Group of Industries <span aria-hidden="true">·</span> Kaizen Management System (Karachi · Lahore · Mirpur){' '}
              {isSyncing ? '· Syncing...' : ''}
            </p>
            <p className="font-medium text-slate-400/75 select-none text-center sm:text-right">
              ™ Developed by Lean &amp; Transformation Department-Master lifestyle Karachi.
            </p>
          </div>
        </footer>
      </div>

      {/* Mandatory or Voluntary Department Password Change Popup */}
      {(shouldForcePasswordChange || showVoluntaryPasswordModal) &&
        currentUser.role === 'DEPARTMENT' && (
          <ChangePasswordModal
            user={currentUser}
            isMandatory={shouldForcePasswordChange}
            onPasswordChanged={handlePasswordUpdated}
            onLogout={handleLogout}
            onClose={
              shouldForcePasswordChange ? undefined : () => setShowVoluntaryPasswordModal(false)
            }
          />
        )}
    </div>
  );
};

const App: React.FC = () => (
  <AppErrorBoundary>
    <AppContent />
    <OfflineIndicator />
  </AppErrorBoundary>
);

export default App;
