import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '../context/StoreContext';
import { MOTION_DURATIONS, useAppReducedMotion } from '../lib/motion';

const SPLASH_SESSION_KEY = 'mgw_splash_seen';

export default function SplashLogo() {
  const { settings } = useStore();
  const reduced = useAppReducedMotion();
  const [show, setShow] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      return !sessionStorage.getItem(SPLASH_SESSION_KEY);
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const splashEl = document.getElementById('native-splash');

    if (reduced || !show) {
      if (splashEl) {
        splashEl.style.opacity = '0';
        window.setTimeout(() => splashEl.remove(), 180);
      }
      if (show) {
        try {
          sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
        } catch {
          // ignore storage errors
        }
        setShow(false);
      }
      return;
    }

    // Seamless instant handoff from #native-splash with zero logo re-fade or blink
    if (splashEl) {
      splashEl.remove();
    }

    try {
      sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
    } catch {
      // ignore storage errors
    }

    const timer = window.setTimeout(() => setShow(false), MOTION_DURATIONS.splashHoldMs);
    return () => window.clearTimeout(timer);
  }, [show, reduced]);

  if (reduced) return null;

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={false}
          exit={{ opacity: 0 }}
          transition={{ duration: MOTION_DURATIONS.splashExit }}
          className="pointer-events-none fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#00AEEF]"
        >
          <img
            src={settings.logo_url || '/assets/aistudio/LOGO_4_7ac904b3.webp'}
            alt={settings.store_name || 'MUGIWARA STORE'}
            className="h-28 w-28 object-contain drop-shadow-xl"
          />
          <p className="mt-3 font-latin text-xl tracking-wider text-white">
            {settings.store_name || 'MUGIWARA STORE'}
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
