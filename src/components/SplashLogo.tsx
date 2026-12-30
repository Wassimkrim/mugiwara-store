import { useEffect, useRef, useState } from 'react';
import { useStore } from '../context/StoreContext';
import {
  BOOT_EXIT_FADE_MS,
  BOOT_MAX_SPLASH_MS,
  BOOT_MIN_SPLASH_MS,
  finishBootSplash,
  getBootState,
  subscribeBootState,
} from '../lib/boot';

type SplashPhase = 'hold' | 'fading' | 'done';

export default function SplashLogo() {
  const { settings } = useStore();
  const [phase, setPhase] = useState<SplashPhase>(() =>
    getBootState().splashBlocking ? 'hold' : 'done'
  );
  const fadingStartedRef = useRef(false);

  useEffect(() => {
    const splashEl = document.getElementById('native-splash');
    if (splashEl) {
      splashEl.remove();
    }

    if (phase !== 'hold') {
      finishBootSplash();
      return;
    }

    let cancelled = false;
    let fadeTimer: number | null = null;
    let minTimer: number | null = null;
    let maxTimer: number | null = null;
    let rafId: number | null = null;

    const bootState = getBootState();
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const elapsed = Math.max(0, now - bootState.startedAt);
    let minElapsed = elapsed >= BOOT_MIN_SPLASH_MS;
    let forceTimedOut = elapsed >= BOOT_MAX_SPLASH_MS;

    const beginFadeOut = () => {
      if (cancelled || fadingStartedRef.current) return;
      fadingStartedRef.current = true;

      // Ensure React has committed ready content behind the splash before revealing
      rafId = window.requestAnimationFrame(() => {
        if (cancelled) return;
        finishBootSplash();
        setPhase('fading');
        fadeTimer = window.setTimeout(() => {
          if (!cancelled) {
            setPhase('done');
          }
        }, BOOT_EXIT_FADE_MS + 16);
      });
    };

    const tryRelease = () => {
      if (forceTimedOut || (minElapsed && getBootState().criticalReady)) {
        beginFadeOut();
      }
    };

    if (!minElapsed) {
      minTimer = window.setTimeout(() => {
        minElapsed = true;
        tryRelease();
      }, Math.max(0, BOOT_MIN_SPLASH_MS - elapsed));
    }

    if (!forceTimedOut) {
      maxTimer = window.setTimeout(() => {
        forceTimedOut = true;
        tryRelease();
      }, Math.max(0, BOOT_MAX_SPLASH_MS - elapsed));
    }

    const unsubscribeBoot = subscribeBootState(() => {
      tryRelease();
    });

    tryRelease();

    return () => {
      cancelled = true;
      unsubscribeBoot();
      if (minTimer !== null) window.clearTimeout(minTimer);
      if (maxTimer !== null) window.clearTimeout(maxTimer);
      if (fadeTimer !== null) window.clearTimeout(fadeTimer);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [phase]);

  if (phase === 'done') return null;

  return (
    <div
      style={{
        opacity: phase === 'fading' ? 0 : 1,
        transition: `opacity ${BOOT_EXIT_FADE_MS}ms ease-out`,
      }}
      className="pointer-events-none fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#00AEEF]"
    >
      <img
        src={settings.logo_url || '/assets/aistudio/LOGO_4_7ac904b3.webp'}
        alt={settings.store_name || 'MUGIWARA STORE'}
        width={112}
        height={112}
        fetchPriority="high"
        decoding="sync"
        className="h-28 w-28 object-contain drop-shadow-xl"
      />
      <p className="mt-3 font-latin text-xl tracking-wider text-white">
        {settings.store_name || 'MUGIWARA STORE'}
      </p>
    </div>
  );
}
