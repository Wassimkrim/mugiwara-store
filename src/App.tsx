import React, { useCallback, useEffect, useMemo } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { AnimatePresence, MotionConfig } from 'motion/react';
import { StoreProvider, useStore } from './context/StoreContext';
import { CartProvider } from './context/CartContext';
import { applyPageSeo } from './lib/seo';
import SplashLogo from './components/SplashLogo';
import PageShell from './components/PageShell';
import { PageTransition } from './components/motion';
import CartDrawer from './components/CartDrawer';
import OrderModal from './components/OrderModal';
import HomePage from './pages/HomePage';
import ProductDetailPage from './pages/ProductDetailPage';
import CategoryPage from './pages/CategoryPage';
import SectionsPage from './pages/SectionsPage';
import Puzzle from './pages/Puzzle';
import CustomOrderPage from './pages/CustomOrderPage';
import About from './pages/About';
import Contact from './pages/Contact';
import AdminLayout from './admin/AdminLayout';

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

  const handleExitComplete = useCallback(() => {
    scrollToTopInstant();
  }, []);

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
        className="min-h-screen flex flex-col items-center justify-center bg-[#C8EAF9] p-6 text-center"
      >
        <img
          src={settings.logo_url || '/assets/aistudio/LOGO_4_7ac904b3.webp'}
          alt={settings.store_name}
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
      <Routes>
        <Route path="/admin/*" element={<AdminLayout />} />
      </Routes>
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
        <AnimatePresence
          mode="wait"
          custom={pageTransitionMode}
          onExitComplete={handleExitComplete}
        >
          <PageTransition key={routeTransitionKey} mode={pageTransitionMode}>
            <Routes location={location}>
              <Route path="/" element={<SectionsPage />} />
              <Route path="/sections" element={<SectionsPage />} />
              <Route path="/mugs" element={<HomePage />} />
              <Route path="/section/mugs" element={<HomePage />} />
              <Route path="/category/:slug" element={<CategoryPage />} />
              <Route path="/section/poster" element={<CategoryPage sectionMode="poster" />} />
              <Route path="/puzzle" element={<Puzzle />} />
              <Route path="/section/puzzle" element={<Navigate to="/puzzle" replace />} />
              <Route path="/product/:id" element={<ProductDetailPage />} />
              <Route path="/custom-order" element={<CustomOrderPage />} />
              <Route path="/about" element={<About />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </PageTransition>
        </AnimatePresence>
      </PageShell>
      <CartDrawer />
      <OrderModal />
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <StoreProvider>
        <CartProvider>
          <BrowserRouter>
            <StorefrontRoutes />
          </BrowserRouter>
        </CartProvider>
      </StoreProvider>
    </MotionConfig>
  );
}
