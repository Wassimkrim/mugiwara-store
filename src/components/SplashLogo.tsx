import { useEffect, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { useStore } from '../context/StoreContext';

export default function SplashLogo() {
  const { settings } = useStore();
  const prefersReducedMotion = useReducedMotion();
  const [show, setShow] = useState(() => {
    if (typeof window === 'undefined') return false;
    return !sessionStorage.getItem('mgw_splash_seen');
  });

  useEffect(() => {
    if (!show) return;
    sessionStorage.setItem('mgw_splash_seen', '1');
    const timer = window.setTimeout(() => setShow(false), 680);
    return () => window.clearTimeout(timer);
  }, [show]);

  if (prefersReducedMotion) return null;

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#00AEEF]"
        >
          <motion.img
            src={settings.logo_url || '/assets/aistudio/LOGO_1_22a15a12.webp'}
            alt={settings.store_name || 'MUGIWARA STORE'}
            initial={{ scale: 0.72, rotate: -8 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
            className="h-28 w-28 object-contain drop-shadow-xl"
          />
          <motion.p
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="mt-3 font-latin text-xl tracking-wider text-white"
          >
            {settings.store_name || 'MUGIWARA STORE'}
          </motion.p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
