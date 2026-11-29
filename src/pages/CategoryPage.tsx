import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useNavigationType, useParams } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react';
import PageShell from '../components/PageShell';
import ProductCard from '../components/ProductCard';
import BottomSectionCards from '../components/BottomSectionCards';
import BottomFooterBar from '../components/BottomFooterBar';
import LoadMorePill from '../components/LoadMorePill';
import HeroBanner from '../components/HeroBanner';
import ProductTypesRow from '../components/ProductTypesRow';
import { useStore } from '../context/StoreContext';
import { getTrendingProducts } from '../services/products';
import { useCategorySeo } from '../lib/seo';
import { MOTION_SPRINGS, useSkipCategorySlide } from '../lib/motion';
import { getOrderedSectionTypes, productMatchesTypeFilter } from '../lib/variants';
import type { Product, ProductSection } from '../types/store';

interface CategoryPageProps {
  sectionMode?: ProductSection;
}

export default function CategoryPage({ sectionMode }: CategoryPageProps) {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const navType = useNavigationType();
  const { categories, subFilters, products, productTypes, settings } = useStore();
  const prefersReducedMotion = useReducedMotion();
  const skipSlide = useSkipCategorySlide();

  const subFilterScrollRef = useRef<HTMLDivElement | null>(null);
  const catScrollRef = useRef<HTMLDivElement | null>(null);
  const [canScrollCats, setCanScrollCats] = useState(false);
  const [pendingSlug, setPendingSlug] = useState<string | null>(null);
  const [isPopSnap, setIsPopSnap] = useState(false);
  const pendingSlugRef = useRef<string | null>(null);
  const committedRef = useRef(false);
  const safetyTimerRef = useRef<number | null>(null);

  const activeCategory = useMemo(() => {
    if (slug) {
      return categories.find((c) => c.slug === slug) || categories[0];
    }
    return categories[0];
  }, [categories, slug]);

  const [selectedSubFilterId, setSelectedSubFilterId] = useState<string | null>(null);
  const [selectedTypeId, setSelectedTypeId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(12);
  const [trendingVisible, setTrendingVisible] = useState(10);
  const [trendingProducts, setTrendingProducts] = useState<Product[]>([]);

  useEffect(() => {
    let active = true;
    const categoryId = !sectionMode ? activeCategory?.id : undefined;
    if (!sectionMode && !categoryId) {
      setTrendingProducts([]);
      return;
    }

    const loadTrending = async () => {
      try {
        const list = await getTrendingProducts({
          section: sectionMode,
          categoryId,
          limit: 9,
        });
        if (active) {
          setTrendingProducts(list);
        }
      } catch {
        if (active) setTrendingProducts([]);
      }
    };

    loadTrending();
    const intervalId = window.setInterval(loadTrending, 300_000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [sectionMode, activeCategory?.id]);

  const visibleCategories = useMemo(() => {
    const targetSection = sectionMode || activeCategory?.section || 'mugs';
    const filtered = categories.filter((c) => !c.section || c.section === targetSection);
    const list = filtered.length > 0 ? filtered : categories;
    return [...list].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  }, [categories, sectionMode, activeCategory?.section]);

  const visualSelectedCat = useMemo(() => {
    if (pendingSlug) {
      return visibleCategories.find((c) => c.slug === pendingSlug) || null;
    }
    if (sectionMode || !activeCategory) return null;
    return visibleCategories.find((c) => c.id === activeCategory.id) || null;
  }, [visibleCategories, pendingSlug, sectionMode, activeCategory]);

  const orderedCategories = useMemo(() => {
    if (!visualSelectedCat) return visibleCategories;
    return [visualSelectedCat, ...visibleCategories.filter((c) => c.id !== visualSelectedCat.id)];
  }, [visibleCategories, visualSelectedCat]);

  useEffect(() => {
    setSelectedSubFilterId(null);
    setSelectedTypeId(null);
    setVisibleCount(12);
    setPendingSlug(null);
    pendingSlugRef.current = null;
    committedRef.current = false;
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    if (navType === 'POP') {
      setIsPopSnap(true);
      const raf = window.requestAnimationFrame(() => setIsPopSnap(false));
      return () => window.cancelAnimationFrame(raf);
    }
    setIsPopSnap(false);
  }, [slug, sectionMode, navType]);

  useEffect(() => {
    return () => {
      if (safetyTimerRef.current !== null) {
        window.clearTimeout(safetyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const el = catScrollRef.current;
    if (!el) return;
    el.scrollTo({
      left: 0,
      behavior: prefersReducedMotion || navType === 'POP' ? 'auto' : 'smooth',
    });
  }, [activeCategory?.id, pendingSlug, sectionMode, prefersReducedMotion, navType]);

  useEffect(() => {
    const el = catScrollRef.current;
    if (!el) return;
    const checkOverflow = () => {
      setCanScrollCats(el.scrollWidth > el.clientWidth + 2);
    };
    checkOverflow();
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(checkOverflow) : null;
    observer?.observe(el);
    window.addEventListener('resize', checkOverflow);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', checkOverflow);
    };
  }, [visibleCategories.length, activeCategory?.id, sectionMode]);

  const categorySubFilters = useMemo(() => {
    if (!activeCategory) return [];
    return subFilters.filter((sf) => sf.category_id === activeCategory.id);
  }, [subFilters, activeCategory]);

  const sectionTypes = useMemo(() => {
    if (sectionMode !== 'mugs' && sectionMode !== 'poster') return [];
    return getOrderedSectionTypes(productTypes, sectionMode);
  }, [productTypes, sectionMode]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (sectionMode && p.section !== sectionMode) return false;
      if (!sectionMode && activeCategory) {
        if (p.category_id !== activeCategory.id) return false;
        if (activeCategory.section && p.section !== activeCategory.section) return false;
      }
      if (selectedSubFilterId && p.sub_filter_id !== selectedSubFilterId) return false;
      if (selectedTypeId && !productMatchesTypeFilter(p, selectedTypeId)) return false;
      return true;
    });
  }, [products, sectionMode, activeCategory, selectedSubFilterId, selectedTypeId]);

  const sectionHeading = sectionMode
    ? sectionMode === 'poster'
      ? 'POSTER'
      : sectionMode === 'puzzle'
      ? 'INFINITE PUZZEL'
      : 'Categories'
    : settings.interface_texts?.categories_title || 'Categories';

  useCategorySeo({
    category: sectionMode ? null : activeCategory,
    fallbackTitle: sectionHeading,
    products: filteredProducts,
    storeName: settings.store_name,
    fallbackImage: settings.logo_url,
  });

  const commitCategoryNav = (targetSlug: string, lowMotion = false) => {
    if (committedRef.current) return;
    committedRef.current = true;
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    navigate(`/category/${targetSlug}`, {
      state: lowMotion ? { lowMotionFade: true } : { fromCategoryTap: true },
    });
  };

  const handleSelectCategory = (catSlug: string) => {
    if (pendingSlugRef.current) return;
    if (!sectionMode && activeCategory?.slug === catSlug) return;

    pendingSlugRef.current = catSlug;
    committedRef.current = false;

    if (skipSlide) {
      commitCategoryNav(catSlug, true);
      return;
    }

    setPendingSlug(catSlug);
    catScrollRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
    safetyTimerRef.current = window.setTimeout(() => {
      commitCategoryNav(catSlug, false);
    }, 450);
  };

  const isPopNav = (navType === 'POP' || isPopSnap) && !pendingSlug;
  const shouldAnimateBar = !skipSlide && !isPopSnap && !(navType === 'POP' && !pendingSlug);
  const barSpring = shouldAnimateBar ? MOTION_SPRINGS.categorySlide : { duration: 0 };

  return (
    <PageShell>
      {/* Full-Bleed Hero Banner / Slider only on section pages (Poster / Puzzle), not individual category pages */}
      {Boolean(sectionMode) && <HeroBanner />}

      {/* Categories Title + Bar where active category is a wide white-outlined pill */}
      <section aria-label="Category browser" className={sectionMode ? 'mt-4' : 'mt-1'}>
        <h1 className="text-outline-blue text-[26px] sm:text-3xl leading-none mb-1.5">
          {sectionHeading}
        </h1>

        <div
          className={`relative w-full rounded-[22px] sm:rounded-[28px] px-2.5 py-2.5 sm:px-5 sm:py-3.5 backdrop-blur-sm ${
            pendingSlug ? 'pointer-events-none' : ''
          }`}
          style={{ backgroundColor: 'var(--color-pill-dark)' }}
        >
          <LayoutGroup id="category-circles-bar">
            <motion.div
              ref={catScrollRef}
              layoutScroll
              initial={false}
              className={`flex items-center justify-between lg:justify-around gap-1.5 sm:gap-4 overflow-x-auto no-scrollbar ${
                canScrollCats ? 'pr-5' : ''
              }`}
            >
              {orderedCategories.map((cat) => {
                const isActive = visualSelectedCat?.id === cat.id;
                const isPendingItem = pendingSlug === cat.slug;
                return (
                  <motion.button
                    key={cat.id}
                    layout={shouldAnimateBar ? 'position' : false}
                    layoutId={`category-bar-item-${cat.id}`}
                    initial={false}
                    transition={barSpring}
                    type="button"
                    onClick={() => handleSelectCategory(cat.slug)}
                    className="shrink-0 flex flex-col items-center cursor-pointer focus-visible:outline-2 focus-visible:outline-white rounded-2xl"
                  >
                    <motion.div
                      layout={shouldAnimateBar}
                      transition={barSpring}
                      onLayoutAnimationComplete={() => {
                        if (isPendingItem && pendingSlugRef.current === cat.slug) {
                          commitCategoryNav(cat.slug, false);
                        }
                      }}
                      className={`h-[44px] sm:h-[66px] lg:h-[74px] rounded-full border-[2.5px] border-white overflow-hidden flex items-center justify-center shadow-sm ${
                        isActive
                          ? 'w-[80px] sm:w-[126px] lg:w-[140px]'
                          : 'w-[44px] sm:w-[66px] lg:w-[74px]'
                      }`}
                      style={{ backgroundColor: 'var(--color-blue-primary)' }}
                    >
                      {cat.image_url ? (
                        <img
                          src={cat.image_url}
                          alt={cat.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="font-latin text-xs sm:text-sm text-white/90">
                          {isActive ? cat.name : cat.name.slice(0, 2)}
                        </span>
                      )}
                    </motion.div>
                    <span className="mt-1 font-latin text-[10px] sm:text-xs lg:text-[13px] text-white uppercase tracking-wide whitespace-nowrap">
                      {cat.name}
                    </span>
                  </motion.button>
                );
              })}
            </motion.div>
          </LayoutGroup>

          {canScrollCats && (
            <button
              type="button"
              aria-label="Scroll categories"
              onClick={() => catScrollRef.current?.scrollBy({ left: 140, behavior: 'smooth' })}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 text-black/80 hover:text-white cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </section>

      {sectionMode && (sectionMode === 'poster' || sectionMode === 'mugs') && sectionTypes.length > 0 && (
        <ProductTypesRow
          title={settings.interface_texts?.products_title || 'Products'}
          types={sectionTypes}
          selectedTypeId={selectedTypeId}
          onSelectType={(typeId) => {
            setSelectedTypeId(typeId);
            setVisibleCount(12);
          }}
        />
      )}

      <motion.div
        animate={{ opacity: pendingSlug ? 0.4 : 1 }}
        transition={{ duration: 0.15 }}
      >
        <AnimatePresence mode="wait" initial={!isPopNav}>
          <motion.div
            key={sectionMode ? `section-${sectionMode}` : `cat-${slug || activeCategory?.id || 'default'}`}
            initial={
              isPopNav
                ? false
                : skipSlide
                  ? { opacity: 0 }
                  : { opacity: 0, y: 12 }
            }
            animate={{
              opacity: 1,
              y: 0,
              transition: {
                duration: isPopNav ? 0 : skipSlide ? 0.15 : 0.22,
                ease: 'easeOut',
              },
            }}
            exit={
              isPopNav
                ? { opacity: 1, transition: { duration: 0 } }
                : { opacity: 0, transition: { duration: skipSlide ? 0.15 : 0.15 } }
            }
          >

        {/* Sub-filters white pills row (Anime names etc.) */}
        {!sectionMode && categorySubFilters.length > 0 && (
          <div className="relative mt-2.5 flex items-center">
            <div
              ref={subFilterScrollRef}
              className="flex items-center gap-2 overflow-x-auto no-scrollbar pr-8 py-0.5 w-full"
            >
              <button
                type="button"
                onClick={() => setSelectedSubFilterId(null)}
                className={`shrink-0 rounded-full px-4 py-1.5 font-latin text-[11px] sm:text-xs uppercase whitespace-nowrap shadow-xs transition-colors cursor-pointer ${
                  selectedSubFilterId === null
                    ? 'bg-[#00AEEF] text-white border border-white'
                    : 'bg-white text-[#00A3E0] hover:bg-white/90'
                }`}
              >
                ALL
              </button>
              {categorySubFilters.map((sf) => {
                const active = selectedSubFilterId === sf.id;
                return (
                  <button
                    key={sf.id}
                    type="button"
                    onClick={() =>
                      setSelectedSubFilterId((prev) => (prev === sf.id ? null : sf.id))
                    }
                    className={`shrink-0 rounded-full px-4 py-1.5 font-latin text-[11px] sm:text-xs uppercase whitespace-nowrap shadow-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#00AEEF] text-white border border-white'
                        : 'bg-white text-[#00A3E0] hover:bg-white/90'
                    }`}
                  >
                    {sf.name}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              aria-label="Scroll filters"
              onClick={() =>
                subFilterScrollRef.current?.scrollBy({ left: 160, behavior: 'smooth' })
              }
              className="absolute right-0 flex h-7 w-7 items-center justify-center rounded-full bg-white/80 text-slate-800 shadow-xs cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Main Filtered Product Grid (3x4 on mobile, 5 cols on desktop) */}
      <section aria-label="Category products" className="mt-3.5">
        {filteredProducts.length === 0 ? (
          <div className="rounded-2xl bg-white/85 p-8 text-center">
            <p className="font-arabic text-base text-slate-600">
              لا توجد منتجات مطابقة حالياً
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
            {filteredProducts.slice(0, visibleCount).map((product, index) => (
              <ProductCard key={product.id} product={product} index={index} />
            ))}
          </div>
        )}

        <LoadMorePill
          visible={visibleCount < filteredProducts.length}
          onClick={() => setVisibleCount((c) => c + 12)}
        />
      </section>

      {/* TRENDING section (hidden when RPC returns empty) */}
      {trendingProducts.length > 0 && (
        <section aria-label="Trending products" className="mt-6">
          <h2
            className="font-latin text-2xl sm:text-3xl uppercase tracking-tight mb-2"
            style={{ color: 'var(--color-red-accent)' }}
          >
            {settings.interface_texts?.trending_title || 'TRENDING'}
          </h2>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3.5">
            {trendingProducts.slice(0, trendingVisible).map((product, index) => (
              <ProductCard key={product.id} product={product} index={index} />
            ))}
          </div>

          <LoadMorePill
            visible={trendingVisible < trendingProducts.length}
            onClick={() => setTrendingVisible((c) => c + 10)}
          />
        </section>
      )}

      <BottomFooterBar />
      <BottomSectionCards />
          </motion.div>
        </AnimatePresence>
      </motion.div>
    </PageShell>
  );
}
