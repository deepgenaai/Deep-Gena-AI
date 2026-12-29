import { useEffect, useState } from 'react';
import { AiMascot } from './AiMascots';

type MascotPose = 'floating' | 'typing' | 'watching' | 'waving' | 'coin' | 'pointing';

interface BackgroundMascotSpec {
  id: string;
  pose: MascotPose;
  className: string;
  revealAtScroll: number; // 0 to 1
  sizeClass: string;
}

const MASCOTS: BackgroundMascotSpec[] = [
  { id: 'm1', pose: 'floating', className: 'left-[3%] top-[14%]', revealAtScroll: 0, sizeClass: 'w-14 h-14 sm:w-16 sm:h-16' },
  { id: 'm2', pose: 'waving', className: 'right-[4%] top-[18%]', revealAtScroll: 0, sizeClass: 'w-14 h-14 sm:w-16 sm:h-16' },
  { id: 'm3', pose: 'typing', className: 'left-[4%] bottom-[14%]', revealAtScroll: 0, sizeClass: 'w-16 h-16 sm:w-20 sm:h-20' },
  { id: 'm4', pose: 'watching', className: 'right-[3%] bottom-[16%]', revealAtScroll: 0.08, sizeClass: 'w-14 h-14 sm:w-16 sm:h-16' },
  { id: 'm5', pose: 'coin', className: 'left-[10%] top-[48%]', revealAtScroll: 0.16, sizeClass: 'w-12 h-12 sm:w-14 sm:h-14' },
  { id: 'm6', pose: 'pointing', className: 'right-[8%] top-[52%]', revealAtScroll: 0.25, sizeClass: 'w-14 h-14 sm:w-16 sm:h-16' },
  { id: 'm7', pose: 'typing', className: 'right-[15%] bottom-[6%]', revealAtScroll: 0.35, sizeClass: 'w-14 h-14 sm:w-16 sm:h-16' },
  { id: 'm8', pose: 'floating', className: 'left-[18%] top-[8%]', revealAtScroll: 0.45, sizeClass: 'w-12 h-12 sm:w-14 sm:h-14' },
];

export function MascotBackground() {
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    const updateScroll = () => {
      const docHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        setScrollProgress(0.35);
        return;
      }
      const next = Math.min(1, Math.max(0, window.scrollY / docHeight));
      setScrollProgress(next);
    };
    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    window.addEventListener('resize', updateScroll);
    return () => {
      window.removeEventListener('scroll', updateScroll);
      window.removeEventListener('resize', updateScroll);
    };
  }, []);

  return (
    <div
      className="fixed inset-0 overflow-hidden pointer-events-none z-0"
      aria-hidden="true"
    >
      {/* Subtle glowing grid */}
      <div className="absolute inset-0 bubbly-grid" />

      {/* Soft purple and blue gradient orbs */}
      <div className="animate-orb-pulse absolute left-[5%] top-[8%] h-72 w-72 rounded-full bg-purple-300/35 blur-3xl" />
      <div
        className="animate-orb-pulse absolute right-[6%] top-[14%] h-80 w-80 rounded-full bg-blue-300/35 blur-3xl"
        style={{ animationDelay: '2.2s' }}
      />
      <div
        className="animate-orb-pulse absolute left-[34%] bottom-[6%] h-72 w-72 rounded-full bg-indigo-200/35 blur-3xl"
        style={{ animationDelay: '4s' }}
      />

      {/* Tiny cute white blob mascots appearing tastefully on scroll */}
      {MASCOTS.map((m) => {
        const visible = scrollProgress >= m.revealAtScroll;
        return (
          <div
            key={m.id}
            className={`absolute transition-all duration-700 ease-out ${m.className} ${
              visible
                ? 'opacity-90 translate-y-0 scale-100'
                : 'opacity-0 translate-y-6 scale-75'
            }`}
          >
            <AiMascot pose={m.pose} className={m.sizeClass} />
          </div>
        );
      })}
    </div>
  );
}
