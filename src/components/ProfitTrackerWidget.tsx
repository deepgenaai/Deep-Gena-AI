import { Gift, Target } from 'lucide-react';
import { formatWholeCurrency, PlatformConfig, PROGRAM_TARGET_YEAR } from '../types';

interface ProfitTrackerWidgetProps {
  config: PlatformConfig;
  compact?: boolean;
}

export function ProfitTrackerWidget({
  config,
  compact = false,
}: ProfitTrackerWidgetProps) {
  const target = config.programTarget || 200000;
  const raised = config.totalDonations || 0;
  const pct = Math.min(100, Math.round((raised / target) * 1000) / 10);
  const nextThousand = (Math.floor(raised / 1000) + 1) * 1000;
  const remaining = Math.max(0, nextThousand - raised);

  return (
    <div
      className={`glass-bubble rounded-[32px] ${compact ? 'p-5' : 'p-6 sm:p-8'}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-violet-700">
          <Target className="h-4 w-4" />
          <span>Donations Balance</span>
        </div>
        <span className="text-xs font-mono font-medium text-blue-700">
          Target year {PROGRAM_TARGET_YEAR}
        </span>
      </div>

      <div className="mt-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span
          className={`${
            compact ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl'
          } font-bold font-mono tabular-nums bg-gradient-to-r from-violet-700 to-blue-700 bg-clip-text text-transparent`}
        >
          {formatWholeCurrency(raised)}
        </span>
        <span className="text-sm font-mono tabular-nums text-slate-500">
          of {formatWholeCurrency(target)} target by {PROGRAM_TARGET_YEAR}
        </span>
      </div>

      {config.programClosed ? (
        <p className="mt-2 text-xs font-semibold text-rose-700">
          Target reached. This donation program is now closed.
        </p>
      ) : (
        <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed max-w-2xl">
          Every donation is added to this tracker. Every time the amount hits 000 or 0000
          (such as $1,000 or $10,000), everyone gets a gift just to say thank you.
        </p>
      )}

      {/* Bubbly Progress Bar */}
      <div className="mt-5 h-5 w-full overflow-hidden rounded-full bg-violet-100/80 border border-white p-0.5 shadow-inner">
        <div
          className="h-full rounded-full bg-gradient-to-r from-purple-500 via-violet-500 to-blue-500 transition-all duration-500 shadow-[0_0_16px_rgba(124,58,237,0.45)]"
          style={{ width: `${Math.max(4, pct)}%` }}
        />
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span className="font-mono font-semibold tabular-nums text-violet-700">
          {pct.toFixed(1)}% reached
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Gift className="h-3.5 w-3.5 text-purple-600" />
          Next milestone gift in{' '}
          <strong className="font-mono tabular-nums text-slate-900">
            {formatWholeCurrency(remaining)}
          </strong>
        </span>
      </div>
    </div>
  );
}
