import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import PageShell from '../components/PageShell';
import ProductCard from '../components/ProductCard';
import BottomSectionCards from '../components/BottomSectionCards';
import BottomFooterBar from '../components/BottomFooterBar';
import LoadMorePill from '../components/LoadMorePill';
import ProductGridSkeleton from '../components/ProductSkeleton';
import { useStore } from '../context/StoreContext';
import { getTrendingProducts } from '../services/products';
import type { Product } from '../types/store';

export default function HomePage() {
  const {
    settings,
    categories,
    productTypes,
    heroSlides,
    products,
    loading,
  } = useStore();
  const prefersReducedMotion = useReducedMotion();

  const [slideIdx, setSlideIdx] = useState(0);
  const [promoIdx, setPromoIdx] = useState(0);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);
  const [selectedTypeId, setSelectedTypeId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(14);
  const [trendingProducts, setTrendingProducts] = useState<Product[]>([]);
  const [trendingLoading, setTrendingLoading] = useState(true);

  const trendingLimit = settings.trending_config?.limit || 15;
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

  const activePromoMessages = useMemo(() => {
    if (settings.promo_strip?.enabled === false) return [];
    const now = Date.now();
    const list = settings.promo_strip?.messages || [];
    const filtered = list.filter((m) => {
      if (!m.active || !m.text?.trim()) return false;
      if (m.starts_at && new Date(m.starts_at).getTime() > now) return false;
      if (m.ends_at && new Date(m.ends_at).getTime() < now) return false;
      return true;
    });
    if (filtered.length > 0) return filtered;
    const legacy = settings.promo_strip?.text?.trim();
    if (legacy) {
      return [
        {
          id: 'legacy',
          text: legacy,
          link: settings.promo_strip?.link || '/sections',
          active: true,
        },
      ];
    }
    return [];
  }, [settings.promo_strip]);

  useEffect(() => {
    if (activePromoMessages.length <= 1) return;
    const id = window.setInterval(() => {
      setPromoIdx((prev) => (prev + 1) % activePromoMessages.length);
    }, 5000);
    return () => window.clearInterval(id);
  }, [activePromoMessages.length]);

  useEffect(() => {
    let active = true;
    const loadTrending = async () => {
      try {
        const list = await getTrendingProducts({
          section: 'mugs',
          limit: trendingLimit,
        });
        if (active) {
          setTrendingProducts(list);
          setTrendingLoading(false);
        }
      } catch {
        if (active) setTrendingLoading(false);
      }
    };

    loadTrending();
    const intervalId = window.setInterval(loadTrending, 300_000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [trendingLimit]);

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

  const mugsCategories = useMemo(() => {
    const filtered = categories.filter((c) => !c.section || c.section === 'mugs');
    return filtered.length > 0 ? filtered : categories;
  }, [categories]);

  const mugsProductTypes = useMemo(() => {
    const filtered = productTypes.filter((pt) => pt.section === 'mugs');
    return filtered.length > 0 ? filtered : productTypes.slice(0, 3);
  }, [productTypes]);

  const trendingOrFilteredProducts = useMemo(() => {
    if (selectedTypeId) {
      const fromCatalog = products.filter(
        (p) => p.active && p.section === 'mugs' && p.product_type_id === selectedTypeId
      );
      if (fromCatalog.length > 0) return fromCatalog;
      return trendingProducts.filter((p) => p.product_type_id === selectedTypeId);
    }
    return trendingProducts;
  }, [trendingProducts, products, selectedTypeId]);

  const visibleProducts = trendingOrFilteredProducts.slice(0, visibleCount);
  const hasMore = visibleCount < trendingOrFilteredProducts.length;
  const currentPromo =
    activePromoMessages.length > 0
      ? activePromoMessages[promoIdx % activePromoMessages.length]
      : null;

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
    <PageShell>
      {/* Full-Bleed Hero Banner / Slider + Green "للطلبات الخاصة" Button */}
      <section
        aria-label="Featured showcase"
        onTouchStart={handleHeroTouchStart}
        onTouchEnd={handleHeroTouchEnd}
        className="relative w-screen left-1/2 -translate-x-1/2 overflow-hidden bg-white aspect-[2/1] lg:aspect-auto lg:h-[420px] lg:max-h-[420px]"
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
            {activeHeroSlides.map((slide) => (
              <div key={slide.id} className="h-full w-full shrink-0">
                {slide.image_url ? (
                  <Link to={slide.link || '/'} className="block h-full w-full">
                    <img
                      src={slide.image_url}
                      alt={settings.store_name || 'MUGIWARA STORE'}
                      className="h-full w-full object-cover"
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

        {/* Slider dots */}
        {activeHeroSlides.length > 1 && (
          <div className="absolute bottom-[14px] left-[14px] flex items-center gap-1.5 z-10">
            {activeHeroSlides.map((s, idx) => (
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
        )}

        {/* Green "للطلبات الخاصة" Button at bottom-right */}
        <Link
          to={settings.green_button?.link || '/custom-order'}
          className="absolute bottom-[14px] right-[14px] z-10 min-h-[44px] flex items-center justify-center rounded-full px-5 sm:px-7 py-2 font-arabic text-base sm:text-lg text-white shadow-md hover:brightness-105 active:scale-95 transition-all"
          style={{ backgroundColor: 'var(--color-green-accent)' }}
        >
          {settings.green_button?.text || 'للطلبات الخاصة'}
        </Link>
      </section>

      {/* Categories Title + Translucent Bar with 6 White-Outlined Circles */}
      <section aria-label="Categories" className="mt-4">
        <h2 className="text-outline-blue text-[26px] sm:text-3xl leading-none mb-1.5">
          {settings.interface_texts?.categories_title || 'Categories'}
        </h2>

        <div
          className="w-full rounded-[22px] sm:rounded-[28px] px-2.5 py-2.5 sm:px-5 sm:py-3.5 backdrop-blur-sm"
          style={{ backgroundColor: 'var(--color-pill-dark)' }}
        >
          <div className="flex items-center justify-between lg:justify-around gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar">
            {mugsCategories.map((cat) => (
              <motion.div
                key={cat.id}
                whileHover={prefersReducedMotion ? undefined : { scale: 1.07 }}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
                className="shrink-0"
              >
                <Link
                  to={`/category/${cat.slug}`}
                  className="flex flex-col items-center group focus-visible:outline-2 focus-visible:outline-white rounded-xl p-0.5"
                >
                  <div
                    className="h-[50px] w-[50px] sm:h-[66px] sm:w-[66px] rounded-full border-[2.5px] border-white overflow-hidden flex items-center justify-center shadow-sm"
                    style={{ backgroundColor: 'var(--color-blue-primary)' }}
                  >
                    {cat.image_url ? (
                      <img
                        src={cat.image_url}
                        alt={cat.name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="font-latin text-xs sm:text-sm text-white/85">
                        {cat.name.slice(0, 2)}
                      </span>
                    )}
                  </div>
                  <span className="mt-1 font-latin text-[10px] sm:text-xs text-white uppercase tracking-wide whitespace-nowrap">
                    {cat.name}
                  </span>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Products Title + 3 Product Type Cards (MUG, MUG MAGIC, MUG MAGIC 2 PHASES) */}
      <section aria-label="Product types" className="mt-4">
        <div className="flex items-center justify-between mb-1.5">
          <h2 className="text-outline-blue text-[26px] sm:text-3xl leading-none">
            {settings.interface_texts?.products_title || 'Products'}
          </h2>
          {selectedTypeId && (
            <button
              type="button"
              onClick={() => setSelectedTypeId(null)}
              className="font-arabic text-xs text-white bg-[#006EA0]/60 px-3 py-1 rounded-full hover:bg-[#006EA0] cursor-pointer"
            >
              عرض الكل
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          {mugsProductTypes.map((pt) => {
            const isSelected = selectedTypeId === pt.id;
            return (
              <motion.button
                key={pt.id}
                type="button"
                whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                onClick={() =>
                  setSelectedTypeId((prev) => (prev === pt.id ? null : pt.id))
                }
                className={`text-left rounded-[16px] sm:rounded-[20px] bg-white p-1.5 sm:p-2.5 border-2 transition-all shadow-sm cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00AEEF] ${
                  isSelected
                    ? 'border-[#00AEEF] ring-2 ring-[#00AEEF]/30'
                    : 'border-white hover:border-[#8ED8F8]'
                }`}
              >
                <div className="aspect-square w-full overflow-hidden rounded-[11px] sm:rounded-[14px] bg-black">
                  {pt.image_url ? (
                    <img
                      src={pt.image_url}
                      alt={pt.name}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full bg-black" aria-hidden="true" />
                  )}
                </div>
                <p className="mt-1.5 px-0.5 font-latin text-[9.5px] sm:text-xs text-black uppercase leading-tight truncate">
                  {pt.name}
                </p>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Promo Strip (hidden if empty) */}
      {currentPromo && (
        <div className="mt-3.5">
          <Link
            to={currentPromo.link || settings.promo_strip?.link || '/sections'}
            className="block w-full rounded-full px-4 py-1.5 text-center font-arabic text-xs sm:text-sm text-white backdrop-blur-xs hover:brightness-105 transition"
            style={{ backgroundColor: 'rgba(0, 110, 160, 0.35)' }}
          >
            {currentPromo.text}
          </Link>
        </div>
      )}

      {/* TRENDING Title + 3-col (mobile) / 5-col (desktop) Product Grid (hidden when empty) */}
      {(loading || trendingLoading || trendingOrFilteredProducts.length > 0) && (
        <section aria-label="Trending products" className="mt-4">
          <h2
            className="font-latin text-2xl sm:text-3xl uppercase tracking-tight mb-2"
            style={{ color: 'var(--color-red-accent)' }}
          >
            {selectedTypeId
              ? productTypes.find((p) => p.id === selectedTypeId)?.name || 'PRODUCTS'
              : settings.interface_texts?.trending_title || 'TRENDING'}
          </h2>

          {loading || trendingLoading ? (
            <ProductGridSkeleton count={6} />
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
              {visibleProducts.map((product, index) => (
                <ProductCard key={product.id} product={product} index={index} />
              ))}
            </div>
          )}

          <LoadMorePill
            visible={hasMore}
            onClick={() => setVisibleCount((c) => c + 14)}
          />
        </section>
      )}

      {/* Bottom Translucent Bar */}
      <BottomFooterBar />

      {/* 3 Bottom Section Cards: POSTER, INFINITE PUZZEL, CUSTOM ORDER */}
      <BottomSectionCards />
    </PageShell>
  );
}
