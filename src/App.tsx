import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { AnimatePresence, LazyMotion, MotionConfig } from 'motion/react';
import { StoreProvider, useStore } from './context/StoreContext';
import { CartProvider, useCart } from './context/CartContext';
import { applyPageSeo } from './lib/seo';
import { useDelayedFlag } from './lib/useDelayedFlag';
import SplashLogo from './components/SplashLogo';
import PageShell from './components/PageShell';
import { PageTransition } from './components/motion';
import StoreErrorBoundary, {
  attemptChunkReloadOnce,
  clearChunkReloadFlag,
} from './components/StoreErrorBoundary';
import SectionsPage from './pages/SectionsPage';

const loadMotionFeatures = () => import('./lib/motionFeatures').then((m) => m.default);

const HomePage = lazy(() => import('./pages/HomePage'));
const CategoryPage = lazy(() => import('./pages/CategoryPage'));
const ProductDetailPage = lazy(() => import('./pages/ProductDetailPage'));
const CustomOrderPage = lazy(() => import('./pages/CustomOrderPage'));
const About = lazy(() => import('./pages/About'));
const Contact = lazy(() => import('./pages/Contact'));
const AdminLayout = lazy(() => import('./admin/AdminLayout'));
const CartDrawer = lazy(() => import('./components/CartDrawer'));
const OrderModal = lazy(() => import('./components/OrderModal'));

function RouteLoadingFallback() {
  const { bootSplashActive } = useStore();
  const showSpinner = useDelayedFlag(!bootSplashActive, 150);
  if (bootSplashActive || !showSpinner) {
    return <div className="min-h-[50vh]" aria-hidden="true" />;
  }
  return (
    <div className="min-h-[50vh] flex items-center justify-center p-6">
      <div className="h-8 w-8 rounded-full border-[3px] border-[#00AEEF]/30 border-t-[#00AEEF] animate-spin" />
    </div>
  );
}

function CartDrawerHost() {
  const { isCartOpen, totalCount } = useCart();
  const [mounted, setMounted] = useState(() => isCartOpen || totalCount > 0);

  useEffect(() => {
    if (isCartOpen || totalCount > 0) {
      setMounted(true);
    }
  }, [isCartOpen, totalCount]);

  if (!mounted) return null;
  return (
    <Suspense fallback={null}>
      <CartDrawer />
    </Suspense>
  );
}

function OrderModalHost() {
  const { orderModal } = useStore();
  const [mounted, setMounted] = useState(() => orderModal.open);

  useEffect(() => {
    if (orderModal.open) {
      setMounted(true);
    }
  }, [orderModal.open]);

  if (!mounted) return null;
  return (
    <Suspense fallback={null}>
      <OrderModal />
    </Suspense>
  );
}

function scrollToTopInstant() {
  window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
}

function StorefrontRoutes() {
  const { settings } = useStore();
  const location = useLocation();
  const navType = useNavigationType();
  const isAdminRoute = location.pathname.startsWith('/admin');

  useEffect(() => {
    if (!isAdminRoute && navType !== 'POP') {
      scrollToTopInstant();
    }
  }, [location.pathname, isAdminRoute, navType]);

  useEffect(() => {
    if (isAdminRoute) {
      const storeName = settings.store_name || 'MUGIWARA STORE';
      applyPageSeo({
        title: `Admin | ${storeName}`,
        description: `${storeName} administration dashboard.`,
        robots: 'noindex, nofollow',
        siteName: storeName,
        structuredData: null,
      });
    }
  }, [isAdminRoute, settings.store_name]);

  if (settings.maintenance_mode && !isAdminRoute) {
    return (
      <div
        dir="rtl"
        className="min-h-[100dvh] flex flex-col items-center justify-center bg-[#C8EAF9] p-6 text-center"
      >
        <img
          src={settings.logo_url || '/assets/aistudio/LOGO_4_7ac904b3.webp'}
          alt={settings.store_name}
          width={96}
          height={96}
          className="h-24 w-24 object-contain mb-4"
        />
        <h1 dir="ltr" className="font-latin text-2xl text-[#00AEEF]">
          {settings.store_name || 'MUGIWARA STORE'}
        </h1>
        <p className="font-arabic text-lg text-[#1B5870] mt-2">
          {settings.maintenance_message || 'المتجر في وضع الصيانة حالياً، سنعود قريباً!'}
        </p>
      </div>
    );
  }

  if (isAdminRoute) {
    return (
      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          <Route path="/admin/*" element={<AdminLayout />} />
        </Routes>
      </Suspense>
    );
  }

  const centerLogo = location.pathname === '/' || location.pathname === '/sections';
  const mirrorBg =
    location.pathname.startsWith('/product/') || location.pathname === '/custom-order';
  const routeTransitionKey = location.pathname.startsWith('/category/')
    ? '/category'
    : location.pathname;
  const navState =
    (location.state as { fromCategoryTap?: boolean; lowMotionFade?: boolean } | null) || null;
  const pageTransitionMode = useMemo(
    () => ({
      isPop: navType === 'POP',
      skipOuterEnter: Boolean(navState?.fromCategoryTap),
      lowMotionFade: Boolean(navState?.lowMotionFade),
    }),
    [navType, navState?.fromCategoryTap, navState?.lowMotionFade]
  );

  return (
    <>
      <SplashLogo />
      <PageShell isRootShell centerLogo={centerLogo} mirrorBg={mirrorBg}>
        <AnimatePresence initial={false} mode="popLayout" custom={pageTransitionMode}>
          <PageTransition key={routeTransitionKey} mode={pageTransitionMode}>
            <Suspense fallback={<RouteLoadingFallback />}>
              <Routes location={location}>
                <Route path="/" element={<SectionsPage />} />
                <Route path="/sections" element={<SectionsPage />} />
                <Route path="/mugs" element={<HomePage />} />
                <Route path="/section/mugs" element={<HomePage />} />
                <Route path="/category/:slug" element={<CategoryPage />} />
                <Route path="/section/poster" element={<CategoryPage sectionMode="poster" />} />
                <Route path="/section/frame" element={<CategoryPage sectionMode="poster" />} />
                <Route path="/puzzle" element={<CategoryPage sectionMode="puzzle" />} />
                <Route path="/section/puzzle" element={<Navigate to="/puzzle" replace />} />
                <Route path="/product/:id" element={<ProductDetailPage />} />
                <Route path="/custom-order" element={<CustomOrderPage />} />
                <Route path="/about" element={<About />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </PageTransition>
        </AnimatePresence>
      </PageShell>
      <CartDrawerHost />
      <OrderModalHost />
    </>
  );
}

export default function App() {
  useEffect(() => {
    const onPreloadError = (event: Event) => {
      event.preventDefault();
      attemptChunkReloadOnce();
    };
    window.addEventListener('vite:preloadError', onPreloadError);
    const clearTimer = window.setTimeout(() => {
      clearChunkReloadFlag();
    }, 5000);
    return () => {
      window.removeEventListener('vite:preloadError', onPreloadError);
      window.clearTimeout(clearTimer);
    };
  }, []);

  return (
    <LazyMotion features={loadMotionFeatures}>
      <MotionConfig reducedMotion="never">
        <StoreErrorBoundary>
          <StoreProvider>
            <CartProvider>
              <BrowserRouter>
                <StorefrontRoutes />
              </BrowserRouter>
            </CartProvider>
          </StoreProvider>
        </StoreErrorBoundary>
      </MotionConfig>
    </LazyMotion>
  );
}
