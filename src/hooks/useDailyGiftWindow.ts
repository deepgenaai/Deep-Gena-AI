import { useEffect, useState } from 'react';

export type GiftWindowState = 'before' | 'open' | 'expired';

export interface DailyGiftWindow {
  state: GiftWindowState;
  countdown: string;
  label: string;
  nowTimeLabel: string;
}

function pad(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

function computeWindow(now: Date): DailyGiftWindow {
  const start = new Date(now);
  start.setHours(19, 0, 0, 0);

  const end = new Date(now);
  end.setHours(19, 30, 0, 0);

  const nowTimeLabel = now.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  });

  if (now.getTime() < start.getTime()) {
    return {
      state: 'before',
      countdown: formatDuration(start.getTime() - now.getTime()),
      label: 'Opens today at 19:00 (7:00 PM)',
      nowTimeLabel,
    };
  }

  if (now.getTime() <= end.getTime()) {
    return {
      state: 'open',
      countdown: formatDuration(end.getTime() - now.getTime()),
      label: 'Window open until 19:30 (7:30 PM)',
      nowTimeLabel,
    };
  }

  const tomorrowStart = new Date(start);
  tomorrowStart.setDate(tomorrowStart.getDate() + 1);
  return {
    state: 'expired',
    countdown: formatDuration(tomorrowStart.getTime() - now.getTime()),
    label: 'Today closed at 19:30. Next window opens tomorrow at 19:00.',
    nowTimeLabel,
  };
}

export function useDailyGiftWindow(): DailyGiftWindow {
  const [windowState, setWindowState] = useState<DailyGiftWindow>(() =>
    computeWindow(new Date())
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setWindowState(computeWindow(new Date()));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  return windowState;
}
