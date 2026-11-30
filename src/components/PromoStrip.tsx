import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import type { SectionKey } from '../types/store';

interface PromoStripProps {
  section: SectionKey;
}

export default function PromoStrip({ section }: PromoStripProps) {
  const { settings } = useStore();
  const [promoIdx, setPromoIdx] = useState(0);

  const activePromoMessages = useMemo(() => {
    if (settings.promo_strip?.enabled === false) return [];
    const now = Date.now();
    const list = settings.promo_strip?.messages || [];
    const filtered = list.filter((m) => {
      if (!m.active || !m.text?.trim()) return false;
      const msgSection: SectionKey = m.section || 'mugs';
      if (msgSection !== section) return false;
      if (m.starts_at && new Date(m.starts_at).getTime() > now) return false;
      if (m.ends_at && new Date(m.ends_at).getTime() < now) return false;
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
        className="block w-full rounded-full px-4 py-1.5 text-center font-arabic text-xs sm:text-sm text-white backdrop-blur-xs hover:brightness-105 transition"
        style={{ backgroundColor: 'rgba(0, 110, 160, 0.35)' }}
      >
        {currentPromo.text}
      </Link>
    </div>
  );
}
