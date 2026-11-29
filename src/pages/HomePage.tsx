import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useNavigationType } from 'react-router-dom';
import { LayoutGroup, motion, useReducedMotion } from 'motion/react';
import PageShell from '../components/PageShell';
import ProductCard from '../components/ProductCard';
import BottomSectionCards from '../components/BottomSectionCards';
import BottomFooterBar from '../components/BottomFooterBar';
import LoadMorePill from '../components/LoadMorePill';
import ProductGridSkeleton from '../components/ProductSkeleton';
import HeroBanner from '../components/HeroBanner';
import { useStore } from '../context/StoreContext';
import { getTrendingProducts } from '../services/products';
import { getCanonicalUrl, resolveAbsoluteUrl, usePageSeo } from '../lib/seo';
import { productMatchesTypeFilter } from '../lib/variants';
import { MOTION_SPRINGS, useSkipCategorySlide } from '../lib/motion';
import type { Category, Product } from '../types/store';

export default function HomePage() {
  const {
    settings,
    categories,
    productTypes,
    products,
    loading,
  } = useStore();
  const navigate = useNavigate();
  const navType = useNavigationType();
  const prefersReducedMotion = useReducedMotion();
  const skipSlide = useSkipCategorySlide();

  const [promoIdx, setPromoIdx] = useState(0);
  const [selectedTypeId, setSelectedTypeId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(15);
  const [trendingProducts, setTrendingProducts] = useState<Product[]>([]);
  const [trendingLoading, setTrendingLoading] = useState(true);
  const [pendingCategory, setPendingCategory] = useState<Category | null>(null);
  const productsSectionRef = useRef<HTMLElement | null>(null);
  const catBarScrollRef = useRef<HTMLDivElement | null>(null);
  const pendingTargetRef = useRef<string | null>(null);
  const committedRef = useRef(false);
  const safetyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (navType === 'POP') {
      setPendingCategory(null);
      pendingTargetRef.current = null;
      committedRef.current = false;
      if (safetyTimerRef.current !== null) {
        window.clearTimeout(safetyTimerRef.current);
        safetyTimerRef.current = null;
      }
    }
  }, [navType]);

  useEffect(() => {
    return () => {
      if (safetyTimerRef.current !== null) {
        window.clearTimeout(safetyTimerRef.current);
      }
    };
  }, []);

  const commitCategoryNav = (cat: Category, lowMotion = false) => {
    if (committedRef.current) return;
    committedRef.current = true;
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    navigate(`/category/${cat.slug}`, {
      state: lowMotion ? { lowMotionFade: true } : { fromCategoryTap: true },
    });
  };

  const handleTapCategory = (cat: Category) => {
    if (pendingTargetRef.current) return;
    pendingTargetRef.current = cat.id;
    committedRef.current = false;

    if (skipSlide) {
      commitCategoryNav(cat, true);
      return;
    }

    setPendingCategory(cat);
    catBarScrollRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
    safetyTimerRef.current = window.setTimeout(() => {
      commitCategoryNav(cat, false);
    }, 450);
  };

  const handleSelectProductType = (typeId: string) => {
    setSelectedTypeId(typeId);
    setVisibleCount(15);
    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        productsSectionRef.current?.scrollIntoView({
          behavior: prefersReducedMotion ? 'auto' : 'smooth',
          block: 'start',
        });
      }, 60);
    });
  };

  const trendingLimit = settings.trending_config?.limit || 15;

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

  const mugsCategories = useMemo(() => {
    const filtered = categories.filter((c) => !c.section || c.section === 'mugs');
    const list = filtered.length > 0 ? filtered : categories;
    return [...list].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  }, [categories]);

  const orderedMugsCategories = useMemo(() => {
    if (!pendingCategory) return mugsCategories;
    const match = mugsCategories.find((c) => c.id === pendingCategory.id);
    if (!match) return mugsCategories;
    return [match, ...mugsCategories.filter((c) => c.id !== match.id)];
  }, [mugsCategories, pendingCategory]);

  const mugsProductTypes = useMemo(() => {
    const filtered = productTypes.filter((pt) => pt.section === 'mugs');
    return filtered.length > 0 ? filtered : productTypes.slice(0, 3);
  }, [productTypes]);

  const trendingOrFilteredProducts = useMemo(() => {
    if (selectedTypeId) {
      const fromCatalog = products.filter(
        (p) => p.active && p.section === 'mugs' && productMatchesTypeFilter(p, selectedTypeId)
      );
      if (fromCatalog.length > 0) return fromCatalog;
      return trendingProducts.filter((p) => productMatchesTypeFilter(p, selectedTypeId));
    }
    return trendingProducts;
  }, [trendingProducts, products, selectedTypeId]);

  const visibleProducts = trendingOrFilteredProducts.slice(0, visibleCount);
  const hasMore = visibleCount < trendingOrFilteredProducts.length;
  const currentPromo =
    activePromoMessages.length > 0
      ? activePromoMessages[promoIdx % activePromoMessages.length]
      : null;

  const storeName = settings.store_name || 'MUGIWARA STORE';
  const mugsSeoDescription = `Explore printed mugs, magic mugs, and 2-phase magic mugs across Anime, Series, Gaming, and Comics at ${storeName}. Delivery to 58 Algerian wilayas.`;
  usePageSeo({
    title: `Mugs & Magic Mugs | ${storeName}`,
    description: mugsSeoDescription,
    image: visibleProducts[0]?.images?.[0] || settings.logo_url,
    imageAlt: `Mugs Collection - ${storeName}`,
    type: 'website',
    siteName: storeName,
    structuredData: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: `Mugs Collection | ${storeName}`,
      description: mugsSeoDescription,
      url: getCanonicalUrl(),
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: visibleProducts.slice(0, 10).map((item, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          url: resolveAbsoluteUrl(`/product/${item.id}`),
          name: item.name,
        })),
      },
    },
  });

  return (
    <PageShell>
      {/* Full-Bleed Hero Banner / Slider + Green "للطلبات الخاصة" Button */}
      <HeroBanner />

      {/* Categories Title + Translucent Bar with 6 White-Outlined Circles */}
      <section aria-label="Categories" className="mt-4">
        <h2 className="text-outline-blue text-[26px] sm:text-3xl leading-none mb-1.5">
          {settings.interface_texts?.categories_title || 'Categories'}
        </h2>

        <div
          className={`w-full rounded-[22px] sm:rounded-[28px] px-2.5 py-2.5 sm:px-5 sm:py-3.5 backdrop-blur-sm ${
            pendingCategory ? 'pointer-events-none' : ''
          }`}
          style={{ backgroundColor: 'var(--color-pill-dark)' }}
        >
          <LayoutGroup id="mugs-categories-bar">
            <motion.div
              ref={catBarScrollRef}
              layoutScroll
              initial={false}
              className="flex items-center justify-between lg:justify-around gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar"
            >
              {orderedMugsCategories.map((cat) => {
                const isPending = pendingCategory?.id === cat.id;
                const enableLayout = !skipSlide && navType !== 'POP';
                const slideTransition = enableLayout
                  ? MOTION_SPRINGS.categorySlide
                  : { duration: 0 };
                return (
                  <motion.button
                    key={cat.id}
                    type="button"
                    layout={enableLayout ? 'position' : false}
                    layoutId={`mugs-cat-item-${cat.id}`}
                    initial={false}
                    transition={slideTransition}
                    whileHover={
                      prefersReducedMotion || pendingCategory ? undefined : { scale: 1.07 }
                    }
                    whileTap={
                      prefersReducedMotion || pendingCategory ? undefined : { scale: 0.94 }
                    }
                    onClick={() => handleTapCategory(cat)}
                    className="shrink-0 flex flex-col items-center group focus-visible:outline-2 focus-visible:outline-white rounded-xl p-0.5 cursor-pointer"
                  >
                    <motion.div
                      layout={enableLayout}
                      transition={slideTransition}
                      onLayoutAnimationComplete={() => {
                        if (isPending && pendingTargetRef.current === cat.id) {
                          commitCategoryNav(cat, false);
                        }
                      }}
                      className={`h-[50px] sm:h-[66px] lg:h-[74px] rounded-full border-[2.5px] border-white overflow-hidden flex items-center justify-center shadow-sm ${
                        isPending
                          ? 'w-[80px] sm:w-[126px] lg:w-[140px]'
                          : 'w-[50px] sm:w-[66px] lg:w-[74px]'
                      }`}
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
                          {isPending ? cat.name : cat.name.slice(0, 2)}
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
        </div>
      </section>

      <motion.div
        animate={{ opacity: pendingCategory ? 0.4 : 1 }}
        transition={{ duration: 0.15 }}
      >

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

        <div className="grid grid-cols-3 gap-2 sm:gap-4 lg:gap-6">
          {mugsProductTypes.map((pt) => {
            const isSelected = selectedTypeId === pt.id;
            return (
              <motion.button
                key={pt.id}
                type="button"
                whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                onClick={() => handleSelectProductType(pt.id)}
                className={`text-left rounded-[16px] sm:rounded-[20px] bg-white p-1.5 sm:p-2.5 lg:p-3.5 border-2 transition-all shadow-sm cursor-pointer focus-visible:outline-2 focus-visible:outline-[#00AEEF] ${
                  isSelected
                    ? 'border-[#00AEEF] ring-2 ring-[#00AEEF]/30'
                    : 'border-white hover:border-[#8ED8F8]'
                }`}
              >
                <div className="aspect-square lg:aspect-[5/4] w-full overflow-hidden rounded-[11px] sm:rounded-[14px] bg-black">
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
                <p className="mt-1.5 lg:mt-2 px-0.5 font-latin text-[9.5px] sm:text-xs lg:text-sm text-black uppercase leading-tight truncate">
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

      {/* TRENDING Title + 2-col (mobile) / 5-col (desktop) Product Grid */}
      {(loading || trendingLoading || Boolean(selectedTypeId) || trendingOrFilteredProducts.length > 0) && (
        <section
          ref={productsSectionRef}
          aria-label="Trending products"
          className="mt-4 scroll-mt-20"
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <h2
              className="font-latin text-2xl sm:text-3xl uppercase tracking-tight"
              style={{ color: 'var(--color-red-accent)' }}
            >
              {selectedTypeId
                ? productTypes.find((p) => p.id === selectedTypeId)?.name || 'PRODUCTS'
                : settings.interface_texts?.trending_title || 'TRENDING'}
            </h2>
            {selectedTypeId && (
              <button
                type="button"
                onClick={() => setSelectedTypeId(null)}
                className="font-arabic text-xs text-white bg-[#006EA0]/70 px-3 py-1 rounded-full hover:bg-[#006EA0] cursor-pointer"
              >
                عرض الكل
              </button>
            )}
          </div>

          {loading || trendingLoading ? (
            <ProductGridSkeleton count={6} />
          ) : visibleProducts.length === 0 ? (
            <div dir="rtl" className="rounded-2xl bg-white/90 p-6 text-center shadow-xs">
              <p className="font-arabic text-sm sm:text-base text-slate-600">
                لا توجد منتجات في هذا النوع حالياً
              </p>
              <button
                type="button"
                onClick={() => setSelectedTypeId(null)}
                className="mt-3 rounded-full bg-[#00AEEF] px-5 py-1.5 font-arabic text-xs sm:text-sm text-white hover:brightness-105 cursor-pointer"
              >
                عرض جميع المنتجات
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5 sm:gap-3.5 lg:gap-4">
              {visibleProducts.map((product, index) => (
                <ProductCard key={product.id} product={product} index={index} />
              ))}
            </div>
          )}

          <LoadMorePill
            visible={hasMore}
            onClick={() => setVisibleCount((c) => c + 15)}
          />
        </section>
      )}

      {/* Bottom Translucent Bar */}
      <BottomFooterBar />

      {/* 3 Bottom Section Cards: POSTER, INFINITE PUZZEL, CUSTOM ORDER */}
      <BottomSectionCards />
      </motion.div>
    </PageShell>
  );
}
