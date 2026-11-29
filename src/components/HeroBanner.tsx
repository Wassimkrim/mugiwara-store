import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { useStore } from '../context/StoreContext';
import { optimizeStorageUrl } from '../lib/media';

export default function HeroBanner() {
  const { settings, heroSlides } = useStore();
  const prefersReducedMotion = useReducedMotion();

  const [slideIdx, setSlideIdx] = useState(0);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const heroIntervalMs = Math.max(2, settings.hero_interval_seconds || 4.5) * 1000;

  const activeHeroSlides = useMemo(() => {
    const now = Date.now();
    return heroSlides.filter((s) => {
      if (!s.active) return false;
      if (s.starts_at && new Date(s.starts_at).getTime() > now) return false;
      if (s.ends_at && new Date(s.ends_at).getTime() < now) return false;
      return true;
    });
  }, [heroSlides]);

  useEffect(() => {
    if (activeHeroSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % activeHeroSlides.length);
    }, heroIntervalMs);
    return () => window.clearInterval(timer);
  }, [activeHeroSlides.length, heroIntervalMs]);

  useEffect(() => {
    if (slideIdx >= activeHeroSlides.length && activeHeroSlides.length > 0) {
      setSlideIdx(0);
    }
  }, [activeHeroSlides.length, slideIdx]);

  const handleHeroTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.touches[0].clientX);
  };

  const handleHeroTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX === null || activeHeroSlides.length <= 1) return;
    const diff = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(diff) > 40) {
      if (diff < 0) {
        setSlideIdx((prev) => (prev + 1) % activeHeroSlides.length);
      } else {
        setSlideIdx((prev) => (prev - 1 + activeHeroSlides.length) % activeHeroSlides.length);
      }
    }
    setTouchStartX(null);
  };

  return (
    <section
      aria-label="Featured showcase"
      onTouchStart={handleHeroTouchStart}
      onTouchEnd={handleHeroTouchEnd}
      className="relative w-screen left-1/2 -translate-x-1/2 overflow-hidden bg-white aspect-[2/1] lg:aspect-auto lg:h-[400px] xl:h-[460px]"
    >
      {activeHeroSlides.length > 0 ? (
        <motion.div
          className="flex h-full w-full"
          animate={{ x: `-${slideIdx * 100}%` }}
          transition={{
            duration: prefersReducedMotion ? 0 : 0.42,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          {activeHeroSlides.map((slide, sIdx) => (
            <div key={slide.id} className="h-full w-full shrink-0">
              {slide.image_url ? (
                <Link to={slide.link || '/'} className="block h-full w-full">
                  <img
                    src={optimizeStorageUrl(slide.image_url, { width: 1600, quality: 80 })}
                    alt={settings.store_name || 'MUGIWARA STORE'}
                    loading={sIdx === 0 ? 'eager' : 'lazy'}
                    {...(sIdx === 0 ? { fetchPriority: 'high' } : {})}
                    className="h-full w-full object-cover object-center"
                  />
                </Link>
              ) : (
                <Link
                  to={slide.link || '/category/anime'}
                  aria-label="Browse featured collection"
                  className="block h-full w-full bg-white"
                />
              )}
            </div>
          ))}
        </motion.div>
      ) : (
        <div className="h-full w-full bg-white" />
      )}

      {/* Bottom Controls Container (aligned to main content column on desktop) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-[14px] z-10 mx-auto flex w-full max-w-[1260px] items-end justify-between px-[14px] sm:px-5 lg:px-8">
        {/* Slider dots */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          {activeHeroSlides.length > 1 &&
            activeHeroSlides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSlideIdx(idx)}
                aria-label={`Slide ${idx + 1}`}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === slideIdx ? 'w-5 bg-[#00AEEF]' : 'w-2 bg-slate-300'
                }`}
              />
            ))}
        </div>

        {/* Green "للطلبات الخاصة" Button at bottom-right */}
        <Link
          to={settings.green_button?.link || '/custom-order'}
          className="pointer-events-auto min-h-[44px] flex items-center justify-center rounded-full px-5 sm:px-7 py-2 font-arabic text-base sm:text-lg text-white shadow-md hover:brightness-105 active:scale-95 transition-all"
          style={{ backgroundColor: 'var(--color-green-accent)' }}
        >
          {settings.green_button?.text || 'للطلبات الخاصة'}
        </Link>
      </div>
    </section>
  );
}
