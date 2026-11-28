import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useStore } from '../context/StoreContext';
import {
  MOTION_DURATIONS,
  MOTION_SPRINGS,
  useAppReducedMotion,
} from '../lib/motion';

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
    if (splashEl) {
      splashEl.style.opacity = '0';
      window.setTimeout(() => splashEl.remove(), 300);
    }

    if (reduced) {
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
    if (!show) return;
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
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: MOTION_DURATIONS.splashExit }}
          className="pointer-events-none fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#00AEEF]"
        >
          <motion.img
            src={settings.logo_url || '/assets/aistudio/LOGO_4_7ac904b3.webp'}
            alt={settings.store_name || 'MUGIWARA STORE'}
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={MOTION_SPRINGS.bounce}
            className="h-28 w-28 object-contain drop-shadow-xl"
          />
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: MOTION_DURATIONS.fast, delay: 0.12 }}
            className="mt-3 font-latin text-xl tracking-wider text-white"
          >
            {settings.store_name || 'MUGIWARA STORE'}
          </motion.p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
