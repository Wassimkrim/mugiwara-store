import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, m } from 'motion/react';
import { useStore } from '../context/StoreContext';
import { useAppReducedMotion } from '../lib/motion';
import type { SectionKey } from '../types/store';

interface PromoStripProps {
  section: SectionKey;
}

export default function PromoStrip({ section }: PromoStripProps) {
  const { settings } = useStore();
  const prefersReducedMotion = useAppReducedMotion();
  const [promoIdx, setPromoIdx] = useState(0);

  const activePromoMessages = useMemo(() => {
    if (settings.promo_strip?.enabled === false) return [];
    const now = Date.now();
    const list = settings.promo_strip?.messages || [];
    const filtered = list.filter((msg) => {
      if (!msg.active || !msg.text?.trim()) return false;
      const msgSection: SectionKey = msg.section || 'mugs';
      if (msgSection !== section) return false;
      if (msg.starts_at && new Date(msg.starts_at).getTime() > now) return false;
      if (msg.ends_at && new Date(msg.ends_at).getTime() < now) return false;
      return true;
    });
    if (filtered.length > 0) return filtered;

    // Legacy single-message fallback only applies when no messages array is configured and section is 'mugs'
    if (list.length === 0 && section === 'mugs') {
      const legacy = settings.promo_strip?.text?.trim();
      if (legacy) {
        return [
          {
            id: 'legacy',
            text: legacy,
            link: settings.promo_strip?.link || '/sections',
            section: 'mugs' as SectionKey,
            active: true,
          },
        ];
      }
    }
    return [];
  }, [settings.promo_strip, section]);

  useEffect(() => {
    setPromoIdx(0);
  }, [section]);

  useEffect(() => {
    if (activePromoMessages.length <= 1) return;
    const id = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      setPromoIdx((prev) => (prev + 1) % activePromoMessages.length);
    }, 5000);
    return () => window.clearInterval(id);
  }, [activePromoMessages.length]);

  if (activePromoMessages.length === 0) {
    return null;
  }

  const currentPromo = activePromoMessages[promoIdx % activePromoMessages.length];

  return (
    <div className="mt-3.5">
      <Link
        to={currentPromo.link || settings.promo_strip?.link || '/sections'}
        className="mgw-liquid-glass mgw-shine-sweep block w-full rounded-full px-4 py-1.5 text-center font-arabic text-xs sm:text-sm text-white hover:brightness-105 active:scale-[0.99] transition"
        style={
          {
            backgroundColor: 'rgba(0, 110, 160, 0.35)',
            '--shine-delay': '2.4s',
          } as React.CSSProperties
        }
      >
        <AnimatePresence mode="wait" initial={false}>
          <m.span
            key={currentPromo.id || currentPromo.text}
            initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.22, ease: 'easeOut' }}
            className="inline-block"
          >
            {currentPromo.text}
          </m.span>
        </AnimatePresence>
      </Link>
    </div>
  );
}
