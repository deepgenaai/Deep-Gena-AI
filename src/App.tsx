/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { Lock, LogIn, ShieldAlert, WifiOff } from 'lucide-react';
import { BubblyButton } from './components/BubblyButton';
import { DonateModal } from './components/DonateModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GlassShell } from './components/GlassShell';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import { AboutPage } from './pages/AboutPage';
import { AdminPage } from './pages/AdminPage';
import { DashboardPage } from './pages/DashboardPage';
import { JoinTeamPage } from './pages/JoinTeamPage';
import { LandingPage } from './pages/LandingPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { TermsPage } from './pages/TermsPage';
import {
  ensureDefaultConfig,
  ensureUserProfile,
  fetchPlatformConfig,
  submitDonationWithScreenshot,
} from './services/firestoreService';
import {
  ADMIN_EMAIL,
  AppRoute,
  DEFAULT_PLATFORM_CONFIG,
  DonationTierName,
  DonationTierSpec,
  PlatformConfig,
  UserProfile,
} from './types';
import { checkCooldown, stampCooldown } from './utils/rateLimit';

const IDLE_TIMEOUT_MS = 30 * 60 * 1000;

function readRouteFromPath(): AppRoute {
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (path === '/') return 'home';
  if (path === '/about') return 'about';
  if (path === '/terms') return 'terms';
  if (path === '/privacy') return 'privacy';
  if (path === '/join') return 'join';
  if (path === '/dashboard') return 'dashboard';
  if (path === '/admin') return 'admin';
  return 'notfound';
}

function DeepGenaAiApp() {
  const [route, setRoute] = useState<AppRoute>(() => readRouteFromPath());
  const [historyStack, setHistoryStack] = useState<AppRoute[]>(['home']);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [config, setConfig] = useState<PlatformConfig>(DEFAULT_PLATFORM_CONFIG);

  const [donateOpen, setDonateOpen] = useState(false);
  const [donateInitialTier, setDonateInitialTier] = useState<DonationTierName>('Standard');
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(() => !navigator.onLine);
  const idleTimerRef = useRef<number | null>(null);

  const isAdmin =
    Boolean(authUser?.emailVerified) && authUser?.email === ADMIN_EMAIL;

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref');
    if (ref) {
      try {
        window.localStorage.setItem('dga_pending_ref', ref.trim());
      } catch {
        // ignore storage errors
      }
    }
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(readRouteFromPath());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((next: AppRoute) => {
    setRoute((prev) => {
      if (prev !== next) {
        setHistoryStack((stack) => [...stack.slice(-10), prev]);
      }
      return next;
    });
    setAuthNotice(null);
    const path = next === 'home' ? '/' : next === 'notfound' ? '/404' : `/${next}`;
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleBack = useCallback(() => {
    if (route === 'home') {
      if (window.history.length > 1) {
        window.history.back();
      }
      return;
    }
    const prev = historyStack[historyStack.length - 1] || 'home';
    setHistoryStack((stack) => (stack.length > 1 ? stack.slice(0, -1) : ['home']));
    setRoute(prev);
    const path = prev === 'home' ? '/' : `/${prev}`;
    window.history.pushState({}, '', path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [historyStack, route]);

  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'platform', 'config'),
      (snap) => {
        if (snap.exists()) {
          const raw = snap.data() as Partial<PlatformConfig>;
          setConfig({
            dayStatus: raw.dayStatus === 'red' ? 'red' : 'green',
            lastActionDate: raw.lastActionDate || DEFAULT_PLATFORM_CONFIG.lastActionDate,
            totalDonations:
              typeof raw.totalDonations === 'number'
                ? raw.totalDonations
                : DEFAULT_PLATFORM_CONFIG.totalDonations,
            programTarget:
              typeof raw.programTarget === 'number' && raw.programTarget > 0
                ? raw.programTarget
                : DEFAULT_PLATFORM_CONFIG.programTarget,
            supportersCount:
              typeof raw.supportersCount === 'number'
                ? raw.supportersCount
                : DEFAULT_PLATFORM_CONFIG.supportersCount,
            programClosed: Boolean(raw.programClosed),
            lastActionAt: raw.lastActionAt,
          });
        } else {
          setConfig(DEFAULT_PLATFORM_CONFIG);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'platform/config');
      }
    );
    return unsub;
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!authUser) {
      setProfile(null);
      return;
    }
    let pendingRef: string | null = null;
    try {
      pendingRef = window.localStorage.getItem('dga_pending_ref');
    } catch {
      pendingRef = null;
    }
    const nextProfile = await ensureUserProfile(authUser, pendingRef, false);
    setProfile(nextProfile);
    if (nextProfile.referredByCode) {
      try {
        window.localStorage.removeItem('dga_pending_ref');
      } catch {
        // ignore
      }
    }
  }, [authUser]);

  const refreshConfig = useCallback(async () => {
    const nextConfig = await fetchPlatformConfig();
    setConfig(nextConfig);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setAuthUser(nextUser);
      if (nextUser) {
        try {
          if (nextUser.emailVerified && nextUser.email === ADMIN_EMAIL) {
            await ensureDefaultConfig();
          }
          let pendingRef: string | null = null;
          try {
            pendingRef = window.localStorage.getItem('dga_pending_ref');
          } catch {
            pendingRef = null;
          }
          const loaded = await ensureUserProfile(nextUser, pendingRef, true);
          setProfile(loaded);
          if (loaded.referredByCode) {
            try {
              window.localStorage.removeItem('dga_pending_ref');
            } catch {
              // ignore
            }
          }
        } catch (error) {
          setAuthNotice(
            error instanceof Error ? error.message : 'Unable to load account profile.'
          );
        }
      } else {
        setProfile(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Auto sign out after 30 minutes of inactivity
  useEffect(() => {
    if (!authUser) return;

    const resetTimer = () => {
      if (idleTimerRef.current) {
        window.clearTimeout(idleTimerRef.current);
      }
      idleTimerRef.current = window.setTimeout(() => {
        void signOut(auth);
        setProfile(null);
        setAuthNotice('Signed out automatically after 30 minutes of inactivity for your security.');
        if (route === 'dashboard' || route === 'admin') {
          navigate('home');
        }
      }, IDLE_TIMEOUT_MS);
    };

    const events: Array<keyof WindowEventMap> = [
      'mousemove',
      'keydown',
      'click',
      'scroll',
      'touchstart',
    ];
    resetTimer();
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [authUser, navigate, route]);

  const handleSignIn = useCallback(async () => {
    setAuthNotice(null);
    const waitSeconds = checkCooldown('google_signin', 5000);
    if (waitSeconds > 0) {
      setAuthNotice(`Please wait ${waitSeconds} seconds before trying to sign in again.`);
      return;
    }
    stampCooldown('google_signin');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setAuthNotice(
        error instanceof Error ? error.message : 'Google Sign In could not be completed.'
      );
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    setAuthNotice(null);
    try {
      await signOut(auth);
      setProfile(null);
      if (route === 'dashboard' || route === 'admin') {
        navigate('home');
      }
    } catch (error) {
      setAuthNotice(
        error instanceof Error ? error.message : 'Sign out could not be completed.'
      );
    }
  }, [navigate, route]);

  const handleAccountDeleted = useCallback(() => {
    void signOut(auth);
    setProfile(null);
    setAuthUser(null);
    navigate('home');
    setAuthNotice('Your account has been deleted.');
  }, [navigate]);

  const handleOpenDonate = useCallback((tier: DonationTierName = 'Standard') => {
    setDonateInitialTier(tier);
    setDonateOpen(true);
  }, []);

  const handleSubmitDonation = useCallback(
    async (
      tierSpec: DonationTierSpec,
      screenshotDataUrl: string,
      screenshotName: string
    ) => {
      if (!profile) return;
      await submitDonationWithScreenshot(
        profile,
        tierSpec,
        screenshotDataUrl,
        screenshotName
      );
      await refreshProfile();
    },
    [profile, refreshProfile]
  );

  function renderMainContent() {
    if (route === 'home') {
      return (
        <LandingPage
          user={profile}
          onNavigate={navigate}
          onSignIn={handleSignIn}
        />
      );
    }

    if (route === 'about') {
      return (
        <AboutPage
          config={config}
          onNavigate={navigate}
          onOpenDonate={handleOpenDonate}
        />
      );
    }

    if (route === 'terms') {
      return <TermsPage onNavigate={navigate} />;
    }

    if (route === 'privacy') {
      return <PrivacyPage onNavigate={navigate} />;
    }

    if (route === 'join') {
      return <JoinTeamPage />;
    }

    if (route === 'notfound') {
      return <NotFoundPage onNavigate={navigate} />;
    }

    if (route === 'dashboard') {
      if (!authReady) {
        return (
          <div className="glass-bubble flex flex-1 items-center justify-center rounded-[32px] p-12 text-sm text-slate-600">
            Loading your private dashboard...
          </div>
        );
      }

      if (!authUser || !profile) {
        return (
          <div className="glass-bubble flex flex-1 flex-col items-center justify-center rounded-[36px] p-10 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-blue-600 text-white shadow-lg">
              <Lock className="h-6 w-6" />
            </div>
            <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">
              Private User Dashboard
            </h1>
            <p className="mt-2 max-w-md text-sm text-slate-600">
              Sign in with Google to view your Green or Red Day indicator, daily 19:00
              Collect button, USDT withdrawal request form, referral link, and donation status.
            </p>
            <div className="mt-6">
              <BubblyButton variant="primary" size="md" onClick={() => void handleSignIn()}>
                <LogIn className="h-4 w-4" />
                <span>Sign In with Google</span>
              </BubblyButton>
            </div>
            <p className="mt-3 text-xs text-slate-500">
              By signing in, you accept our{' '}
              <button
                type="button"
                onClick={() => navigate('terms')}
                className="font-semibold text-violet-700 underline cursor-pointer"
              >
                Terms and Conditions
              </button>{' '}
              and{' '}
              <button
                type="button"
                onClick={() => navigate('privacy')}
                className="font-semibold text-violet-700 underline cursor-pointer"
              >
                Privacy Policy
              </button>
              .
            </p>
          </div>
        );
      }

      return (
        <DashboardPage
          user={profile}
          config={config}
          onOpenDonate={handleOpenDonate}
          onRefreshProfile={refreshProfile}
          onAccountDeleted={handleAccountDeleted}
        />
      );
    }

    // Ultra secure admin route
    if (!authReady) {
      return (
        <div className="glass-bubble flex flex-1 items-center justify-center rounded-[32px] p-12 text-sm text-slate-600">
          Verifying administrator access...
        </div>
      );
    }

    if (!isAdmin || !authUser?.email) {
      return (
        <div className="glass-bubble flex flex-1 flex-col items-center justify-center rounded-[36px] p-10 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-lg">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">
            Admin Access Only
          </h1>
          <p className="mt-2 max-w-md text-sm text-slate-600">
            This private area is restricted strictly to the verified administrator account.
          </p>
          <div className="mt-6">
            {!authUser ? (
              <BubblyButton variant="primary" size="md" onClick={() => void handleSignIn()}>
                <LogIn className="h-4 w-4" />
                <span>Sign In with Google</span>
              </BubblyButton>
            ) : (
              <BubblyButton variant="white" size="md" onClick={() => navigate('home')}>
                <span>Return Home</span>
              </BubblyButton>
            )}
          </div>
        </div>
      );
    }

    return (
      <AdminPage
        adminEmail={authUser.email}
        config={config}
        onConfigUpdated={refreshConfig}
      />
    );
  }

  return (
    <>
      <GlassShell
        route={route}
        onNavigate={navigate}
        onBack={handleBack}
        user={profile}
        isAdmin={isAdmin}
        dayStatus={config.dayStatus}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      >
        {isOffline ? (
          <div className="mb-4 rounded-2xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs text-amber-900 flex items-center gap-2">
            <WifiOff className="h-4 w-4 shrink-0 text-amber-600" />
            <span>You appear to be offline. Some live updates will resume once your connection returns.</span>
          </div>
        ) : null}
        {authNotice ? (
          <div className="mb-4 rounded-2xl bg-violet-50 border border-violet-200 px-4 py-2.5 text-xs text-violet-900">
            {authNotice}
          </div>
        ) : null}
        {renderMainContent()}
      </GlassShell>

      <DonateModal
        isOpen={donateOpen}
        onClose={() => setDonateOpen(false)}
        initialTier={donateInitialTier}
        isAuthenticated={Boolean(authUser && profile)}
        programClosed={config.programClosed}
        onSignIn={handleSignIn}
        onSubmitDonation={handleSubmitDonation}
      />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DeepGenaAiApp />
    </ErrorBoundary>
  );
}
