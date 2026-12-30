import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { m } from 'motion/react';
import { useStore } from '../context/StoreContext';
import { isAbortError, stableHash } from '../lib/cache';
import { optimizeStorageUrl } from '../lib/media';
import { useAppReducedMotion } from '../lib/motion';
import {
  fetchSectionHeroSlides,
  getCachedSectionHeroSlides,
  subscribeToSectionHeroSlides,
} from '../services/products';
import type { HeroSlide, SectionKey } from '../types/store';

interface HeroBannerProps {
  section: SectionKey;
}

export default function HeroBanner({ section }: HeroBannerProps) {
  const { settings } = useStore();
  const prefersReducedMotion = useAppReducedMotion();

  const [slides, setSlides] = useState<HeroSlide[]>(
    () => getCachedSectionHeroSlides(section) || []
  );
  const slidesHashRef = useRef<string>(
    (() => {
      const initial = getCachedSectionHeroSlides(section);
      return initial ? stableHash(initial) : '';
    })()
  );
  const lastSectionRef = useRef<SectionKey>(section);

  const [slideIdx, setSlideIdx] = useState(0);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const loadSlides = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const rows = await fetchSectionHeroSlides(section, signal);
        if (signal?.aborted) return;
        const nextHash = stableHash(rows);
        if (nextHash !== slidesHashRef.current) {
          slidesHashRef.current = nextHash;
          setSlides(rows);
        }
      } catch (err) {
        if (isAbortError(err)) return;
        // Keep current slides on transient error
      }
    },
    [section]
  );

  useEffect(() => {
    const controller = new AbortController();
    if (lastSectionRef.current !== section) {
      lastSectionRef.current = section;
      const cached = getCachedSectionHeroSlides(section) || [];
      const cachedHash = stableHash(cached);
      if (cachedHash !== slidesHashRef.current) {
        slidesHashRef.current = cachedHash;
        setSlides(cached);
      }
      setSlideIdx(0);
    }

    void loadSlides(controller.signal);
    const unsubscribe = subscribeToSectionHeroSlides(section, () => {
      void loadSlides();
    });
    return () => {
      controller.abort();
      unsubscribe();
    };
  }, [section, loadSlides]);

  const sectionCfg = settings.hero_config?.[section];
  const rawInterval = Number(sectionCfg?.interval ?? 5);
  const heroIntervalMs =
    Math.max(2, Number.isFinite(rawInterval) && rawInterval > 0 ? rawInterval : 5) * 1000;

  const rawButtonText =
    sectionCfg && 'button_text' in sectionCfg
      ? sectionCfg.button_text ?? ''
      : 'للطلبات الخاصة';
  const buttonText = rawButtonText.trim();
  const buttonLink = (sectionCfg?.button_link || '/custom-order').trim() || '/custom-order';

  const activeHeroSlides = useMemo(() => {
    const now = Date.now();
    return slides
      .filter((s) => {
        if (!s.active) return false;
        if ((s.section || 'mugs') !== section) return false;
        if (s.starts_at && new Date(s.starts_at).getTime() > now) return false;
        if (s.ends_at && new Date(s.ends_at).getTime() < now) return false;
        return true;
      })
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  }, [slides, section]);

  useEffect(() => {
    if (activeHeroSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      setSlideIdx((prev) => (prev + 1) % activeHeroSlides.length);
    }, heroIntervalMs);
    return () => window.clearInterval(timer);
  }, [activeHeroSlides.length, heroIntervalMs]);

  useEffect(() => {
    if (slideIdx >= activeHeroSlides.length && activeHeroSlides.length > 0) {
      setSlideIdx(0);
    }
  }, [activeHeroSlides.length, slideIdx]);

  // "/mugs" keeps the white band fallback when no active slides; "/section/poster" & "/puzzle" hide completely
  if (section !== 'mugs' && activeHeroSlides.length === 0) {
    return null;
  }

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
        <m.div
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
                    width={1600}
                    height={800}
                    loading={sIdx === 0 ? 'eager' : 'lazy'}
                    decoding={sIdx === 0 ? 'sync' : 'async'}
                    {...(sIdx === 0 ? { fetchPriority: 'high' } : {})}
                    className={`h-full w-full object-cover object-center ${
                      !prefersReducedMotion && sIdx === slideIdx ? 'mgw-hero-kenburns' : ''
                    }`}
                  />
                </Link>
              ) : (
                <Link
                  to={slide.link || '/'}
                  aria-label="Browse featured collection"
                  className="block h-full w-full bg-white"
                />
              )}
            </div>
          ))}
        </m.div>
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
                className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                  idx === slideIdx ? 'w-5 bg-[#00AEEF]' : 'w-2 bg-slate-300'
                }`}
              />
            ))}
        </div>

        {/* Green Button at bottom-right (hidden if button text is empty) */}
        {buttonText && (
          <Link
            to={buttonLink}
            className="mgw-shine-sweep pointer-events-auto min-h-[44px] flex items-center justify-center rounded-full px-5 sm:px-7 py-2 font-arabic text-base sm:text-lg text-white shadow-md hover:brightness-105 active:scale-95 transition-all"
            style={
              {
                backgroundColor: 'var(--color-green-accent)',
                '--shine-delay': '1.2s',
              } as React.CSSProperties
            }
          >
            {buttonText}
          </Link>
        )}
      </div>
    </section>
  );
}
