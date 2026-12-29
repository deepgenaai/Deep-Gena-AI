import { Home } from 'lucide-react';
import { AiMascot } from '../components/AiMascots';
import { BubblyButton } from '../components/BubblyButton';
import { AppRoute } from '../types';

interface NotFoundPageProps {
  onNavigate: (route: AppRoute) => void;
}

export function NotFoundPage({ onNavigate }: NotFoundPageProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center py-10">
      <section className="glass-bubble w-full max-w-lg rounded-[40px] p-8 sm:p-12 text-center">
        <div className="flex justify-center mb-3">
          <AiMascot pose="floating" className="w-32 h-32" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-700">
          Page 404
        </p>
        <h1 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight bg-gradient-to-r from-violet-700 to-blue-700 bg-clip-text text-transparent">
          We Could Not Find That Page
        </h1>
        <p className="mt-3 text-sm text-slate-600 leading-relaxed">
          Our little AI helper looked everywhere, and that link does not seem to exist.
          Head back home to explore DeepGenaAi.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <BubblyButton variant="primary" size="md" onClick={() => onNavigate('home')}>
            <Home className="h-4 w-4" />
            <span>Return Home</span>
          </BubblyButton>
          <BubblyButton variant="white" size="md" onClick={() => onNavigate('about')}>
            <span>About and Donations</span>
          </BubblyButton>
        </div>
      </section>
    </div>
  );
}
