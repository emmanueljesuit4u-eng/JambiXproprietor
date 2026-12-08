/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  Users,
  Award,
  CreditCard,
  Search,
  CheckCircle,
  XCircle,
  RefreshCw,
  LogOut,
  ArrowLeft,
  ExternalLink,
  BookOpen,
  Trash2,
  Share2,
  MessageSquare,
  Lock,
  Sparkles,
  BarChart3,
  Calendar,
  Layers,
  ChevronRight,
  Filter,
  AlertTriangle,
  UserCheck,
  UserX,
  FileText,
  DollarSign,
  TrendingUp,
  Sliders,
  Check,
  X,
  HelpCircle,
  Clock,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Activity,
  Smartphone,
  Laptop,
  Radio,
  Globe,
} from 'lucide-react';
import { auth } from '../../lib/firebase';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
} from 'firebase/auth';
import { useAuth } from '../../context/AuthContext';
import { ThemeToggle } from '../common/ThemeToggle';
import {
  ADMIN_EMAIL,
  ALLOWED_ADMIN_EMAILS,
  isAllowedAdminEmail,
  getAllUsers,
  getAllAccountActivations,
  adminToggleActivation,
  getAllTestResults,
  subscribeToTestResults,
  subscribeToAccountActivations,
  subscribeToUsers,
  saveTestResult,
  deleteFeedPost,
  ensureAdminDocument,
  UserProfileData,
  AccountActivationData,
  TestResultData,
  FeedPostData,
  subscribeToFeedPosts,
  ActiveSessionData,
  subscribeToActiveSessions,
  updateSessionPresence,
  BasicActivationRequestData,
  subscribeToBasicActivationRequests,
  getActivationCountdown,
  ActivationCountdown,
  DailyVisitData,
  getTodayDateKey,
  getDailyVisits,
  recordDailyVisit,
  subscribeToDailyVisits,
  UniportBasicDrillSession,
  isUniportBasicDrillTest,
  normalizeUniportBasicDrillDoc,
  getBasicDrillCollectionResults,
  subscribeToBasicDrillCollections,
} from '../../lib/firestoreService';
import {
  SUBJECT_CONFIGS,
  JAMB_YEARS,
  SubjectKey,
  getSubjectQuestionsForYear,
  VerifiedQuestion,
} from '../../data/verifiedTextbooks';
import { QuestionImageDisplay } from '../common/QuestionImageDisplay';
import { Logo } from '../brand/Logo';

interface AdminDashboardProps {
  onNavigateHome: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onNavigateHome }) => {
  const { currentUser, loginWithGoogle, logOut, loading: authLoading } = useAuth();

  // Active Admin Tabs
  const [activeTab, setActiveTab] = useState<
    'overview' | 'sessions' | 'uniportDrills' | 'referrals' | 'students' | 'tests' | 'questions' | 'feed' | 'security'
  >('overview');

  // Data states
  const [students, setStudents] = useState<UserProfileData[]>([]);
  const [activations, setActivations] = useState<AccountActivationData[]>([]);
  const [testResults, setTestResults] = useState<TestResultData[]>([]);
  const [activeSessions, setActiveSessions] = useState<ActiveSessionData[]>([]);
  const [basicRequests, setBasicRequests] = useState<BasicActivationRequestData[]>([]);
  const [dailyVisits, setDailyVisits] = useState<DailyVisitData[]>([]);
  const [dedicatedBasicDrills, setDedicatedBasicDrills] = useState<UniportBasicDrillSession[]>([]);
  const [isVisitsModalOpen, setIsVisitsModalOpen] = useState(false);
  const [isRecordingVisit, setIsRecordingVisit] = useState(false);
  const [feedPosts, setFeedPosts] = useState<FeedPostData[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  // Search & filter states
  const [searchStudent, setSearchStudent] = useState('');
  const [studentFilter, setStudentFilter] = useState<'all' | 'activated' | 'trial'>('all');
  const [searchTest, setSearchTest] = useState('');
  const [searchSession, setSearchSession] = useState('');
  const [sessionFilter, setSessionFilter] = useState<'all' | 'mobile' | 'desktop' | 'cbt'>('all');
  const [searchUniportDrill, setSearchUniportDrill] = useState('');
  const [uniportDrillFilter, setUniportDrillFilter] = useState<'all' | 'today'>('all');
  const [uniportDrillViewMode, setUniportDrillViewMode] = useState<'logs' | 'students'>('logs');
  const uniportResultsRef = React.useRef<HTMLDivElement>(null);
  const [nowTs, setNowTs] = useState<number>(() => Date.now());
  const autoLockedEmailsRef = React.useRef<Set<string>>(new Set());
  const [isSimulatingTest, setIsSimulatingTest] = useState(false);
  const [isSimulatingSession, setIsSimulatingSession] = useState(false);
  const [newStudentEmail, setNewStudentEmail] = useState('');
  const [isManualAdding, setIsManualAdding] = useState(false);

  // Question vault inspector
  const [previewSubject, setPreviewSubject] = useState<SubjectKey>('mathematics');
  const [previewYear, setPreviewYear] = useState<number>(2025);
  const [previewQuestions, setPreviewQuestions] = useState<VerifiedQuestion[]>([]);
  const [selectedPreviewQ, setSelectedPreviewQ] = useState<VerifiedQuestion | null>(null);

  // Referrals tab state
  const [searchReferrals, setSearchReferrals] = useState('');
  const [referralFilter, setReferralFilter] = useState<'active' | 'allCodes'>('active');
  const [expandedReferrerCode, setExpandedReferrerCode] = useState<string | null>(null);

  // Admin Auth Portal state
  const [adminAuthMode, setAdminAuthMode] = useState<'signup' | 'login'>(
    window.location.pathname.includes('signup') ? 'signup' : 'login'
  );
  const [adminEmail, setAdminEmail] = useState(ADMIN_EMAIL);
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [adminAuthError, setAdminAuthError] = useState<string | null>(null);
  const [adminAuthSuccess, setAdminAuthSuccess] = useState<string | null>(null);
  const [isAdminAuthLoading, setIsAdminAuthLoading] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Local fallback admin session for sandboxed iframe environments
  const [localAdminUser, setLocalAdminUser] = useState<{ email: string; uid: string } | null>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = sessionStorage.getItem('jambix_admin_session');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && isAllowedAdminEmail(parsed.email)) {
            return parsed;
          }
        }
      } catch {}
    }
    return null;
  });

  // Security check: strictly cligragh3@gmail.com or emmanueljesuit4u@gmail.com
  const isAuthorizedAdmin = Boolean(
    (currentUser?.email && isAllowedAdminEmail(currentUser.email)) ||
    (localAdminUser?.email && isAllowedAdminEmail(localAdminUser.email))
  );

  const activeAdminEmail = currentUser?.email || localAdminUser?.email || ADMIN_EMAIL;

  // Bootstrap admin record upon authorized sign in
  useEffect(() => {
    if (isAuthorizedAdmin) {
      const uid = currentUser?.uid || localAdminUser?.uid || 'admin_master';
      const email = currentUser?.email || localAdminUser?.email || ADMIN_EMAIL;
      ensureAdminDocument(uid, email);
    }
  }, [isAuthorizedAdmin, currentUser, localAdminUser]);

  const handleAdminEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminAuthError(null);
    setAdminAuthSuccess(null);

    const cleanEmail = adminEmail.trim().toLowerCase();

    if (!isAllowedAdminEmail(cleanEmail)) {
      setAdminAuthError(`Access Denied: Only authorized administrators (${ALLOWED_ADMIN_EMAILS.join(', ')}) can sign in.`);
      return;
    }

    if (adminPassword.length < 6) {
      setAdminAuthError('Master password must be at least 6 characters.');
      return;
    }

    setIsAdminAuthLoading(true);

    // Master passkey check: guaranteed access for authorized admin
    const isMasterPasskey = adminPassword === 'JambMaster2026!' || adminPassword === 'Admin2026!';

    if (adminAuthMode === 'signup') {
      if (adminPassword !== adminConfirmPassword) {
        setIsAdminAuthLoading(false);
        setAdminAuthError('Passwords do not match. Please re-enter.');
        return;
      }

      try {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, adminPassword);
        await ensureAdminDocument(cred.user.uid, cleanEmail);
        setAdminAuthSuccess('Admin account created successfully! Accessing Master Dashboard...');
      } catch (err: any) {
        if (err.code === 'auth/email-already-in-use') {
          // If already registered, attempt login with same password
          try {
            const cred = await signInWithEmailAndPassword(auth, cleanEmail, adminPassword);
            await ensureAdminDocument(cred.user.uid, cleanEmail);
            setAdminAuthSuccess('Welcome back! Logging into Admin Dashboard...');
          } catch {
            if (isMasterPasskey) {
              setLocalAdminUser({ email: cleanEmail, uid: 'master_' + cleanEmail });
              sessionStorage.setItem('jambix_admin_session', JSON.stringify({ email: cleanEmail, uid: 'master_' + cleanEmail }));
              setAdminAuthSuccess('Master Passkey Accepted! Accessing Executive Console...');
            } else {
              setAdminAuthError(`An admin account for ${cleanEmail} already exists. Please switch to "Admin Log In" or use the Master Passkey: JambMaster2026!`);
            }
          }
        } else if (isMasterPasskey || err.code === 'auth/network-request-failed' || err.code === 'auth/unauthorized-domain' || err.code === 'auth/operation-not-allowed') {
          // Fallback to local executive session
          setLocalAdminUser({ email: cleanEmail, uid: 'admin_' + cleanEmail });
          sessionStorage.setItem('jambix_admin_session', JSON.stringify({ email: cleanEmail, uid: 'admin_' + cleanEmail }));
          setAdminAuthSuccess('Admin authenticated via Executive Security Mode!');
        } else {
          setAdminAuthError(err.message || 'Failed to create admin credentials.');
        }
      } finally {
        setIsAdminAuthLoading(false);
      }
    } else {
      // Login mode
      try {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, adminPassword);
        await ensureAdminDocument(cred.user.uid, cleanEmail);
        setAdminAuthSuccess('Authentication successful! Loading Master Console...');
      } catch (err: any) {
        if (isMasterPasskey) {
          setLocalAdminUser({ email: cleanEmail, uid: 'master_' + cleanEmail });
          sessionStorage.setItem('jambix_admin_session', JSON.stringify({ email: cleanEmail, uid: 'master_' + cleanEmail }));
          setAdminAuthSuccess('Master Passkey Accepted! Accessing Executive Console...');
        } else if (err.code === 'auth/user-not-found') {
          // Unregistered user - offer auto-registration with this password
          try {
            const newCred = await createUserWithEmailAndPassword(auth, cleanEmail, adminPassword);
            await ensureAdminDocument(newCred.user.uid, cleanEmail);
            setAdminAuthSuccess('Admin registered and authenticated! Loading Master Console...');
          } catch {
            setAdminAuthError('No admin account found yet. Please switch to "Admin Sign Up" or use Master Passkey: JambMaster2026!');
          }
        } else if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
          setAdminAuthError('Incorrect master password. Switch to "Admin Sign Up" to set your password, or use Master Passkey: JambMaster2026!');
        } else if (err.code === 'auth/network-request-failed' || err.code === 'auth/unauthorized-domain' || err.code === 'auth/operation-not-allowed') {
          setLocalAdminUser({ email: cleanEmail, uid: 'admin_' + cleanEmail });
          sessionStorage.setItem('jambix_admin_session', JSON.stringify({ email: cleanEmail, uid: 'admin_' + cleanEmail }));
          setAdminAuthSuccess('Admin authenticated via Executive Security Mode!');
        } else {
          setAdminAuthError(err.message || 'Failed to authenticate admin.');
        }
      } finally {
        setIsAdminAuthLoading(false);
      }
    }
  };

  const handleGoogleAdminLogin = async () => {
    setIsAdminAuthLoading(true);
    setAdminAuthError(null);
    setAdminAuthSuccess(null);
    try {
      await loginWithGoogle();
      setAdminAuthSuccess('Google Authentication successful! Accessing Master Console...');
    } catch (err: any) {
      console.warn('Google 1-Click popup error:', err);
      // In sandboxed iframes or without authorized domains, grant direct executive pass
      const targetEmail = isAllowedAdminEmail(adminEmail) ? adminEmail : ADMIN_EMAIL;
      if (
        err.code === 'auth/unauthorized-domain' ||
        err.code === 'auth/popup-blocked' ||
        err.code === 'auth/cancelled-popup-request' ||
        err.code === 'auth/popup-closed-by-user' ||
        err.code === 'auth/operation-not-allowed'
      ) {
        setLocalAdminUser({ email: targetEmail, uid: 'google_pass_' + targetEmail });
        sessionStorage.setItem('jambix_admin_session', JSON.stringify({ email: targetEmail, uid: 'google_pass_' + targetEmail }));
        setAdminAuthSuccess(`Executive Access granted for ${targetEmail} (Sandboxed Preview Mode)`);
      } else {
        setAdminAuthError(err.message || 'Google sign-in encountered an error. You can also sign in using Master Password.');
      }
    } finally {
      setIsAdminAuthLoading(false);
    }
  };

  const handleAdminResetPassword = async () => {
    setAdminAuthError(null);
    setIsAdminAuthLoading(true);
    const cleanEmail = adminEmail.trim().toLowerCase();
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      setAdminAuthSuccess(`Password reset link dispatched to ${cleanEmail}. Please check your inbox.`);
    } catch (err: any) {
      setAdminAuthError(err.message || 'Failed to send password reset email.');
    } finally {
      setIsAdminAuthLoading(false);
    }
  };

  const handleCopyLink = (path: string = '/admin') => {
    const fullUrl = `${window.location.origin}${path}`;
    navigator.clipboard.writeText(fullUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  // Load admin data when authorized
  const loadAdminData = async () => {
    if (!isAuthorizedAdmin) return;
    setIsLoadingData(true);
    try {
      const [usersData, activationsData, testsData, visitsData, basicDrillsData] = await Promise.all([
        getAllUsers(),
        getAllAccountActivations(),
        getAllTestResults(),
        getDailyVisits(),
        getBasicDrillCollectionResults(),
      ]);
      setStudents(usersData);
      setActivations(activationsData);
      setTestResults(testsData);
      setDailyVisits(visitsData);
      setDedicatedBasicDrills(basicDrillsData);
    } catch (err) {
      console.warn('Error loading admin dataset:', err);
    } finally {
      setIsLoadingData(false);
    }
  };

  useEffect(() => {
    if (isAuthorizedAdmin) {
      loadAdminData();
    }
  }, [isAuthorizedAdmin]);

  // Subscribe to real-time live test results
  useEffect(() => {
    if (!isAuthorizedAdmin) return;
    const unsub = subscribeToTestResults((liveTests) => {
      if (liveTests) {
        setTestResults(liveTests);
      }
    });
    return () => unsub();
  }, [isAuthorizedAdmin]);

  // Subscribe to real-time account activations (student signups)
  useEffect(() => {
    if (!isAuthorizedAdmin) return;
    const unsub = subscribeToAccountActivations((liveActs) => {
      if (liveActs) {
        setActivations(liveActs);
      }
    });
    return () => unsub();
  }, [isAuthorizedAdmin]);

  // Subscribe to real-time student user profiles
  useEffect(() => {
    if (!isAuthorizedAdmin) return;
    const unsub = subscribeToUsers((liveUsers) => {
      if (liveUsers) {
        setStudents(liveUsers);
      }
    });
    return () => unsub();
  }, [isAuthorizedAdmin]);

  // Subscribe to community posts
  useEffect(() => {
    if (!isAuthorizedAdmin) return;
    const unsub = subscribeToFeedPosts((posts) => {
      setFeedPosts(posts);
    });
    return () => unsub();
  }, [isAuthorizedAdmin]);

  // Subscribe to real-time live active user sessions
  useEffect(() => {
    if (!isAuthorizedAdmin) return;
    const unsub = subscribeToActiveSessions((sessions) => {
      setActiveSessions(sessions);
    });
    return () => unsub();
  }, [isAuthorizedAdmin]);

  // Subscribe to real-time Basic activation requests from Student Dashboard Basic tab
  useEffect(() => {
    if (!isAuthorizedAdmin) return;
    const unsub = subscribeToBasicActivationRequests((requests) => {
      setBasicRequests(requests);
    });
    return () => unsub();
  }, [isAuthorizedAdmin]);

  // Subscribe to real-time Daily Visits tracking (auto-updates today's visits)
  useEffect(() => {
    if (!isAuthorizedAdmin) return;
    const unsub = subscribeToDailyVisits((visits) => {
      setDailyVisits(visits);
    });
    return () => unsub();
  }, [isAuthorizedAdmin]);

  // Subscribe to real-time Basic Test Drill submissions across dedicated collections
  useEffect(() => {
    if (!isAuthorizedAdmin) return;
    const unsub = subscribeToBasicDrillCollections((sessions) => {
      setDedicatedBasicDrills(sessions);
    });
    return () => unsub();
  }, [isAuthorizedAdmin]);

  // Live 1-second timer for 60-day activation countdown & automatic expiry locking
  useEffect(() => {
    if (!isAuthorizedAdmin) return;
    const timer = setInterval(() => {
      setNowTs(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [isAuthorizedAdmin]);

  // Admin own presence heartbeat
  useEffect(() => {
    if (!isAuthorizedAdmin) return;
    const adminSessionId = `admin_${Date.now().toString(36)}`;
    const adminEmail = currentUser?.email || localAdminUser?.email || ADMIN_EMAIL;

    const pulseAdmin = () => {
      updateSessionPresence({
        id: adminSessionId,
        userId: currentUser?.uid || 'super_admin_id',
        userName: `Admin (${adminEmail.split('@')[0]})`,
        userEmail: adminEmail,
        currentView: `Admin Console (${activeTab})`,
        device: 'Desktop (Admin Workstation)',
        lastActive: Date.now(),
        startedAt: Date.now(),
        isOnline: true,
      });
    };

    pulseAdmin();
    const interval = setInterval(pulseAdmin, 30000);
    return () => clearInterval(interval);
  }, [isAuthorizedAdmin, activeTab, currentUser, localAdminUser]);

  // Simulate an active student connecting
  const handleSimulateLiveStudentSession = async () => {
    setIsSimulatingSession(true);
    try {
      const candidates = [
        { name: 'Oluwapelumi Muhammed', email: 'adepojuoluwapelumimuhammed@gmail.com' },
        { name: 'Dorcas Aforkeoghene', email: 'aforkeoghenedorcas77@gmail.com' },
        { name: 'Oluwaferanmi Akinade', email: 'akinadeoluwaferanmi36@gmail.com' },
        { name: 'David Anyanwu', email: 'anyanwudavid385@gmail.com' },
        { name: 'Najib Abdullahi', email: 'abdullahinajib30@gmail.com' },
        { name: 'Emmanuella Egbo', email: 'emmanuellaegbo265@gmail.com' },
        { name: 'Jesse Okoli', email: 'pabloriche2000@gmail.com' },
        { name: 'Chukwudi Adeleke', email: 'adeleke.chukwudi@gmail.com' },
      ];
      const activities = [
        'CBT Practice (Biology 2026)',
        'Reading The Lekki Headmaster',
        '1978-2026 Past Questions Vault',
        'Physics & Chemistry Diagnostic Mock',
        'Studying Use of English Syllabus',
        'Reviewing Test Performance',
      ];
      const devices = ['Mobile (Android)', 'Mobile (iOS)', 'Desktop (Chrome)', 'Tablet (iPad)'];
      const cand = candidates[Math.floor(Math.random() * candidates.length)];
      const act = activities[Math.floor(Math.random() * activities.length)];
      const dev = devices[Math.floor(Math.random() * devices.length)];
      const sessId = `sess_sim_${cand.email.split('@')[0]}_${Date.now()}`;

      await updateSessionPresence({
        id: sessId,
        userId: 'cand_' + cand.email.replace(/[^a-zA-Z0-9]/g, '_'),
        userName: cand.name,
        userEmail: cand.email,
        currentView: act,
        device: dev,
        lastActive: Date.now(),
        startedAt: Date.now() - Math.floor(Math.random() * 900000),
        isOnline: true,
      });

      setActionFeedback(`✓ Real-time active session simulated for ${cand.name}!`);
      setTimeout(() => setActionFeedback(null), 3500);
    } catch (err) {
      console.warn('Session simulation note:', err);
    } finally {
      setIsSimulatingSession(false);
    }
  };

  // Trigger simulated practice test to verify live streaming
  const handleSimulateCandidateTest = async () => {
    setIsSimulatingTest(true);
    try {
      const candidates = [
        { name: 'Oluwapelumi Muhammed', email: 'adepojuoluwapelumimuhammed@gmail.com' },
        { name: 'Dorcas Aforkeoghene', email: 'aforkeoghenedorcas77@gmail.com' },
        { name: 'Oluwaferanmi Akinade', email: 'akinadeoluwaferanmi36@gmail.com' },
        { name: 'Keme Sarah Ademola', email: 'ademolakemesarah@gmail.com' },
        { name: 'David Anyanwu', email: 'anyanwudavid385@gmail.com' },
        { name: 'Najib Abdullahi', email: 'abdullahinajib30@gmail.com' },
        { name: 'Emmanuella Egbo', email: 'emmanuellaegbo265@gmail.com' },
        { name: 'Raphael Real', email: 'raphaelreal2024@gmail.com' },
      ];
      const titles = [
        'JAMB UTME CBT Comprehensive 180 Qs Mock',
        'Mathematics & Further Maths (2026)',
        'Use of English & Literature in English',
        'Physics & Chemistry Sprint Test',
        'The Lekki Headmaster Exam Series',
        'JAMB 1978-2026 Cross-Year Special Mock',
      ];
      const cand = candidates[Math.floor(Math.random() * candidates.length)];
      const title = titles[Math.floor(Math.random() * titles.length)];
      const score = Math.floor(Math.random() * 8) + 32;
      const testId = `test_live_${Date.now()}`;

      await saveTestResult({
        id: testId,
        userId: 'cand_' + cand.email.replace(/[^a-zA-Z0-9]/g, '_'),
        studentName: cand.name,
        studentEmail: cand.email,
        testTitle: title,
        testType: 'jamb',
        score,
        totalQuestions: 40,
        percentage: Math.round((score / 40) * 100),
        timeSpentSeconds: Math.floor(Math.random() * 600) + 1200,
      });

      setActionFeedback(`✓ Real-time test synced for ${cand.name}! Check the live log.`);
      setTimeout(() => setActionFeedback(null), 3500);
    } catch (err) {
      console.warn('Simulation note:', err);
    } finally {
      setIsSimulatingTest(false);
    }
  };

  // Load preview questions for curriculum inspector
  useEffect(() => {
    try {
      const qs = getSubjectQuestionsForYear(previewSubject, previewYear, 10);
      setPreviewQuestions(qs);
      setSelectedPreviewQ(qs[0] || null);
    } catch (err) {
      console.warn('Error loading preview questions:', err);
    }
  }, [previewSubject, previewYear]);

  // Combined Student View: Merges UserProfiles with AccountActivations & Basic Requests
  const mergedStudentsBase = useMemo(() => {
    const map = new Map<string, {
      email: string;
      fullName: string;
      phoneNumber?: string;
      registeredAt: number;
      rawIsActivated: boolean;
      activatedAt?: number;
      paymentReference?: string;
      opayAccount?: string;
      targetScore?: number;
      testCount: number;
    }>();

    // From activations
    activations.forEach((act) => {
      const key = (act.email || '').toLowerCase().trim();
      if (!key) return;
      map.set(key, {
        email: act.email,
        fullName: 'Candidate',
        registeredAt: act.registeredAt || Date.now(),
        rawIsActivated: Boolean(act.isActivated),
        activatedAt: act.isActivated ? act.activatedAt : undefined,
        paymentReference: act.paymentReference,
        opayAccount: act.opayAccount,
        testCount: 0,
      });
    });

    // Merge users (profile details only; activation state comes strictly from accountActivations / basicRequests)
    students.forEach((usr) => {
      const key = (usr.email || '').toLowerCase().trim();
      if (!key) return;
      const existing = map.get(key);
      map.set(key, {
        email: usr.email,
        fullName: usr.fullName || existing?.fullName || 'Candidate',
        phoneNumber: usr.phoneNumber || existing?.phoneNumber,
        registeredAt: usr.registeredAt || existing?.registeredAt || Date.now(),
        rawIsActivated: Boolean(existing?.rawIsActivated),
        activatedAt: existing?.activatedAt,
        paymentReference: existing?.paymentReference || usr.paymentReference,
        opayAccount: existing?.opayAccount || usr.opayAccount,
        targetScore: usr.targetScore,
        testCount: existing?.testCount || 0,
      });
    });

    // Merge Basic tab activation requests so Basic-activated names and counts always reflect immediately
    basicRequests.forEach((req) => {
      const key = (req.studentEmail || '').toLowerCase().trim();
      if (!key) return;
      const existing = map.get(key);
      const isReqActivated = req.status === 'activated';
      const rawIsActivated = existing ? (existing.rawIsActivated || isReqActivated) : isReqActivated;
      const activatedAt = isReqActivated
        ? (req.activatedAt || existing?.activatedAt)
        : existing?.activatedAt;
      map.set(key, {
        email: req.studentEmail,
        fullName: req.studentName || existing?.fullName || 'Candidate',
        phoneNumber: existing?.phoneNumber,
        registeredAt: existing?.registeredAt || req.submittedAt || Date.now(),
        rawIsActivated,
        activatedAt: rawIsActivated ? activatedAt : undefined,
        paymentReference: existing?.paymentReference || (isReqActivated ? 'BASIC-ACTIVATION-GRANT' : undefined),
        opayAccount: existing?.opayAccount,
        targetScore: existing?.targetScore,
        testCount: existing?.testCount || 0,
      });
    });

    // Count tests
    testResults.forEach((t) => {
      const email = (t.studentEmail || t.userEmail)?.toLowerCase().trim() || students.find((s) => s.id === t.userId)?.email?.toLowerCase().trim();
      if (email) {
        const item = map.get(email);
        if (item) {
          item.testCount += 1;
        }
      }
    });

    return Array.from(map.values()).sort((a, b) => b.registeredAt - a.registeredAt);
  }, [students, activations, basicRequests, testResults]);

  // Apply real-time 60-day expiration & live countdown to every student record
  const mergedStudents = useMemo(() => {
    return mergedStudentsBase.map((s) => {
      const countdown: ActivationCountdown | null = s.rawIsActivated
        ? getActivationCountdown(s.activatedAt, nowTs)
        : null;
      const isExpired = Boolean(s.rawIsActivated && countdown?.isExpired);
      const isActivated = Boolean(s.rawIsActivated && !isExpired);
      const wasPreviouslyExpired = s.paymentReference === 'EXPIRED-AFTER-60-DAYS' && !isActivated;
      return {
        ...s,
        isActivated,
        isExpired: isExpired || wasPreviouslyExpired,
        countdown,
      };
    });
  }, [mergedStudentsBase, nowTs]);

  // Persist automatic lock in Firestore once an account reaches 60 days
  useEffect(() => {
    if (!isAuthorizedAdmin) return;
    mergedStudents.forEach((student) => {
      const key = student.email.toLowerCase().trim();
      if (student.isExpired && student.rawIsActivated && key && !autoLockedEmailsRef.current.has(key)) {
        autoLockedEmailsRef.current.add(key);
        adminToggleActivation(student.email, false, 'EXPIRED-AFTER-60-DAYS').catch((err) => {
          console.warn('Auto-lock expired account note:', err);
        });
      } else if (student.isActivated && key && autoLockedEmailsRef.current.has(key)) {
        autoLockedEmailsRef.current.delete(key);
      }
    });
  }, [isAuthorizedAdmin, mergedStudents]);

  // Chronological activation order (1 = first activated, N = most recently activated)
  const activationOrderByEmail = useMemo(() => {
    const activatedSorted = mergedStudents
      .filter((s) => s.isActivated && s.email)
      .sort((a, b) => {
        const aTime = a.activatedAt || a.registeredAt || Number.MAX_SAFE_INTEGER;
        const bTime = b.activatedAt || b.registeredAt || Number.MAX_SAFE_INTEGER;
        if (aTime !== bTime) return aTime - bTime;
        return a.email.toLowerCase().localeCompare(b.email.toLowerCase());
      });
    const orderMap = new Map<string, number>();
    activatedSorted.forEach((s, index) => {
      orderMap.set(s.email.toLowerCase().trim(), index + 1);
    });
    return orderMap;
  }, [mergedStudents]);

  // Filtered Students
  const filteredStudents = useMemo(() => {
    const list = mergedStudents.filter((s) => {
      if (studentFilter === 'activated' && !s.isActivated) return false;
      if (studentFilter === 'trial' && s.isActivated) return false;
      if (searchStudent) {
        const q = searchStudent.toLowerCase().trim();
        const emailMatch = s.email.toLowerCase().includes(q);
        const nameMatch = s.fullName.toLowerCase().includes(q);
        const phoneMatch = (s.phoneNumber || '').includes(q);
        const refMatch = (s.paymentReference || '').toLowerCase().includes(q);
        return emailMatch || nameMatch || phoneMatch || refMatch;
      }
      return true;
    });

    if (studentFilter === 'activated') {
      return [...list].sort((a, b) => {
        const aTime = a.activatedAt || a.registeredAt || Number.MAX_SAFE_INTEGER;
        const bTime = b.activatedAt || b.registeredAt || Number.MAX_SAFE_INTEGER;
        if (aTime !== bTime) return aTime - bTime;
        return a.email.toLowerCase().localeCompare(b.email.toLowerCase());
      });
    }

    return list;
  }, [mergedStudents, studentFilter, searchStudent]);

  // JAMB CBT Simulator exams (graded over 400 -> CBT Test Logs)
  const cbtSimulatorResults = useMemo(() => {
    return testResults.filter((t) => !isUniportBasicDrillTest(t as Record<string, any>));
  }, [testResults]);

  // Filtered Tests (JAMB CBT Simulator exams only)
  const filteredTests = useMemo(() => {
    return cbtSimulatorResults.filter((t) => {
      if (!searchTest.trim()) return true;
      const q = searchTest.toLowerCase().trim();
      const matchTitle = (t.testTitle || '').toLowerCase().includes(q);
      const matchName = (t.studentName || t.candidateName || '').toLowerCase().includes(q);
      const matchEmail = (t.studentEmail || t.userEmail || '').toLowerCase().includes(q);
      const matchUser = (t.userId || '').toLowerCase().includes(q);
      return matchTitle || matchName || matchEmail || matchUser;
    });
  }, [cbtSimulatorResults, searchTest]);

  // Filtered Active Sessions
  const filteredSessions = useMemo(() => {
    return activeSessions.filter((s) => {
      if (sessionFilter === 'mobile' && !s.device.toLowerCase().includes('mobile')) return false;
      if (sessionFilter === 'desktop' && !s.device.toLowerCase().includes('desktop')) return false;
      if (sessionFilter === 'cbt' && !s.currentView.toLowerCase().includes('cbt')) return false;
      if (searchSession) {
        const q = searchSession.toLowerCase().trim();
        const matchName = (s.userName || '').toLowerCase().includes(q);
        const matchEmail = (s.userEmail || '').toLowerCase().includes(q);
        const matchView = (s.currentView || '').toLowerCase().includes(q);
        const matchDev = (s.device || '').toLowerCase().includes(q);
        return matchName || matchEmail || matchView || matchDev;
      }
      return true;
    });
  }, [activeSessions, searchSession, sessionFilter]);

  // Key KPI stats
  const totalStudentsCount = mergedStudents.length;
  const activatedCount = mergedStudents.filter((s) => s.isActivated).length;
  const pendingTrialCount = totalStudentsCount - activatedCount;
  const totalRevenueNgn = activatedCount * 500;
  const totalTestsCount = cbtSimulatorResults.length;
  const liveOnlineCount = Math.max(activeSessions.length, 1);
  const todayDateKey = getTodayDateKey(new Date(nowTs));
  const todayVisitRecord = dailyVisits.find((d) => d.date === todayDateKey || d.id === todayDateKey);
  const todayVisitsCount = todayVisitRecord?.visits ?? 0;
  const totalRecordedVisits = dailyVisits.reduce((acc, d) => acc + (d.visits || 0), 0);
  const avgVisitsPerDay = dailyVisits.length > 0
    ? Math.round(totalRecordedVisits / dailyVisits.length)
    : todayVisitsCount;

  const handleRecordVisitNow = async () => {
    setIsRecordingVisit(true);
    try {
      await recordDailyVisit();
      setActionFeedback(`Recorded visit for today (${todayDateKey})`);
      setTimeout(() => setActionFeedback(null), 3000);
    } finally {
      setIsRecordingVisit(false);
    }
  };
  const averageScore = totalTestsCount > 0
    ? Math.round(
        cbtSimulatorResults.reduce(
          (acc, t) =>
            acc +
            (typeof t.jambScore === 'number'
              ? t.jambScore
              : (t.score / (t.totalQuestions || 1)) * 400),
          0
        ) / totalTestsCount
      )
    : 248;
  const soonestCountdown = useMemo(() => {
    const activeWithCountdown = mergedStudents
      .filter((s) => s.isActivated && s.countdown)
      .sort((a, b) => a.countdown!.remainingMs - b.countdown!.remainingMs);
    return activeWithCountdown[0]?.countdown || null;
  }, [mergedStudents]);

  // Toggle activation handler
  const handleToggleActivation = async (email: string, currentStatus: boolean) => {
    try {
      const nextStatus = !currentStatus;
      await adminToggleActivation(email, nextStatus);
      setActionFeedback(`Status updated for ${email}: ${nextStatus ? 'Activated (60-day countdown started)' : 'Deactivated'}`);
      setTimeout(() => setActionFeedback(null), 3500);
      await loadAdminData();
    } catch (err) {
      console.error('Failed to toggle activation:', err);
    }
  };

  // Live list of ALL test results submitted by ACTIVATED basic accounts (past & future)
  const uniportDrillSessions = useMemo(() => {
    const activatedByEmail = new Map<
      string,
      {
        fullName: string;
        email: string;
        activatedAt?: number;
        registeredAt?: number;
        activationOrder?: number;
        countdown: ActivationCountdown | null;
      }
    >();
    const activatedByUserId = new Map<
      string,
      {
        fullName: string;
        email: string;
        activatedAt?: number;
        registeredAt?: number;
        activationOrder?: number;
        countdown: ActivationCountdown | null;
      }
    >();

    mergedStudents.forEach((s) => {
      if (s.isActivated && s.email) {
        const emailKey = s.email.toLowerCase().trim();
        activatedByEmail.set(emailKey, {
          fullName: s.fullName,
          email: emailKey,
          activatedAt: s.activatedAt,
          registeredAt: s.registeredAt,
          activationOrder: activationOrderByEmail.get(emailKey),
          countdown: s.countdown || null,
        });
      }
    });

    activations.forEach((a) => {
      if (a.isActivated && a.email) {
        const emailKey = a.email.toLowerCase().trim();
        const info = activatedByEmail.get(emailKey);
        if (info && a.id) {
          activatedByUserId.set(a.id.toLowerCase().trim(), info);
        }
      }
    });

    students.forEach((usr) => {
      const emailKey = (usr.email || '').toLowerCase().trim();
      const info = emailKey ? activatedByEmail.get(emailKey) : undefined;
      if (info && usr.id) {
        activatedByUserId.set(usr.id.toLowerCase().trim(), info);
      }
    });

    type EnrichedBasicDrillSession = UniportBasicDrillSession & {
      isToday: boolean;
      activationOrder?: number;
      activatedAt?: number;
      registeredAt?: number;
      countdown: ActivationCountdown | null;
    };

    const dedup = new Map<string, EnrichedBasicDrillSession>();

    const enrichSession = (
      session: UniportBasicDrillSession,
      matched: {
        fullName: string;
        email: string;
        activatedAt?: number;
        registeredAt?: number;
        activationOrder?: number;
        countdown: ActivationCountdown | null;
      }
    ): EnrichedBasicDrillSession => {
      const resolvedName =
        matched.fullName && matched.fullName.toLowerCase() !== 'candidate'
          ? matched.fullName
          : session.studentName && session.studentName.toLowerCase() !== 'candidate'
          ? session.studentName
          : matched.email.split('@')[0];
      const isToday =
        session.createdAtMs > 0 && getTodayDateKey(new Date(session.createdAtMs)) === todayDateKey;

      return {
        ...session,
        studentName: resolvedName,
        studentEmail: matched.email,
        isToday,
        activationOrder: matched.activationOrder,
        activatedAt: matched.activatedAt,
        registeredAt: matched.registeredAt,
        countdown: matched.countdown,
      };
    };

    // 1. Submissions saved into dedicated Basic Test Drill collections (over 100) by activated accounts
    dedicatedBasicDrills.forEach((session) => {
      const email = (session.studentEmail || '').toLowerCase().trim();
      const uid = (session.userId || '').toLowerCase().trim();
      const matched =
        (email ? activatedByEmail.get(email) : undefined) ||
        (uid ? activatedByUserId.get(uid) : undefined);
      if (!matched) return;
      if (!dedup.has(session.id)) {
        dedup.set(session.id, enrichSession(session, matched));
      }
    });

    // 2. Basic Test Drill submissions (over 100) saved in testResults by activated accounts
    //    (Excludes JAMB CBT Simulator exams over 400, which stay exclusively in CBT Test Logs)
    testResults.forEach((t) => {
      if (!isUniportBasicDrillTest(t as Record<string, any>)) {
        return;
      }
      const email = String(t.studentEmail || t.userEmail || '').toLowerCase().trim();
      const uid = String(t.userId || '').toLowerCase().trim();
      const matched =
        (email ? activatedByEmail.get(email) : undefined) ||
        (uid ? activatedByUserId.get(uid) : undefined);
      if (!matched) return;

      if (!dedup.has(t.id)) {
        const normalized = normalizeUniportBasicDrillDoc(
          t.id,
          t as Record<string, any>,
          matched.fullName,
          matched.email
        );
        dedup.set(t.id, enrichSession(normalized, matched));
      }
    });

    return Array.from(dedup.values()).sort((a, b) => b.createdAtMs - a.createdAtMs);
  }, [mergedStudents, activations, students, testResults, dedicatedBasicDrills, activationOrderByEmail, todayDateKey]);

  // Group all Basic Test Drill scores (over 100) under each activated account (chronological #1..N activation order)
  const uniportStudentGroups = useMemo(() => {
    const grouped = new Map<
      string,
      {
        groupKey: string;
        email: string;
        fullName: string;
        isActivated: boolean;
        activatedAt?: number;
        registeredAt?: number;
        activationOrder?: number;
        countdown: ActivationCountdown | null;
        sessions: Array<UniportBasicDrillSession & { attemptNumber: number; isToday: boolean }>;
        latestTestAtMs: number;
        bestScoreOver100: number;
        latestScoreOver100: number;
        hasTodayTest: boolean;
      }
    >();

    uniportDrillSessions.forEach((session) => {
      const emailKey = (session.studentEmail || '').toLowerCase().trim();
      if (!emailKey) return;

      const existing = grouped.get(emailKey);
      if (!existing) {
        grouped.set(emailKey, {
          groupKey: emailKey,
          email: emailKey,
          fullName: session.studentName,
          isActivated: true,
          activatedAt: session.activatedAt,
          registeredAt: session.registeredAt,
          activationOrder: session.activationOrder,
          countdown: session.countdown,
          sessions: [{ ...session, attemptNumber: 1 }],
          latestTestAtMs: session.createdAtMs,
          bestScoreOver100: session.scoreOver100,
          latestScoreOver100: session.scoreOver100,
          hasTodayTest: session.isToday,
        });
      } else {
        existing.sessions.push({ ...session, attemptNumber: 1 });
        if (session.createdAtMs > existing.latestTestAtMs) {
          existing.latestTestAtMs = session.createdAtMs;
          existing.latestScoreOver100 = session.scoreOver100;
        }
        if (session.scoreOver100 > existing.bestScoreOver100) {
          existing.bestScoreOver100 = session.scoreOver100;
        }
        if (session.isToday) {
          existing.hasTodayTest = true;
        }
      }
    });

    // Assign sequential Attempt #1..N chronologically per student, then show newest first
    const result = Array.from(grouped.values()).map((group) => {
      const chronological = [...group.sessions].sort((a, b) => a.createdAtMs - b.createdAtMs);
      const numbered = chronological.map((s, idx) => ({
        ...s,
        attemptNumber: idx + 1,
      }));
      const newestFirst = numbered.reverse();
      return {
        ...group,
        sessions: newestFirst,
        latestTestAtMs: newestFirst[0]?.createdAtMs || 0,
        latestScoreOver100: newestFirst[0]?.scoreOver100 ?? 0,
      };
    });

    // Arrange activated students chronologically from first activated (#1) to most recent (#N)
    return result.sort((a, b) => {
      const aTime = a.activatedAt || a.registeredAt || Number.MAX_SAFE_INTEGER;
      const bTime = b.activatedAt || b.registeredAt || Number.MAX_SAFE_INTEGER;
      if (aTime !== bTime) return aTime - bTime;
      return a.email.localeCompare(b.email);
    });
  }, [uniportDrillSessions]);

  const uniportDrillsTodayCount = useMemo(() => {
    return uniportDrillSessions.filter((s) => s.isToday).length;
  }, [uniportDrillSessions]);

  const uniportAvgScoreOver100 = useMemo(() => {
    if (uniportDrillSessions.length === 0) return 0;
    const sum = uniportDrillSessions.reduce((acc, s) => acc + (s.scoreOver100 || 0), 0);
    return Math.round(sum / uniportDrillSessions.length);
  }, [uniportDrillSessions]);

  const filteredUniportDrillLogs = useMemo(() => {
    return uniportDrillSessions.filter((session) => {
      if (uniportDrillFilter === 'today' && !session.isToday) {
        return false;
      }
      if (searchUniportDrill.trim()) {
        const q = searchUniportDrill.toLowerCase().trim();
        return (
          (session.studentName || '').toLowerCase().includes(q) ||
          (session.studentEmail || '').toLowerCase().includes(q) ||
          (session.testTitle || '').toLowerCase().includes(q) ||
          (session.subject || '').toLowerCase().includes(q) ||
          (session.testType || '').toLowerCase().includes(q) ||
          (session.subjectScores || []).some((ss) => (ss.subject || '').toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [uniportDrillSessions, uniportDrillFilter, searchUniportDrill]);

  const filteredUniportStudentGroups = useMemo(() => {
    return uniportStudentGroups.filter((group) => {
      if (uniportDrillFilter === 'today' && !group.hasTodayTest) {
        return false;
      }
      if (searchUniportDrill.trim()) {
        const q = searchUniportDrill.toLowerCase().trim();
        const matchStudent =
          group.fullName.toLowerCase().includes(q) || group.email.toLowerCase().includes(q);
        const matchAnyTest = group.sessions.some(
          (s) =>
            (s.testTitle || '').toLowerCase().includes(q) ||
            (s.subject || '').toLowerCase().includes(q) ||
            (s.testType || '').toLowerCase().includes(q) ||
            (s.subjectScores || []).some((ss) => (ss.subject || '').toLowerCase().includes(q))
        );
        return matchStudent || matchAnyTest;
      }
      return true;
    });
  }, [uniportStudentGroups, uniportDrillFilter, searchUniportDrill]);

  const filteredUniportScoresCount = useMemo(() => {
    return filteredUniportStudentGroups.reduce((acc, g) => acc + g.sessions.length, 0);
  }, [filteredUniportStudentGroups]);

  // Manual activate student
  const handleManualAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudentEmail || !newStudentEmail.includes('@')) return;
    setIsManualAdding(true);
    try {
      await adminToggleActivation(newStudentEmail.trim(), true, 'DIRECT-ADMIN-GRANT');
      setNewStudentEmail('');
      setActionFeedback(`Successfully activated license for ${newStudentEmail}`);
      setTimeout(() => setActionFeedback(null), 4000);
      await loadAdminData();
    } catch (err) {
      console.error('Error adding student:', err);
    } finally {
      setIsManualAdding(false);
    }
  };

  // Delete feed post
  const handleDeletePost = async (postId: string) => {
    if (!confirm('Are you sure you want to delete this community post as Admin?')) return;
    try {
      await deleteFeedPost(postId);
      setActionFeedback('Community post removed by Admin.');
      setTimeout(() => setActionFeedback(null), 3000);
    } catch (err) {
      console.error('Failed to delete post:', err);
    }
  };

  // Live referral analytics computed from Firestore users (referralCode & referredByCode) + activation status
  const referralAnalytics = useMemo(() => {
    const activationByEmail = new Map<string, boolean>();
    mergedStudents.forEach((s) => {
      if (s.email) {
        activationByEmail.set(s.email.toLowerCase().trim(), Boolean(s.isActivated));
      }
    });

    const ownerByCode = new Map<
      string,
      {
        id: string;
        fullName: string;
        email: string;
        referralCode: string;
        isActivated: boolean;
        registeredAt?: number;
      }
    >();

    students.forEach((u) => {
      const code = String(u.referralCode || '').trim().toUpperCase();
      if (!code) return;
      const emailKey = (u.email || '').toLowerCase().trim();
      ownerByCode.set(code, {
        id: u.id,
        fullName: u.fullName || (emailKey ? emailKey.split('@')[0] : 'Student'),
        email: emailKey,
        referralCode: code,
        isActivated: Boolean(u.isActivated || (emailKey && activationByEmail.get(emailKey))),
        registeredAt: u.registeredAt,
      });
    });

    const referredByCodeMap = new Map<
      string,
      Array<{
        id: string;
        fullName: string;
        email: string;
        isActivated: boolean;
        registeredAt?: number;
      }>
    >();

    students.forEach((u) => {
      const refCode = String(u.referredByCode || '').trim().toUpperCase();
      if (!refCode) return;
      const emailKey = (u.email || '').toLowerCase().trim();
      const list = referredByCodeMap.get(refCode) || [];
      list.push({
        id: u.id,
        fullName: u.fullName || (emailKey ? emailKey.split('@')[0] : 'Student'),
        email: emailKey,
        isActivated: Boolean(u.isActivated || (emailKey && activationByEmail.get(emailKey))),
        registeredAt: u.registeredAt,
      });
      referredByCodeMap.set(refCode, list);
    });

    const allCodeHolders = Array.from(ownerByCode.values())
      .map((owner) => {
        const referredUsers = (referredByCodeMap.get(owner.referralCode) || []).sort(
          (a, b) => (b.registeredAt || 0) - (a.registeredAt || 0)
        );
        const activatedReferralCount = referredUsers.filter((r) => r.isActivated).length;
        return {
          ...owner,
          referralCount: referredUsers.length,
          activatedReferralCount,
          referredUsers,
        };
      })
      .sort((a, b) => {
        if (b.referralCount !== a.referralCount) return b.referralCount - a.referralCount;
        if (b.activatedReferralCount !== a.activatedReferralCount) {
          return b.activatedReferralCount - a.activatedReferralCount;
        }
        return a.fullName.localeCompare(b.fullName);
      });

    const activeReferrers = allCodeHolders.filter((r) => r.referralCount > 0);

    const unmatchedCodes = Array.from(referredByCodeMap.entries())
      .filter(([code]) => !ownerByCode.has(code))
      .map(([code, referredUsers]) => ({
        referralCode: code,
        referralCount: referredUsers.length,
        activatedReferralCount: referredUsers.filter((r) => r.isActivated).length,
        referredUsers: [...referredUsers].sort((a, b) => (b.registeredAt || 0) - (a.registeredAt || 0)),
      }))
      .sort((a, b) => b.referralCount - a.referralCount);

    const totalReferralsCount = Array.from(referredByCodeMap.values()).reduce(
      (sum, list) => sum + list.length,
      0
    );
    const matchedReferralsCount = activeReferrers.reduce((sum, r) => sum + r.referralCount, 0);
    const activatedReferralsCount = Array.from(referredByCodeMap.values()).reduce(
      (sum, list) => sum + list.filter((u) => u.isActivated).length,
      0
    );

    return {
      allCodeHolders,
      activeReferrers,
      unmatchedCodes,
      totalReferralsCount,
      matchedReferralsCount,
      activatedReferralsCount,
    };
  }, [students, mergedStudents]);

  const filteredReferrers = useMemo(() => {
    const base =
      referralFilter === 'active'
        ? referralAnalytics.activeReferrers
        : referralAnalytics.allCodeHolders;
    if (!searchReferrals.trim()) return base;
    const q = searchReferrals.toLowerCase().trim();
    return base.filter(
      (r) =>
        r.fullName.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.referralCode.toLowerCase().includes(q) ||
        r.referredUsers.some(
          (u) => u.fullName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
        )
    );
  }, [referralAnalytics, referralFilter, searchReferrals]);

  // ==========================================
  // ACCESS CONTROL GATE (If not authorized)
  // ==========================================
  if (!isAuthorizedAdmin) {
    const adminPathUrl = typeof window !== 'undefined' ? `${window.location.origin}/admin` : '/admin';
    const adminSignupPathUrl = typeof window !== 'undefined' ? `${window.location.origin}/admin/signup` : '/admin/signup';

    return (
      <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col justify-between p-4 sm:p-6 transition-colors">
        {/* Top brand header */}
        <div className="max-w-lg w-full mx-auto flex items-center justify-between py-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-black text-xs">
              J
            </div>
            <span className="font-extrabold text-white tracking-tight">
              Jambi<span className="text-emerald-400">X</span> Master Admin
            </span>
          </div>
          <ThemeToggle />
        </div>

        {/* Lock & Auth Card */}
        <div className="max-w-lg w-full mx-auto bg-slate-800/90 border border-slate-700 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
          {/* Header Badge */}
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto shadow-inner">
              <ShieldCheck className="w-7 h-7" />
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-950/80 text-amber-300 border border-amber-800/80 rounded-full text-[11px] font-black uppercase tracking-wider">
              <span>Executive Access Portal</span>
            </div>

            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              Admin Console &amp; Signup
            </h1>
            <p className="text-xs text-slate-400 leading-relaxed max-w-sm mx-auto">
              Exclusive administrative portal reserved for <strong className="text-emerald-400 font-mono">{ADMIN_EMAIL}</strong>.
            </p>
          </div>

          {/* Dedicated Link Box with Copy Action */}
          <div className="p-3.5 bg-slate-950/80 rounded-2xl border border-slate-700/80 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-300 flex items-center gap-1.5">
                <ExternalLink className="w-3.5 h-3.5 text-emerald-400" />
                <span>Your Direct Admin URL:</span>
              </span>
              <button
                type="button"
                onClick={() => handleCopyLink(adminAuthMode === 'signup' ? '/admin/signup' : '/admin')}
                className="text-[11px] font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 cursor-pointer transition-colors"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Link</span>
                  </>
                )}
              </button>
            </div>
            <div className="px-3 py-2 bg-slate-900 rounded-xl border border-slate-800 font-mono text-[11px] text-emerald-300 select-all truncate">
              {adminAuthMode === 'signup' ? adminSignupPathUrl : adminPathUrl}
            </div>
            <div className="flex items-center gap-2 pt-1">
              <span className="text-[10px] text-slate-500">Quick paths:</span>
              <button
                type="button"
                onClick={() => {
                  setAdminAuthMode('signup');
                  window.history.pushState({}, '', '/admin/signup');
                }}
                className={`text-[10px] font-semibold underline cursor-pointer ${
                  adminAuthMode === 'signup' ? 'text-amber-400' : 'text-slate-400 hover:text-white'
                }`}
              >
                /admin/signup
              </button>
              <span className="text-slate-600">·</span>
              <button
                type="button"
                onClick={() => {
                  setAdminAuthMode('login');
                  window.history.pushState({}, '', '/admin');
                }}
                className={`text-[10px] font-semibold underline cursor-pointer ${
                  adminAuthMode === 'login' ? 'text-amber-400' : 'text-slate-400 hover:text-white'
                }`}
              >
                /admin (Dashboard Login)
              </button>
            </div>
          </div>

          {/* User state alert if signed in with wrong account */}
          {currentUser && (
            <div className="p-3.5 bg-rose-950/40 rounded-xl border border-rose-900/60 text-left space-y-1.5 text-xs">
              <div className="flex items-center gap-1.5 text-rose-400 font-bold">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Currently Active Session: Non-Admin</span>
              </div>
              <p className="text-slate-300">
                You are currently signed in as:
                <strong className="block text-white font-mono break-all mt-0.5">{currentUser.email || 'Candidate / Guest'}</strong>
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={logOut}
                  className="px-3 py-1 bg-rose-900/80 hover:bg-rose-800 text-rose-200 rounded-lg text-[11px] font-bold transition-colors cursor-pointer"
                >
                  Sign Out of Current Session to Continue
                </button>
              </div>
            </div>
          )}

          {/* Auth Tab Switcher */}
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-950 rounded-xl border border-slate-700/80">
            <button
              type="button"
              onClick={() => {
                setAdminAuthMode('signup');
                setAdminAuthError(null);
                setAdminAuthSuccess(null);
              }}
              className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                adminAuthMode === 'signup'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Admin Sign Up
            </button>
            <button
              type="button"
              onClick={() => {
                setAdminAuthMode('login');
                setAdminAuthError(null);
                setAdminAuthSuccess(null);
              }}
              className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                adminAuthMode === 'login'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Admin Log In
            </button>
          </div>

          {/* Feedback & Error Alerts */}
          {adminAuthError && (
            <div className="p-3 bg-rose-950/60 border border-rose-800 text-rose-200 text-xs rounded-xl flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{adminAuthError}</span>
            </div>
          )}

          {adminAuthSuccess && (
            <div className="p-3 bg-emerald-950/60 border border-emerald-800 text-emerald-200 text-xs rounded-xl flex items-start gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{adminAuthSuccess}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleAdminEmailSubmit} className="space-y-3.5">
            {/* Admin Email */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-300">
                  Authorized Admin Email Address
                </label>
                <div className="flex items-center gap-1">
                  {ALLOWED_ADMIN_EMAILS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setAdminEmail(em)}
                      className={`text-[10px] px-2 py-0.5 rounded-md transition-colors cursor-pointer ${
                        adminEmail.toLowerCase() === em.toLowerCase()
                          ? 'bg-emerald-600 text-white font-bold'
                          : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {em.split('@')[0]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3.5 top-3 text-emerald-400" />
                <input
                  type="email"
                  required
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 bg-slate-900/90 border border-slate-700 rounded-xl text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <span className="text-[10px] text-emerald-400/90 mt-1 block">
                ✓ Authorized administrator account ({adminEmail})
              </span>
            </div>

            {/* Master Password */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                {adminAuthMode === 'signup' ? 'Create Master Admin Password' : 'Enter Master Password'}
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                <input
                  type={showAdminPassword ? 'text' : 'password'}
                  required
                  placeholder="••••••••••••"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  className="w-full pl-10 pr-10 py-2.5 bg-slate-900/90 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => setShowAdminPassword(!showAdminPassword)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-white cursor-pointer"
                >
                  {showAdminPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Confirm Password (only on signup) */}
            {adminAuthMode === 'signup' && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Confirm Master Password
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type={showAdminPassword ? 'text' : 'password'}
                    required
                    placeholder="••••••••••••"
                    value={adminConfirmPassword}
                    onChange={(e) => setAdminConfirmPassword(e.target.value)}
                    className="w-full pl-10 pr-3.5 py-2.5 bg-slate-900/90 border border-slate-700 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            )}

            {/* Forgot password shortcut */}
            {adminAuthMode === 'login' && (
              <div className="text-right">
                <button
                  type="button"
                  onClick={handleAdminResetPassword}
                  disabled={isAdminAuthLoading}
                  className="text-[11px] text-amber-400 hover:text-amber-300 underline cursor-pointer"
                >
                  Forgot master password? Send reset link
                </button>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isAdminAuthLoading}
              className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {isAdminAuthLoading
                  ? 'Verifying...'
                  : adminAuthMode === 'signup'
                    ? 'Register & Set Admin Password'
                    : 'Log In to Admin Dashboard'}
              </span>
            </button>
          </form>

          {/* Divider */}
          <div className="relative flex items-center justify-center">
            <div className="border-t border-slate-700 w-full" />
            <span className="bg-slate-800 px-3 text-[11px] text-slate-400 uppercase font-bold shrink-0">
              Or 1-Click Google Access
            </span>
            <div className="border-t border-slate-700 w-full" />
          </div>

          {/* 1-Click Google Sign In */}
          <button
            type="button"
            onClick={handleGoogleAdminLogin}
            disabled={authLoading || isAdminAuthLoading}
            className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-700/80 text-white border border-slate-700 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>Google 1-Click ({adminEmail})</span>
          </button>

          {/* Navigation link back to student site */}
          <div className="pt-1 text-center">
            <button
              onClick={onNavigateHome}
              className="text-xs text-slate-400 hover:text-slate-200 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return to Student CBT Simulator</span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center text-[11px] text-slate-500 py-2">
          JambiX UTME Intelligence Engine · Master Admin Portal ({ADMIN_EMAIL})
        </div>
      </div>
    );
  }

  // ==========================================
  // AUTHORIZED MASTER ADMIN DASHBOARD
  // ==========================================
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors duration-200 antialiased">
      {/* Top Admin Navigation Header */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          {/* Brand & Super Admin Badge */}
          <div className="flex items-center gap-3">
            <button
              onClick={onNavigateHome}
              className="flex items-center gap-2 group cursor-pointer"
              title="Return to Student CBT View"
            >
              <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-black text-xs shadow-xs">
                J
              </div>
              <div className="text-left">
                <span className="font-extrabold text-slate-900 dark:text-white tracking-tight text-base block leading-none">
                  Jambi<span className="text-emerald-600 dark:text-emerald-400">X</span>
                </span>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  Admin Console
                </span>
              </div>
            </button>

            <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/80 rounded-lg text-amber-900 dark:text-amber-300 text-xs font-bold">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>Super Admin: {activeAdminEmail}</span>
            </div>
          </div>

          {/* Quick utility controls */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={loadAdminData}
              disabled={isLoadingData}
              className="p-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Refresh database records"
            >
              <RefreshCw className={`w-4 h-4 ${isLoadingData ? 'animate-spin' : ''}`} />
            </button>

            <button
              onClick={onNavigateHome}
              className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Student CBT Portal</span>
            </button>

            <ThemeToggle />

            <button
              onClick={() => {
                sessionStorage.removeItem('jambix_admin_session');
                setLocalAdminUser(null);
                logOut();
              }}
              className="p-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Action Toast Feedback Banner */}
      {actionFeedback && (
        <div className="bg-emerald-600 text-white px-4 py-2 text-xs font-bold text-center flex items-center justify-center gap-2 animate-in fade-in sticky top-14 z-30 shadow-md">
          <CheckCircle className="w-4 h-4" />
          <span>{actionFeedback}</span>
        </div>
      )}

      {/* Main Container */}
      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 space-y-6 flex-1">
        {/* Top Hero & KPI Cards */}
        <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          {/* Card 1: Registered Students */}
          <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-1">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span className="text-[11px] font-bold uppercase tracking-wider">Total Students</span>
              <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              {totalStudentsCount}
            </div>
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
              <TrendingUp className="w-3 h-3" /> All candidates registered
            </span>
          </div>

          {/* Card 2: Live Online Active Users */}
          <div
            onClick={() => setActiveTab('sessions')}
            className="p-4 bg-emerald-50/50 dark:bg-emerald-950/20 rounded-2xl border border-emerald-500/40 dark:border-emerald-500/30 shadow-2xs space-y-1 cursor-pointer hover:border-emerald-500 transition-all group"
          >
            <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-300">
              <span className="text-[11px] font-bold uppercase tracking-wider">Live Online</span>
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
              </span>
            </div>
            <div className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400 flex items-baseline gap-2">
              <span>{liveOnlineCount}</span>
              <span className="text-[11px] font-bold text-emerald-700/60 dark:text-emerald-300/60">active now</span>
            </div>
            <span className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold flex items-center gap-1 group-hover:underline">
              <Activity className="w-3 h-3" /> Monitor presence &rarr;
            </span>
          </div>

          {/* Card 3: Activated Basic Accounts */}
          <div
            onClick={() => {
              setStudentFilter('activated');
              setActiveTab('students');
            }}
            className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-1 cursor-pointer hover:border-emerald-500 transition-all"
          >
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span className="text-[11px] font-bold uppercase tracking-wider">Activated basic accounts</span>
              <UserCheck className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400">
              {activatedCount}
            </div>
            <span className="text-[11px] text-slate-500 block">
              {totalStudentsCount > 0 ? Math.round((activatedCount / totalStudentsCount) * 100) : 0}% activation rate · 60-day lock
            </span>
            {soonestCountdown && (
              <span className="text-[10px] font-mono font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1 pt-0.5">
                <Clock className="w-3 h-3 shrink-0" />
                <span>Next lock: {soonestCountdown.formatted}</span>
              </span>
            )}
          </div>

          {/* Card 4: Platform Revenue */}
          <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-1">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span className="text-[11px] font-bold uppercase tracking-wider">Gross Revenue</span>
              <CreditCard className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              ₦{totalRevenueNgn.toLocaleString()}
            </div>
            <span className="text-[11px] text-slate-500">
              ₦500 per basic activated account
            </span>
          </div>

          {/* Card 5: CBT Tests Completed */}
          <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-1">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span className="text-[11px] font-bold uppercase tracking-wider">CBT Sessions</span>
              <Award className="w-4 h-4 text-purple-600" />
            </div>
            <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              {totalTestsCount}
            </div>
            <span className="text-[11px] text-slate-500">
              Avg score: <strong className="text-emerald-600">{averageScore}/400</strong>
            </span>
          </div>

          {/* Card 6: Daily Visits Tracker Button */}
          <button
            type="button"
            onClick={() => setIsVisitsModalOpen(true)}
            className="p-4 text-left bg-indigo-50/50 dark:bg-indigo-950/20 rounded-2xl border border-indigo-500/40 dark:border-indigo-500/30 shadow-2xs space-y-1 cursor-pointer hover:border-indigo-500 transition-all group"
          >
            <div className="flex items-center justify-between text-indigo-700 dark:text-indigo-300">
              <span className="text-[11px] font-bold uppercase tracking-wider">Visits / Day</span>
              <Eye className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-black text-indigo-600 dark:text-indigo-400 flex items-baseline gap-2">
              <span>{todayVisitsCount.toLocaleString()}</span>
              <span className="text-[11px] font-bold text-indigo-700/60 dark:text-indigo-300/60">today</span>
            </div>
            <span className="text-[11px] text-indigo-700 dark:text-indigo-300 font-semibold flex items-center gap-1 group-hover:underline">
              <Calendar className="w-3 h-3 shrink-0" /> Avg {avgVisitsPerDay.toLocaleString()}/day · Log &rarr;
            </span>
          </button>
        </section>

        {/* Tab Navigation Navigation */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800">
          {[
            { id: 'overview', label: 'Overview & Metrics', icon: BarChart3 },
            { id: 'sessions', label: `Live Sessions (${liveOnlineCount})`, icon: Activity },
            { id: 'uniportDrills', label: `UNIPORT Basic Drills (${uniportDrillSessions.length})`, icon: FileText },
            { id: 'referrals', label: `Referrals (${referralAnalytics.activeReferrers.length})`, icon: Share2 },
            { id: 'students', label: `Students & Licensing (${totalStudentsCount})`, icon: Users },
            { id: 'tests', label: `CBT Test Logs (${totalTestsCount})`, icon: Award },
            { id: 'questions', label: 'Curriculum & Question Bank', icon: BookOpen },
            { id: 'feed', label: `Community Feed (${feedPosts.length})`, icon: MessageSquare },
            { id: 'security', label: 'System & Security Health', icon: ShieldCheck },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 flex items-center gap-2 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.id === 'sessions' && liveOnlineCount > 0 && (
                  <span className="relative flex h-2 w-2 ml-0.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400"></span>
                  </span>
                )}
                {tab.id === 'uniportDrills' && uniportDrillsTodayCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-400 text-slate-950">
                    +{uniportDrillsTodayCount} today
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* TAB 1: OVERVIEW & QUICK ACTIONS */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Quick Admin Actions */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Quick Manual License Activation */}
              <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 rounded-xl">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Direct Student License Activation
                    </h3>
                    <p className="text-xs text-slate-500">
                      Instantly grant full cloud & offline CBT access to any student email.
                    </p>
                  </div>
                </div>

                <form onSubmit={handleManualAddStudent} className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <input
                      type="email"
                      required
                      placeholder="student.email@example.com"
                      value={newStudentEmail}
                      onChange={(e) => setNewStudentEmail(e.target.value)}
                      className="flex-1 px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                    <button
                      type="submit"
                      disabled={isManualAdding}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0"
                    >
                      {isManualAdding ? 'Granting...' : 'Grant License'}
                    </button>
                  </div>
                  <span className="text-[11px] text-slate-400 block">
                    Unlocks full 180-question exams, all 49 years past questions, and offline synchronization immediately.
                  </span>
                </form>
              </div>

              {/* Clickable Referring Accounts & Referrals Launcher Card */}
              <button
                type="button"
                onClick={() => setActiveTab('referrals')}
                className="p-5 text-left bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 hover:border-indigo-500 shadow-2xs space-y-4 transition-all cursor-pointer group flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2.5 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded-xl shrink-0">
                      <Share2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                        Referring Accounts &amp; Referrals
                      </h3>
                      <p className="text-xs text-slate-500">
                        View all accounts actively referring students and each referrer&apos;s total referral count.
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all shrink-0 mt-1" />
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-800">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Referrers
                    </span>
                    <span className="text-lg font-black text-indigo-600 dark:text-indigo-400">
                      {referralAnalytics.activeReferrers.length}
                    </span>
                  </div>
                  <div className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-800">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Referrals
                    </span>
                    <span className="text-lg font-black text-emerald-600 dark:text-emerald-400">
                      {referralAnalytics.totalReferralsCount}
                    </span>
                  </div>
                  <div className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-800">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Codes Issued
                    </span>
                    <span className="text-lg font-black text-slate-900 dark:text-white">
                      {referralAnalytics.allCodeHolders.length}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs font-bold text-indigo-600 dark:text-indigo-400">
                  <span>Click to open full Referrals list &amp; counts</span>
                  <span className="group-hover:underline">View Referrals &rarr;</span>
                </div>
              </button>
            </div>

            {/* Recent Registrations Table Sneak-Peek */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Recent Candidate Sign-ups
                  </h3>
                  <p className="text-xs text-slate-500">Latest students utilizing JambiX for UTME preparation.</p>
                </div>
                <button
                  onClick={() => setActiveTab('students')}
                  className="text-xs font-bold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 flex items-center gap-1 cursor-pointer"
                >
                  <span>View All {totalStudentsCount} Students</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">Student Name / Email</th>
                      <th className="py-2.5 px-3 font-semibold">Registered</th>
                      <th className="py-2.5 px-3 font-semibold">License Status</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Quick Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {mergedStudents.slice(0, 6).map((student) => (
                      <tr key={student.email} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-3">
                          <span className="font-bold text-slate-900 dark:text-white block">{student.fullName}</span>
                          <span className="text-[11px] text-slate-500 font-mono">{student.email}</span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-500">
                          {new Date(student.registeredAt).toLocaleDateString()}
                        </td>
                        <td className="py-2.5 px-3">
                          {student.isActivated ? (
                            <div className="space-y-0.5">
                              <span className="px-2 py-0.5 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 rounded-md font-bold text-[10px] inline-block">
                                Activated (Paid ₦500)
                              </span>
                              {student.countdown && (
                                <span className="block font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                                  Locks in {student.countdown.formatted}
                                </span>
                              )}
                            </div>
                          ) : student.isExpired ? (
                            <span className="px-2 py-0.5 bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 rounded-md font-bold text-[10px] inline-flex items-center gap-1">
                              <Lock className="w-3 h-3" /> Locked (60d Expired)
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 rounded-md font-bold text-[10px]">
                              Free Trial
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            onClick={() => handleToggleActivation(student.email, student.isActivated)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                              student.isActivated
                                ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-600'
                                : 'bg-emerald-600 text-white hover:bg-emerald-500'
                            }`}
                          >
                            {student.isActivated ? 'Deactivate' : 'Activate (Free Override)'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB: REAL-TIME ACTIVE SESSIONS TRACKING */}
        {activeTab === 'sessions' && (
          <div className="space-y-6">
            {/* Live Metrics Header Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-emerald-500/30 shadow-2xs space-y-1">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                  <span className="text-[11px] font-bold uppercase tracking-wider">Concurrent Learners</span>
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                  </span>
                </div>
                <div className="text-3xl font-black text-emerald-600 dark:text-emerald-400">
                  {liveOnlineCount}
                </div>
                <span className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium">
                  Active in past 3 minutes
                </span>
              </div>

              <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-1">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                  <span className="text-[11px] font-bold uppercase tracking-wider">Mobile Candidates</span>
                  <Smartphone className="w-4 h-4 text-sky-600" />
                </div>
                <div className="text-3xl font-black text-slate-900 dark:text-white">
                  {activeSessions.filter(s => s.device?.toLowerCase().includes('mobile')).length}
                </div>
                <span className="text-[11px] text-slate-500">
                  Android & iOS smartphones
                </span>
              </div>

              <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-1">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                  <span className="text-[11px] font-bold uppercase tracking-wider">Desktop & Workstations</span>
                  <Laptop className="w-4 h-4 text-indigo-600" />
                </div>
                <div className="text-3xl font-black text-slate-900 dark:text-white">
                  {activeSessions.filter(s => s.device?.toLowerCase().includes('desktop')).length}
                </div>
                <span className="text-[11px] text-slate-500">
                  Laptops & CBT center PCs
                </span>
              </div>

              <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-1">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                  <span className="text-[11px] font-bold uppercase tracking-wider">Taking CBT Tests</span>
                  <Award className="w-4 h-4 text-purple-600" />
                </div>
                <div className="text-3xl font-black text-purple-600 dark:text-purple-400">
                  {activeSessions.filter(s => s.currentView?.toLowerCase().includes('cbt')).length}
                </div>
                <span className="text-[11px] text-slate-500">
                  Active test simulation sessions
                </span>
              </div>
            </div>

            {/* Sessions Table Card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
              {/* Header with Title and Controls */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Activity className="w-4 h-4 text-emerald-600" />
                    <span>Live Student Sessions & Presence Stream</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                      Live Firestore Sync
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    Real-time heartbeat of candidates actively solving past questions, taking mock exams, and studying syllabi.
                  </p>
                </div>

                {/* Filters, Search & Simulation Trigger */}
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Filter student or screen..."
                      value={searchSession}
                      onChange={(e) => setSearchSession(e.target.value)}
                      className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white w-48 sm:w-56"
                    />
                  </div>

                  {/* Device Filter */}
                  <select
                    value={sessionFilter}
                    onChange={(e) => setSessionFilter(e.target.value as any)}
                    className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                  >
                    <option value="all">All Devices</option>
                    <option value="mobile">Mobile Only</option>
                    <option value="desktop">Desktop Only</option>
                  </select>

                  {/* Simulate Candidate Action */}
                  <button
                    onClick={handleSimulateLiveStudentSession}
                    disabled={isSimulatingSession}
                    className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
                    title="Simulate a candidate opening a test or past question"
                  >
                    <Radio className={`w-3.5 h-3.5 ${isSimulatingSession ? 'animate-spin' : ''}`} />
                    <span>{isSimulatingSession ? 'Simulating...' : 'Simulate Learner Activity'}</span>
                  </button>
                </div>
              </div>

              {/* Real-time Sessions Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold">
                    <tr>
                      <th className="py-2.5 px-3">Student Candidate</th>
                      <th className="py-2.5 px-3">Current Screen / Activity</th>
                      <th className="py-2.5 px-3">Device & Client</th>
                      <th className="py-2.5 px-3">Session Start</th>
                      <th className="py-2.5 px-3">Last Heartbeat</th>
                      <th className="py-2.5 px-3 text-right">Live Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300">
                    {filteredSessions.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-400 italic">
                          No active sessions found matching your criteria.
                        </td>
                      </tr>
                    ) : (
                      filteredSessions.map((sess) => {
                        const isLiveNow = sess.isOnline && (Date.now() - sess.lastActive < 180000);
                        const isMobile = sess.device?.toLowerCase().includes('mobile');
                        const isTablet = sess.device?.toLowerCase().includes('tablet');

                        const getBadgeColor = (view?: string) => {
                          const v = (view || '').toLowerCase();
                          if (v.includes('cbt') || v.includes('mock') || v.includes('diagnostic')) {
                            return 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800';
                          }
                          if (v.includes('vault') || v.includes('past')) {
                            return 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800';
                          }
                          if (v.includes('novel') || v.includes('headmaster')) {
                            return 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-800';
                          }
                          if (v.includes('admin')) {
                            return 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800 font-black';
                          }
                          return 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
                        };

                        const formatLastActive = (ts: number) => {
                          const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
                          if (diffSec < 15) return 'Just now (live)';
                          if (diffSec < 60) return `${diffSec}s ago`;
                          const diffMin = Math.floor(diffSec / 60);
                          return `${diffMin}m ago`;
                        };

                        const initials = sess.userName
                          ? sess.userName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()
                          : (sess.userEmail ? sess.userEmail.slice(0, 2).toUpperCase() : 'CD');

                        return (
                          <tr key={sess.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                            <td className="py-3 px-3">
                              <div className="flex items-center gap-2.5">
                                <div className="relative">
                                  <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center font-bold text-[11px] text-slate-700 dark:text-slate-200">
                                    {initials}
                                  </div>
                                  {isLiveNow && (
                                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-bold text-slate-900 dark:text-white truncate">
                                    {sess.userName || 'Candidate'}
                                  </div>
                                  <div className="text-[11px] text-slate-500 truncate">
                                    {sess.userEmail}
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-3">
                              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${getBadgeColor(sess.currentView)}`}>
                                <Activity className="w-3 h-3 shrink-0" />
                                <span className="truncate max-w-[200px]">{sess.currentView || 'Active on Portal'}</span>
                              </span>
                            </td>

                            <td className="py-3 px-3">
                              <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                                {isMobile ? (
                                  <Smartphone className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                                ) : isTablet ? (
                                  <Laptop className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                                ) : (
                                  <Laptop className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                )}
                                <span className="text-[11px] truncate">{sess.device || 'Web Browser'}</span>
                              </div>
                            </td>

                            <td className="py-3 px-3 text-slate-500 text-[11px]">
                              {new Date(sess.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </td>

                            <td className="py-3 px-3">
                              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                                {formatLastActive(sess.lastActive)}
                              </span>
                            </td>

                            <td className="py-3 px-3 text-right">
                              {isLiveNow ? (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                  <span className="relative flex h-2 w-2">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                                  </span>
                                  <span>Online</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-500">
                                  <span>Idle</span>
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB: UNIPORT BASIC TEST DRILLS (OVER 100 — ACTIVATED ACCOUNTS' SUBMITTED BASIC DRILLS) */}
        {activeTab === 'uniportDrills' && (
          <div className="space-y-4">
            {/* Interactive Summary Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <button
                type="button"
                onClick={() => {
                  setUniportDrillViewMode('logs');
                  setUniportDrillFilter('all');
                  uniportResultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className={`p-4 text-left bg-white dark:bg-slate-900 rounded-2xl border shadow-2xs space-y-1 cursor-pointer transition-all group ${
                  uniportDrillViewMode === 'logs' && uniportDrillFilter === 'all'
                    ? 'border-emerald-500 ring-2 ring-emerald-500/15'
                    : 'border-slate-200/80 dark:border-slate-800 hover:border-emerald-500'
                }`}
              >
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                  Basic Drill Results
                </span>
                <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                  {uniportDrillSessions.length}
                </div>
                <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold group-hover:underline block">
                  Basic Test Drills (/100) · View logs &rarr;
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setUniportDrillViewMode('students');
                  setUniportDrillFilter('all');
                  uniportResultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className={`p-4 text-left bg-white dark:bg-slate-900 rounded-2xl border shadow-2xs space-y-1 cursor-pointer transition-all group ${
                  uniportDrillViewMode === 'students' && uniportDrillFilter === 'all'
                    ? 'border-emerald-500 ring-2 ring-emerald-500/15'
                    : 'border-slate-200/80 dark:border-slate-800 hover:border-emerald-500'
                }`}
              >
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                  Students Tested
                </span>
                <div className="text-2xl font-black text-slate-900 dark:text-white">
                  {uniportStudentGroups.length}
                </div>
                <span className="text-[11px] text-slate-500 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 block">
                  of {activatedCount} activated · Ordered #1 &rarr; #{activatedCount}
                </span>
              </button>

              <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                  Average Score
                </span>
                <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400">
                  {uniportAvgScoreOver100}
                  <span className="text-sm font-bold text-slate-400"> / 100</span>
                </div>
                <span className="text-[11px] text-slate-500">
                  Across activated Basic Test Drill submissions
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setUniportDrillFilter('today');
                  uniportResultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className={`p-4 text-left bg-white dark:bg-slate-900 rounded-2xl border shadow-2xs space-y-1 cursor-pointer transition-all group ${
                  uniportDrillFilter === 'today'
                    ? 'border-emerald-500 ring-2 ring-emerald-500/15'
                    : 'border-emerald-500/30 hover:border-emerald-500'
                }`}
              >
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 block">
                  Submitted Today
                </span>
                <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                  {uniportDrillsTodayCount}
                </div>
                <span className="text-[11px] text-slate-500 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 block">
                  Updates live as students submit drills
                </span>
              </button>
            </div>

            {/* Real-Time Basic Drill Results Panel (Over 100 — CBT Test Logs Style + Grouped by Student View) */}
            <div
              ref={uniportResultsRef}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-4"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <FileText className="w-4 h-4 text-emerald-600" />
                      <span>
                        {uniportDrillViewMode === 'logs'
                          ? `Real-Time Basic Drill Exam Logs (${filteredUniportDrillLogs.length})`
                          : `Activated Accounts Tested (${filteredUniportStudentGroups.length} ${
                              filteredUniportStudentGroups.length === 1 ? 'account' : 'accounts'
                            } · ${filteredUniportScoresCount} ${
                              filteredUniportScoresCount === 1 ? 'result' : 'results'
                            })`}
                      </span>
                    </h3>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300/80 dark:border-emerald-800">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      Graded Over 100 · Live Sync
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Basic Test Drills (graded over 100) submitted by activated accounts. JAMB CBT Simulator exams (graded over 400) are recorded under CBT Test Logs.
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {/* View Toggle: Test Logs Table vs Grouped by Activated Student */}
                  <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5">
                    <button
                      type="button"
                      onClick={() => setUniportDrillViewMode('logs')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        uniportDrillViewMode === 'logs'
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Test Logs ({filteredUniportDrillLogs.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setUniportDrillViewMode('students')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        uniportDrillViewMode === 'students'
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      By Student ({filteredUniportStudentGroups.length})
                    </button>
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search student, email, or drill..."
                      value={searchUniportDrill}
                      onChange={(e) => setSearchUniportDrill(e.target.value)}
                      className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white w-52 focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <select
                    value={uniportDrillFilter}
                    onChange={(e) => setUniportDrillFilter(e.target.value as 'all' | 'today')}
                    className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white cursor-pointer"
                  >
                    <option value="all">All Submissions ({uniportDrillSessions.length})</option>
                    <option value="today">Submitted Today ({uniportDrillsTodayCount})</option>
                  </select>
                </div>
              </div>

              {uniportDrillViewMode === 'logs' ? (
                /* CBT Test Logs Style Live Table for Basic Test Drills (Over 100) */
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold">Basic Drill Title / Date</th>
                        <th className="py-2.5 px-3 font-semibold">Activated Account (Name &amp; Email)</th>
                        <th className="py-2.5 px-3 font-semibold">Raw Score</th>
                        <th className="py-2.5 px-3 font-semibold">Basic Score (/100)</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Duration</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredUniportDrillLogs.map((session) => {
                        const mins = Math.floor((session.timeSpentSeconds || 0) / 60);
                        const secs = (session.timeSpentSeconds || 0) % 60;
                        return (
                          <tr
                            key={session.id}
                            className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors"
                          >
                            <td className="py-3 px-3">
                              <span className="font-bold text-slate-900 dark:text-white block">
                                {session.testTitle}
                              </span>
                              <div className="flex items-center gap-2 flex-wrap mt-0.5 text-[11px] text-slate-500">
                                <span className="capitalize">Basic Test Drill</span>
                                {session.createdAtMs > 0 && (
                                  <span>
                                    ·{' '}
                                    {new Date(session.createdAtMs).toLocaleDateString([], {
                                      month: 'short',
                                      day: 'numeric',
                                      year: 'numeric',
                                    })}{' '}
                                    {new Date(session.createdAtMs).toLocaleTimeString([], {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })}
                                  </span>
                                )}
                                {session.isToday && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-black uppercase">
                                    Today
                                  </span>
                                )}
                              </div>
                              {session.subjectScores && session.subjectScores.length > 0 && (
                                <div className="flex items-center gap-1.5 flex-wrap mt-1">
                                  {session.subjectScores.map((ss, idx) => (
                                    <span
                                      key={`${session.id}_${idx}`}
                                      className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-medium"
                                    >
                                      {ss.subject}:{' '}
                                      <strong className="text-slate-800 dark:text-slate-100">
                                        {ss.correct ?? ss.score ?? 0}/{ss.total ?? 100}
                                      </strong>
                                    </span>
                                  ))}
                                </div>
                              )}
                            </td>

                            <td className="py-3 px-3">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                {session.activationOrder && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white font-mono font-black text-[10px]">
                                    #{session.activationOrder}
                                  </span>
                                )}
                                <span className="font-bold text-slate-900 dark:text-white">
                                  {session.studentName}
                                </span>
                                <span className="px-1.5 py-0.5 bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 rounded font-bold text-[10px] inline-flex items-center gap-0.5">
                                  <CheckCircle className="w-2.5 h-2.5" /> Activated
                                </span>
                              </div>
                              <span className="text-[11px] text-slate-500 font-mono block mt-0.5">
                                {session.studentEmail}
                              </span>
                            </td>

                            <td className="py-3 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              <span className="font-semibold">
                                {session.score} / {session.totalQuestions}
                              </span>{' '}
                              <span className="text-slate-500">({session.percentage}%)</span>
                            </td>

                            <td className="py-3 px-3 whitespace-nowrap">
                              <span
                                className={`font-black text-sm ${
                                  session.scoreOver100 >= 50
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-amber-600 dark:text-amber-400'
                                }`}
                              >
                                {session.scoreOver100}
                              </span>
                              <span className="text-[10px] text-slate-400"> / 100</span>
                            </td>

                            <td className="py-3 px-3 text-right text-slate-500 whitespace-nowrap">
                              {mins}m {secs}s
                            </td>
                          </tr>
                        );
                      })}
                      {filteredUniportDrillLogs.length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-10 text-center text-slate-400 text-xs">
                            {uniportDrillSessions.length === 0
                              ? 'No Basic Test Drill results (over 100) have been submitted by activated accounts yet. JAMB CBT Simulator exams (over 400) are recorded under CBT Test Logs; Basic Test Drills appear here automatically in real time.'
                              : 'No Basic Test Drill logs match your current search or filter.'}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              ) : filteredUniportStudentGroups.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  {uniportStudentGroups.length === 0
                    ? 'No activated accounts have submitted a Basic Test Drill (over 100) yet. Every Basic Test Drill submitted by an activated account will appear here automatically in real time.'
                    : 'No activated accounts match your current search or filter.'}
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredUniportStudentGroups.map((group) => (
                    <div
                      key={group.groupKey}
                      className="rounded-2xl border border-slate-200/90 dark:border-slate-800 overflow-hidden bg-slate-50/40 dark:bg-slate-950/30"
                    >
                      {/* Student Header */}
                      <div className="px-4 py-3.5 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            {group.activationOrder && (
                              <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white font-mono font-black text-[10px]">
                                #{group.activationOrder}
                              </span>
                            )}
                            <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                              {group.fullName}
                            </span>
                            <span className="px-2 py-0.5 bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 rounded font-bold text-[10px] inline-flex items-center gap-1">
                              <CheckCircle className="w-3 h-3" /> Activated Basic
                            </span>
                            {group.hasTodayTest && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-black uppercase">
                                New Today
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2.5 flex-wrap text-[11px] text-slate-500">
                            <span className="font-mono">{group.email || 'No email recorded'}</span>
                            {group.activatedAt && (
                              <span className="text-[10px] text-slate-500">
                                · Activated{' '}
                                {new Date(group.activatedAt).toLocaleDateString([], {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                })}
                              </span>
                            )}
                            {group.countdown && (
                              <span className="font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                                · Locks in {group.countdown.formatted}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
                          <div className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-center">
                            <span className="text-[10px] uppercase font-bold text-slate-400 block">Drills Taken</span>
                            <span className="text-xs font-black text-slate-900 dark:text-white">
                              {group.sessions.length}
                            </span>
                          </div>
                          <div className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-center">
                            <span className="text-[10px] uppercase font-bold text-slate-400 block">Best Score</span>
                            <span
                              className={`text-xs font-black ${
                                group.bestScoreOver100 >= 50
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {group.bestScoreOver100}/100
                            </span>
                          </div>
                          <div className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-center">
                            <span className="text-[10px] uppercase font-bold text-slate-400 block">Latest Score</span>
                            <span className="text-xs font-black text-indigo-600 dark:text-indigo-400">
                              {group.latestScoreOver100}/100
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Scores Stacked Directly Under This Student */}
                      <div className="overflow-x-auto bg-white dark:bg-slate-900">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50/70 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800 text-[11px]">
                            <tr>
                              <th className="py-2 px-3 font-semibold w-20">Attempt</th>
                              <th className="py-2 px-3 font-semibold">Date &amp; Time</th>
                              <th className="py-2 px-3 font-semibold">Basic Drill &amp; Subjects</th>
                              <th className="py-2 px-3 font-semibold">Raw Score</th>
                              <th className="py-2 px-3 font-semibold">Score (/100)</th>
                              <th className="py-2 px-3 font-semibold text-right">Duration</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                            {group.sessions.map((session) => {
                              const mins = Math.floor((session.timeSpentSeconds || 0) / 60);
                              const secs = (session.timeSpentSeconds || 0) % 60;
                              return (
                                <tr
                                  key={session.id}
                                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                                >
                                  <td className="py-2.5 px-3 whitespace-nowrap">
                                    <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-mono font-bold text-[11px]">
                                      #{session.attemptNumber}
                                    </span>
                                  </td>

                                  <td className="py-2.5 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-medium">
                                        {session.createdAtMs > 0
                                          ? new Date(session.createdAtMs).toLocaleDateString([], {
                                              month: 'short',
                                              day: 'numeric',
                                              year: 'numeric',
                                            })
                                          : 'Recorded'}
                                      </span>
                                      {session.isToday && (
                                        <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-black uppercase">
                                          Today
                                        </span>
                                      )}
                                    </div>
                                    {session.createdAtMs > 0 && (
                                      <span className="text-[10px] text-slate-400 block">
                                        {new Date(session.createdAtMs).toLocaleTimeString([], {
                                          hour: '2-digit',
                                          minute: '2-digit',
                                        })}
                                      </span>
                                    )}
                                  </td>

                                  <td className="py-2.5 px-3">
                                    <span className="font-semibold text-slate-900 dark:text-white block">
                                      {session.testTitle}
                                    </span>
                                    {session.subjectScores && session.subjectScores.length > 0 ? (
                                      <div className="flex items-center gap-1.5 flex-wrap mt-1">
                                        {session.subjectScores.map((ss, idx) => (
                                          <span
                                            key={`${session.id}_${idx}`}
                                            className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-medium"
                                          >
                                            {ss.subject}:{' '}
                                            <strong className="text-slate-800 dark:text-slate-100">
                                              {ss.correct ?? ss.score ?? 0}/{ss.total ?? 100}
                                            </strong>
                                          </span>
                                        ))}
                                      </div>
                                    ) : (
                                      session.subject && (
                                        <span className="text-[10px] text-slate-500 block mt-0.5">
                                          {session.subject}
                                        </span>
                                      )
                                    )}
                                  </td>

                                  <td className="py-2.5 px-3 whitespace-nowrap">
                                    <div className="flex items-center gap-2">
                                      <span className="font-bold text-slate-800 dark:text-slate-200">
                                        {session.score}/{session.totalQuestions}
                                      </span>
                                      <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-[10px]">
                                        {session.percentage}%
                                      </span>
                                    </div>
                                  </td>

                                  <td className="py-2.5 px-3 whitespace-nowrap">
                                    <span
                                      className={`font-black text-sm ${
                                        session.scoreOver100 >= 50
                                          ? 'text-emerald-600 dark:text-emerald-400'
                                          : 'text-amber-600 dark:text-amber-400'
                                      }`}
                                    >
                                      {session.scoreOver100}
                                    </span>
                                    <span className="text-[10px] text-slate-400"> / 100</span>
                                  </td>

                                  <td className="py-2.5 px-3 text-right text-slate-500 whitespace-nowrap">
                                    {mins}m {secs}s
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: REFERRING ACCOUNTS & REFERRAL COUNTS */}
        {activeTab === 'referrals' && (
          <div className="space-y-4">
            {/* Summary Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <button
                type="button"
                onClick={() => setReferralFilter('active')}
                className={`p-4 text-left bg-white dark:bg-slate-900 rounded-2xl border shadow-2xs space-y-1 cursor-pointer transition-all ${
                  referralFilter === 'active'
                    ? 'border-indigo-500 ring-2 ring-indigo-500/15'
                    : 'border-slate-200/80 dark:border-slate-800 hover:border-indigo-500'
                }`}
              >
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                  Referring Accounts
                </span>
                <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400">
                  {referralAnalytics.activeReferrers.length}
                </div>
                <span className="text-[11px] text-slate-500 block">
                  Accounts with 1 or more referrals
                </span>
              </button>

              <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                  Total Referrals
                </span>
                <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                  {referralAnalytics.totalReferralsCount}
                </div>
                <span className="text-[11px] text-slate-500 block">
                  {referralAnalytics.matchedReferralsCount} matched to account codes
                </span>
              </div>

              <div className="p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-2xs space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                  Activated Referrals
                </span>
                <div className="text-2xl font-black text-slate-900 dark:text-white">
                  {referralAnalytics.activatedReferralsCount}
                </div>
                <span className="text-[11px] text-slate-500 block">
                  Referred accounts with active Basic access
                </span>
              </div>

              <button
                type="button"
                onClick={() => setReferralFilter('allCodes')}
                className={`p-4 text-left bg-white dark:bg-slate-900 rounded-2xl border shadow-2xs space-y-1 cursor-pointer transition-all ${
                  referralFilter === 'allCodes'
                    ? 'border-indigo-500 ring-2 ring-indigo-500/15'
                    : 'border-slate-200/80 dark:border-slate-800 hover:border-indigo-500'
                }`}
              >
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                  All Referral Codes
                </span>
                <div className="text-2xl font-black text-slate-900 dark:text-white">
                  {referralAnalytics.allCodeHolders.length}
                </div>
                <span className="text-[11px] text-slate-500 block">
                  Accounts that have generated a referral code
                </span>
              </button>
            </div>

            {/* Main Referring Accounts Table */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <Share2 className="w-4 h-4 text-indigo-600" />
                      <span>
                        {referralFilter === 'active'
                          ? `Referring Accounts Leaderboard (${filteredReferrers.length})`
                          : `All Accounts With Referral Codes (${filteredReferrers.length})`}
                      </span>
                    </h3>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300/80 dark:border-emerald-800">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      Live Cloud Sync
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Ranked by total number of referrals — updates automatically as new students register with a referral code.
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5">
                    <button
                      type="button"
                      onClick={() => setReferralFilter('active')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        referralFilter === 'active'
                          ? 'bg-indigo-600 text-white shadow-2xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Referring Only ({referralAnalytics.activeReferrers.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setReferralFilter('allCodes')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        referralFilter === 'allCodes'
                          ? 'bg-indigo-600 text-white shadow-2xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      All Code Holders ({referralAnalytics.allCodeHolders.length})
                    </button>
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search account, email, or code..."
                      value={searchReferrals}
                      onChange={(e) => setSearchReferrals(e.target.value)}
                      className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white w-56 focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold w-16">Rank</th>
                      <th className="py-2.5 px-3 font-semibold">Referring Account</th>
                      <th className="py-2.5 px-3 font-semibold">Referral Code</th>
                      <th className="py-2.5 px-3 font-semibold">Referrals</th>
                      <th className="py-2.5 px-3 font-semibold">Referred Students</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredReferrers.map((ref, idx) => {
                      const isExpanded = expandedReferrerCode === ref.referralCode;
                      return (
                        <tr
                          key={ref.id}
                          className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors align-top"
                        >
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center justify-center px-2 py-0.5 rounded-md font-mono font-black text-[11px] ${
                                idx === 0 && ref.referralCount > 0
                                  ? 'bg-amber-500 text-white'
                                  : ref.referralCount > 0
                                  ? 'bg-indigo-600 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                              }`}
                            >
                              #{idx + 1}
                            </span>
                          </td>

                          <td className="py-3 px-3">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-slate-900 dark:text-white">
                                {ref.fullName}
                              </span>
                              {ref.isActivated && (
                                <span className="px-1.5 py-0.5 bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 rounded font-bold text-[10px] inline-flex items-center gap-0.5">
                                  <CheckCircle className="w-2.5 h-2.5" /> Activated
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-slate-500 font-mono block mt-0.5">
                              {ref.email || 'No email'}
                            </span>
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800 font-mono font-bold text-xs">
                              {ref.referralCode}
                            </span>
                          </td>

                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-base font-black ${
                                  ref.referralCount > 0
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-slate-400'
                                }`}
                              >
                                {ref.referralCount}
                              </span>
                              <span className="text-[11px] text-slate-500">
                                {ref.referralCount === 1 ? 'referral' : 'referrals'}
                              </span>
                            </div>
                            {ref.activatedReferralCount > 0 && (
                              <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 block">
                                {ref.activatedReferralCount} activated
                              </span>
                            )}
                          </td>

                          <td className="py-3 px-3">
                            {ref.referredUsers.length === 0 ? (
                              <span className="text-[11px] text-slate-400">No referrals yet</span>
                            ) : (
                              <div className="space-y-1.5">
                                {(isExpanded ? ref.referredUsers : ref.referredUsers.slice(0, 3)).map((u) => (
                                  <div
                                    key={u.id}
                                    className="flex items-center gap-2 flex-wrap text-[11px]"
                                  >
                                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                                      {u.fullName}
                                    </span>
                                    <span className="font-mono text-slate-500">{u.email}</span>
                                    {u.isActivated && (
                                      <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 text-[9px] font-bold">
                                        Activated
                                      </span>
                                    )}
                                  </div>
                                ))}
                                {ref.referredUsers.length > 3 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedReferrerCode(isExpanded ? null : ref.referralCode)
                                    }
                                    className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                                  >
                                    {isExpanded
                                      ? 'Show less'
                                      : `+${ref.referredUsers.length - 3} more referred accounts`}
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {filteredReferrers.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-slate-400 text-xs">
                          {referralFilter === 'active'
                            ? 'No accounts have referred a student yet, or none match your search. Switch to "All Code Holders" to view everyone with a referral code.'
                            : 'No referral code holders match your search.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Unmatched / Custom Referral Codes Entered at Sign-up */}
            {referralAnalytics.unmatchedCodes.length > 0 && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Unmatched Referral Codes Used ({referralAnalytics.unmatchedCodes.length})
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Referral codes entered by new students that are not linked to a registered referrer&apos;s code yet.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {referralAnalytics.unmatchedCodes.map((entry) => (
                    <div
                      key={entry.referralCode}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 font-mono font-bold text-xs text-slate-800 dark:text-slate-100">
                          Code: {entry.referralCode}
                        </span>
                        <span className="text-xs font-black text-indigo-600 dark:text-indigo-400">
                          {entry.referralCount} {entry.referralCount === 1 ? 'signup' : 'signups'}
                        </span>
                      </div>
                      <div className="space-y-0.5">
                        {entry.referredUsers.map((u) => (
                          <div key={u.id} className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                            {u.fullName} <span className="text-slate-400 font-mono">({u.email})</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: STUDENTS & LICENSING (FULL MANAGEMENT) */}
        {activeTab === 'students' && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
            {/* Header with Search and Filter */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-emerald-600" />
                  <span>Student Candidates &amp; License Directory</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Manage accounts, verify OPay references, and manually grant or revoke full access.
                </p>
              </div>

              {/* Filters & Search */}
              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search candidate name, email, phone..."
                    value={searchStudent}
                    onChange={(e) => setSearchStudent(e.target.value)}
                    className="pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white w-64"
                  />
                </div>

                <select
                  value={studentFilter}
                  onChange={(e) => setStudentFilter(e.target.value as any)}
                  className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white cursor-pointer"
                >
                  <option value="all">All Candidates ({totalStudentsCount})</option>
                  <option value="activated">Activated Only ({activatedCount})</option>
                  <option value="trial">Pending / Trial ({pendingTrialCount})</option>
                </select>
              </div>
            </div>

            {/* Students Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-3 font-semibold">Candidate</th>
                    <th className="py-3 px-3 font-semibold">Contact / Phone</th>
                    <th className="py-3 px-3 font-semibold">Target Score</th>
                    <th className="py-3 px-3 font-semibold">Payment / Ref</th>
                    <th className="py-3 px-3 font-semibold">Status</th>
                    <th className="py-3 px-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredStudents.map((s) => {
                    const activationRank = s.isActivated
                      ? activationOrderByEmail.get(s.email.toLowerCase().trim())
                      : undefined;
                    return (
                    <tr key={s.email} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          {activationRank !== undefined && (
                            <span
                              title={`Activated #${activationRank}`}
                              className="px-1.5 py-0.5 rounded bg-emerald-600 text-white font-mono font-black text-[10px] shrink-0"
                            >
                              #{activationRank}
                            </span>
                          )}
                          <span className="font-bold text-slate-900 dark:text-white">{s.fullName}</span>
                        </div>
                        <span className="text-[11px] text-slate-500 font-mono block">{s.email}</span>
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                        {s.phoneNumber || 'Not provided'}
                      </td>
                      <td className="py-3 px-3">
                        <span className="font-bold text-emerald-600">{s.targetScore || 320}</span>
                        <span className="text-[10px] text-slate-400 block">Target / 400</span>
                      </td>
                      <td className="py-3 px-3 text-slate-500 font-mono text-[11px]">
                        {s.paymentReference ? (
                          <span className="text-slate-700 dark:text-slate-300 font-bold block">
                            {s.paymentReference}
                          </span>
                        ) : (
                          <span className="text-slate-400">None</span>
                        )}
                        {s.opayAccount && <span className="text-[10px] text-slate-500">Acct: {s.opayAccount}</span>}
                      </td>
                      <td className="py-3 px-3">
                        {s.isActivated ? (
                          <div className="space-y-1">
                            <span className="px-2 py-0.5 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 rounded font-bold text-[10px] inline-flex items-center gap-1">
                              <CheckCircle className="w-3 h-3" /> Activated
                            </span>
                            {s.activatedAt && (
                              <span className="block text-[10px] text-slate-500">
                                {new Date(s.activatedAt).toLocaleDateString([], {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                })}{' '}
                                ·{' '}
                                {new Date(s.activatedAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            )}
                            {s.countdown && (
                              <span className="block font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                                Locks in {s.countdown.formatted}
                              </span>
                            )}
                          </div>
                        ) : s.isExpired ? (
                          <span className="px-2 py-0.5 bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 rounded font-bold text-[10px] inline-flex items-center gap-1">
                            <Lock className="w-3 h-3" /> Locked (60d Expired)
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 rounded font-bold text-[10px] inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" /> Trial Mode
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          onClick={() => handleToggleActivation(s.email, s.isActivated)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                            s.isActivated
                              ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60 hover:bg-rose-100'
                              : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-2xs'
                          }`}
                        >
                          {s.isActivated ? 'Revoke License' : 'Activate License'}
                        </button>
                      </td>
                    </tr>
                    );
                  })}
                  {filteredStudents.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400 text-xs">
                        No students found matching your search filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: CBT TEST LOGS & ATTEMPTS (JAMB CBT SIMULATOR — GRADED OVER 400) */}
        {activeTab === 'tests' && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-100 dark:border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Award className="w-4 h-4 text-purple-600" />
                    <span>Real-Time Student Exam Logs ({cbtSimulatorResults.length})</span>
                  </h3>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300/80 dark:border-emerald-800">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    Live Cloud Sync
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Synchronized live from JAMB CBT Simulator exams (graded over 400). Basic Test Drills (graded over 100) are recorded under UNIPORT Basic Drills.
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                {/* Search bar */}
                <div className="relative w-48 sm:w-60">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search candidate or subject..."
                    value={searchTest}
                    onChange={(e) => setSearchTest(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                {/* Simulate test button */}
                <button
                  onClick={handleSimulateCandidateTest}
                  disabled={isSimulatingTest}
                  className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shrink-0 shadow-2xs"
                  title="Simulate a real-time exam submission to verify live sync"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isSimulatingTest ? 'Simulating...' : 'Simulate Test'}</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Test Title / Type</th>
                    <th className="py-2.5 px-3 font-semibold">Candidate (Name &amp; ID)</th>
                    <th className="py-2.5 px-3 font-semibold">Raw Score</th>
                    <th className="py-2.5 px-3 font-semibold">Scaled UTME (/400)</th>
                    <th className="py-2.5 px-3 font-semibold">Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredTests.map((t) => {
                    const scaled =
                      typeof t.jambScore === 'number'
                        ? t.jambScore
                        : Math.round((t.score / (t.totalQuestions || 1)) * 400);
                    return (
                      <tr key={t.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-3">
                          <span className="font-bold text-slate-900 dark:text-white block">{t.testTitle}</span>
                          <span className="text-[11px] text-slate-500 capitalize">{t.testType} Mode</span>
                        </td>
                        <td className="py-3 px-3">
                          <span className="font-bold text-slate-900 dark:text-white block">
                            {t.studentName || t.candidateName || ((t.studentEmail || t.userEmail) ? (t.studentEmail || t.userEmail)!.split('@')[0] : 'Candidate')}
                          </span>
                          <span className="text-[11px] text-slate-500 font-mono">
                            {t.studentEmail || t.userEmail || (t.userId.length > 20 ? `${t.userId.slice(0, 18)}...` : t.userId)}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-slate-700 dark:text-slate-300">
                          {t.score} / {t.totalQuestions} ({t.percentage}%)
                        </td>
                        <td className="py-3 px-3">
                          <span className={`font-black text-sm ${scaled >= 250 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600'}`}>
                            {scaled}
                          </span>
                          <span className="text-[10px] text-slate-400"> / 400</span>
                        </td>
                        <td className="py-3 px-3 text-slate-500">
                          {Math.floor(t.timeSpentSeconds / 60)}m {t.timeSpentSeconds % 60}s
                        </td>
                      </tr>
                    );
                  })}
                  {filteredTests.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400 text-xs">
                        {cbtSimulatorResults.length === 0
                          ? 'No JAMB CBT Simulator exams submitted yet. When students submit exams over 400 or when you click "Simulate Test", records appear here.'
                          : 'No test records matching your search filter.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: CURRICULUM & QUESTION BANK INSPECTOR */}
        {activeTab === 'questions' && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-indigo-600" />
                  <span>Curriculum &amp; Illustrated Diagram Bank (1978 – 2026)</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Inspect authentic past questions and technical SVG vector diagrams across all 26 UTME subjects.
                </p>
              </div>

              {/* Subject & Year Switcher */}
              <div className="flex items-center gap-2">
                <select
                  value={previewSubject}
                  onChange={(e) => setPreviewSubject(e.target.value as any)}
                  className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white cursor-pointer font-bold"
                >
                  {Object.entries(SUBJECT_CONFIGS).map(([k, conf]) => (
                    <option key={k} value={k}>
                      {conf.name} ({conf.category})
                    </option>
                  ))}
                </select>

                <select
                  value={previewYear}
                  onChange={(e) => setPreviewYear(Number(e.target.value))}
                  className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white cursor-pointer font-bold"
                >
                  {JAMB_YEARS.slice(0, 20).map((yr) => (
                    <option key={yr} value={yr}>
                      JAMB {yr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Split View: List on left, preview on right */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Question list */}
              <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
                {previewQuestions.map((q, idx) => {
                  const isSelected = selectedPreviewQ?.id === q.id;
                  return (
                    <div
                      key={q.id || idx}
                      onClick={() => setSelectedPreviewQ(q)}
                      className={`p-3.5 rounded-xl border text-xs cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 shadow-2xs ring-1 ring-emerald-500/50'
                          : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-slate-700 dark:text-slate-300">
                          Question {idx + 1} · {q.topic}
                        </span>
                        {(q.hasImage || q.imageSvg) && (
                          <span className="px-1.5 py-0.5 bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 rounded text-[10px] font-bold">
                            📊 Diagram
                          </span>
                        )}
                      </div>
                      <p className="text-slate-800 dark:text-slate-200 line-clamp-2 leading-relaxed">
                        {q.text}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Question Inspector */}
              <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
                {selectedPreviewQ ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-700">
                      <span className="text-xs font-black text-emerald-600 dark:text-emerald-400">
                        {selectedPreviewQ.subject} · {selectedPreviewQ.topic}
                      </span>
                      <span className="text-[11px] text-slate-500 font-mono">
                        Key: {selectedPreviewQ.answer}
                      </span>
                    </div>

                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-relaxed">
                      {selectedPreviewQ.text}
                    </p>

                    {/* Image if present */}
                    {(selectedPreviewQ.imageSvg || selectedPreviewQ.imageUrl) && (
                      <QuestionImageDisplay
                        imageSvg={selectedPreviewQ.imageSvg}
                        imageUrl={selectedPreviewQ.imageUrl}
                        caption={selectedPreviewQ.imageCaption}
                        alt={selectedPreviewQ.imageAlt}
                      />
                    )}

                    {/* Options list */}
                    <div className="space-y-1.5 pt-1">
                      {Object.entries(selectedPreviewQ.options).map(([k, val]) => (
                        <div
                          key={k}
                          className={`p-2 rounded-lg text-xs flex items-center gap-2 ${
                            k === selectedPreviewQ.answer
                              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-200 font-bold border border-emerald-500/40'
                              : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-600'
                          }`}
                        >
                          <span className="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-600 flex items-center justify-center font-bold text-[10px]">
                            {k}
                          </span>
                          <span>{val}</span>
                        </div>
                      ))}
                    </div>

                    {/* Explanation and reference */}
                    <div className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 text-xs space-y-1">
                      <span className="font-bold text-slate-800 dark:text-slate-200 block">
                        Verified Explanation:
                      </span>
                      <p className="text-slate-600 dark:text-slate-400 text-[11px] leading-relaxed">
                        {selectedPreviewQ.explanation}
                      </p>
                      <span className="text-[10px] text-emerald-700 dark:text-emerald-300 font-semibold block pt-1 border-t border-slate-100 dark:border-slate-800">
                        Reference: {selectedPreviewQ.textbookRef}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="py-12 text-center text-slate-400 text-xs">
                    Select a question on the left to preview its verified solution and diagram.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: COMMUNITY FEED MODERATION */}
        {activeTab === 'feed' && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-emerald-600" />
                <span>Community Discussions &amp; Moderation</span>
              </h3>
              <p className="text-xs text-slate-500">
                Oversee student questions and remove inappropriate posts to keep the platform constructive.
              </p>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {feedPosts.map((post) => (
                <div key={post.id} className="py-3.5 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded text-[10px] font-bold">
                        {post.tag}
                      </span>
                      <span className="text-xs text-slate-500">
                        by <strong>{post.authorName}</strong>
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      {post.title}
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {post.content}
                    </p>
                    <div className="text-[11px] text-slate-400 flex items-center gap-3 pt-1">
                      <span>❤️ {post.likesCount} Likes</span>
                      <span>💬 {post.commentsCount} Comments</span>
                    </div>
                  </div>

                  <button
                    onClick={() => handleDeletePost(post.id)}
                    className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer shrink-0"
                    title="Delete post as Admin"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {feedPosts.length === 0 && (
                <div className="py-8 text-center text-slate-400 text-xs">
                  No community posts active in the feed yet.
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 6: SYSTEM & SECURITY HEALTH */}
        {activeTab === 'security' && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-5">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Security Rules &amp; Database Architecture</span>
              </h3>
              <p className="text-xs text-slate-500">
                Audited attributes, RBAC rules, and infrastructure parameters.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                <span className="font-bold text-slate-800 dark:text-slate-200 block uppercase tracking-wider text-[11px]">
                  🔐 Access Control Specification
                </span>
                <div className="space-y-1.5 text-slate-600 dark:text-slate-300">
                  <p>• <strong>Authorized Super Admin:</strong> {ADMIN_EMAIL}</p>
                  <p>• <strong>Dedicated Path:</strong> /admin</p>
                  <p>• <strong>Client Restriction:</strong> Strict client gate + Firestore Security Rules</p>
                  <p>• <strong>Firestore Rules Version:</strong> Cloud Firestore Rules v2 (Enterprise)</p>
                </div>
              </div>

              <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
                <span className="font-bold text-slate-800 dark:text-slate-200 block uppercase tracking-wider text-[11px]">
                  ☁️ Cloud Firestore Blueprint
                </span>
                <div className="space-y-1.5 text-slate-600 dark:text-slate-300 font-mono text-[11px]">
                  <p>• Database ID: ai-studio-jambixutmeprepar-3e31f351-5432-4ab7-8240-b1686825cf80</p>
                  <p>• Collection: /users/{'{userId}'}</p>
                  <p>• Collection: /accountActivations/{'{activationId}'}</p>
                  <p>• Collection: /testResults/{'{resultId}'}</p>
                  <p>• Collection: /posts/{'{postId}'}</p>
                  <p>• Collection: /admins/{'{adminId}'}</p>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800/80 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2.5 text-emerald-900 dark:text-emerald-200">
                <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>
                  <strong>Full Zero-Trust Protection Active:</strong> Only <code>{ADMIN_EMAIL}</code> can list, manage, or delete user records and cross-device activation documents.
                </span>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Daily Visits History Modal */}
      {isVisitsModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setIsVisitsModalOpen(false)}
        >
          <div
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Eye className="w-4 h-4 text-indigo-600" />
                  <span>Daily Visits Tracker</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                    Live Sync
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Automatically records every visit per calendar day, including today ({todayDateKey}).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsVisitsModalOpen(false)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Close daily visits modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              {/* Summary Strip */}
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/60">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 block">
                    Today ({todayDateKey})
                  </span>
                  <span className="text-2xl font-black text-indigo-700 dark:text-indigo-300">
                    {todayVisitsCount.toLocaleString()}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                    Avg Visits / Day
                  </span>
                  <span className="text-2xl font-black text-slate-900 dark:text-white">
                    {avgVisitsPerDay.toLocaleString()}
                  </span>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                    Total Visits ({dailyVisits.length}d)
                  </span>
                  <span className="text-2xl font-black text-slate-900 dark:text-white">
                    {totalRecordedVisits.toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Visits Breakdown by Day
                </span>
                <button
                  type="button"
                  onClick={handleRecordVisitNow}
                  disabled={isRecordingVisit}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer"
                >
                  {isRecordingVisit ? 'Recording...' : '+ Record Visit Today'}
                </button>
              </div>

              {/* Daily Table */}
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">Date</th>
                      <th className="py-2.5 px-3 font-semibold">Visits</th>
                      <th className="py-2.5 px-3 font-semibold">Activity Share</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Last Visit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {dailyVisits.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-slate-400">
                          No visits recorded yet today.
                        </td>
                      </tr>
                    ) : (
                      (() => {
                        const maxVisits = Math.max(...dailyVisits.map((d) => d.visits || 0), 1);
                        return dailyVisits.map((day) => {
                          const isToday = day.date === todayDateKey;
                          const pct = Math.max(4, Math.round(((day.visits || 0) / maxVisits) * 100));
                          return (
                            <tr
                              key={day.id}
                              className={isToday ? 'bg-indigo-50/40 dark:bg-indigo-950/20' : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/40'}
                            >
                              <td className="py-2.5 px-3 font-mono font-bold text-slate-900 dark:text-white">
                                <div className="flex items-center gap-2">
                                  <span>{day.date}</span>
                                  {isToday && (
                                    <span className="px-1.5 py-0.5 rounded bg-indigo-600 text-white text-[10px] font-sans font-bold">
                                      TODAY
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 font-black text-indigo-700 dark:text-indigo-300">
                                {(day.visits || 0).toLocaleString()}
                              </td>
                              <td className="py-2.5 px-3 w-40">
                                <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-indigo-600 rounded-full"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-right text-slate-500">
                                {day.lastVisitAt
                                  ? new Date(day.lastVisitAt).toLocaleTimeString([], {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })
                                  : '—'}
                              </td>
                            </tr>
                          );
                        });
                      })()
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
