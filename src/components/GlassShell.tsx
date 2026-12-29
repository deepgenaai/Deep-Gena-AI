import { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { AppRoute, DayStatus, UserProfile } from '../types';
import { BubblyButton } from './BubblyButton';
import { MascotBackground } from './MascotBackground';

interface GlassShellProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onBack: () => void;
  user: UserProfile | null;
  isAdmin: boolean;
  dayStatus: DayStatus;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  children: ReactNode;
}

export function GlassShell({
  route,
  onNavigate,
  onBack,
  user,
  isAdmin,
  dayStatus,
  onSignIn,
  onSignOut,
  children,
}: GlassShellProps) {
  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bubbly-bg text-slate-900">
      <MascotBackground />

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-[1320px] flex-col px-4 py-5 sm:px-8 sm:py-8">
        {/* Top Bar with Bubbly Back Button on EVERY Page */}
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BubblyButton
              variant="white"
              size="sm"
              onClick={onBack}
              ariaLabel="Go back"
            >
              <ArrowLeft className="h-4 w-4 text-violet-700" />
              <span>Back</span>
            </BubblyButton>

            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="text-base sm:text-lg font-bold tracking-[0.18em] bg-gradient-to-r from-violet-700 via-indigo-700 to-blue-700 bg-clip-text text-transparent hover:opacity-80 transition-opacity whitespace-nowrap cursor-pointer"
            >
              DEEP GENAAI
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            {user ? (
              <>
                <BubblyButton
                  variant="white"
                  size="sm"
                  onClick={() => onNavigate('dashboard')}
                >
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      dayStatus === 'green' ? 'bg-emerald-500' : 'bg-rose-500'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="max-w-[130px] truncate">{user.displayName}</span>
                </BubblyButton>

                {isAdmin && route !== 'admin' ? (
                  <BubblyButton
                    variant="purple"
                    size="sm"
                    onClick={() => onNavigate('admin')}
                  >
                    <span>Admin</span>
                  </BubblyButton>
                ) : null}

                <BubblyButton
                  variant="white"
                  size="sm"
                  onClick={() => void onSignOut()}
                >
                  <span>Log out</span>
                </BubblyButton>
              </>
            ) : (
              <BubblyButton
                variant="primary"
                size="sm"
                onClick={() => void onSignIn()}
              >
                <span>Sign In</span>
              </BubblyButton>
            )}
          </div>
        </header>

        <main className="flex flex-1 flex-col min-w-0">{children}</main>

        {/* Quiet Public Footer with zero hyphens and NO exposed admin link */}
        <footer className="mt-10 pt-5 pb-3 border-t border-violet-100/70 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-slate-600">
          <button
            type="button"
            onClick={() => onNavigate('about')}
            className="hover:text-violet-700 transition-colors cursor-pointer font-medium"
          >
            About
          </button>
          <span className="text-violet-200">|</span>
          <button
            type="button"
            onClick={() => onNavigate('terms')}
            className="hover:text-violet-700 transition-colors cursor-pointer font-medium"
          >
            Terms and Conditions
          </button>
          <span className="text-violet-200">|</span>
          <button
            type="button"
            onClick={() => onNavigate('privacy')}
            className="hover:text-violet-700 transition-colors cursor-pointer font-medium"
          >
            Privacy Policy
          </button>
          <span className="text-violet-200">|</span>
          <button
            type="button"
            onClick={() => onNavigate('join')}
            className="hover:text-violet-700 transition-colors cursor-pointer font-medium"
          >
            Join Team
          </button>
          <span className="text-violet-200">|</span>
          <a
            href={`mailto:${'deepgenaai@gmail.com'}`}
            className="hover:text-blue-700 transition-colors font-medium"
          >
            deepgenaai@gmail.com
          </a>
          <span className="text-violet-200">|</span>
          <span className="text-slate-500">Program expires in 2030</span>
        </footer>
      </div>
    </div>
  );
}
