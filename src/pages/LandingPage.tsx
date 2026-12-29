import { FileText, HeartHandshake, LogIn, Shield, Users } from 'lucide-react';
import { BubblyButton } from '../components/BubblyButton';
import { WhatsAppButton } from '../components/WhatsAppButton';
import { AppRoute, UserProfile } from '../types';

interface LandingPageProps {
  user: UserProfile | null;
  onNavigate: (route: AppRoute) => void;
  onSignIn: () => Promise<void>;
}

export function LandingPage({ user, onNavigate, onSignIn }: LandingPageProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center py-8 sm:py-16">
      <section className="glass-bubble w-full max-w-2xl rounded-[40px] px-6 py-10 sm:px-12 sm:py-14 text-center">
        <p className="text-xs font-semibold tracking-[0.2em] uppercase text-violet-700">
          DeepGenaAi Project
        </p>

        <h1 className="mt-4 text-[clamp(2.2rem,5vw,3.6rem)] font-bold leading-[1.08] tracking-tight bg-gradient-to-r from-violet-700 via-indigo-700 to-blue-700 bg-clip-text text-transparent [text-wrap:balance]">
          Support a Powerful AI Built for the Future
        </h1>

        <p className="mt-4 mx-auto max-w-lg text-sm sm:text-base leading-relaxed text-slate-600">
          Our AI needs your help and support only. Voluntary donations help DeepGenaAi
          grow toward our $200,000 goal by 2030.
        </p>

        {/* Primary Google Sign Up or Sign In with Terms and Privacy Acceptance Notice */}
        <div className="mt-8 flex flex-col items-center gap-3">
          {user ? (
            <BubblyButton
              variant="primary"
              size="lg"
              onClick={() => onNavigate('dashboard')}
            >
              <span>Open Your Dashboard</span>
            </BubblyButton>
          ) : (
            <BubblyButton
              variant="primary"
              size="lg"
              onClick={() => void onSignIn()}
            >
              <LogIn className="h-5 w-5" />
              <span>Sign Up or Sign In with Google</span>
            </BubblyButton>
          )}

          <p className="text-xs text-slate-500 max-w-md leading-relaxed">
            By signing in with Google, you accept our{' '}
            <button
              type="button"
              onClick={() => onNavigate('terms')}
              className="font-semibold text-violet-700 underline underline-offset-2 hover:text-blue-700 cursor-pointer"
            >
              Terms and Conditions
            </button>{' '}
            and{' '}
            <button
              type="button"
              onClick={() => onNavigate('privacy')}
              className="font-semibold text-violet-700 underline underline-offset-2 hover:text-blue-700 cursor-pointer"
            >
              Privacy Policy
            </button>
            . Voluntary donation only, not an investment.
          </p>
        </div>

        {/* Bubbly Navigation Buttons */}
        <div className="mt-9 pt-7 border-t border-violet-100/90 flex flex-wrap items-center justify-center gap-3">
          <BubblyButton
            variant="purple"
            size="md"
            onClick={() => onNavigate('about')}
          >
            <HeartHandshake className="h-4 w-4" />
            <span>About</span>
          </BubblyButton>

          <BubblyButton
            variant="blue"
            size="md"
            onClick={() => onNavigate('join')}
          >
            <Users className="h-4 w-4" />
            <span>Join Team</span>
          </BubblyButton>

          <BubblyButton
            variant="white"
            size="md"
            onClick={() => onNavigate('terms')}
          >
            <FileText className="h-4 w-4 text-violet-700" />
            <span>Terms and Conditions</span>
          </BubblyButton>

          <BubblyButton
            variant="white"
            size="md"
            onClick={() => onNavigate('privacy')}
          >
            <Shield className="h-4 w-4 text-blue-700" />
            <span>Privacy Policy</span>
          </BubblyButton>
        </div>

        <div className="mt-5 flex justify-center">
          <WhatsAppButton size="md" />
        </div>
      </section>
    </div>
  );
}
